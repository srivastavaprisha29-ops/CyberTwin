import test from 'node:test';
import assert from 'node:assert/strict';
import {fitRiskBaselines} from './risk-statistical-baselines.mjs';
import {evaluateFeatureAblation} from './risk-ablation.mjs';
const rows=Array.from({length:12},(_,i)=>({id:String(i),sourceId:'s'+i,subjectGroup:'g'+i,split:i<4?'train':i<8?'calibration':'test',label:i%2,contentHash:i.toString(16).padStart(64,'0'),labelOrigin:'fixture',license:'fixture',kind:'synthetic',criticality:'ordinary',mfa:i%2?'none':'passkey',password:'unique',dependents:0}));
test('omitted MFA has no effect on predictions',()=>{const m=fitRiskBaselines(rows.slice(0,4),{omit:['mfa']});assert.equal(m.predictLogistic(rows[0]),m.predictLogistic({...rows[0],mfa:'none'}));assert.throws(()=>fitRiskBaselines(rows.slice(0,4),{omit:['invalid']}));});
test('ablation measures calibration only and detects fixture MFA signal',()=>{const r=evaluateFeatureAblation(rows,[]);assert.equal(r.full.count,4);assert.ok(r.ablations.mfa.brierIncrease>0);assert.equal(r.ablations.password.brierIncrease,0);const changed=rows.map(x=>x.split==='test'?{...x,label:1-x.label}:x);assert.deepEqual(evaluateFeatureAblation(changed,[]).ablations,r.ablations);});
test('reject cross-group graph edges',()=>assert.throws(()=>evaluateFeatureAblation(rows,[{from:'0',to:'1'}]),/Cross-group/));
