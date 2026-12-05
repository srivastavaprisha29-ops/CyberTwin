import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateLoss,simulateProtection} from './twin-simulation.mjs';
const a=(id,recovery,importance='standard')=>({id,label:'Account '+id,recovery,importance,mfa:'missing',password:'reuse-a'});
const p={schemaVersion:1,accounts:[a('1','3'),a('2','1'),a('3','2','essential'),a('4','','unrated')]};
test('loss traverses cycles once and excludes unrelated accounts',()=>{const x=simulateLoss(p,'1');assert.deepEqual(x.dependentIds,['2','3']);assert.deepEqual(x.essentialIds,['3']);assert.deepEqual(x.unratedIds,[]);});
test('isolated unrated account is not treated as essential',()=>{const x=simulateLoss(p,'4');assert.deepEqual(x.dependentIds,[]);assert.deepEqual(x.unratedIds,['4']);});
test('protecting one account removes only its gap without changing original',()=>{const x=simulateProtection(p,'1','password');assert.equal(x.before.confirmedGaps-x.after.confirmedGaps,1);assert.equal(p.accounts[0].password,'reuse-a');assert.equal(x.profile.accounts[1].password,'reuse-a');});
test('unknown account and unsupported action rejected',()=>{assert.throws(()=>simulateLoss(p,'9'));assert.throws(()=>simulateProtection(p,'1','recovery'));});
