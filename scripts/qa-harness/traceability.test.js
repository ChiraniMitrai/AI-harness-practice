'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildMatrix, parseStory, acDiff } = require('./traceability');

const story = (conds) =>
  `# ACME-123 — Orders list\n**Instances:** all\n**Roles:** admin\n**Source updated:** 2026-01-10T09:00:00Z\n\n## 4. Testable conditions\n\n` +
  conds.map(([id, title, crit]) => `### ${id} — ${title}\n**Criterion:** ${crit}\n**Priority:** must\n`).join('\n');

const plan = `**Feature folder:** orders
**Playwright project:** Chrome - Orders (qa)
**Roles:** admin

## Scenarios

### S1. List shows rows
**Covers:** ACME-123-AC1
**Spec:** \`tests/orders/list.spec.ts\`

### S2. List paginates
**Covers:** ACME-123-AC1, ACME-123-P1
**Spec:** \`tests/orders/paging.spec.ts\`

## Suggested coverage (outside the ACs)

### X1. Double submit
**Risk:** duplicate orders
**Spec:** \`tests/orders/double-submit.spec.ts\`

## Manual only

### M1 — Export arrives by email
**Covers:** ACME-123-AC2
**Why manual:** a real email leaves the system
`;

function write(root, rel, content) {
  const f = path.join(root, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof content === 'string' ? content : JSON.stringify(content));
}

function fixture() {
  const runs = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-'));
  write(runs, 'ACME-123/01-requirements/story.md', story([
    ['ACME-123-AC1', 'Rows shown', 'The list shows one row per order'],
    ['ACME-123-AC2', 'Export by email', 'Export sends an email'],
    ['ACME-123-P1', 'Orders exist', 'At least 30 orders exist'],
  ]));
  write(runs, 'ACME-123/02-plan/plan.md', plan);
  write(runs, 'ACME-123/03-explore/explore.json', {
    conditions: [
      { id: 'ACME-123-AC1', result: 'pass' },
      { id: 'ACME-123-AC2', result: 'not-tested' },
    ],
  });
  write(runs, 'ACME-123/04-generate/generated.json', {
    specs: [
      { file: 'tests/orders/list.spec.ts', covers: ['ACME-123-AC1'] },
      { file: 'tests/orders/paging.spec.ts', covers: ['ACME-123-AC1', 'ACME-123-P1'] },
    ],
  });
  write(runs, 'ACME-123/05-run/summary.json', { green: false, failures: [{ test: 'Orders — paging › pages', file: 'tests/orders/paging.spec.ts' }] });
  write(runs, 'ACME-123/07-defects/defects.json', { defects: [{ test: 'Orders — paging › pages', acIds: ['ACME-123-P1'] }] });
  write(runs, 'ACME-123/08-report/filed.json', { filed: [{ test: 'Orders — paging › pages', issueKey: 'ACME-900' }] });
  return runs;
}

test('a condition covered by two specs lists both', () => {
  const m = buildMatrix({ runsDir: fixture(), keys: ['ACME-123'] });
  const ac1 = m.rows.find((r) => r.id === 'ACME-123-AC1');
  assert.deepEqual(ac1.specs, ['tests/orders/list.spec.ts', 'tests/orders/paging.spec.ts']);
  assert.deepEqual(ac1.scenarios, ['S1', 'S2']);
  assert.equal(ac1.byHand, 'pass');
  assert.equal(ac1.automated, 'failed'); // one of its specs failed
  const p1 = m.rows.find((r) => r.id === 'ACME-123-P1');
  assert.deepEqual(p1.bugs, ['ACME-900']);
});

test('a manual-only condition shows its M check', () => {
  const m = buildMatrix({ runsDir: fixture(), keys: ['ACME-123'] });
  const ac2 = m.rows.find((r) => r.id === 'ACME-123-AC2');
  assert.deepEqual(ac2.manual, ['M1']);
  assert.deepEqual(ac2.specs, []);
  assert.match(m.markdown, /M1/);
});

test('a key with no run is listed', () => {
  const m = buildMatrix({ runsDir: fixture(), keys: ['ACME-123', 'ACME-124'] });
  assert.deepEqual(m.missing, ['ACME-124']);
  assert.match(m.markdown, /No run for.*ACME-124/);
});

test('ac-diff detects add, remove and text change', () => {
  const before = parseStory(story([
    ['ACME-123-AC1', 'Rows shown', 'The list shows one row per order'],
    ['ACME-123-AC2', 'Export by email', 'Export sends an email'],
  ]));
  const after = parseStory(story([
    ['ACME-123-AC1', 'Rows shown', 'The list shows one row per order, newest first'],
    ['ACME-123-AC3', 'Search', 'The list can be searched'],
  ]));
  assert.deepEqual(acDiff(before, after), { added: ['ACME-123-AC3'], removed: ['ACME-123-AC2'], changed: ['ACME-123-AC1'] });
});

test('ac-diff against the newest archived run appears in the matrix', () => {
  const runs = fixture();
  write(runs, '_runs/ACME-123/20260101-090000/01-requirements/story.md', story([['ACME-123-AC1', 'Rows shown', 'Old wording']]));
  const m = buildMatrix({ runsDir: runs, keys: ['ACME-123'] });
  assert.deepEqual(m.acDiffs['ACME-123'].changed, ['ACME-123-AC1']);
  assert.deepEqual(m.acDiffs['ACME-123'].added.sort(), ['ACME-123-AC2', 'ACME-123-P1']);
});
