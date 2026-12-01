import {evaluateRisk} from './risk-benchmark.mjs';
const sigmoid=x=>1/(1+Math.exp(-x));
function validate(rows){
 if(!Array.isArray(rows)||!rows.length) throw new RangeError('Empty dataset');
 const ids=new Set();
 for(const r of rows){if(typeof r.id!=='string'||!r.id||ids.has(r.id)||!Number.isFinite(r.score)||r.score<0||r.score>1||![0,1].includes(r.outcome))throw new RangeError('Invalid row');ids.add(r.id);}
 return ids;
}
export function fitPlatt(rows){
 validate(rows);
 if(new Set(rows.map(r=>r.outcome)).size!==2)throw new RangeError('Both classes required');
 let a=0,b=0;
 // Regularized logistic fit on bounded model scores.
 for(let i=0;i<4000;i++){
 let da=.001*a,db=0;
 for(const r of rows){const e=sigmoid(a*r.score+b)-r.outcome;da+=e*r.score/rows.length;db+=e/rows.length;}
 a=Math.max(0,a-.5*da);b-=.5*db;
 }
 return score=>sigmoid(a*score+b);
}
export function fitIsotonic(rows){
 validate(rows);
 if(new Set(rows.map(r=>r.outcome)).size!==2)throw new RangeError('Both classes required');
 const groups=[];
 for(const r of [...rows].sort((a,b)=>a.score-b.score)){
 const last=groups.at(-1);
 if(last&&last.hi===r.score){last.sum+=r.outcome;last.n++;}
 else groups.push({hi:r.score,sum:r.outcome,n:1});
 }
 const blocks=[];
 for(const group of groups){
 blocks.push(group);
 while(blocks.length>1){
 const y=blocks.at(-1),x=blocks.at(-2);
 if(x.sum/x.n<=y.sum/y.n)break;
 blocks.splice(-2,2,{hi:y.hi,sum:x.sum+y.sum,n:x.n+y.n});
 }
 }
 return score=>{const block=blocks.find(b=>score<=b.hi)??blocks.at(-1);return block.sum/block.n;};
}
export function compareCalibration(calibration,test){
 const ids=validate(calibration);validate(test);
 if(test.some(r=>ids.has(r.id)))throw new RangeError('Calibration/test ID overlap');
 const evaluate=fn=>evaluateRisk(test.map(r=>({probability:fn(r.score),outcome:r.outcome})));
 return {raw:evaluate(x=>x),platt:evaluate(fitPlatt(calibration)),isotonic:evaluate(fitIsotonic(calibration))};
}
