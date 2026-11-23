'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseArgs, planRun } = require('./runner');

// Fictional config (never real values).
const cfg = {
  instances: [
    { name: 'qa', baseUrlEnv: 'QA_URL', writable: true, cloneOf: null, roles: ['admin'] },
    { name: 'client-a', baseUrlEnv: 'CLIENT_A_URL', writable: false, cloneOf: null, roles: ['admin'] },
  ],
  features: [
    { folder: 'orders', instances: ['all'], changesData: false },
    { folder: 'order-import', instances: ['qa'], changesData: true },
    { folder: 'refunds', instances: ['all'], changesData: true },
  ],
};

test('qa:orders → the right project names', () => {
  const p = planRun(cfg, parseArgs(['qa:orders']));
  assert.equal(p.instance, 'qa');
  assert.deepEqual(p.projects, ['Chrome - Orders (qa)']);
  assert.equal(p.repeat, 1);
  assert.equal(p.headed, false);
});

test('all → every feature allowed on the instance; data-changing ones skipped on read-only', () => {
  assert.deepEqual(planRun(cfg, parseArgs(['qa:all'])).projects, [
    'Chrome - Orders (qa)',
    'Chrome - Order Import (qa)',
    'Chrome - Refunds (qa)',
  ]);
  const ro = planRun(cfg, parseArgs(['client-a:all']));
  assert.deepEqual(ro.projects, ['Chrome - Orders (client-a)']);
  assert.match(ro.notes.join('\n'), /refunds/);
});

test('unknown instance / suite → clear error', () => {
  assert.throws(() => planRun(cfg, parseArgs(['staging:orders'])), /Unknown instance "staging".*qa, client-a/);
  assert.throws(() => planRun(cfg, parseArgs(['qa:payments'])), /Unknown suite "payments".*orders/);
  assert.throws(() => parseArgs([]), /Usage/);
});

test('data-changing suite on a read-only instance → refused', () => {
  assert.throws(() => planRun(cfg, parseArgs(['client-a:refunds'])), /changes data.*read-only/);
  assert.throws(() => planRun(cfg, parseArgs(['client-a:order-import'])), /not available on "client-a"/);
});

test('repeat:3 → three runs planned; headed and pass-through args kept', () => {
  const p = planRun(cfg, parseArgs(['qa:orders:headed', 'repeat:3', '--', '--grep', '@ACME-123']));
  assert.equal(p.repeat, 3);
  assert.equal(p.headed, true);
  assert.deepEqual(p.extra, ['--grep', '@ACME-123']);
  assert.equal(p.runs.length, 3);
  assert.ok(p.runs.every((r) => r.args.includes('--headed') && r.args.includes('@ACME-123')));
});
