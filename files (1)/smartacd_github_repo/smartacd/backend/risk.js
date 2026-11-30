// Risk score: rule by default; uses a TensorFlow.js model (trained with training/train_smartacd.py) when models/risk/model.json exists.
const fs=require('fs'),path=require('path');let tf=null,net=null;
const feat=(a,p)=>[a-2.5,(p.age||50)/100,p.hyperopic?1:0,p.family_history?1:0,p.sex==='F'?1:0];
function rule(a,p){const age=p.age||0;let x=Math.max(0,Math.min(1,(3.4-a)/1.4))*75;x+=(age>=60?8:age>=40?4:0)+(p.hyperopic?8:0)+(p.family_history?8:0);return Math.min(99,Math.round(x))}
const cat=x=>x<25?'Low':x<50?'Moderate':x<75?'High':'Critical';
async function loadNet(dir=path.join(__dirname,'models','risk')){
 try{const f=path.join(dir,'model.json');if(!fs.existsSync(f))return false;tf=require('@tensorflow/tfjs');
  const j=JSON.parse(fs.readFileSync(f)),gr=j.weightsManifest,specs=gr.flatMap(g=>g.weights),buf=Buffer.concat(gr.flatMap(g=>g.paths.map(p=>fs.readFileSync(path.join(dir,p)))));
  net=await tf.loadLayersModel(tf.io.fromMemory({modelTopology:j.modelTopology,weightSpecs:specs,weightData:buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length)}));return true}
 catch(e){console.error('risk model not loaded:',e.message);net=null;return false}}
function risk(a,p){
 if(net){const o=tf.tidy(()=>net.predict(tf.tensor2d([feat(a,p)])).dataSync()),pct=Math.min(99,Math.round(o[0]*12+o[1]*37+o[2]*62+o[3]*87));return{pct,cat:cat(pct),source:'tensorflow'}}
 const pct=rule(a,p);return{pct,cat:cat(pct),source:'rule'}}
module.exports={risk,loadNet,rule};
