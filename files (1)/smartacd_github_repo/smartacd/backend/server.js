require('dotenv').config();
const express=require('express'),cors=require('cors'),jwt=require('jsonwebtoken'),bcrypt=require('bcryptjs'),multer=require('multer'),sharp=require('sharp'),{Pool}=require('pg'),path=require('path'),fs=require('fs');
const {measure}=require('./measure'),{risk,loadNet}=require('./risk');
const pool=new Pool({connectionString:process.env.DATABASE_URL}),SECRET=process.env.JWT_SECRET||'change-me-in-production',ALERT_AT=+process.env.ALERT_RISK_PCT||50;
const app=express();app.use(cors(),express.json());
const up=multer({storage:multer.memoryStorage(),limits:{fileSize:15e6}});
const wrap=f=>(q,s,n)=>f(q,s,n).catch(e=>{if(e.code==='23505')return s.status(409).json({error:'Email already registered'});console.error(e);s.status(500).json({error:'Server error'})});
const sign=u=>jwt.sign({id:u.id,role:u.role,name:u.name},SECRET,{expiresIn:'7d'});
const auth=roles=>(q,s,n)=>{try{q.user=jwt.verify((q.headers.authorization||'').replace('Bearer ',''),SECRET)}catch(e){return s.status(401).json({error:'Login required'})}
 if(roles&&!roles.includes(q.user.role))return s.status(403).json({error:'Not allowed for your role'});n()};
const staff=['doctor','admin'],Q=(t,p)=>pool.query(t,p).then(r=>r.rows);
const own=async(q,pid)=>staff.includes(q.user.role)||(await Q('select 1 from patients where id=$1 and user_id=$2',[pid,q.user.id])).length>0;
const PSEL="select p.*,'GB-'||(1000+p.id) as code,(select row_to_json(x) from (select acd_mm,risk_pct,risk_cat,created_at from scans where patient_id=p.id order by created_at desc,id desc limit 1) x) as last_scan from patients p";

app.get('/api/health',(q,s)=>s.json({ok:true}));
app.post('/api/auth/register',wrap(async(q,s)=>{const{email,password,name,role='patient',invite,age,sex,hyperopic,family_history}=q.body;
 if(!email||!password||!name)return s.status(400).json({error:'email, password and name are required'});
 if(role!=='patient'&&(!process.env.INVITE_CODE||invite!==process.env.INVITE_CODE))return s.status(403).json({error:'A valid invite code is required for doctor or admin accounts'});
 const u=(await Q('insert into users(email,pass_hash,name,role) values($1,$2,$3,$4) returning id,email,name,role',[email.toLowerCase(),await bcrypt.hash(password,10),name,role]))[0];
 if(role==='patient')await Q('insert into patients(user_id,name,age,sex,hyperopic,family_history) values($1,$2,$3,$4,$5,$6)',[u.id,name,age||null,sex||null,!!hyperopic,!!family_history]);
 s.json({token:sign(u),user:u})}));
app.post('/api/auth/login',wrap(async(q,s)=>{const u=(await Q('select * from users where email=$1',[(q.body.email||'').toLowerCase()]))[0];
 if(!u||!(await bcrypt.compare(q.body.password||'',u.pass_hash)))return s.status(401).json({error:'Wrong email or password'});
 s.json({token:sign(u),user:{id:u.id,email:u.email,name:u.name,role:u.role}})}));

app.get('/api/patients',auth(),wrap(async(q,s)=>s.json(staff.includes(q.user.role)?await Q(PSEL+' order by p.id'):await Q(PSEL+' where p.user_id=$1',[q.user.id]))));
app.post('/api/patients',auth(staff),wrap(async(q,s)=>{const{name,age,sex,hyperopic,family_history}=q.body;if(!name)return s.status(400).json({error:'name required'});
 s.json((await Q('insert into patients(name,age,sex,hyperopic,family_history) values($1,$2,$3,$4,$5) returning *',[name,age||null,sex||null,!!hyperopic,!!family_history]))[0])}));
app.delete('/api/patients/:id',auth(['admin']),wrap(async(q,s)=>{await Q('delete from patients where id=$1',[q.params.id]);s.json({deleted:true})}));
app.delete('/api/patients/:id/scans',auth(['admin']),wrap(async(q,s)=>{await Q('delete from scans where patient_id=$1',[q.params.id]);s.json({cleared:true})}));

app.post('/api/measure',auth(),up.single('image'),wrap(async(q,s)=>{if(!q.file)return s.status(400).json({error:'Attach a photo in the "image" field'});
 let img;try{img=await sharp(q.file.buffer).rotate().resize({width:1100,withoutEnlargement:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true})}catch(e){return s.status(415).json({error:'Could not read this image. Use JPG or PNG.'})}
 const r=measure(img.data,img.info.width,img.info.height,{side:+q.body.side||0,rulerCm:+q.body.ruler_cm||5,mode:q.body.mode||'profile',tap:(q.body.tap_x&&q.body.tap_y)?{x:+q.body.tap_x*img.info.width,y:+q.body.tap_y*img.info.height}:null});
 if(!r.ok)return s.status(422).json(r);
 const pid=+q.body.patient_id;const OFF=process.env.PROFILE_OFFSET_MM;if(r.mode==='profile'&&!OFF){r.note='Side-profile heights are not clinical ACD yet. Set PROFILE_OFFSET_MM after calibrating against IOLMaster to enable risk.'}
 else if(pid){if(!(await own(q,pid)))return s.status(403).json({error:'Not your patient'});const p=(await Q('select * from patients where id=$1',[pid]))[0];if(p)r.risk=risk(r.acd_mm+(r.mode==='profile'?+OFF:0),p)}
 s.json(r)}));
app.post('/api/scans',auth(),wrap(async(q,s)=>{const{patient_id,eye='OD',acd_mm,scale_source,confidence,mode}=q.body;const unc=mode==='profile'&&!process.env.PROFILE_OFFSET_MM;
 if(!patient_id||!(acd_mm>0))return s.status(400).json({error:'patient_id and acd_mm required'});if(!(await own(q,patient_id)))return s.status(403).json({error:'Not your patient'});
 const p=(await Q('select * from patients where id=$1',[patient_id]))[0];if(!p)return s.status(404).json({error:'Patient not found'});const r=unc?{pct:0,cat:'Uncal',source:'uncalibrated'}:risk(+acd_mm+(mode==='profile'?+process.env.PROFILE_OFFSET_MM:0),p);
 const sc=(await Q('insert into scans(patient_id,eye,acd_mm,risk_pct,risk_cat,risk_source,scale_source,confidence) values($1,$2,$3,$4,$5,$6,$7,$8) returning *',[patient_id,eye,acd_mm,r.pct,r.cat,r.source,scale_source,confidence]))[0];
 if(r.pct>=ALERT_AT)await Q('insert into alerts(patient_id,scan_id,message) values($1,$2,$3)',[patient_id,sc.id,`${r.cat} risk (ACD ${(+acd_mm).toFixed(2)} mm, ${r.pct}%)`]);
 s.json(sc)}));
app.get('/api/patients/:id/scans',auth(),wrap(async(q,s)=>{if(!(await own(q,q.params.id)))return s.status(403).json({error:'Not your patient'});s.json(await Q('select * from scans where patient_id=$1 order by created_at,id',[q.params.id]))}));
app.get('/api/alerts',auth(staff),wrap(async(q,s)=>s.json(await Q("select a.*,p.name as patient_name,'GB-'||(1000+p.id) as code from alerts a join patients p on p.id=a.patient_id order by a.created_at desc"))));
app.patch('/api/alerts/:id/read',auth(staff),wrap(async(q,s)=>{await Q('update alerts set is_read=true where id=$1',[q.params.id]);s.json({ok:true})}));
app.get('/api/analytics',auth(staff),wrap(async(q,s)=>{const r=(await Q(`select (select count(*) from patients)::int patients,(select count(*) from scans)::int scans,(select count(*) from scans where risk_pct>=$1)::int referred,(select coalesce(round(avg(acd_mm),2),0) from scans) mean_acd,(select count(*) from alerts where not is_read)::int open_alerts`,[ALERT_AT]))[0];
 r.cat=Object.fromEntries((await Q('select risk_cat,count(*)::int n from scans group by 1')).map(x=>[x.risk_cat,x.n]));s.json(r)}));

const pub=path.join(__dirname,'public');if(fs.existsSync(pub)){app.use(express.static(pub));app.get(/^\/(?!api).*/,(q,s)=>s.sendFile(path.join(pub,'index.html')))}
(async()=>{await pool.query(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));const m=await loadNet();
 app.listen(process.env.PORT||3000,()=>console.log('SmartACD API on :'+(process.env.PORT||3000)+(m?' (TensorFlow risk model loaded)':' (rule-based risk)')))})().catch(e=>{console.error('Startup failed:',e.message);process.exit(1)});
