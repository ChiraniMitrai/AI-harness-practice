'use strict';
// Builds fictional Playwright JSON reports for module tests (ACME / Orders only — never real data).

const STATUS = {
  passed: { status: 'expected', results: [{ status: 'passed' }] },
  failed: { status: 'unexpected', results: [{ status: 'failed', error: { message: 'Error: expect(locator).toBeVisible() failed\n  at x' } }] },
  skipped: { status: 'skipped', results: [{ status: 'skipped' }] },
  flaky: { status: 'flaky', results: [{ status: 'failed', error: { message: 'Timeout 5000ms exceeded' } }, { status: 'passed' }] },
};

const DEFAULT_PROJECTS = [
  { name: 'Chrome - Orders (qa)', metadata: { instance: 'qa', feature: 'orders' } },
  { name: 'Chrome - Orders (client-a)', metadata: { instance: 'client-a', feature: 'orders' } },
  { name: 'Chrome - Invoices (qa)', metadata: { instance: 'qa', feature: 'invoices' } },
];

/**
 * @param {{ title: string, file?: string, project?: string, status: keyof STATUS }[]} tests
 */
function makeReport(tests, projects = DEFAULT_PROJECTS) {
  const byFile = new Map();
  for (const t of tests) {
    const file = t.file || 'tests/orders/list.spec.ts';
    if (!byFile.has(file)) byFile.set(file, new Map());
    const specs = byFile.get(file);
    if (!specs.has(t.title)) specs.set(t.title, { title: t.title, file, line: 7, tests: [] });
    const s = STATUS[t.status];
    specs.get(t.title).tests.push({
      projectName: t.project || 'Chrome - Orders (qa)',
      status: s.status,
      results: JSON.parse(JSON.stringify(s.results)),
    });
  }
  return {
    config: { rootDir: '/repo', projects },
    suites: [...byFile.entries()].map(([file, specs]) => ({
      title: file,
      file,
      specs: [],
      suites: [{ title: 'Orders — list', file, specs: [...specs.values()], suites: [] }],
    })),
  };
}

module.exports = { makeReport };
