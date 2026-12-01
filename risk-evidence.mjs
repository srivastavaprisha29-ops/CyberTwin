import {createHash} from 'node:crypto';
import {auditDataset} from './dataset-provenance.mjs';
import {evaluateCalibrationEvidence} from './calibration-acceptance.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export function evaluateVerifiedEvidence(rows,predictions,options={}){
 const audit=auditDataset(rows);
 const byId=new Map();
 for(const r of rows){
 if(typeof r.contentHash!=='string'||typeof r.evidence!=='string'||sha(r.evidence)!==r.contentHash)throw new RangeError('Evidence hash mismatch');
 byId.set(r.id,r);
 }
 if(!Array.isArray(predictions))throw new RangeError('Invalid predictions');
 const seen=new Set(),splits={calibration:[],test:[]};
 for(const p of predictions){
 const r=byId.get(p.id);
 if(!r||!Object.hasOwn(splits,r.split)||seen.has(p.id)||!Number.isFinite(p.score)||p.score<0||p.score>1)throw new RangeError('Invalid prediction binding');
 seen.add(p.id);splits[r.split].push({id:r.id,group:r.subjectGroup,score:p.score,outcome:r.label});
 }
 for(const r of rows)if(r.split!=='train'&&!seen.has(r.id))throw new RangeError('Missing held-out prediction');
 for(const s of Object.values(splits))s.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const evaluation=evaluateCalibrationEvidence(splits.calibration,splits.test,options);
 return {audit,predictionFingerprint:sha(JSON.stringify(splits)),evaluation,releaseEligible:false,limitations:['Hashes verify supplied evidence bytes, not truth of labels or source authenticity.','Prediction training provenance and independent label review remain unverified.']};
}
