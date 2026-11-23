'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { findLinkedTests, retestVerdict } = require('./retest');

function write(root, rel, content) {
  const f = path.join(root, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof content === 'string' ? content : JSON.stringify(content));
}

function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'retest-'));
  // filing in an archived run
  write(root, '.qa-runs/_runs/ACME-123/20260101-090000/08-report/filed.json', { filed: [{ test: 'Orders — list › shows rows', issueKey: 'ACME-456' }] });
  write(root, '.qa-runs/_runs/ACME-123/20260101-090000/07-defects/defects.json', {
    defects: [{ test: 'Orders — list › shows rows', file: 'tests/orders/list.spec.ts', project: 'Chrome - Orders (qa)' }],
  });
  // a spec tagged with another bug, one still fixme'd for it
  write(root, 'tests/orders/export.spec.ts', "test('exports csv', { tag: ['@ACME-789'] }, async () => {});\n");
  write(root, 'tests/orders/totals.spec.ts', "test('totals', { tag: ['@ACME-790'] }, async () => {\n  test.fixme(true, 'ACME-790: total is wrong');\n});\n");
  return root;
}

test('linking from a filing (archived runs included)', () => {
  const root = repo();
  const linked = findLinkedTests({ runsDir: path.join(root, '.qa-runs'), testsDir: path.join(root, 'tests'), bugKey: 'ACME-456', repoRoot: root });
  assert.deepEqual(linked, [{ test: 'Orders — list › shows rows', file: 'tests/orders/list.spec.ts', project: 'Chrome - Orders (qa)', source: 'filing', fixme: false }]);
});

test('linking from a tag', () => {
  const root = repo();
  const linked = findLinkedTests({ runsDir: path.join(root, '.qa-runs'), testsDir: path.join(root, 'tests'), bugKey: 'ACME-789', repoRoot: root });
  assert.equal(linked.length, 1);
  assert.equal(linked[0].file, 'tests/orders/export.spec.ts');
  assert.equal(linked[0].source, 'tag');
});

test('fixme → inconclusive; otherwise pass/fail from the run summary', () => {
  const root = repo();
  const opts = { runsDir: path.join(root, '.qa-runs'), testsDir: path.join(root, 'tests'), repoRoot: root };
  const fixme = findLinkedTests({ ...opts, bugKey: 'ACME-790' });
  assert.equal(fixme[0].fixme, true);
  assert.equal(retestVerdict(fixme, { green: true, failures: [] }), 'inconclusive');

  const tagged = findLinkedTests({ ...opts, bugKey: 'ACME-789' });
  assert.equal(retestVerdict(tagged, { green: true, failures: [] }), 'pass');
  assert.equal(retestVerdict(tagged, { green: false, failures: [{ file: 'tests/orders/export.spec.ts' }] }), 'fail');
  assert.equal(retestVerdict([], { green: true, failures: [] }), 'no-tests');
});
