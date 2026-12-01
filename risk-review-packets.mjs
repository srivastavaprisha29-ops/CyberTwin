import {prepareCollection} from './risk-collection.mjs';
import {reviewLabels} from './risk-label-review.mjs';
const labels=['urgent','routine','uncertain'];
const alias=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
export function makeReviewPacket(collection,caseId){
 if(!alias(caseId)||collection?.schemaVersion!==1||collection.kind!=='participant-reported-unreviewed'||collection.consentAttestation!==true||!Array.isArray(collection.accounts)||!Array.isArray(collection.edges))throw new RangeError('Invalid collection');
 const accounts=collection.accounts.map(({id,criticality,mfa,password},i)=>{if(id!=='account-'+(i+1))throw new RangeError('Invalid account alias');return {criticality,mfa,password};});
 const edges=collection.edges.map(e=>({from:collection.accounts.findIndex(a=>a.id===e.from),to:collection.accounts.findIndex(a=>a.id===e.to)}));
 const clean=prepareCollection({consent:true,adult:true,authorized:true,accounts,edges});
 return {schemaVersion:1,caseId,accounts:clean.accounts,edges:clean.edges};
}
export function reviewerExport(packet,reviewer,decisions){
 if(!alias(reviewer)||!alias(packet.caseId)||!Array.isArray(decisions)||decisions.length!==packet.accounts.length)throw new RangeError('Incomplete review');
 const map=new Map(decisions.map(d=>[d.id,d.label]));
 if(map.size!==decisions.length||packet.accounts.some(a=>!labels.includes(map.get(a.id))))throw new RangeError('Invalid decisions');
 return {schemaVersion:1,caseId:packet.caseId,reviewer,packet:JSON.stringify(packet),decisions:packet.accounts.map(a=>({id:a.id,label:map.get(a.id)}))};
}
export function reconcileReviews(packet,first,second,adjudications=[]){
 if(first.reviewer===second.reviewer||!Array.isArray(adjudications))throw new RangeError('Independent reviewers required');
 for(const e of [first,second]){if(e.schemaVersion!==1||e.caseId!==packet.caseId||e.packet!==JSON.stringify(packet))throw new RangeError('Packet mismatch');reviewerExport(packet,e.reviewer,e.decisions);}
 const a=new Map(adjudications.map(x=>[x.id,x]));if(a.size!==adjudications.length||[...a.keys()].some(id=>!packet.accounts.some(x=>x.id===id)))throw new RangeError('Invalid adjudication IDs');
 return reviewLabels(packet.accounts.map(x=>({id:packet.caseId+':'+x.id,first:{reviewer:first.reviewer,label:first.decisions.find(d=>d.id===x.id).label},second:{reviewer:second.reviewer,label:second.decisions.find(d=>d.id===x.id).label},...(a.has(x.id)?{adjudication:a.get(x.id)}:{})})));
}
