import {createHash} from 'node:crypto';
const rows=Array.from({length:100},(_,i)=>{
 const split=i<20?'train':i<60?'calibration':'test';
 const label=i%2;
 const evidence=JSON.stringify({fixture:i,synthetic:true,label});
 return {id:'fixture-'+i,sourceId:'source-'+i,subjectGroup:'group-'+i,contentHash:createHash('sha256').update(evidence).digest('hex'),evidence,split,label,labelOrigin:'synthetic generator',license:'synthetic test fixture',kind:'synthetic'};
});
const predictions=rows.filter(r=>r.split!=='train').map(r=>({id:r.id,score:r.label?.8:.2}));
console.log(JSON.stringify({rows,predictions,options:{seed:42,iterations:4000}},null,2));
