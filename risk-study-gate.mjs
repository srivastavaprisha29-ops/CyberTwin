// This gate assesses statistical evidence only; it never authorizes publication.
export function assessStudyEvidence(report,{minGroups=30,minImprovement=.005}={}){
 if(!Number.isInteger(minGroups)||minGroups<30||!Number.isFinite(minImprovement)||minImprovement<=0||minImprovement>=1)throw new RangeError('Invalid study thresholds');
 const a=report?.audit,i=report?.benchmark?.interval;
 if(!a||!Number.isInteger(a.total)||a.total<1||!Number.isInteger(a.syntheticCount)||a.syntheticCount<0||a.syntheticCount>a.total||!i||!Number.isInteger(i.groups)||!Number.isInteger(i.count)||i.groups<2||i.count<i.groups||i.count>a.total||![i.delta,i.lower,i.upper].every(x=>Number.isFinite(x)&&Math.abs(x)<=1)||i.lower>i.upper)throw new RangeError('Invalid benchmark evidence');
 const blockers=[];
 if(a.syntheticCount!==0)blockers.push('synthetic-data');
 if(i.groups<minGroups)blockers.push('insufficient-test-groups');
 if(i.iterations!==4000||i.seed!==42||i.confidence!==.95||i.method!=='paired cluster percentile bootstrap')blockers.push('protocol-mismatch');
 const status=blockers.length?'insufficient-evidence':i.upper< -minImprovement&&i.delta< -minImprovement?'statistical-improvement':i.lower>0?'statistical-degradation':'inconclusive';
 return {status,blockers,minGroups,minImprovement,releaseEligible:false,limitations:['Reported provenance, approval, independence, pilot power and frozen protocol require external verification.','This gate is not proof of empirical validity or permission to publish.']};
}
