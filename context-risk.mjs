// Remediation policy, not compromise probability.
export function assessAccount({criticality,mfa,password,dependents}) {
 if(!['essential','ordinary'].includes(criticality)||!['none','sms','totp','passkey','unknown'].includes(mfa)||!['unique','reused','unknown'].includes(password)||!Number.isSafeInteger(dependents)||dependents<0) throw new RangeError('Invalid account evidence');
 const highImpact=criticality==='essential'||dependents>0;
 const actions=[];
 if(mfa==='none') actions.push({action:'enable-mfa',priority:highImpact?'urgent':'routine'});
 if(password==='reused') actions.push({action:'replace-reused-password',priority:highImpact?'urgent':'routine'});
 if(mfa==='unknown') actions.push({action:'verify-mfa',priority:'review'});
 if(password==='unknown') actions.push({action:'verify-password-uniqueness',priority:'review'});
 if(mfa==='sms') actions.push({action:'consider-stronger-mfa',priority:'routine'});
 const rank={urgent:0,review:1,routine:2};
 actions.sort((a,b)=>rank[a.priority]-rank[b.priority]);
 return {urgency:actions[0]?.priority??'routine',highImpact,essentialDependents:dependents,actions};
}
