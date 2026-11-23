'use strict';
// Module runner: one command for regression runs.
// Usage: npm test -- <instance>:<suite|all>[:headed] [repeat:<n>] [-- <extra playwright args>]
//   e.g. npm test -- qa:dashboard              npm test -- qa:all repeat:3
//        npm test -- qa:dashboard:headed -- --grep @<KEY>
// Output: <paths.output>/runs/<stamp>-<instance>/ with run-<i>.json, html-<i>/, results-<i>/, run.json, summary.json
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadConfig, featureInstances, featureProjectName, repoRoot } = require('./lib/config');

const USAGE = 'Usage: npm test -- <instance>:<suite|all>[:headed] [repeat:<n>] [-- <playwright args>]';

function parseArgs(argv) {
  const dash = argv.indexOf('--');
  const own = dash === -1 ? argv : argv.slice(0, dash);
  const extra = dash === -1 ? [] : argv.slice(dash + 1);
  const tokens = own.join(':').split(':').filter(Boolean);
  if (tokens.length < 2) throw new Error(USAGE);
  const [instance, suite, ...rest] = tokens;
  let headed = false;
  let repeat = 1;
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === 'headed') headed = true;
    else if (rest[i] === 'repeat') {
      repeat = Number(rest[++i]);
      if (!Number.isInteger(repeat) || repeat < 1) throw new Error(`repeat needs a whole number ≥ 1. ${USAGE}`);
    } else throw new Error(`Unknown option "${rest[i]}". ${USAGE}`);
  }
  return { instance, suite, headed, repeat, extra };
}

function planRun(cfg, args, { stamp = 'plan', outDir = 'out' } = {}) {
  const inst = cfg.instances.find((i) => i.name === args.instance);
  if (!inst) {
    throw new Error(`Unknown instance "${args.instance}". Configured: ${cfg.instances.map((i) => i.name).join(', ')}`);
  }
  const notes = [];
  let features;
  if (args.suite === 'all') {
    features = cfg.features.filter((f) => {
      const ok = featureInstances(cfg, f).some((i) => i.name === inst.name);
      if (!ok) notes.push(`skipped "${f.folder}": ${f.changesData && !inst.writable ? 'changes data; instance is read-only' : 'not available on this instance'}`);
      return ok;
    });
  } else {
    const f = cfg.features.find((x) => x.folder === args.suite);
    if (!f) throw new Error(`Unknown suite "${args.suite}". Suites: ${cfg.features.map((x) => x.folder).join(', ')}, all`);
    const listed = f.instances.includes('all') || f.instances.includes(inst.name);
    if (!listed) throw new Error(`Suite "${f.folder}" is not available on "${inst.name}" (instances: ${f.instances.join(', ')})`);
    if (f.changesData && !inst.writable) {
      throw new Error(`Refused: suite "${f.folder}" changes data and "${inst.name}" is read-only (writable: false)`);
    }
    features = [f];
  }
  const projects = features.map((f) => featureProjectName(f.folder, inst.name));
  if (!projects.length) throw new Error(`No suite can run on "${inst.name}"`);

  const runDir = path.join(outDir, 'runs', `${stamp}-${inst.name}`);
  const runs = [];
  for (let i = 1; i <= args.repeat; i++) {
    runs.push({
      index: i,
      json: path.join(runDir, `run-${i}.json`),
      args: [
        'playwright', 'test',
        ...projects.flatMap((p) => ['--project', p]),
        '--reporter=list,json,html',
        `--output=${path.join(runDir, `results-${i}`)}`,
        ...(args.headed ? ['--headed'] : []),
        ...args.extra,
      ],
      env: {
        INSTANCE: inst.name,
        PLAYWRIGHT_JSON_OUTPUT_NAME: path.join(runDir, `run-${i}.json`),
        PLAYWRIGHT_HTML_OUTPUT_DIR: path.join(runDir, `html-${i}`),
        PLAYWRIGHT_HTML_OPEN: 'never',
      },
    });
  }
  return { instance: inst.name, suite: args.suite, projects, headed: args.headed, repeat: args.repeat, extra: args.extra, notes, runDir, runs };
}

function timestamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function main(argv) {
  const cfg = loadConfig();
  const plan = planRun(cfg, parseArgs(argv), { stamp: timestamp(), outDir: cfg.paths.output });
  const runDir = path.join(repoRoot, plan.runDir);
  fs.mkdirSync(runDir, { recursive: true });
  const command = `npm test -- ${argv.join(' ')}`;
  fs.writeFileSync(
    path.join(runDir, 'run.json'),
    JSON.stringify({ command, instance: plan.instance, suite: plan.suite, projects: plan.projects, repeat: plan.repeat, startedAt: new Date().toISOString() }, null, 2) + '\n',
  );
  for (const n of plan.notes) console.log(`note: ${n}`);
  console.log(`Running ${plan.projects.join(', ')} on ${plan.instance}${plan.repeat > 1 ? `, ${plan.repeat}×` : ''} → ${plan.runDir}`);

  for (const run of plan.runs) {
    if (plan.repeat > 1) console.log(`\n— run ${run.index} of ${plan.repeat}`);
    spawnSync('npx', run.args, { cwd: repoRoot, stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, ...run.env } });
  }

  const reports = plan.runs.map((r) => path.join(repoRoot, r.json)).filter((f) => fs.existsSync(f));
  if (!reports.length) throw new Error('No JSON report was produced; see the output above.');
  const { buildSummary } = require('./run-summary');
  const summary = buildSummary(reports.map((f) => JSON.parse(fs.readFileSync(f, 'utf8'))));
  fs.writeFileSync(path.join(runDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log(`\n${summary.green ? 'GREEN' : `${summary.failures.length} failing`} — summary: ${path.join(plan.runDir, 'summary.json')}`);
  for (const f of summary.failures) {
    console.log(`  ✗ [${f.project}] ${f.test} — failed ${f.confirmations}/${plan.repeat}${f.passedOnAnyRun ? ' (passed on another run: flaky)' : ''}`);
  }
  process.exitCode = summary.green ? 0 : 1;
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
}

module.exports = { parseArgs, planRun };
