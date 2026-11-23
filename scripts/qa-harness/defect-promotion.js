'use strict';
// Module defect-promotion: triage.json + explore.json → defects.json (the promotion policy in qa-defects).
// Usage: node scripts/qa-harness/defect-promotion.js <runDir>   (reads 06-triage/triage.json and
//        03-explore/explore.json when present; writes 07-defects/defects.json)
const fs = require('node:fs');
const path = require('node:path');
const { loadConfig, isClosedStatus } = require('./lib/config');

function judge(item, confirmations, passedOnAnyRun, cfg) {
  const min = cfg.pipeline.minConfirmations;
  const closedWords = cfg.tracker.closedStatusWords;
  if (item.verdict === 'spec-conflict') {
    return item.clarification ? { kind: 'clarification' } : { kind: 'withheld', reason: 'spec-conflict without a clarification' };
  }
  if (item.verdict !== 'product-defect') return { kind: 'withheld', reason: `verdict ${item.verdict}` };
  if (passedOnAnyRun) return { kind: 'withheld', reason: 'flake: passed on a re-run' };
  if (!(confirmations >= min)) return { kind: 'withheld', reason: `confirmations ${confirmations} < ${min}` };
  if (!item.historyCheck) return { kind: 'withheld', reason: 'no history check recorded' };
  const closed = (item.historyCheck.matches || []).filter((m) => m.sameSymptom && isClosedStatus(m, closedWords));
  const unexplained = closed.filter((m) => m.key !== item.regressionOf);
  if (unexplained.length) {
    return {
      kind: 'withheld',
      reason: `closed same-symptom match ${unexplained.map((m) => `${m.key} (${m.status})`).join(', ')} and no regressionOf: needs a clarification or a regression decision`,
    };
  }
  return { kind: 'defect' };
}

/**
 * @param {{ triage?: object, explore?: object, config: object }} input
 * @returns {{ key: string|null, defects: object[], clarifications: object[], withheld: { item: object, reason: string }[] }}
 */
function promote({ triage, explore, config }) {
  const out = { key: (triage && triage.key) || (explore && explore.key) || null, defects: [], clarifications: [], withheld: [] };
  const place = (item, source, verdict) => {
    const tagged = { ...item, source };
    if (verdict.kind === 'defect') out.defects.push(tagged);
    else if (verdict.kind === 'clarification') out.clarifications.push(tagged);
    else out.withheld.push({ item: tagged, reason: verdict.reason });
  };
  for (const f of (explore && explore.findings) || []) {
    const flaky = f.reproducedEveryTime === false;
    const v = flaky && f.verdict === 'product-defect'
      ? { kind: 'withheld', reason: 'flake: did not reproduce every time' }
      : judge(f, f.reproductions || 0, false, config);
    place({ ...f, instance: f.instance || (explore && explore.instance) }, 'explore', v);
  }
  for (const row of (triage && triage.healed) || []) {
    place(row, 'triage', judge(row, row.confirmations || 0, !!row.passedOnAnyRun, config));
  }
  return out;
}

function readIf(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : undefined;
}

function main(argv) {
  const runDir = argv[0];
  if (!runDir) throw new Error('Usage: defect-promotion.js <.qa-runs/<KEY> folder>');
  const result = promote({
    triage: readIf(path.join(runDir, '06-triage', 'triage.json')),
    explore: readIf(path.join(runDir, '03-explore', 'explore.json')),
    config: loadConfig(),
  });
  const out = path.join(runDir, '07-defects', 'defects.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
  console.log(`${result.defects.length} defect(s), ${result.clarifications.length} clarification(s), ${result.withheld.length} withheld → ${out}`);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
}

module.exports = { promote };
