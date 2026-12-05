import {validateProfile} from './twin-profile.mjs';
import {buildActionPlan} from './assessment-model.mjs';
export function simulateLoss(profile,id){
 const {accounts}=validateProfile(profile);
 if(!accounts.some(a=>a.id===id))throw new Error('Unknown account');
 const seen=new Set([id]),queue=[id];
 for(let i=0;i<queue.length;i++)for(const a of accounts)if(a.recovery===queue[i]&&!seen.has(a.id)){seen.add(a.id);queue.push(a.id);}
 const affected=accounts.filter(a=>seen.has(a.id));
 return {selected:id,dependentIds:queue.slice(1),essentialIds:affected.filter(a=>a.importance==='essential').map(a=>a.id),unratedIds:affected.filter(a=>a.importance==='unrated').map(a=>a.id),assumption:'Listed recovery dependencies may be disrupted; alternative recovery methods are not modeled. This is not a prediction of account loss.'};
}
export function simulateProtection(profile,id,protection){
 const {accounts}=validateProfile(profile);
 if(!accounts.some(a=>a.id===id)||!['mfa','password'].includes(protection))throw new Error('Invalid protective action');
 const before=buildActionPlan(accounts);
 const updated=accounts.map(a=>a.id===id?{...a,[protection]:'enabled'}:a);
 const after=buildActionPlan(updated);
 const summarize=actions=>({confirmedGaps:actions.filter(a=>a.state==='missing').length,unknowns:actions.filter(a=>a.state==='unknown').length,optionalUpgrades:actions.filter(a=>a.state==='code').length});
 return {before:summarize(before),after:summarize(after),profile:{schemaVersion:1,accounts:updated},assumption:'Assumes the selected protection is successfully implemented; counts are remediation items, not compromise probabilities.'};
}
