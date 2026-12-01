import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateRobustness} from './risk-robustness.mjs';
const rows=(split,mfa)=>Array.from({length:4},(_,i)=>({id:split+i,subjectGroup:split+'g'+i,sourceId:split+'s'+i,split,label:i%2,criticality:'ordinary',mfa,password:'unique',dependents:0,probability:i%2?.8:.2}));
test('disjoint MFA distributions have total variation one',()=>{const r=evaluateRobustness(rows('train','none'),rows('test','passkey'),{minCount:2,minGroups:2});assert.equal(r.dimensions.mfa.totalVariation,1);assert.equal(r.dimensions.mfa.slices.find(s=>s.value==='none').metrics,null);assert.equal(r.dimensions.mfa.slices.find(s=>s.value==='passkey').status,'descriptive');});
test('shared sources reduce effective group support',()=>{const r=evaluateRobustness(rows('train','none'),rows('test','none').map(x=>({...x,sourceId:'shared'})),{minCount:2,minGroups:2});assert.equal(r.dimensions.mfa.slices[0].groups,1);assert.equal(r.dimensions.mfa.slices[0].status,'insufficient-support');});
test('reject cross-split leakage and invalid predictions',()=>{const a=rows('train','none'),b=rows('test','none');assert.throws(()=>evaluateRobustness(a,[{...b[0],sourceId:a[0].sourceId},...b.slice(1)]));assert.throws(()=>evaluateRobustness(a,[{...b[0],probability:2},...b.slice(1)]));});
