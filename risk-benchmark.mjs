// Evaluate labeled binary outcomes; illustrative risk points are not probabilities.
export function evaluateRisk(rows, { threshold = 0.5, bins = 10 } = {}) {
  if (!Array.isArray(rows) || !rows.length || !Number.isFinite(threshold) || threshold < 0 || threshold > 1 || !Number.isInteger(bins) || bins < 1 || bins > 1000) throw new RangeError('Invalid evaluation input');
  let tp=0, tn=0, fp=0, fn=0, brier=0;
  const buckets=Array.from({length:bins},()=>({count:0,sum:0,positives:0}));
  for (const { probability:p, outcome:y } of rows) {
    if (!Number.isFinite(p) || p<0 || p>1 || (y!==0 && y!==1)) throw new RangeError('Invalid probability or outcome');
    if(p>=threshold) { if(y) tp++; else fp++; } else { if(y) fn++; else tn++; }
    brier+=(p-y)**2;
    const bucket=buckets[Math.min(bins-1,Math.floor(p*bins))];
    bucket.count++; bucket.sum+=p; bucket.positives+=y;
  }
  const divide=(a,b)=>b?a/b:null;
  const positiveF1=divide(2*tp,2*tp+fp+fn), negativeF1=divide(2*tn,2*tn+fp+fn);
  return { count:rows.length,tp,tn,fp,fn,precision:divide(tp,tp+fp),recall:divide(tp,tp+fn),falsePositiveRate:divide(fp,fp+tn),macroF1:positiveF1===null||negativeF1===null?null:(positiveF1+negativeF1)/2,brier:brier/rows.length,ece:buckets.reduce((s,b)=>s+Math.abs(b.sum-b.positives),0)/rows.length,reliability:buckets.map(b=>({count:b.count,meanProbability:divide(b.sum,b.count),observedRate:divide(b.positives,b.count)})) };
}
