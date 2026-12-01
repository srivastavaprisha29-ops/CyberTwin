import {createHash} from 'node:crypto';
const digest=s=>createHash('sha256').update(s).digest('hex');
const nonempty=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
export function auditDataset(rows){
 if(!Array.isArray(rows)||!rows.length)throw new RangeError('Empty dataset');
 const ids=new Set(), sources=new Map(), subjects=new Map(), hashes=new Set(), counts={train:0,calibration:0,test:0};
 const normalized=[];
 for(const r of rows){
 const {id,sourceId,subjectGroup,contentHash,split,label,labelOrigin,license,kind}=r;
 if(![id,sourceId,subjectGroup,labelOrigin,license].every(nonempty)||!/^([a-f0-9]{64})$/.test(contentHash)||!Object.hasOwn(counts,split)||![0,1].includes(label)||!['synthetic','observed'].includes(kind))throw new RangeError('Invalid provenance row');
 if(ids.has(id)||hashes.has(contentHash))throw new RangeError('Duplicate ID or content hash');
 for(const [map,key] of [[sources,sourceId],[subjects,subjectGroup]]){
 if(map.has(key)&&map.get(key)!==split)throw new RangeError('Cross-split group leakage');
 map.set(key,split);
 }
 ids.add(id);hashes.add(contentHash);counts[split]++;
 normalized.push({id,sourceId,subjectGroup,contentHash,split,label,labelOrigin,license,kind});
 }
 if(Object.values(counts).some(n=>n===0))throw new RangeError('All three splits required');
 normalized.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 return {schemaVersion:1,counts,total:rows.length,syntheticCount:normalized.filter(r=>r.kind==='synthetic').length,fingerprint:digest(JSON.stringify(normalized)),limitations:['Metadata assertions are not independently verified','Exact hashes do not detect near duplicates','Group identifiers must be assigned consistently']};
}
