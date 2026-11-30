import React,{useEffect,useState,useCallback} from 'react';
const api=async(path,opt={})=>{const t=localStorage.getItem('gb_token');const h={...(opt.json?{'content-type':'application/json'}:{}),...(t?{authorization:'Bearer '+t}:{})};
 const r=await fetch('/api'+path,{method:opt.method||'GET',headers:h,body:opt.json?JSON.stringify(opt.json):opt.body});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');return d};
const Pill=({c})=><span className="pill" style={{background:`var(--${c})`}}>{c}</span>;

function Login({onIn}){const[reg,setReg]=useState(false),[f,setF]=useState({email:'',password:'',name:'',age:'',sex:'F',invite:'',role:'patient'}),[err,setErr]=useState('');
 const set=k=>e=>setF({...f,[k]:e.target.value});
 const go=async()=>{try{const d=await api(reg?'/auth/register':'/auth/login',{method:'POST',json:f});localStorage.setItem('gb_token',d.token);localStorage.setItem('gb_user',JSON.stringify(d.user));onIn(d.user)}catch(e){setErr(e.message)}};
 return <main><div className="card" style={{maxWidth:420,margin:'40px auto'}}><h2>SmartACD</h2><p className="mut">Smartphone ACD glaucoma screening</p>
  <div className="row"><input placeholder="Email" value={f.email} onChange={set('email')}/><input type="password" placeholder="Password" value={f.password} onChange={set('password')}/></div>
  {reg&&<><div className="row"><input placeholder="Full name" value={f.name} onChange={set('name')}/><input placeholder="Age" type="number" style={{width:70}} value={f.age} onChange={set('age')}/>
   <select value={f.sex} onChange={set('sex')}><option>F</option><option>M</option></select></div>
   <div className="row"><select value={f.role} onChange={set('role')}><option value="patient">Patient</option><option value="doctor">Doctor</option><option value="admin">Admin</option></select>
   {f.role!=='patient'&&<input placeholder="Invite code" value={f.invite} onChange={set('invite')}/>}</div></>}
  {err&&<p className="err">{err}</p>}<div className="row"><button onClick={go}>{reg?'Create account':'Log in'}</button><button className="o" onClick={()=>{setReg(!reg);setErr('')}}>{reg?'I have an account':'Register'}</button></div></div></main>}

function Measure({user,patients,reload}){const[pid,setPid]=useState(''),[eye,setEye]=useState('OD'),[mode,setMode]=useState('profile'),[ruler,setRuler]=useState('5'),[res,setRes]=useState(null),[url,setUrl]=useState(null),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 useEffect(()=>{if(!pid&&patients[0])setPid(patients[0].id)},[patients]);
 const pick=async e=>{const file=e.target.files[0];if(!file)return;setUrl(URL.createObjectURL(file));setRes(null);setMsg('');setBusy(true);
  try{const fd=new FormData();fd.append('image',file);fd.append('patient_id',pid);fd.append('mode',mode);fd.append('ruler_cm',ruler);setRes(await api('/measure',{method:'POST',body:fd}))}catch(er){setMsg(er.message)}setBusy(false)};
 const save=async()=>{try{await api('/scans',{method:'POST',json:{patient_id:+pid,eye,mode:res.mode,acd_mm:res.acd_mm,scale_source:res.scale_source,confidence:res.confidence}});setMsg('Saved.');reload()}catch(er){setMsg(er.message)}};
 if(!patients.length)return <div className="card"><p>No patients yet. {user.role==='patient'?'':'Add one in the Patients tab.'}</p></div>;
 return <div className="card"><h2>Screen</h2><div className="row">{user.role!=='patient'&&<select value={pid} onChange={e=>setPid(e.target.value)}>{patients.map(p=><option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}</select>}
  <select value={mode} onChange={e=>setMode(e.target.value)}><option value="profile">Side profile (cardboard model)</option><option value="front">Front view</option></select><select value={ruler} onChange={e=>setRuler(e.target.value)}><option value="5">Scale bar 5 cm</option><option value="4">Scale bar 4 cm</option></select>
  <select value={eye} onChange={e=>setEye(e.target.value)}><option>OD</option><option>OS</option></select><input type="file" accept="image/*" capture="environment" onChange={pick}/></div>
  {busy&&<p className="mut">Measuring automatically…</p>}{msg&&<p className={msg==='Saved.'?'':'err'}>{msg}</p>}
  {url&&<div className="stage"><img src={url} alt="eye"/>{res&&res.line&&<span style={{position:'absolute',left:res.line.x*100+'%',top:res.line.y0*100+'%',height:(res.line.y1-res.line.y0)*100+'%',width:0,borderLeft:'2px solid #f5e600'}}/>}{res&&<><span className="dot" style={{left:res.pupil.x*100+'%',top:res.pupil.y*100+'%',borderColor:'#3cff78'}}/><span className="dot" style={{left:res.apex.x*100+'%',top:res.apex.y*100+'%',borderColor:'#ff5050'}}/></>}</div>}
  {res&&<div><div className="row"><span className="big">{(res.acd_mm/10).toFixed(2)} cm</span>{res.chord_mm&&<span><b>chord</b> {(res.chord_mm/10).toFixed(2)} cm</span>}{res.risk&&<><Pill c={res.risk.cat}/><b>{res.risk.pct}% risk</b></>}</div>
   <p className="mut">Scale: {res.scale_source==='ruler'?'from the ruler in the photo':'estimated (no ruler found), less accurate'}. {res.confidence!=='ok'&&'Check the markers against the photo before saving. '}{res.note}{res.risk&&` Risk source: ${res.risk.source}.`}</p><button onClick={save}>Save scan</button></div>}</div>}

function Patients({user,patients,reload}){const[sel,setSel]=useState(null),[scans,setScans]=useState([]),[cf,setCf]=useState(''),[nf,setNf]=useState({name:'',age:''});
 useEffect(()=>{if(sel)api(`/patients/${sel}/scans`).then(setScans).catch(()=>setScans([]))},[sel]);
 const del=async(id,all)=>{const k=id+':'+all;if(cf!==k)return setCf(k);setCf('');await api(all?`/patients/${id}`:`/patients/${id}/scans`,{method:'DELETE'});setSel(null);reload()};
 const add=async()=>{if(!nf.name)return;await api('/patients',{method:'POST',json:nf});setNf({name:'',age:''});reload()};
 return <><div className="card"><h2>Patients</h2><table><tbody><tr><th>ID</th><th>Name</th><th>Age</th><th>Last ACD</th><th>Risk</th><th/></tr>
  {patients.map(p=><tr key={p.id}><td>{p.code}</td><td>{p.name}</td><td>{p.age}</td><td>{p.last_scan?p.last_scan.acd_mm:'–'}</td><td>{p.last_scan?<Pill c={p.last_scan.risk_cat}/>:'–'}</td>
   <td><button className="o" onClick={()=>setSel(p.id)}>Open</button>{user.role==='admin'&&<> <button className="o" onClick={()=>del(p.id,0)}>{cf===p.id+':0'?'Confirm clear':'Clear scans'}</button> <button style={{background:'var(--Critical)'}} onClick={()=>del(p.id,1)}>{cf===p.id+':1'?'Confirm delete':'Delete'}</button></>}</td></tr>)}</tbody></table></div>
  {sel&&<div className="card"><h3>Scan history</h3>{scans.length?<table><tbody><tr><th>Date</th><th>Eye</th><th>ACD</th><th>Risk</th></tr>{scans.map(s=><tr key={s.id}><td>{s.created_at.slice(0,10)}</td><td>{s.eye}</td><td>{s.acd_mm} mm</td><td><Pill c={s.risk_cat}/> {s.risk_pct}%</td></tr>)}</tbody></table>:<p className="mut">No scans.</p>}</div>}
  {user.role!=='patient'&&<div className="card"><h3>Add patient</h3><div className="row"><input placeholder="Name" value={nf.name} onChange={e=>setNf({...nf,name:e.target.value})}/><input placeholder="Age" type="number" style={{width:80}} value={nf.age} onChange={e=>setNf({...nf,age:e.target.value})}/><button onClick={add}>Add</button></div></div>}</>}

function Alerts(){const[a,setA]=useState([]),load=useCallback(()=>api('/alerts').then(setA),[]);useEffect(()=>{load();const t=setInterval(load,10000);return()=>clearInterval(t)},[load]);
 return <div className="card"><h2>Alerts</h2>{a.length?a.map(x=><div className="row" key={x.id}><span>{x.is_read?'':'🔴'}</span><b>{x.patient_name}</b><span>{x.message}</span><span className="mut">{x.created_at.slice(0,10)}</span>{!x.is_read&&<button className="o" onClick={async()=>{await api(`/alerts/${x.id}/read`,{method:'PATCH'});load()}}>Mark read</button>}</div>):<p className="mut">No alerts.</p>}</div>}

function Analytics(){const[d,setD]=useState(null);useEffect(()=>{api('/analytics').then(setD)},[]);if(!d)return null;
 return <div className="card"><h2>Analytics</h2><div className="kpi"><div><b>{d.patients}</b>Patients</div><div><b>{d.scans}</b>Scans</div><div><b>{d.referred}</b>Referred</div><div><b>{d.mean_acd}</b>Mean ACD (mm)</div><div><b>{d.open_alerts}</b>Open alerts</div></div>
  <p className="mut">Risk categories: {Object.entries(d.cat).map(([k,v])=>`${k} ${v}`).join(', ')||'none yet'}</p></div>}

export default function App(){const[user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem('gb_user'))}catch{return null}}),[tab,setTab]=useState('screen'),[patients,setP]=useState([]);
 const reload=useCallback(()=>api('/patients').then(setP).catch(()=>{}),[]);useEffect(()=>{if(user)reload()},[user]);
 if(!user)return <Login onIn={setUser}/>;const staff=user.role!=='patient';
 const tabs=[['screen','Screen'],['patients',staff?'Patients':'My history'],...(staff?[['alerts','Alerts'],['analytics','Analytics']]:[])];
 return <><header><b>SmartACD</b><span>{user.name} · {user.role}</span><button className="o" style={{color:'inherit',borderColor:'inherit'}} onClick={()=>{localStorage.clear();setUser(null)}}>Log out</button></header>
  <nav>{tabs.map(([k,l])=><a key={k} className={tab===k?'on':''} onClick={()=>setTab(k)}>{l}</a>)}</nav>
  <main>{tab==='screen'&&<Measure user={user} patients={patients} reload={reload}/>}{tab==='patients'&&<Patients user={user} patients={patients} reload={reload}/>}{tab==='alerts'&&<Alerts/>}{tab==='analytics'&&<Analytics/>}</main></>}
