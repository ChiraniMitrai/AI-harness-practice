'use strict';
// Module traceability: AC → scenario → spec → result → bug → manual check, plus ac-diff vs the archived run.
// Usage: node scripts/qa-harness/traceability.js --name <story-or-release> <KEY> [<KEY> ...]
// Output: <paths.output>/traceability/<name>.md
const fs = require('node:fs');
const path = require('node:path');
const { loadConfig, repoRoot } = require('./lib/config');

const readText = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);

/** Conditions from a requirements extract: `### <KEY>-AC1 — title` + `**Criterion:** …`. */
function parseStory(md) {
  const out = [];
  const re = /^### (\S+-(?:AC|P)\d+) — (.+)$/gm;
  let m;
  while ((m = re.exec(md))) {
    const rest = md.slice(m.index + m[0].length);
    const next = rest.search(/^#{2,3} /m);
    const body = next === -1 ? rest : rest.slice(0, next);
    const crit = /\*\*Criterion:\*\*\s*(.+)/.exec(body);
    out.push({ id: m[1], title: m[2].trim(), criterion: crit ? crit[1].trim() : '' });
  }
  return out;
}

/** Scenarios (S/X) and manual checks (M) from a plan, with their Covers ids and Spec. */
function parsePlan(md) {
  const out = [];
  const re = /^### ([SXM]\d+)(?:\.| —) (.+)$/gm;
  let m;
  while ((m = re.exec(md))) {
    const rest = md.slice(m.index + m[0].length);
    const next = rest.search(/^#{2,3} /m);
    const body = next === -1 ? rest : rest.slice(0, next);
    const covers = /\*\*Covers:\*\*\s*(.+)/.exec(body);
    const spec = /\*\*Spec:\*\*\s*`([^`]+)`/.exec(body);
    out.push({
      id: m[1],
      kind: m[1][0],
      title: m[2].trim(),
      covers: covers ? covers[1].split(',').map((s) => s.trim()).filter(Boolean) : [],
      spec: spec ? spec[1] : null,
    });
  }
  return out;
}

function acDiff(before, after) {
  const b = new Map(before.map((c) => [c.id, c.criterion]));
  const a = new Map(after.map((c) => [c.id, c.criterion]));
  return {
    added: [...a.keys()].filter((id) => !b.has(id)),
    removed: [...b.keys()].filter((id) => !a.has(id)),
    changed: [...a.keys()].filter((id) => b.has(id) && b.get(id) !== a.get(id)),
  };
}

function latestArchive(runsDir, key) {
  const dir = path.join(runsDir, '_runs', key);
  if (!fs.existsSync(dir)) return null;
  const stamps = fs.readdirSync(dir).sort();
  return stamps.length ? path.join(dir, stamps[stamps.length - 1]) : null;
}

function rowsFor(runsDir, key) {
  const run = path.join(runsDir, key);
  const conditions = parseStory(readText(path.join(run, '01-requirements', 'story.md')) || '');
  const scenarios = parsePlan(readText(path.join(run, '02-plan', 'plan.md')) || '');
  const explore = readJson(path.join(run, '03-explore', 'explore.json'));
  const generated = readJson(path.join(run, '04-generate', 'generated.json'));
  const summary = readJson(path.join(run, '05-run', 'summary.json'));
  const defects = readJson(path.join(run, '07-defects', 'defects.json'));
  const filed = readJson(path.join(run, '08-report', 'filed.json'));

  const failingFiles = new Set(((summary && summary.failures) || []).map((f) => f.file));
  const issueByTest = new Map(((filed && filed.filed) || []).map((f) => [f.test, f.issueKey]));

  return conditions.map((c) => {
    const sc = scenarios.filter((s) => s.kind !== 'M' && s.covers.includes(c.id));
    const manual = scenarios.filter((s) => s.kind === 'M' && s.covers.includes(c.id)).map((s) => s.id);
    const specs = generated
      ? generated.specs.filter((s) => (s.covers || []).includes(c.id)).map((s) => s.file)
      : [...new Set(sc.map((s) => s.spec).filter(Boolean))];
    const cond = explore && (explore.conditions || []).find((x) => x.id === c.id);
    let automated = 'not generated';
    if (generated && specs.length) {
      automated = !summary ? 'not run' : specs.some((f) => failingFiles.has(f)) ? 'failed' : 'passed';
    }
    const bugs = ((defects && defects.defects) || [])
      .filter((d) => (d.acIds || []).includes(c.id))
      .map((d) => issueByTest.get(d.test) || `drafted: ${d.title || d.test}`);
    return { key, id: c.id, title: c.title, scenarios: sc.map((s) => s.id), specs, byHand: cond ? cond.result : 'not tested', automated, bugs, manual };
  });
}

function buildMatrix({ runsDir, keys, name = keys.join('-') }) {
  const rows = [];
  const missing = [];
  const acDiffs = {};
  for (const key of keys) {
    if (!fs.existsSync(path.join(runsDir, key, '01-requirements', 'story.md'))) {
      missing.push(key);
      continue;
    }
    rows.push(...rowsFor(runsDir, key));
    const archive = latestArchive(runsDir, key);
    const old = archive && readText(path.join(archive, '01-requirements', 'story.md'));
    if (old) {
      acDiffs[key] = acDiff(parseStory(old), parseStory(readText(path.join(runsDir, key, '01-requirements', 'story.md'))));
    }
  }
  const cell = (xs) => (xs.length ? xs.map((x) => (x.includes('/') ? `\`${x}\`` : x)).join('<br>') : '—');
  const lines = [
    `# Traceability — ${name}`,
    '',
    '| Condition | Title | Scenarios | Specs | By hand | Automated | Bugs | Manual |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${r.id} | ${r.title} | ${cell(r.scenarios)} | ${cell(r.specs)} | ${r.byHand} | ${r.automated} | ${cell(r.bugs)} | ${cell(r.manual)} |`),
  ];
  if (missing.length) lines.push('', `**No run for:** ${missing.join(', ')}`);
  for (const [key, d] of Object.entries(acDiffs)) {
    lines.push('', `## Condition changes since the archived run — ${key}`, '',
      `- Added: ${d.added.join(', ') || 'none'}`, `- Removed: ${d.removed.join(', ') || 'none'}`, `- Changed: ${d.changed.join(', ') || 'none'}`);
  }
  return { rows, missing, acDiffs, markdown: lines.join('\n') + '\n' };
}

function main(argv) {
  const i = argv.indexOf('--name');
  const name = i === -1 ? null : argv[i + 1];
  const keys = argv.filter((_, j) => j !== i && j !== i + 1);
  if (!keys.length) throw new Error('Usage: traceability.js [--name <name>] <KEY> [<KEY> ...]');
  const cfg = loadConfig();
  const m = buildMatrix({ runsDir: path.join(repoRoot, cfg.pipeline.runsDir), keys, name: name || keys.join('-') });
  const out = path.join(cfg.paths.output, 'traceability', `${name || keys.join('-')}.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, m.markdown);
  console.log(`${m.rows.length} condition(s)${m.missing.length ? `, no run for ${m.missing.join(', ')}` : ''} → ${out}`);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
}

module.exports = { buildMatrix, parseStory, parsePlan, acDiff };
