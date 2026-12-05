import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeProfile,decodeProfile} from './twin-profile.mjs';
const a={id:'1',label:'Email',recovery:'2',importance:'unrated',mfa:'unknown',password:'reuse-a'};
const b={...a,id:'2',label:'Bank',recovery:'1',importance:'essential'};
test('round trip preserves unknowns, reuse groups and cycles',()=>assert.deepEqual(decodeProfile(encodeProfile([a,b])).accounts,[a,b]));
test('reject invalid records and dangling links',()=>{
 for(const rows of [[a],[a,{...b,label:'email'}],[a,{...b,password:'secret'}],[a,{...b,token:'secret'}],[a,{...b,recovery:'2'}]])assert.throws(()=>encodeProfile(rows));
});
test('reject oversized and unsupported profiles',()=>{assert.throws(()=>decodeProfile(' '.repeat(65537)));assert.throws(()=>decodeProfile('{"schemaVersion":2,"accounts":[]}'));});
