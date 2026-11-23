'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSummary } = require('./run-summary');
const { makeReport } = require('./fixtures/pw');

const R = (tests) => makeReport(tests);
const opts = { repoRoot: '/repo' };

test('fail, fail → confirmations 2, passedOnAnyRun false', () => {
  const s = buildSummary([R([{ title: 'shows rows', status: 'failed' }]), R([{ title: 'shows rows', status: 'failed' }])], opts);
  assert.equal(s.green, false);
  assert.equal(s.failures.length, 1);
  const f = s.failures[0];
  assert.equal(f.confirmations, 2);
  assert.equal(f.passedOnAnyRun, false);
  assert.equal(f.file, 'tests/orders/list.spec.ts');
  assert.equal(f.instance, 'qa');
  assert.equal(f.test, 'Orders — list › shows rows');
  assert.match(f.error, /toBeVisible/);
});

test('fail, pass → passedOnAnyRun true', () => {
  const s = buildSummary([R([{ title: 'shows rows', status: 'failed' }]), R([{ title: 'shows rows', status: 'passed' }])], opts);
  assert.equal(s.failures[0].confirmations, 1);
  assert.equal(s.failures[0].passedOnAnyRun, true);
});

test('all pass → green, empty list', () => {
  const s = buildSummary([R([{ title: 'a', status: 'passed' }, { title: 'b', status: 'passed' }])], opts);
  assert.equal(s.green, true);
  assert.deepEqual(s.failures, []);
});

test('a skipped test is not listed', () => {
  const s = buildSummary([R([{ title: 'a', status: 'skipped' }]), R([{ title: 'a', status: 'skipped' }])], opts);
  assert.equal(s.green, true);
  assert.deepEqual(s.failures, []);
});

test('the same title in two projects counts separately', () => {
  const s = buildSummary(
    [
      R([
        { title: 'shows rows', status: 'failed', project: 'Chrome - Orders (qa)' },
        { title: 'shows rows', status: 'failed', project: 'Chrome - Orders (client-a)' },
      ]),
    ],
    opts,
  );
  assert.equal(s.failures.length, 2);
  assert.deepEqual(s.failures.map((f) => f.instance).sort(), ['client-a', 'qa']);
  assert.ok(s.failures.every((f) => f.confirmations === 1));
});
