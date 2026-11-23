'use strict';
// Module regression-report: stakeholder HTML summary of a regression run (data fields only, no commentary).
// Usage: node scripts/qa-harness/regression-report.js <out/runs/<stamp>-<instance> folder>
// Output: <paths.output>/reports/<date>-<instance>.html
const fs = require('node:fs');
const path = require('node:path');
const { flattenReport } = require('./lib/pw-report');
const { loadConfig, repoRoot: defaultRoot } = require('./lib/config');

/** One status per unique test across all runs: all passed → passed, all failed → failed, mixed → flaky. */
function combine(statuses) {
  const ran = statuses.filter((s) => s !== 'skipped');
  if (!ran.length) return 'skipped';
  if (ran.some((s) => s === 'flaky')) return 'flaky';
  const failed = ran.filter((s) => s === 'failed').length;
  if (failed === 0) return 'passed';
  if (failed === ran.length) return 'failed';
  return 'flaky';
}

function buildModel(reports, meta, { repoRoot = defaultRoot } = {}) {
  const byKey = new Map();
  for (const report of reports) {
    for (const row of flattenReport(report, repoRoot)) {
      if (!byKey.has(row.key)) byKey.set(row.key, { row, statuses: [], error: null });
      const t = byKey.get(row.key);
      t.statuses.push(row.status);
      if (row.error) t.error = row.error;
    }
  }
  const zero = () => ({ total: 0, passed: 0, failed: 0, flaky: 0, skipped: 0 });
  const totals = zero();
  const features = new Map();
  const failures = [];
  const flaky = [];
  for (const { row, statuses, error } of byKey.values()) {
    const status = combine(statuses);
    const feature = row.feature || row.file.split('/')[1] || 'other';
    if (!features.has(feature)) features.set(feature, { feature, ...zero() });
    for (const bucket of [totals, features.get(feature)]) {
      bucket.total += 1;
      bucket[status] += 1;
    }
    const item = { test: row.title, file: row.file, project: row.project, error, runs: statuses.length, failedRuns: statuses.filter((s) => s === 'failed' || s === 'flaky').length };
    if (status === 'failed') failures.push(item);
    if (status === 'flaky') flaky.push(item);
  }
  return { ...meta, runs: reports.length, totals, features: [...features.values()], failures, flaky };
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function renderHtml(m) {
  const t = m.totals;
  const allPassed = t.failed === 0 && t.flaky === 0;
  const rows = (items) =>
    items
      .map((f) => `<tr><td>${esc(f.test)}</td><td><code>${esc(f.file)}</code></td><td>${esc(f.project)}</td><td>${f.failedRuns}/${f.runs}</td><td>${esc(f.error)}</td></tr>`)
      .join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Regression report</title>
<style>
:root{--bg:#fff;--fg:#1a1a1a;--muted:#666;--line:#ddd;--ok:#1a7f37;--bad:#cf222e;--warn:#9a6700}
@media (prefers-color-scheme: dark){:root{--bg:#0d1117;--fg:#e6edf3;--muted:#8b949e;--line:#30363d;--ok:#3fb950;--bad:#f85149;--warn:#d29922}}
body{background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif;margin:0 auto;max-width:960px;padding:24px 16px}
h1{margin:0 0 4px}.muted{color:var(--muted)}table{border-collapse:collapse;width:100%;margin:8px 0 24px}
th,td{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}
.tiles{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0}.tile{border:1px solid var(--line);border-radius:8px;padding:8px 16px;min-width:90px}
.tile b{display:block;font-size:24px}.ok{color:var(--ok)}.bad{color:var(--bad)}.warn{color:var(--warn)}
.banner{border-radius:8px;padding:10px 14px;margin:8px 0;border:1px solid var(--line)}
code{font-size:13px}.wrap{overflow-x:auto}
</style></head><body>
<h1>${esc(m.product)} — regression report</h1>
<p class="muted">Instance <b>${esc(m.instance)}</b> · ${esc(m.date)} · ${m.runs} run(s) · <code>${esc(m.command)}</code></p>
${allPassed ? '<p class="banner ok"><b>All tests passed.</b></p>' : `<p class="banner bad"><b>${t.failed} failed, ${t.flaky} flaky.</b></p>`}
<div class="tiles">
<div class="tile">Total<b>${t.total}</b></div><div class="tile ok">Passed<b>${t.passed}</b></div>
<div class="tile bad">Failed<b>${t.failed}</b></div><div class="tile warn">Flaky<b>${t.flaky}</b></div>
<div class="tile">Skipped<b>${t.skipped}</b></div></div>
<h2>Per feature</h2>
<div class="wrap"><table><thead><tr><th>Feature</th><th>Total</th><th>Passed</th><th>Failed</th><th>Flaky</th><th>Skipped</th></tr></thead><tbody>
${m.features.map((f) => `<tr><td>${esc(f.feature)}</td><td>${f.total}</td><td>${f.passed}</td><td>${f.failed}</td><td>${f.flaky}</td><td>${f.skipped}</td></tr>`).join('\n')}
</tbody></table></div>
${m.failures.length ? `<h2>Failures</h2>\n<div class="wrap"><table><thead><tr><th>Test</th><th>File</th><th>Project</th><th>Failed runs</th><th>Error</th></tr></thead><tbody>\n${rows(m.failures)}\n</tbody></table></div>` : ''}
${m.flaky.length ? `<h2>Flaky</h2>\n<div class="wrap"><table><thead><tr><th>Test</th><th>File</th><th>Project</th><th>Failed runs</th><th>Error</th></tr></thead><tbody>\n${rows(m.flaky)}\n</tbody></table></div>` : ''}
<h2>Environment</h2>
<table><tbody><tr><th>Product</th><td>${esc(m.product)}</td></tr><tr><th>Instance</th><td>${esc(m.instance)}</td></tr>
<tr><th>Date</th><td>${esc(m.date)}</td></tr><tr><th>Runs</th><td>${m.runs}</td></tr><tr><th>Command</th><td><code>${esc(m.command)}</code></td></tr></tbody></table>
</body></html>
`;
}

function main(argv) {
  const runDir = argv[0];
  if (!runDir) throw new Error('Usage: regression-report.js <out/runs/<stamp>-<instance> folder>');
  const cfg = loadConfig();
  const info = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  const reports = fs
    .readdirSync(runDir)
    .filter((f) => /^run-\d+\.json$/.test(f))
    .map((f) => JSON.parse(fs.readFileSync(path.join(runDir, f), 'utf8')));
  if (!reports.length) throw new Error(`No run-<n>.json reports in ${runDir}`);
  const date = info.startedAt.slice(0, 10);
  const model = buildModel(reports, { product: cfg.product.name, instance: info.instance, date, command: info.command });
  const out = path.join(cfg.paths.output, 'reports', `${date}-${info.instance}.html`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, renderHtml(model));
  console.log(`Report → ${out} (${model.totals.passed} passed, ${model.totals.failed} failed, ${model.totals.flaky} flaky, ${model.totals.skipped} skipped)`);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
}

module.exports = { buildModel, renderHtml, combine };
