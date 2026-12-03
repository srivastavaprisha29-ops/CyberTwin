import {assessStudyEvidence} from './risk-study-gate.mjs';
import {assembleRiskDataset} from './risk-dataset-assembly.mjs';
import {compareRiskModels} from './risk-comparative.mjs';
export function benchmarkReviewedCases(cases,{ratios=[.6,.2,.2],selectionOptions={}}={}){
 const dataset=assembleRiskDataset(cases,{ratios});
 if(!dataset.allSplitsHaveBothClasses)throw new RangeError('Both labels required in every split');
 const benchmark=compareRiskModels(dataset.rows,dataset.edges,{optimize:true,calibrate:true,robustness:true,selectionOptions});
 return {schemaVersion:1,studyEvidence:assessStudyEvidence({audit:dataset.audit,benchmark}),audit:dataset.audit,splitCounts:dataset.splitCounts,excluded:dataset.excluded,benchmark,releaseEligible:false,limitations:[...dataset.limitations,'Synthetic or self-reported observations do not establish real-world validity.']};
}
