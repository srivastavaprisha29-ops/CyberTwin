import test from 'node:test';
import assert from 'node:assert/strict';
import {fitRiskBaselines} from './risk-statistical-baselines.mjs';
const rows=Array.from({length:20},(_,i)=>({id:String(i),split:'train',label:i%2,criticality:'ordinary',mfa:i%2?'none':'passkey',password:'unique',dependents:0}));
test('prevalence and logistic learn training signal',()=>{const m=fitRiskBaselines(rows);assert.equal(m.predictPrevalence(),.5);assert.ok(m.predictLogistic(rows[1])>m.predictLogistic(rows[0]));assert.ok(m.predictLogistic(rows[1])>.5);});
test('reject held-out and duplicate training rows',()=>{assert.throws(()=>fitRiskBaselines([{...rows[0],split:'test'},...rows.slice(1)]));assert.throws(()=>fitRiskBaselines([...rows,rows[0]]));});
test('reject single class and invalid features',()=>{assert.throws(()=>fitRiskBaselines(rows.map(r=>({...r,label:0}))));assert.throws(()=>fitRiskBaselines(rows).predictLogistic({...rows[0],dependents:-1}));});
