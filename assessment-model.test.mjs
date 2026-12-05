import assert from 'node:assert/strict';
import test from 'node:test';
import { buildActionPlan, describeAction, formatActionPlan } from './assessment-model.mjs';

const account = (id, label, states) => ({
  id, label, recovery: '', mfa: 'enabled', password: 'enabled', ...states
});

test('confirmed gaps precede unknown protections and recovery links break ties', () => {
  const accounts = [
    account('forum', 'Old forum', { recovery: 'email', password: 'missing' }),
    account('notes', 'Cloud notes', { recovery: 'email', mfa: 'unknown' }),
    account('email', 'Primary email', { mfa: 'missing', password: 'unknown' })
  ];
  const actions = buildActionPlan(accounts);
  assert.deepEqual(actions.map(({ label, state }) => [label, state]), [
    ['Primary email', 'missing'], ['Old forum', 'missing'],
    ['Primary email', 'unknown'], ['Cloud notes', 'unknown']
  ]);
  assert.match(describeAction(actions[0]), /recovery account for 2 accounts/);
  assert.match(formatActionPlan(accounts, actions), /Old forum uses Primary email for recovery/);
});

test('reciprocal recovery links count once and enabled protections produce no action', () => {
  const accounts = [
    account('a', 'Account A', { recovery: 'b', mfa: 'unknown' }),
    account('b', 'Account B', { recovery: 'a' })
  ];
  const actions = buildActionPlan(accounts);
  assert.equal(actions.length, 1);
  assert.match(describeAction(actions[0]), /recovery account for 1 account\./);
  assert.deepEqual(buildActionPlan([accounts[1]]), []);
});

test('transitive essential dependency prioritizes upstream remediation', () => {
  const accounts = [
    account('root','Root',{mfa:'missing'}),
    account('middle','Middle',{recovery:'root'}),
    account('bank','Bank',{recovery:'middle',importance:'essential',mfa:'missing'})
  ];
  const actions = buildActionPlan(accounts);
  assert.equal(actions[0].label,'Root');
  assert.equal(actions[0].dependents,2);
  assert.deepEqual(actions[0].essentialDependents,['Bank']);
});
test('cycles do not double count and password reuse partners survive graph integration', () => {
  const accounts = [
    account('a','A',{recovery:'b',password:'reuse-a'}),
    account('b','B',{recovery:'a',password:'reuse-a',importance:'essential'})
  ];
  const actions = buildActionPlan(accounts);
  const a = actions.find(x=>x.label==='A');
  assert.equal(a.dependents,1);
  assert.equal(a.inRecoveryCycle,true);
  assert.deepEqual(a.reusePartners,['B']);
});
