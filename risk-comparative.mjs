import {auditDataset} from './dataset-provenance.mjs';
import {assessRecoveryGraph} from './recovery-graph.mjs';
import {assessAccount} from './context-risk.mjs';
import {fitRiskBaselines} from './risk-statistical-baselines.mjs';
import {evaluateRisk} from './risk-benchmark.mjs';
import {pairedBrierInterval} from './risk-uncertainty.mjs';
export function compareRiskModels(rows,edges){
 const audit=auditDataset(rows),byId=new Map(rows.map(r=>[r.id,r]));
 for(const {from,to} of edges){const a=byId.get(from),b=byId.get(to);if(!a||!b||a.split!==b.split||a.subjectGroup!==b.subjectGroup)throw new RangeError('Recovery edge crosses independent group or split');}
 const graph=new Map(assessRecoveryGraph(rows,edges).map(r=>[r.id,r]));
 const direct=new Map(rows.map(r=>[r.id,new Set()]));
 for(const {from,to} of edges)if(byId.get(to).criticality==='essential')direct.get(from).add(to);
 const sorted=[...rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const d=sorted.map(r=>({...r,dependents:direct.get(r.id).size}));
 const t=sorted.map(r=>({...r,dependents:graph.get(r.id).essentialDependents}));
 const dm=fitRiskBaselines(d.filter(r=>r.split==='train')),tm=fitRiskBaselines(t.filter(r=>r.split==='train'));
 const held=d.filter(r=>r.split==='test'),transitive=new Map(t.map(r=>[r.id,r]));
 const predictions=held.map(r=>({id:r.id,group:r.subjectGroup,outcome:r.label,prevalence:dm.predictPrevalence(),directLogistic:dm.predictLogistic(r),transitiveLogistic:tm.predictLogistic(transitive.get(r.id)),directPolicy:assessAccount(r).urgency,graphPolicy:graph.get(r.id).urgency}));
 const metrics=Object.fromEntries(['prevalence','directLogistic','transitiveLogistic'].map(k=>[k,evaluateRisk(predictions.map(r=>({probability:r[k],outcome:r.outcome})))]));
 const policyMetrics=Object.fromEntries(['directPolicy','graphPolicy'].map(k=>{const covered=predictions.filter(r=>r[k]!=='review');return [k,{coverage:covered.length/predictions.length,accuracy:covered.length?covered.filter(r=>Number(r[k]==='urgent')===r.outcome).length/covered.length:null}];}));
 // Shared sources can correlate otherwise distinct subjects; use connected source/subject components.
 const parent=new Map(held.map(r=>[r.id,r.id])),owners=new Map();
 const root=id=>{while(parent.get(id)!==id)id=parent.get(id);return id;};
 for(const r of held)for(const key of ['subjectGroup','sourceId']){const k=JSON.stringify([key,r[key]]);if(owners.has(k))parent.set(root(r.id),root(owners.get(k)));else owners.set(k,r.id);}
 const interval=pairedBrierInterval(predictions.map(r=>({id:r.id,group:root(r.id),outcome:r.outcome,baseline:r.directLogistic,candidate:r.transitiveLogistic})));
 return {audit,metrics,policyMetrics,interval,releaseEligible:false,limitations:['Uncalibrated logistic baselines; calibration split reserved.','Policy decisions are not probabilities; accuracy is conditional on coverage.','Observed provenance and independent labels require external verification.']};
}
