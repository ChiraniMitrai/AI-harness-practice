'use strict';
// Flattens a Playwright JSON report into one row per (project × test).
const fs = require('node:fs');
const path = require('node:path');
const { repoRoot: defaultRoot } = require('./config');

const ANSI = /\u001b\[[0-9;]*m/g;

function firstLine(message) {
  if (!message) return null;
  return message.replace(ANSI, '').split('\n').map((l) => l.trim()).find(Boolean) || null;
}

function statusOf(test) {
  const results = test.results || [];
  if (test.status === 'skipped' || (results.length > 0 && results.every((r) => r.status === 'skipped'))) {
    return 'skipped';
  }
  if (test.status === 'unexpected') return 'failed';
  if (test.status === 'flaky') return 'flaky';
  return 'passed';
}

/**
 * @returns {{ key: string, project: string, instance: string|null, feature: string|null, file: string,
 *   line: number, title: string, status: 'passed'|'failed'|'flaky'|'skipped', error: string|null,
 *   evidence: { screenshots: string[], traces: string[] } }[]}
 */
function flattenReport(report, repoRoot = defaultRoot) {
  const rootDir = (report.config && report.config.rootDir) || repoRoot;
  const meta = new Map(((report.config && report.config.projects) || []).map((p) => [p.name, p.metadata || {}]));
  const rows = [];

  const rel = (file) =>
    path.relative(path.resolve(repoRoot), path.resolve(rootDir, file)).split(path.sep).join('/');

  const walk = (suite, titles, isTop) => {
    const here = isTop ? titles : [...titles, suite.title];
    for (const spec of suite.specs || []) {
      for (const test of spec.tests || []) {
        const results = test.results || [];
        const failed = results.filter((r) => r.status !== 'passed' && r.status !== 'skipped');
        const last = failed.length ? failed[failed.length - 1] : results[results.length - 1];
        const attachments = results.flatMap((r) => r.attachments || []);
        const m = meta.get(test.projectName) || {};
        const file = rel(spec.file || suite.file);
        const title = [...here, spec.title].filter(Boolean).join(' › ');
        rows.push({
          key: `${test.projectName}::${file}::${title}`,
          project: test.projectName,
          instance: m.instance || null,
          feature: m.feature || null,
          file,
          line: spec.line || 0,
          title,
          status: statusOf(test),
          error: last && last.error ? firstLine(last.error.message) : null,
          evidence: {
            screenshots: attachments.filter((a) => a.name === 'screenshot' && a.path).map((a) => a.path),
            traces: attachments.filter((a) => a.name === 'trace' && a.path).map((a) => a.path),
          },
        });
      }
    }
    for (const child of suite.suites || []) walk(child, here, false);
  };

  for (const top of report.suites || []) walk(top, [], true);
  return rows;
}

function readReport(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

module.exports = { flattenReport, readReport, firstLine };
