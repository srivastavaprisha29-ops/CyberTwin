import test from 'node:test';
import assert from 'node:assert/strict';
import {accountScenarios as rows} from './risk-scenarios-v2.mjs';
test('unique IDs and feature vectors',()=>{assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);assert.equal(new Set(rows.map(r=>JSON.stringify([r.criticality,r.mfa,r.password,r.dependents]))).size,rows.length);});
test('valid schema and explicit rationale',()=>{for(const r of rows){assert.ok(['development','challenge'].includes(r.split));assert.ok(['essential','ordinary'].includes(r.criticality));assert.ok(['none','sms','totp','passkey','unknown'].includes(r.mfa));assert.ok(['unique','reused','unknown'].includes(r.password));assert.ok(Number.isInteger(r.dependents)&&r.dependents>=0);assert.ok(['urgent','routine','review'].includes(r.urgency));assert.ok(r.reason.length>0);}});
test('both splits contain all labels',()=>{for(const split of ['development','challenge']){const subset=rows.filter(r=>r.split===split);assert.equal(subset.length,12);assert.equal(new Set(subset.map(r=>r.urgency)).size,3);}});
