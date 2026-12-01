import test from 'node:test';
import assert from 'node:assert/strict';
import {fitRiskBaselines} from './risk-statistical-baselines.mjs';
import {compareRiskModels} from './risk-comparative.mjs';
const rows=Array.from({length:24},(_,i)=>({id:String(i),sourceId:'s'+i,subjectGroup:'g'+Math.floor(i/2),split:i<12?'train':i<18?'calibration':'test',label:i%2,contentHash:i.toString(16).padStart(64,'0'),labelOrigin:'fixture',license:'fixture',kind:'synthetic',criticality:'ordinary',mfa:i%2?'none':'passkey',password:'unique',dependents:0}));
test('longer optimization reduces objective and gradient',()=>{const train=rows.slice(0,12),a=fitRiskBaselines(train,{iterations:1}).diagnostics,b=fitRiskBaselines(train).diagnostics;assert.equal(a.converged,false);assert.ok(b.objective<a.objective);assert.ok(b.gradientNorm<a.gradientNorm);assert.ok(Number.isFinite(b.objective));});
test('optimized comparison selects using training rows only',()=>{const r=compareRiskModels(rows,[],{optimize:true});assert.equal(r.optimization.direct.selection.candidates[0].metrics.count,12);assert.equal(r.metrics.directLogistic.count,6);assert.equal(r.interval.delta,0);assert.equal(r.releaseEligible,false);});
