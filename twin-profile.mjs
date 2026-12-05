const allowed = {importance:['unrated','standard','essential'],mfa:['unknown','missing','code','enabled'],password:['unknown','missing','enabled','reuse-a','reuse-b','reuse-c','reuse-d']};
export function validateProfile(profile) {
  const exact=(o,keys)=>o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));
  if(!exact(profile,['schemaVersion','accounts']) || profile.schemaVersion!==1 || !Array.isArray(profile.accounts) || profile.accounts.length>30) throw new Error('Invalid profile version or account count.');
  const ids=new Set(),labels=new Set();
  const accounts=profile.accounts.map(a=>{
    if(!exact(a,['id','label','recovery','importance','mfa','password']) || typeof a.id!=='string' || !/^[1-9][0-9]{0,8}$/.test(a.id) || ids.has(a.id) || typeof a.label!=='string' || !a.label.trim() || a.label!==a.label.trim() || a.label.length>50 || /[@\x00-\x1f\x7f]/.test(a.label) || labels.has(a.label.toLowerCase()) || typeof a.recovery!=='string' || !Object.entries(allowed).every(([k,v])=>v.includes(a[k]))) throw new Error('Invalid account record.');
    ids.add(a.id);labels.add(a.label.toLowerCase());
    return {id:a.id,label:a.label,recovery:a.recovery,importance:a.importance,mfa:a.mfa,password:a.password};
  });
  for(const a of accounts) if(a.recovery && (!ids.has(a.recovery)||a.recovery===a.id)) throw new Error('Invalid recovery connection.');
  return {schemaVersion:1,accounts};
}
export function encodeProfile(accounts){return JSON.stringify(validateProfile({schemaVersion:1,accounts}),null,2);}
export function decodeProfile(text){if(typeof text!=='string'||text.length>65536)throw new Error('Profile exceeds size limit.');return validateProfile(JSON.parse(text));}
