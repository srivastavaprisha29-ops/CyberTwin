import {createHash} from 'node:crypto';
import {makeReviewPacket,reconcileReviews} from './risk-review-packets.mjs';
import {splitRiskGroups} from './risk-group-split.mjs';
import {auditDataset} from './dataset-provenance.mjs';
const alias=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
export function assembleRiskDataset(cases,{ratios=[.6,.2,.2]}={}){
 if(!Array.isArray(cases)||!cases.length)throw new RangeError('Empty cases');
 const rows=[],edges=[],seen=new Set(),excluded=[];
 for(const c of cases){
 if(![c.caseId,c.subjectGroup,c.sourceId].every(alias)||seen.has(c.caseId)||!['synthetic','observed'].includes(c.kind)||!alias(c.license))throw new RangeError('Invalid case metadata');
 seen.add(c.caseId);
 const packet=makeReviewPacket(c.collection,c.caseId);
 const review=reconcileReviews(packet,c.first,c.second,c.adjudications??[]);
 // Preserve complete graph topology: quarantine entire cases with unresolved nodes.
 if(review.excluded){excluded.push({caseId:c.caseId,accounts:packet.accounts.length,unresolved:review.excluded});continue;}
 const resolved=new Map(review.resolved.map(x=>[x.id,x.outcome]));
 for(const a of packet.accounts){
 const id=c.caseId+':'+a.id;
 const evidence=JSON.stringify({caseId:c.caseId,account:a,edges:packet.edges});
 rows.push({...a,id,sourceId:c.sourceId,subjectGroup:c.subjectGroup,kind:c.kind,license:c.license,labelOrigin:'independent-review-attested',label:resolved.get(id),evidence,contentHash:createHash('sha256').update(evidence).digest('hex')});
 }
 for(const e of packet.edges)edges.push({from:c.caseId+':'+e.from,to:c.caseId+':'+e.to});
 }
 const split=splitRiskGroups(rows,{ratios});
 const audit=auditDataset(split.rows);
 return {rows:split.rows,edges:edges.sort((a,b)=>a.from.localeCompare(b.from)||a.to.localeCompare(b.to)),audit,splitCounts:split.counts,allSplitsHaveBothClasses:split.allSplitsHaveBothClasses,excluded,releaseEligible:false,limitations:['Entire cases with unresolved labels are quarantined to preserve graph topology; this may introduce selection bias.','Case and group identifiers and consent attestations require external verification.','Hashes bind serialized evidence, not authenticity or semantic uniqueness.']};
}
