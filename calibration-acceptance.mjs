import {fitPlatt,fitIsotonic,compareCalibration} from './risk-calibration.mjs';
import {pairedBrierInterval} from './risk-uncertainty.mjs';
export function evaluateCalibrationEvidence(calibration,test,{minGroups=30,minImprovement=.005,iterations=4000,seed=42}={}){
 if(!Number.isInteger(minGroups)||minGroups<2||!Number.isFinite(minImprovement)||minImprovement<0||minImprovement>1)throw new RangeError('Invalid acceptance policy');
 const groups=new Set(calibration.map(r=>r.group));
 if([...calibration,...test].some(r=>typeof r.group!=='string'||!r.group)||test.some(r=>groups.has(r.group)))throw new RangeError('Missing group or calibration/test group overlap');
 const metrics=compareCalibration(calibration,test);
 const results={};
 for(const [name,fit] of Object.entries({platt:fitPlatt,isotonic:fitIsotonic})){
 const predict=fit(calibration);
 const paired=test.map(r=>({id:r.id,group:r.group,outcome:r.outcome,baseline:r.score,candidate:predict(r.score)}));
 // Bonferroni adjustment for two prespecified candidate comparisons.
 const interval=pairedBrierInterval(paired,{iterations,seed,confidence:.975});
 const enough=interval.groups>=minGroups;
 const status=!enough?'insufficient-groups':interval.upper < -minImprovement?'supported-improvement':interval.lower>0?'supported-degradation':'inconclusive';
 results[name]={interval,status};
 }
 return {metrics,results,policy:{minGroups,minImprovement,familyConfidence:.95,comparisons:2},limitations:['Conditional on fitted calibrators; independent held-out groups required.','Synthetic fixtures do not establish real-world performance.']};
}
