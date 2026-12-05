import {validateProfile} from './twin-profile.mjs';
import {buildActionPlan,describeAction} from './assessment-model.mjs';
import {assessExposure} from './twin-exposure.mjs';
export function combinedPriorities(profile,evidence,asOf,inspection=null){
 const {accounts}=validateProfile(profile);
 const labels=new Map(accounts.map(a=>[a.id,a.label]));
 const items=buildActionPlan(accounts).map(a=>({source:'account settings',priority:a.state==='missing'?(a.essentialImpact?'high':'standard'):a.state==='unknown'?'review':'optional',detail:describeAction(a)}));
 for(const e of assessExposure(profile,evidence,asOf))if(e.priority!=='closed')items.push({source:'reported exposure',priority:e.priority,detail:labels.get(e.accountId)+': '+e.recommendation+(e.stale?' Evidence is stale; verify current status.':'')});
 if(inspection&&(inspection.findings?.length||inspection.links?.some(l=>l.status!=='no-indicators-found')||['invalid','unsupported'].includes(inspection.status)))items.push({source:'local content inspection',priority:'review',detail:'Verify the suspicious request independently. Indicators do not confirm compromise.'});
 const rank={high:0,standard:1,review:2,optional:3};
 return items.sort((a,b)=>rank[a.priority]-rank[b.priority]);
}
