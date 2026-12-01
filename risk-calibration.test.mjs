import test from 'node:test';
import assert from 'node:assert/strict';
import {fitPlatt,fitIsotonic,compareCalibration} from './risk-calibration.mjs';
const rows=[{id:'a',score:.1,outcome:0},{id:'b',score:.3,outcome:1},{id:'c',score:.3,outcome:0},{id:'d',score:.9,outcome:1}];
test('calibrators bounded and monotonic',()=>{for(const fit of [fitPlatt,fitIsotonic]){const f=fit(rows);let prev=0;for(let i=0;i<=100;i++){const p=f(i/100);assert.ok(p>=prev&&p<=1);prev=p;}}});
test('isotonic pools tied scores',()=>assert.equal(fitIsotonic(rows)(.3),.5));
test('reject overlapping IDs',()=>assert.throws(()=>compareCalibration(rows,rows),RangeError));
test('held-out comparison produces metrics',()=>{const r=compareCalibration(rows,[{id:'e',score:.2,outcome:0},{id:'f',score:.8,outcome:1}]);for(const m of Object.values(r)){assert.equal(m.count,2);assert.ok(m.brier>=0&&m.brier<=1);}});
test('single class and invalid scores rejected',()=>{for(const fit of [fitPlatt,fitIsotonic]){assert.throws(()=>fit(rows.slice(0,1)),RangeError);assert.throws(()=>fit([{id:'x',score:2,outcome:0}]),RangeError);}});
