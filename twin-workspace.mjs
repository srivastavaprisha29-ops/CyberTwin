import {validateProfile} from './twin-profile.mjs';
import {assessExposure} from './twin-exposure.mjs';
export const STORAGE_KEY='cybertwin.workspace.v1';
export function decodeWorkspace(text,asOf){
 if(typeof text!=='string'||text.length>65536)throw new Error('Invalid workspace size');
 const x=JSON.parse(text);
 if(!x||Object.keys(x).length!==3||x.schemaVersion!==1||!Object.hasOwn(x,'profile')||!Object.hasOwn(x,'evidence'))throw new Error('Invalid workspace');
 const profile=validateProfile(x.profile);
 assessExposure(profile,x.evidence,asOf);
 return {schemaVersion:1,profile,evidence:x.evidence.map(e=>({...e}))};
}
export function encodeWorkspace(accounts,evidence,asOf){
 return JSON.stringify(decodeWorkspace(JSON.stringify({schemaVersion:1,profile:{schemaVersion:1,accounts},evidence}),asOf));
}
