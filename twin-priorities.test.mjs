import test from 'node:test';
import assert from 'node:assert/strict';
import {combinedPriorities} from './twin-priorities.mjs';
import {inspectURL} from './phishing-inspection.mjs';
test('combined queue retains source and excludes closed evidence',()=>{
 const p={schemaVersion:1,accounts:[{id:'1',label:'Email',recovery:'',importance:'essential',mfa:'missing',password:'enabled'}]};
 const e={id:'e1',accountId:'1',kind:'credential',source:'self-reported',observedOn:'2026-12-01',state:'open'};
 const x=combinedPriorities(p,[e,{...e,id:'e2',state:'resolved'}],'2026-12-05',inspectURL('http://example.test'));
 assert.deepEqual(x.map(a=>a.source),['account settings','reported exposure','local content inspection']);
 assert.deepEqual(x.map(a=>a.priority),['high','high','review']);
});
