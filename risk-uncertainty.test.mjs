import test from 'node:test';
import assert from 'node:assert/strict';
import {pairedBrierInterval} from './risk-uncertainty.mjs';
const rows=[{id:'a',group:'x',outcome:1,baseline:0,candidate:1},{id:'b',group:'y',outcome:0,baseline:1,candidate:0}];
test('perfect candidate improves every paired loss',()=>{const r=pairedBrierInterval(rows);assert.equal(r.delta,-1);assert.equal(r.lower,-1);assert.equal(r.upper,-1);});
test('identical predictions give zero difference',()=>{const r=pairedBrierInterval(rows.map(x=>({...x,candidate:x.baseline})));assert.equal(r.lower,0);assert.equal(r.upper,0);});
test('seeded reproducibility',()=>{const x=[...rows,{id:'c',group:'z',outcome:1,baseline:1,candidate:0}];assert.deepEqual(pairedBrierInterval(x),pairedBrierInterval([...x].reverse()));});
test('reject invalid and nonindependent input',()=>{assert.throws(()=>pairedBrierInterval([rows[0]]),RangeError);assert.throws(()=>pairedBrierInterval([rows[0],rows[0]]),RangeError);assert.throws(()=>pairedBrierInterval(rows,{iterations:0}),RangeError);});
