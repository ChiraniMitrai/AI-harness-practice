'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CleanupRegistry, sweep, newRunPrefix } = require('./lib/data-cleanup');

test('create → test fails → record still deleted', async () => {
  const store = new Set();
  const reg = new CleanupRegistry('qaA');
  const remove = async (id) => store.delete(id);
  try {
    const name = reg.name('Order');
    store.add(name);
    reg.track('order', name, () => remove(name));
    throw new Error('assertion failed mid-test');
  } catch {
    // the fixture always runs cleanup in teardown, whatever the test did
  } finally {
    const r = await reg.cleanup();
    assert.deepEqual(r.failed, []);
    assert.equal(r.deleted.length, 1);
  }
  assert.equal(store.size, 0);
});

test('two parallel runs do not delete each other\'s records', async () => {
  const a = new CleanupRegistry(newRunPrefix(new Date('2026-01-15T10:00:00Z'), () => 0.1));
  const b = new CleanupRegistry(newRunPrefix(new Date('2026-01-15T10:00:00Z'), () => 0.9));
  assert.notEqual(a.prefix, b.prefix);
  const records = [a.name('Order 1'), b.name('Order 2')];
  const deleted = [];
  await sweep(records, a.prefix, async (n) => deleted.push(n));
  assert.deepEqual(deleted, [records[0]]);
});

test('a record without the prefix is never deleted', async () => {
  const deleted = [];
  const out = await sweep(['Orders shared fixture', 'qaX-', 'xqaA-Order'], 'qaA', async (n) => deleted.push(n));
  assert.deepEqual(deleted, []);
  assert.deepEqual(out, []);
  assert.equal(new CleanupRegistry('qaA').owns('Order qaA-1'), false);
});

test('one failing delete does not stop the others; failures are reported', async () => {
  const reg = new CleanupRegistry('qaA');
  const done = [];
  reg.track('order', 'qaA-1', async () => done.push(1));
  reg.track('order', 'qaA-2', async () => {
    throw new Error('409 conflict');
  });
  reg.track('order', 'qaA-3', async () => done.push(3));
  const r = await reg.cleanup();
  assert.deepEqual(done, [3, 1]); // reverse creation order
  assert.equal(r.failed.length, 1);
  assert.match(r.failed[0].error, /409/);
});
