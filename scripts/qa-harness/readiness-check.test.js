'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { decide, untaggedSpecs } = require('./readiness-check');

const green = { green: true, failures: [] };
const base = { key: 'ACME-123', repeats: [{ instance: 'qa', summary: green }], untagged: [], codeReview: 'done', sharedSuites: [] };

test('all green + tagged + reviewed → ready', () => {
  assert.deepEqual(decide(base), { verdict: 'ready', reasons: [] });
});

test('one flaky repeat → not-ready "unstable"', () => {
  const flaky = { green: false, failures: [{ test: 'Orders — list › shows rows', confirmations: 1, passedOnAnyRun: true }] };
  const r = decide({ ...base, repeats: [{ instance: 'qa', summary: flaky }] });
  assert.equal(r.verdict, 'not-ready');
  assert.match(r.reasons[0], /unstable/);
});

test('review pending → not-ready', () => {
  const r = decide({ ...base, codeReview: 'pending' });
  assert.equal(r.verdict, 'not-ready');
  assert.match(r.reasons[0], /code review pending/);
});

test('shared suite red → not-ready naming it', () => {
  const r = decide({ ...base, sharedSuites: [{ name: 'orders', summary: { green: false, failures: [{ test: 'x' }] } }] });
  assert.equal(r.verdict, 'not-ready');
  assert.match(r.reasons[0], /shared suite "orders"/);
});

test('an untagged spec → not-ready', () => {
  const r = decide({ ...base, untagged: ['tests/orders/list.spec.ts'] });
  assert.equal(r.verdict, 'not-ready');
  assert.match(r.reasons[0], /@ACME-123/);
});

test('untaggedSpecs finds specs without the key tag', () => {
  const files = { 'a.spec.ts': "test('x', { tag: ['@ACME-123', '@must'] }, …)", 'b.spec.ts': "test('y', { tag: ['@must'] }, …)" };
  assert.deepEqual(untaggedSpecs('ACME-123', Object.keys(files), (f) => files[f]), ['b.spec.ts']);
});
