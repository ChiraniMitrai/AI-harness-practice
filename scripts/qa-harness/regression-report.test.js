'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildModel, renderHtml } = require('./regression-report');
const { makeReport } = require('./fixtures/pw');

const meta = { product: 'Acme Portal', instance: 'qa', date: '2026-01-15', command: 'npm test -- qa:all repeat:2' };
const opts = { repoRoot: '/repo' };

test('a fixture result set renders every template field', () => {
  const reports = [
    makeReport([
      { title: 'shows rows', status: 'passed' },
      { title: 'filters by status', status: 'failed' },
      { title: 'exports csv', status: 'skipped' },
      { title: 'lists invoices', status: 'passed', project: 'Chrome - Invoices (qa)', file: 'tests/invoices/list.spec.ts' },
    ]),
  ];
  const model = buildModel(reports, meta, opts);
  const html = renderHtml(model);
  for (const s of ['Acme Portal', 'qa', '2026-01-15', 'npm test -- qa:all repeat:2', 'orders', 'invoices', 'filters by status', 'toBeVisible']) {
    assert.ok(html.includes(s), `missing "${s}"`);
  }
  assert.deepEqual(model.totals, { total: 4, passed: 2, failed: 1, flaky: 0, skipped: 1 });
  assert.deepEqual(model.features.find((f) => f.feature === 'orders'), { feature: 'orders', total: 3, passed: 1, failed: 1, flaky: 0, skipped: 1 });
  assert.ok(!html.includes('All tests passed'));
});

test('zero failures renders the "all passed" variant', () => {
  const html = renderHtml(buildModel([makeReport([{ title: 'shows rows', status: 'passed' }])], meta, opts));
  assert.ok(html.includes('All tests passed'));
  assert.ok(!html.includes('<h2>Failures</h2>'));
});

test('skipped and flaky are counted separately (flaky across repeats or within a run)', () => {
  const run1 = makeReport([
    { title: 'a', status: 'failed' },
    { title: 'b', status: 'skipped' },
    { title: 'c', status: 'flaky' },
  ]);
  const run2 = makeReport([
    { title: 'a', status: 'passed' },
    { title: 'b', status: 'skipped' },
    { title: 'c', status: 'passed' },
  ]);
  const m = buildModel([run1, run2], meta, opts);
  assert.deepEqual(m.totals, { total: 3, passed: 0, failed: 0, flaky: 2, skipped: 1 });
});

test('HTML-escapes test titles and errors', () => {
  const r = makeReport([{ title: '<script>x</script>', status: 'failed' }]);
  const html = renderHtml(buildModel([r], meta, opts));
  assert.ok(!html.includes('<script>x</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});
