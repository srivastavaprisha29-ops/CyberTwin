import test from 'node:test';
import assert from 'node:assert/strict';
import {assessAccount} from './context-risk.mjs';
import {accountScenarios} from './risk-scenarios-v2.mjs';
for(const split of ['development','challenge']) test(split+' policy fixtures',()=>{for(const row of accountScenarios.filter(r=>r.split===split)) assert.equal(assessAccount(row).urgency,row.urgency,row.id);});
const base={criticality:'ordinary',mfa:'none',password:'unique',dependents:0};
test('recovery dependency escalates confirmed gap',()=>{assert.equal(assessAccount(base).urgency,'routine');assert.equal(assessAccount({...base,dependents:1}).urgency,'urgent');});
test('unknown evidence remains visible alongside urgent action',()=>{const r=assessAccount({...base,criticality:'essential',password:'unknown'});assert.equal(r.urgency,'urgent');assert.ok(r.actions.some(a=>a.priority==='review'));});
test('invalid evidence rejected',()=>assert.throws(()=>assessAccount({...base,dependents:-1}),RangeError));
