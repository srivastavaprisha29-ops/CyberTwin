import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeWorkspace,decodeWorkspace} from './twin-workspace.mjs';
test('roundtrip bounded workspace',()=>{const a=[{id:'1',label:'Email',recovery:'',importance:'essential',mfa:'unknown',password:'unknown'}],e=[{id:'e1',accountId:'1',kind:'contact',source:'self-reported',observedOn:'2026-12-01',state:'open'}];const x=decodeWorkspace(encodeWorkspace(a,e,'2026-12-05'),'2026-12-05');assert.deepEqual(x.profile.accounts,a);assert.deepEqual(x.evidence,e);assert.throws(()=>decodeWorkspace(JSON.stringify({...x,inspection:'secret'}),'2026-12-05'));assert.throws(()=>encodeWorkspace([],e,'2026-12-05'));});

test('rejects malformed and oversized snapshots',()=>{for(const raw of ['null','[]','{}','{',' '.repeat(65537),'{"schemaVersion":1,"profile":{"schemaVersion":1,"accounts":[]},"evidence":[],"__proto__":{}}'])assert.throws(()=>decodeWorkspace(raw,'2026-12-05'));});
