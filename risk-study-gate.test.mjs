import test from 'node:test';
import assert from 'node:assert/strict';
import {assessStudyEvidence} from './risk-study-gate.mjs';
const fixture=()=>({audit:{total:100,syntheticCount:0},benchmark:{interval:{groups:30,count:40,delta:-.02,lower:-.03,upper:-.01,iterations:4000,seed:42,confidence:.95,method:'paired cluster percentile bootstrap'}}});
test('statistical improvement never grants release',()=>{const r=assessStudyEvidence(fixture());assert.equal(r.status,'statistical-improvement');assert.equal(r.releaseEligible,false);});
test('synthetic and small samples blocked',()=>{const f=fixture();f.audit.syntheticCount=1;f.benchmark.interval.groups=29;assert.deepEqual(assessStudyEvidence(f).blockers,['synthetic-data','insufficient-test-groups']);});
test('strict margin and protocol settings',()=>{const f=fixture();f.benchmark.interval.upper=-.005;assert.equal(assessStudyEvidence(f).status,'inconclusive');f.benchmark.interval.iterations=2000;assert.equal(assessStudyEvidence(f).status,'insufficient-evidence');});
test('invalid report rejected',()=>{assert.throws(()=>assessStudyEvidence({}),RangeError);});
