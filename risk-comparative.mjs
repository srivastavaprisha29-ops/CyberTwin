import {evaluateRobustness} from './risk-robustness.mjs';
import {auditDataset} from './dataset-provenance.mjs';
import {assessRecoveryGraph} from './recovery-graph.mjs';
import {assessAccount} from './context-risk.mjs';
import {fitRiskBaselines} from './risk-statistical-baselines.mjs';
import {selectRiskRegularization} from './risk-model-selection.mjs';
import {fitPlatt,fitIsotonic} from './risk-calibration.mjs';
import {evaluateRisk} from './risk-benchmark.mjs';
import {pairedBrierInterval} from './risk-uncertainty.mjs';
export function compareRiskModels(rows,edges,{optimize=false,selectionOptions={},calibrate=false,robustness=false}={}){
 const audit=auditDataset(rows),byId=new Map(rows.map(r=>[r.id,r]));
 for(const {from,to} of edges){const a=byId.get(from),b=byId.get(to);if(!a||!b||a.split!==b.split||a.subjectGroup!==b.subjectGroup)throw new RangeError('Recovery edge crosses independent group or split');}
 const graph=new Map(assessRecoveryGraph(rows,edges).map(r=>[r.id,r]));
 const direct=new Map(rows.map(r=>[r.id,new Set()]));
 for(const {from,to} of edges)if(byId.get(to).criticality==='essential')direct.get(from).add(to);
 const sorted=[...rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const d=sorted.map(r=>({...r,dependents:direct.get(r.id).size}));
 const t=sorted.map(r=>({...r,dependents:graph.get(r.id).essentialDependents}));
 const fit=data=>{const train=data.filter(r=>r.split==='train');if(!optimize)return {model:fitRiskBaselines(train),selection:null};const {model,...selection}=selectRiskRegularization(train,selectionOptions);return {model,selection};};
 const directFit=fit(d),transitiveFit=fit(t),dm=directFit.model,tm=transitiveFit.model;
 const held=d.filter(r=>r.split==='test'),transitive=new Map(t.map(r=>[r.id,r]));
 const predictions=held.map(r=>({id:r.id,group:r.subjectGroup,outcome:r.label,prevalence:dm.predictPrevalence(),directLogistic:dm.predictLogistic(r),transitiveLogistic:tm.predictLogistic(transitive.get(r.id)),directPolicy:assessAccount(r).urgency,graphPolicy:graph.get(r.id).urgency}));
 const metrics=Object.fromEntries(['prevalence','directLogistic','transitiveLogistic'].map(k=>[k,evaluateRisk(predictions.map(r=>({probability:r[k],outcome:r.outcome})))]));
 const policyMetrics=Object.fromEntries(['directPolicy','graphPolicy'].map(k=>{const covered=predictions.filter(r=>r[k]!=='review');return [k,{coverage:covered.length/predictions.length,accuracy:covered.length?covered.filter(r=>Number(r[k]==='urgent')===r.outcome).length/covered.length:null}];}));
 // Shared sources can correlate otherwise distinct subjects; use connected source/subject components.
 const parent=new Map(held.map(r=>[r.id,r.id])),owners=new Map();
 const root=id=>{while(parent.get(id)!==id)id=parent.get(id);return id;};
 for(const r of held)for(const key of ['subjectGroup','sourceId']){const k=JSON.stringify([key,r[key]]);if(owners.has(k))parent.set(root(r.id),root(owners.get(k)));else owners.set(k,r.id);}
 const interval=pairedBrierInterval(predictions.map(r=>({id:r.id,group:root(r.id),outcome:r.outcome,baseline:r.directLogistic,candidate:r.transitiveLogistic})),{iterations:4000,seed:42,confidence:.95});
 const calibration=calibrate?Object.fromEntries([['directLogistic',dm,d],['transitiveLogistic',tm,t]].map(([name,model,data])=>{
 const fitRows=data.filter(r=>r.split==='calibration').map(r=>({id:r.id,score:model.predictLogistic(r),outcome:r.label}));
 const methods={platt:fitPlatt(fitRows),isotonic:fitIsotonic(fitRows)};
 const results=Object.fromEntries(Object.entries(methods).map(([method,predict])=>{const paired=predictions.map(r=>({id:r.id,group:root(r.id),outcome:r.outcome,baseline:r[name],candidate:predict(r[name])}));return [method,{metrics:evaluateRisk(paired.map(r=>({probability:r.candidate,outcome:r.outcome}))),interval:pairedBrierInterval(paired,{confidence:.9875})}];}));
 return [name,{calibrationCount:fitRows.length,raw:metrics[name],methods:results}];
 })):null;
 const robustnessReport=robustness?Object.fromEntries([['directLogistic',d],['transitiveLogistic',t]].map(([name,data])=>{const scores=new Map(predictions.map(r=>[r.id,r[name]]));return [name,evaluateRobustness(data.filter(r=>r.split==='train'),data.filter(r=>r.split==='test').map(r=>({...r,probability:scores.get(r.id)})))];})):null;
 return {audit,metrics,policyMetrics,interval,calibration,robustness:robustnessReport,optimization:{direct:{selection:directFit.selection,diagnostics:dm.diagnostics},transitive:{selection:transitiveFit.selection,diagnostics:tm.diagnostics}},releaseEligible:false,limitations:[calibrate?'Calibration fitted only on calibration split; four paired comparisons use Bonferroni-adjusted intervals.':'Uncalibrated logistic baselines; calibration split reserved.','Policy decisions are not probabilities; accuracy is conditional on coverage.','Observed provenance and independent labels require external verification.']};
}
