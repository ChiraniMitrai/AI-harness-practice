'use strict';
// Module run-summary: Playwright JSON report(s) of a first run + re-runs → summary.json.
// Usage: node scripts/qa-harness/run-summary.js --out <summary.json> <report1.json> [report2.json ...]
const fs = require('node:fs');
const path = require('node:path');
const { flattenReport, readReport } = require('./lib/pw-report');
const { repoRoot: defaultRoot } = require('./lib/config');

function buildSummary(reports, { repoRoot = defaultRoot } = {}) {
  const byKey = new Map();
  for (const report of reports) {
    for (const row of flattenReport(report, repoRoot)) {
      if (!byKey.has(row.key)) byKey.set(row.key, { first: row, failedRuns: 0, passedRuns: 0, lastError: null, evidence: { screenshots: [], traces: [] } });
      const agg = byKey.get(row.key);
      if (row.status === 'failed' || row.status === 'flaky') {
        agg.failedRuns += 1;
        agg.lastError = row.error || agg.lastError;
        agg.evidence.screenshots.push(...row.evidence.screenshots);
        agg.evidence.traces.push(...row.evidence.traces);
      }
      if (row.status === 'passed' || row.status === 'flaky') agg.passedRuns += 1;
    }
  }
  const failures = [...byKey.values()]
    .filter((a) => a.failedRuns > 0)
    .map((a) => ({
      test: a.first.title,
      file: a.first.file,
      line: a.first.line,
      project: a.first.project,
      instance: a.first.instance,
      error: a.lastError,
      confirmations: a.failedRuns,
      passedOnAnyRun: a.passedRuns > 0,
      evidence: a.evidence,
    }));
  return { runs: reports.length, tests: byKey.size, green: failures.length === 0, failures };
}

function main(argv) {
  const outIdx = argv.indexOf('--out');
  if (outIdx === -1 || !argv[outIdx + 1]) throw new Error('Usage: run-summary.js --out <summary.json> <report.json>...');
  const out = argv[outIdx + 1];
  const files = argv.filter((_, i) => i !== outIdx && i !== outIdx + 1);
  if (!files.length) throw new Error('No Playwright JSON reports given');
  const summary = buildSummary(files.map(readReport));
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(summary, null, 2) + '\n');
  console.log(`${summary.green ? 'green' : `${summary.failures.length} failing`} — ${summary.tests} tests over ${summary.runs} run(s) → ${out}`);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
}

module.exports = { buildSummary };
