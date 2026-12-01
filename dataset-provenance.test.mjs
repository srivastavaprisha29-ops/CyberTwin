import test from 'node:test';
import assert from 'node:assert/strict';
import {auditDataset} from './dataset-provenance.mjs';
const rows=['train','calibration','test'].map((split,i)=>({id:'r'+i,sourceId:'s'+i,subjectGroup:'g'+i,contentHash:String(i).repeat(64),split,label:i%2,labelOrigin:'synthetic policy',license:'test fixture',kind:'synthetic'}));
test('fingerprint invariant to row order',()=>{const a=auditDataset(rows);assert.equal(a.fingerprint,auditDataset([...rows].reverse()).fingerprint);assert.equal(a.syntheticCount,3);assert.deepEqual(a.counts,{train:1,calibration:1,test:1});});
test('fingerprint changes with label',()=>assert.notEqual(auditDataset(rows).fingerprint,auditDataset([{...rows[0],label:1},...rows.slice(1)]).fingerprint));
for(const field of ['id','sourceId','subjectGroup','contentHash'])test('reject repeated '+field+' across splits',()=>assert.throws(()=>auditDataset([rows[0],{...rows[1],[field]:rows[0][field]},rows[2]]),RangeError));
test('reject missing provenance or split',()=>{assert.throws(()=>auditDataset(rows.slice(0,2)),RangeError);assert.throws(()=>auditDataset([{...rows[0],labelOrigin:''},...rows.slice(1)]),RangeError);});
