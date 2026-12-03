import test from 'node:test';
import assert from 'node:assert/strict';
import {simulatePilotPower} from './risk-pilot-power.mjs';
const clusters=Array.from({length:10},(_,i)=>({id:String(i),count:2,sum:-.04}));
const options={sizes:[30],simulations:100,bootstrap:100};
test('constant favorable effect yields full simulated power',()=>{const r=simulatePilotPower(clusters,options);assert.equal(r.results[0].power,1);assert.equal(r.provisionalTestGroups,30);assert.equal(r.releaseEligible,false);});
test('deterministic and order invariant',()=>{assert.deepEqual(simulatePilotPower(clusters,options),simulatePilotPower([...clusters].reverse(),options));});
test('rejects insufficient pilot and duplicate groups',()=>{assert.throws(()=>simulatePilotPower(clusters.slice(1),options),RangeError);assert.throws(()=>simulatePilotPower([...clusters,clusters[0]],options),RangeError);});
