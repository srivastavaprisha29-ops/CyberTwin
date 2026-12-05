import {validateProfile} from './twin-profile.mjs';
import {simulateLoss} from './twin-simulation.mjs';
const advice={credential:'Review account activity and replace the affected password with a unique one.',session:'Review active sessions and revoke unfamiliar sessions.',contact:'Review recovery settings and watch for impersonation.'};
export function assessExposure(profile,records,asOf){
 const {accounts}=validateProfile(profile);
 const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!date(asOf)||!Array.isArray(records)||records.length>100)throw new Error('Invalid evidence collection');
 const ids=new Set(),known=new Set(accounts.map(a=>a.id));
 return records.map(r=>{
 if(!r||Object.keys(r).length!==6||!['id','accountId','kind','source','observedOn','state'].every(k=>Object.hasOwn(r,k))||typeof r.id!=='string'||!/^e[0-9]{1,8}$/.test(r.id)||ids.has(r.id)||!known.has(r.accountId)||!Object.hasOwn(advice,r.kind)||!['self-reported','authorized-provider'].includes(r.source)||!date(r.observedOn)||r.observedOn>asOf||!['open','resolved','uncertain'].includes(r.state))throw new Error('Invalid evidence record');
 ids.add(r.id);
 const ageDays=(Date.parse(asOf)-Date.parse(r.observedOn))/86400000;
 const impact=simulateLoss({schemaVersion:1,accounts},r.accountId);
 return {...r,ageDays,stale:ageDays>30,essentialIds:impact.essentialIds,dependentIds:impact.dependentIds,priority:r.state==='resolved'?'closed':r.state==='uncertain'||ageDays>30?'review':impact.essentialIds.length?'high':'standard',recommendation:r.state==='resolved'?'Review again if new evidence appears.':advice[r.kind],limitation:'Source and status are user-entered, not independently verified.'};
 }).sort((a,b)=>({high:0,standard:1,review:2,closed:3}[a.priority]-{high:0,standard:1,review:2,closed:3}[b.priority])||b.essentialIds.length-a.essentialIds.length||a.id.localeCompare(b.id));
}
