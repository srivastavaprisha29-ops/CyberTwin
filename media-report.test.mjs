import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMediaReport} from './media-report.mjs';
const r={schemaVersion:1,scope:'experimental-local-inference',verdict:'inconclusive',mediaSha256:'a'.repeat(64),modelSha256:'b'.repeat(64),modelScore:.7};
test('imports experimental result without certifying authenticity',()=>assert.match(parseMediaReport(JSON.stringify(r)).notice,/unverified/));
test('rejects definitive verdict and invalid score or hash',()=>{for(const x of [{verdict:'genuine'},{modelScore:2},{mediaSha256:'bad'}])assert.throws(()=>parseMediaReport(JSON.stringify({...r,...x})));});
