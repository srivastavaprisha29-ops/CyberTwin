import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateCalibrationEvidence} from './calibration-acceptance.mjs';
const cal=[{id:'a',group:'a',score:.2,outcome:0},{id:'b',group:'b',score:.8,outcome:1}];
const held=[{id:'c',group:'c',score:.2,outcome:0},{id:'d',group:'d',score:.8,outcome:1}];
test('small sample cannot pass evidence gate',()=>{const r=evaluateCalibrationEvidence(cal,held);for(const x of Object.values(r.results)){assert.equal(x.status,'insufficient-groups');assert.equal(x.interval.confidence,.975);}});
test('reject group leakage even with distinct IDs',()=>assert.throws(()=>evaluateCalibrationEvidence(cal,[{...held[0],group:'a'},held[1]]),RangeError));
test('prespecified threshold and multiplicity policy',()=>{const r=evaluateCalibrationEvidence(cal,held,{minGroups:2,minImprovement:0});assert.equal(r.policy.comparisons,2);assert.equal(r.results.isotonic.status,'supported-improvement');});
test('invalid acceptance policy rejected',()=>assert.throws(()=>evaluateCalibrationEvidence(cal,held,{minGroups:1}),RangeError));
