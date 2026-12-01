import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRiskModels} from './risk-comparative.mjs';
const rows=Array.from({length:12},(_,i)=>({id:String(i),sourceId:'s'+i,subjectGroup:'g'+Math.floor(i/2),split:i<4?'train':i<8?'calibration':'test',label:i%2,contentHash:i.toString(16).padStart(64,'0'),labelOrigin:'fixture',license:'fixture',kind:'synthetic',criticality:i%2?'essential':'ordinary',mfa:i%2?'none':'passkey',password:'unique'}));
test('matched test coverage and equal models without edges',()=>{const r=compareRiskModels(rows,[]);assert.equal(r.metrics.directLogistic.count,4);assert.equal(r.interval.delta,0);assert.equal(r.releaseEligible,false);});
test('reject cross-group and cross-split edges',()=>{for(const to of ['2','4'])assert.throws(()=>compareRiskModels(rows,[{from:'0',to}]),/crosses/);});
