import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBaseline } from './risk-baseline.mjs';
import { scenarios } from './risk-scenarios.mjs';
test('all eight demo states covered once',()=>{assert.equal(scenarios.length,8);assert.equal(new Set(scenarios.map(s=>[...s.resolved].sort().join(','))).size,8);});
test('fixed illustrative threshold exposes missed reuse case',()=>{const r=evaluateBaseline();assert.deepEqual([r.tp,r.tn,r.fp,r.fn],[5,2,0,1]);assert.equal(r.accuracy,7/8);assert.equal(r.recall,5/6);});
test('reject invalid threshold',()=>assert.throws(()=>evaluateBaseline(NaN),RangeError));
