import {evaluateRisk} from './risk-benchmark.mjs';
const dimensions={criticality:r=>r.criticality,mfa:r=>r.mfa,password:r=>r.password,missing:r=>r.mfa==='unknown'||r.password==='unknown'?'unknown':'known',dependencies:r=>r.dependents===0?'0':r.dependents===1?'1':'2+'};
export function evaluateRobustness(train,test,{minCount=20,minGroups=10}={}){
 if(!Array.isArray(train)||!train.length||!Array.isArray(test)||!test.length||!Number.isInteger(minCount)||minCount<1||!Number.isInteger(minGroups)||minGroups<2)throw new RangeError('Invalid robustness configuration');
 const ids=new Set(),subjects=new Map(),sources=new Map();
 for(const [split,rows] of [['train',train],['test',test]])for(const r of rows){
 if(r.split!==split||![r.id,r.subjectGroup,r.sourceId].every(x=>typeof x==='string'&&x.trim()===x&&x.length)||ids.has(r.id)||!['essential','ordinary'].includes(r.criticality)||!['none','sms','totp','passkey','unknown'].includes(r.mfa)||!['unique','reused','unknown'].includes(r.password)||!Number.isSafeInteger(r.dependents)||r.dependents<0||![0,1].includes(r.label))throw new RangeError('Invalid observation');
 ids.add(r.id);
 for(const [map,key] of [[subjects,r.subjectGroup],[sources,r.sourceId]]){if(map.has(key)&&map.get(key)!==split)throw new RangeError('Cross-split group leakage');map.set(key,split);}
 }
 const overall=evaluateRisk(test.map(r=>({probability:r.probability,outcome:r.label})));
 // Count connected subject/source components, not nominal subjects.
 const parent=new Map(test.map(r=>[r.id,r.id])),owners=new Map();
 const root=x=>{while(parent.get(x)!==x){parent.set(x,parent.get(parent.get(x)));x=parent.get(x);}return x;};
 for(const r of test)for(const k of ['subjectGroup','sourceId']){const key=JSON.stringify([k,r[k]]);if(owners.has(key))parent.set(root(r.id),root(owners.get(key)));else owners.set(key,r.id);}
 const report={};
 for(const [name,key] of Object.entries(dimensions)){
 const values=[...new Set([...train,...test].map(key))].sort();
 let tv=0;
 const slices=values.map(value=>{
 const a=train.filter(r=>key(r)===value),z=test.filter(r=>key(r)===value),trainShare=a.length/train.length,testShare=z.length/test.length;
 tv+=Math.abs(trainShare-testShare)/2;
 const groups=new Set(z.map(r=>root(r.id))).size,positives=z.filter(r=>r.label===1).length;
 const supported=z.length>=minCount&&groups>=minGroups&&positives>0&&positives<z.length;
 const metrics=z.length?evaluateRisk(z.map(r=>({probability:r.probability,outcome:r.label}))):null;
 return {value,trainCount:a.length,testCount:z.length,trainShare,testShare,groups,positives,status:supported?'descriptive':'insufficient-support',metrics,brierGap:metrics?metrics.brier-overall.brier:null};
 });
 report[name]={totalVariation:tv,slices};
 }
 return {overall,dimensions:report,policy:{minCount,minGroups},releaseEligible:false,limitations:['Descriptive subgroup comparisons, not causal effects or significance tests.','Marginal shift does not establish joint or concept drift.','Predictions must be frozen before held-out evaluation; training provenance is not verified here.']};
}
