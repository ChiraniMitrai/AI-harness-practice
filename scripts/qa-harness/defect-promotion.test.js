'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { promote } = require('./defect-promotion');
const { isClosedStatus } = require('./lib/config');

const config = {
  pipeline: { minConfirmations: 2 },
  tracker: { closedStatusWords: ['Done', 'Closed', 'Resolved', 'Rejected', 'Duplicate', "Won't Do", "Won't Fix"] },
};

const row = (over = {}) => ({
  test: 'Orders — list › shows rows',
  file: 'tests/orders/list.spec.ts',
  project: 'Chrome - Orders (qa)',
  instance: 'qa',
  verdict: 'product-defect',
  confirmations: 2,
  passedOnAnyRun: false,
  acIds: ['ACME-123-AC1'],
  signature: 'orders-rows-missing',
  diagnosis: 'Rows never render',
  historyCheck: { query: 'project = ACME AND text ~ "orders"', matches: [] },
  regressionOf: null,
  clarification: null,
  ...over,
});
const triage = (...healed) => ({ key: 'ACME-123', healed });
const closedMatch = { key: 'ACME-77', status: 'Done', statusCategory: 'Done', summary: 'Orders rows missing', sameSymptom: true };

test('1. clean product-defect → defect', () => {
  const r = promote({ triage: triage(row()), config });
  assert.equal(r.defects.length, 1);
  assert.equal(r.withheld.length, 0);
  assert.equal(r.defects[0].source, 'triage');
});

test('2. passedOnAnyRun → withheld (flake)', () => {
  const r = promote({ triage: triage(row({ passedOnAnyRun: true })), config });
  assert.equal(r.defects.length, 0);
  assert.match(r.withheld[0].reason, /flake/);
});

test('3. confirmations below min → withheld', () => {
  const r = promote({ triage: triage(row({ confirmations: 1 })), config });
  assert.equal(r.defects.length, 0);
  assert.match(r.withheld[0].reason, /confirmations 1 < 2/);
});

test('4. no historyCheck → withheld', () => {
  const r = promote({ triage: triage(row({ historyCheck: undefined })), config });
  assert.equal(r.defects.length, 0);
  assert.match(r.withheld[0].reason, /history check/);
});

test('5. closed same-symptom match, no regressionOf → withheld', () => {
  const r = promote({ triage: triage(row({ historyCheck: { query: 'q', matches: [closedMatch] } })), config });
  assert.equal(r.defects.length, 0);
  assert.match(r.withheld[0].reason, /ACME-77/);
});

test('6. same with regressionOf → defect', () => {
  const r = promote({ triage: triage(row({ historyCheck: { query: 'q', matches: [closedMatch] }, regressionOf: 'ACME-77' })), config });
  assert.equal(r.defects.length, 1);
  assert.equal(r.defects[0].regressionOf, 'ACME-77');
});

test('7. spec-conflict → clarification', () => {
  const r = promote({ triage: triage(row({ verdict: 'spec-conflict', clarification: 'Is the empty list intended?' })), config });
  assert.equal(r.defects.length, 0);
  assert.equal(r.clarifications.length, 1);
  assert.equal(r.clarifications[0].clarification, 'Is the empty list intended?');
});

test('8. "Dev Done" is open, "Won\'t Fix" is closed', () => {
  const words = config.tracker.closedStatusWords;
  assert.equal(isClosedStatus({ status: 'Dev Done', statusCategory: 'In Progress' }, words), false);
  assert.equal(isClosedStatus({ status: "Won't Fix", statusCategory: 'In Progress' }, words), true);
  // an open same-symptom match does not block promotion (the reporter dedupes it)
  const open = { ...closedMatch, status: 'Dev Done', statusCategory: 'In Progress' };
  assert.equal(promote({ triage: triage(row({ historyCheck: { query: 'q', matches: [open] } })), config }).defects.length, 1);
});

test('explorer findings: reproductions count as confirmations; not every time → flake', () => {
  const finding = (over) => ({
    title: 'Orders total wrong', verdict: 'product-defect', acIds: ['ACME-123-AC2'],
    reproductions: 2, reproducedEveryTime: true, historyCheck: { query: 'q', matches: [] }, ...over,
  });
  const explore = { key: 'ACME-123', instance: 'qa', findings: [finding({}), finding({ reproducedEveryTime: false }), finding({ verdict: 'observation' })] };
  const r = promote({ explore, config });
  assert.equal(r.defects.length, 1);
  assert.equal(r.defects[0].source, 'explore');
  assert.equal(r.withheld.length, 2);
  assert.match(r.withheld[0].reason, /flake/);
  assert.match(r.withheld[1].reason, /observation/);
});
