import {fitRiskBaselines} from './risk-statistical-baselines.mjs';
import {evaluateRisk} from './risk-benchmark.mjs';
export function selectRiskRegularization(rows,{folds=3,lambdas=[.001,.01,.1],iterations=3000}={}){
 if(!Array.isArray(rows)||!rows.length||!Number.isInteger(folds)||folds<2||folds>10||!Array.isArray(lambdas)||!lambdas.length||lambdas.length>20||lambdas.some(x=>!Number.isFinite(x)||x<=0)||new Set(lambdas).size!==lambdas.length)throw new RangeError('Invalid selection configuration');
 const ids=new Set(),parent=new Map(),owners=new Map();
 const root=x=>{while(parent.get(x)!==x){parent.set(x,parent.get(parent.get(x)));x=parent.get(x);}return x;};
 for(const r of rows){
 if(r.split!=='train'||![r.id,r.subjectGroup,r.sourceId].every(x=>typeof x==='string'&&x.trim()===x&&x.length)||ids.has(r.id)||![0,1].includes(r.label))throw new RangeError('Invalid training observation');
 ids.add(r.id);parent.set(r.id,r.id);
 for(const key of ['subjectGroup','sourceId']){const k=JSON.stringify([key,r[key]]);if(owners.has(k))parent.set(root(r.id),root(owners.get(k)));else owners.set(k,r.id);}
 }
 const groups=new Map();
 for(const r of rows){const k=root(r.id);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const cmp=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
 const components=[...groups.values()].map(g=>g.sort(cmp)).sort((a,b)=>b.length-a.length||cmp(a[0],b[0]));
 if(components.length<folds)throw new RangeError('Insufficient independent groups');
 const buckets=Array.from({length:folds},()=>[]);
 for(const g of components){const j=buckets.reduce((best,v,i)=>v.length<buckets[best].length?i:best,0);buckets[j].push(...g);}
 const partitions=buckets.map((validation,i)=>({validation,train:buckets.filter((_,j)=>i!==j).flat().sort(cmp)}));
 if(partitions.some(p=>new Set(p.train.map(r=>r.label)).size<2))throw new RangeError('Training fold lacks both classes');
 const candidates=[...lambdas].sort((a,b)=>a-b).map(lambda=>{
 const predictions=partitions.flatMap(({train,validation})=>{const m=fitRiskBaselines(train,{lambda,iterations});return validation.map(r=>({probability:m.predictLogistic(r),outcome:r.label}));});
 return {lambda,metrics:evaluateRisk(predictions)};
 });
 candidates.sort((a,b)=>a.metrics.brier-b.metrics.brier||b.lambda-a.lambda);
 return {selectedLambda:candidates[0].lambda,candidates,folds:buckets.map(g=>g.map(r=>r.id).sort()),independentComponents:components.length,model:fitRiskBaselines([...rows].sort(cmp),{lambda:candidates[0].lambda,iterations}),limitations:['Cross-validation scores are selection estimates, not final test performance.','Fixed iteration budget; convergence not certified.']};
}
