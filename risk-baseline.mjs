import { calculateRisk } from './risk-model.mjs';
import { scenarios } from './risk-scenarios.mjs';

// Raw points are ordinal, not probabilities: do not calculate Brier or ECE.
export function evaluateBaseline(threshold=30) {
 if (!Number.isFinite(threshold)||threshold<0||threshold>100) throw new RangeError('Invalid threshold');
 const rows=scenarios.map(s=>({...s,score:calculateRisk(new Set(s.resolved)).total}));
 let tp=0,tn=0,fp=0,fn=0;
 for(const row of rows){const predicted=row.score>=threshold; if(predicted){if(row.urgent)tp++;else fp++;}else{if(row.urgent)fn++;else tn++;}}
 const ratio=(a,b)=>b?a/b:null;
 return {dataset:'synthetic-policy-v1',threshold,rows,tp,tn,fp,fn,accuracy:ratio(tp+tn,rows.length),precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),falsePositiveRate:ratio(fp,fp+tn),macroF1:(ratio(2*tp,2*tp+fp+fn)+ratio(2*tn,2*tn+fp+fn))/2};
}
