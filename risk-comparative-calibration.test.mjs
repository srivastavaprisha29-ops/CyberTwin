import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRiskModels} from './risk-comparative.mjs';
const rows=Array.from({length:24},(_,i)=>({id:String(i),sourceId:'s'+i,subjectGroup:'g'+Math.floor(i/2),split:i<12?'train':i<18?'calibration':'test',label:i%2,contentHash:i.toString(16).padStart(64,'0'),labelOrigin:'fixture',license:'fixture',kind:'synthetic',criticality:'ordinary',mfa:i%2?'none':'passkey',password:'unique',dependents:0}));
test('calibrated models share identical held-out counts',()=>{const r=compareRiskModels(rows,[],{optimize:true,calibrate:true});for(const m of Object.values(r.calibration)){assert.equal(m.calibrationCount,6);for(const v of Object.values(m.methods)){assert.equal(v.metrics.count,6);assert.equal(v.interval.confidence,.9875);}}assert.equal(r.releaseEligible,false);});
test('calibration labels do not affect raw trained models',()=>{const a=compareRiskModels(rows,[],{calibrate:true});const b=compareRiskModels(rows.map(r=>r.split==='calibration'?{...r,label:1-r.label}:r),[],{calibrate:true});assert.deepEqual(a.metrics,b.metrics);assert.notDeepEqual(a.calibration,b.calibration);});
test('reject single-class calibration',()=>assert.throws(()=>compareRiskModels(rows.map(r=>r.split==='calibration'?{...r,label:0}:r),[],{calibrate:true}),/Both classes/));
