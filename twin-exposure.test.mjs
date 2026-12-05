import test from 'node:test';
import assert from 'node:assert/strict';
import {assessExposure} from './twin-exposure.mjs';
const p={schemaVersion:1,accounts:[{id:'1',label:'Email',recovery:'',importance:'standard',mfa:'unknown',password:'unknown'},{id:'2',label:'Bank',recovery:'1',importance:'essential',mfa:'unknown',password:'unknown'}]};
const e={id:'e1',accountId:'1',kind:'credential',source:'self-reported',observedOn:'2026-12-01',state:'open'};
test('upstream exposure prioritizes essential dependency',()=>{const [x]=assessExposure(p,[e],'2026-12-05');assert.equal(x.priority,'high');assert.deepEqual(x.essentialIds,['2']);assert.equal(x.ageDays,4);});
test('stale and uncertain evidence needs review',()=>{assert.equal(assessExposure(p,[e],'2027-02-01')[0].priority,'review');assert.equal(assessExposure(p,[{...e,state:'uncertain'}],'2026-12-05')[0].priority,'review');});
test('rejects unknown accounts, extra fields, duplicate IDs and invalid dates',()=>{for(const rows of [[{...e,accountId:'9'}],[{...e,secret:'x'}],[e,e],[{...e,observedOn:'2026-02-30'}]])assert.throws(()=>assessExposure(p,rows,'2026-12-05'));});
