// Local collection only. No identifiers, credentials, free text or outcome labels.
export function prepareCollection(input){
 if(!input||input.consent!==true||input.adult!==true||input.authorized!==true)throw new RangeError('Adult informed consent and authorization required');
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k))&&keys.every(k=>Object.hasOwn(o,k));
 if(!exact(input,['consent','adult','authorized','accounts','edges'])||!Array.isArray(input.accounts)||!input.accounts.length||input.accounts.length>50||!Array.isArray(input.edges)||input.edges.length>200)throw new RangeError('Invalid collection');
 const accounts=input.accounts.map((a,i)=>{
 if(!exact(a,['criticality','mfa','password'])||!['essential','ordinary'].includes(a.criticality)||!['none','sms','totp','passkey','unknown'].includes(a.mfa)||!['unique','reused','unknown'].includes(a.password))throw new RangeError('Invalid account fields');
 return {id:'account-'+(i+1),criticality:a.criticality,mfa:a.mfa,password:a.password};
 });
 const seen=new Set();
 const edges=input.edges.map(e=>{
 if(!exact(e,['from','to'])||![e.from,e.to].every(x=>Number.isInteger(x)&&x>=0&&x<accounts.length)||e.from===e.to)throw new RangeError('Invalid recovery edge');
 const key=e.from+':'+e.to;if(seen.has(key))throw new RangeError('Duplicate edge');seen.add(key);
 return {from:accounts[e.from].id,to:accounts[e.to].id};
 });
 return {schemaVersion:1,kind:'participant-reported-unreviewed',consentAttestation:true,accounts,edges,releaseEligible:false};
}
