import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRiskRegularization} from './risk-model-selection.mjs';
const rows=Array.from({length:12},(_,i)=>({id:String(i),split:'train',subjectGroup:'g'+Math.floor(i/2),sourceId:'s'+i,label:i%2,criticality:'ordinary',mfa:i%2?'none':'passkey',password:'unique',dependents:0}));
test('deterministic selection and complete validation coverage',()=>{const a=selectRiskRegularization(rows),b=selectRiskRegularization([...rows].reverse());assert.deepEqual(a.folds,b.folds);assert.deepEqual(a.candidates,b.candidates);assert.equal(a.candidates[0].metrics.count,12);assert.equal(new Set(a.folds.flat()).size,12);});
test('transitive shared source groups remain in one fold',()=>{const x=rows.map(r=>({...r}));x[2].sourceId=x[1].sourceId;const a=selectRiskRegularization(x);assert.ok(a.folds.some(f=>['0','1','2','3'].every(id=>f.includes(id))));});
test('reject held-out records and insufficient groups',()=>{assert.throws(()=>selectRiskRegularization([{...rows[0],split:'test'},...rows.slice(1)]));assert.throws(()=>selectRiskRegularization(rows.map(r=>({...r,sourceId:'one'}))));});
