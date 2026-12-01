import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRiskModels} from './risk-comparative.mjs';
const rows=Array.from({length:24},(_,i)=>({id:String(i),sourceId:'s'+i,subjectGroup:'g'+Math.floor(i/2),split:i<12?'train':i<18?'calibration':'test',label:i%2,contentHash:i.toString(16).padStart(64,'0'),labelOrigin:'fixture',license:'fixture',kind:'synthetic',criticality:'ordinary',mfa:i%2?'none':'passkey',password:'unique',dependents:0}));
test('integrated pipeline retains identical held-out counts and blocks release',()=>{const r=compareRiskModels(rows,[],{optimize:true,calibrate:true,robustness:true});for(const k of ['directLogistic','transitiveLogistic']){assert.deepEqual(r.robustness[k].overall,r.metrics[k]);assert.equal(r.calibration[k].methods.platt.metrics.count,6);assert.equal(r.robustness[k].dimensions.mfa.totalVariation,0);}assert.equal(r.releaseEligible,false);});
