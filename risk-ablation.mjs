import {auditDataset} from './dataset-provenance.mjs';
import {assessRecoveryGraph} from './recovery-graph.mjs';
import {fitRiskBaselines} from './risk-statistical-baselines.mjs';
import {evaluateRisk} from './risk-benchmark.mjs';
export function evaluateFeatureAblation(rows,edges){
 const audit=auditDataset(rows),byId=new Map(rows.map(r=>[r.id,r]));
 for(const {from,to} of edges){const a=byId.get(from),b=byId.get(to);if(!a||!b||a.split!==b.split||a.subjectGroup!==b.subjectGroup)throw new RangeError('Cross-group recovery edge');}
 const usable=rows.filter(r=>r.split!=='test');
 const graph=new Map(assessRecoveryGraph(usable,edges.filter(e=>byId.get(e.from).split!=='test')).map(r=>[r.id,r.essentialDependents]));
 const data=usable.map(r=>({...r,dependents:graph.get(r.id)})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const train=data.filter(r=>r.split==='train'),validation=data.filter(r=>r.split==='calibration');
 const run=omit=>{const model=fitRiskBaselines(train,{omit});return evaluateRisk(validation.map(r=>({probability:model.predictLogistic(r),outcome:r.label})));};
 const full=run([]),ablations=Object.fromEntries(['criticality','mfa','password','dependents'].map(k=>{const metrics=run([k]);return [k,{metrics,brierIncrease:metrics.brier-full.brier}];}));
 return {audit,full,ablations,evaluationSplit:'calibration',releaseEligible:false,limitations:['Exploratory feature selection only; final test split not scored.','Correlated features and interactions prevent causal interpretation.']};
}
