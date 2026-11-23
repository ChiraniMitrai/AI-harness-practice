'use strict';
// Module retest: re-run the tests linked to a fixed bug.
// Usage: node scripts/qa-harness/retest.js find <BUG-KEY>
//          → lists linked tests (filings in any run, archived included, + specs tagged @<BUG-KEY>)
//        node scripts/qa-harness/retest.js record <BUG-KEY> <summary.json>
//          → verdict pass | fail | inconclusive; writes .qa-runs/_retest/<BUG-KEY>/latest.json
const fs = require('node:fs');
const path = require('node:path');
const { loadConfig, repoRoot: defaultRoot } = require('./lib/config');

function walk(dir, match, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, match, out);
    else if (match(e.name)) out.push(p);
  }
  return out;
}

const rel = (root, f) => path.relative(root, f).split(path.sep).join('/');

function isFixmeFor(content, bugKey) {
  return content.split('\n').some((l) => l.includes('fixme') && l.includes(bugKey));
}

function findLinkedTests({ runsDir, testsDir, bugKey, repoRoot = defaultRoot }) {
  const linked = [];
  const seen = new Set();
  const add = (item) => {
    const k = `${item.file}::${item.test}`;
    if (!seen.has(k)) {
      seen.add(k);
      linked.push(item);
    }
  };
  for (const filedPath of walk(runsDir, (n) => n === 'filed.json')) {
    const filed = JSON.parse(fs.readFileSync(filedPath, 'utf8'));
    const defectsPath = path.join(path.dirname(path.dirname(filedPath)), '07-defects', 'defects.json');
    const defects = fs.existsSync(defectsPath) ? JSON.parse(fs.readFileSync(defectsPath, 'utf8')).defects || [] : [];
    for (const f of filed.filed || []) {
      if (f.issueKey !== bugKey) continue;
      const d = defects.find((x) => x.test === f.test) || {};
      const file = d.file || null;
      const content = file && fs.existsSync(path.join(repoRoot, file)) ? fs.readFileSync(path.join(repoRoot, file), 'utf8') : '';
      add({ test: f.test, file, project: d.project || null, source: 'filing', fixme: isFixmeFor(content, bugKey) });
    }
  }
  for (const spec of walk(testsDir, (n) => n.endsWith('.spec.ts'))) {
    const content = fs.readFileSync(spec, 'utf8');
    if (!content.includes(`@${bugKey}`) && !isFixmeFor(content, bugKey)) continue;
    add({ test: null, file: rel(repoRoot, spec), project: null, source: 'tag', fixme: isFixmeFor(content, bugKey) });
  }
  return linked;
}

function retestVerdict(linked, summary) {
  if (!linked.length) return 'no-tests';
  if (linked.some((l) => l.fixme)) return 'inconclusive';
  const failing = new Set((summary.failures || []).map((f) => f.file));
  return linked.some((l) => failing.has(l.file)) ? 'fail' : 'pass';
}

function main(argv) {
  const [cmd, bugKey, summaryPath] = argv;
  if (!['find', 'record'].includes(cmd) || !bugKey) throw new Error('Usage: retest.js find <BUG-KEY> | record <BUG-KEY> <summary.json>');
  const cfg = loadConfig();
  const runsDir = path.join(defaultRoot, cfg.pipeline.runsDir);
  const linked = findLinkedTests({ runsDir, testsDir: path.join(defaultRoot, 'tests'), bugKey });
  if (cmd === 'find') {
    if (!linked.length) console.log(`No tests linked to ${bugKey}: offer a manual retest.`);
    for (const l of linked) console.log(`${l.source.padEnd(6)} ${l.file}${l.test ? ` › ${l.test}` : ''}${l.fixme ? '  [test.fixme for this bug]' : ''}`);
    console.log(JSON.stringify(linked));
    return;
  }
  if (!summaryPath) throw new Error('record needs the run summary.json path');
  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const verdict = retestVerdict(linked, summary);
  const out = path.join(runsDir, '_retest', bugKey, 'latest.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ bugKey, verdict, linked, summary: path.relative(defaultRoot, summaryPath), at: new Date().toISOString() }, null, 2) + '\n');
  console.log(`${bugKey}: ${verdict} → ${path.relative(defaultRoot, out)}`);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
}

module.exports = { findLinkedTests, retestVerdict };
