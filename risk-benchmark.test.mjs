import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRisk } from './risk-benchmark.mjs';
test('perfect predictions',()=>{const r=evaluateRisk([{probability:1,outcome:1},{probability:0,outcome:0}]); assert.equal(r.macroF1,1);assert.equal(r.brier,0);assert.equal(r.ece,0);});
test('mixed predictions',()=>{const r=evaluateRisk([{probability:.75,outcome:1},{probability:.75,outcome:0},{probability:.25,outcome:1},{probability:.25,outcome:0}],{bins:2});assert.equal(r.macroF1,.5);assert.equal(r.brier,.3125);assert.equal(r.ece,.25);assert.equal(r.falsePositiveRate,.5);});
test('undefined metrics and boundary',()=>{const r=evaluateRisk([{probability:.5,outcome:1}]);assert.equal(r.tp,1);assert.equal(r.falsePositiveRate,null);assert.equal(r.macroF1,null);});
test('reject invalid inputs',()=>{for(const rows of [[],[{probability:NaN,outcome:1}],[{probability:2,outcome:0}],[{probability:.5,outcome:true}]]) assert.throws(()=>evaluateRisk(rows),RangeError);assert.throws(()=>evaluateRisk([{probability:0,outcome:0}],{bins:0}),RangeError);});
