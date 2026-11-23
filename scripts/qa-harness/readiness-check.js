'use strict';
// Module readiness-check: is a story's new test set ready for regression?
// The orchestrator first runs the story's specs pipeline.promoteRepeat times per instance with the runner
// (npm test -- <instance>:<suite> repeat:<n> -- --grep @<KEY>) and the shared suites, then:
// Usage: node scripts/qa-harness/readiness-check.js <KEY> --repeat <instance>=<summary.json> [...]
//        [--shared <suite>=<summary.json> ...]
// Reads .qa-runs/<KEY>/04-generate/generated.json; writes .qa-runs/<KEY>/09-closeout/readiness.json
const fs = require('node:fs');
const path = require('node:path');
const { loadConfig, repoRoot } = require('./lib/config');

/**
 * @param {{ key: string, repeats: { instance: string, summary: { green: boolean, failures: object[] } }[],
 *   untagged: string[], codeReview: string, sharedSuites: { name: string, summary: { green: boolean, failures: object[] } }[] }} input
 */
function decide({ key, repeats, untagged, codeReview, sharedSuites }) {
  const reasons = [];
  if (!repeats.length) reasons.push('no repeat runs recorded');
  for (const { instance, summary } of repeats) {
    for (const f of summary.failures || []) {
      reasons.push(
        f.passedOnAnyRun
          ? `unstable on ${instance}: "${f.test}" passed on some runs and failed on ${f.confirmations}`
          : `failing on ${instance}: "${f.test}" failed every run`,
      );
    }
  }
  if (untagged.length) reasons.push(`not tagged @${key}: ${untagged.join(', ')}`);
  if (codeReview !== 'done') reasons.push(`code review ${codeReview || 'not recorded'}`);
  for (const s of sharedSuites) {
    if (!s.summary.green) reasons.push(`shared suite "${s.name}" is red (${(s.summary.failures || []).length} failing)`);
  }
  return { verdict: reasons.length ? 'not-ready' : 'ready', reasons };
}

function untaggedSpecs(key, files, read = (f) => fs.readFileSync(path.join(repoRoot, f), 'utf8')) {
  return files.filter((f) => !read(f).includes(`'@${key}'`) && !read(f).includes(`"@${key}"`));
}

function pairs(argv, flag) {
  const out = [];
  argv.forEach((a, i) => {
    if (a === flag && argv[i + 1]) {
      const [name, file] = argv[i + 1].split('=');
      out.push({ name, summary: JSON.parse(fs.readFileSync(file, 'utf8')) });
    }
  });
  return out;
}

function main(argv) {
  const key = argv[0];
  if (!key || key.startsWith('--')) throw new Error('Usage: readiness-check.js <KEY> --repeat <instance>=<summary.json> [--shared <suite>=<summary.json>]');
  const cfg = loadConfig();
  const runDir = path.join(repoRoot, cfg.pipeline.runsDir, key);
  const generated = JSON.parse(fs.readFileSync(path.join(runDir, '04-generate', 'generated.json'), 'utf8'));
  const specFiles = generated.specs.map((s) => s.file);
  const result = decide({
    key,
    repeats: pairs(argv, '--repeat').map((p) => ({ instance: p.name, summary: p.summary })),
    untagged: untaggedSpecs(key, specFiles),
    codeReview: generated.gates && generated.gates.codeReview,
    sharedSuites: pairs(argv, '--shared'),
  });
  const candidateFiles = [...specFiles, ...(generated.pageObjects || []), ...(generated.dataFiles || [])];
  const out = path.join(runDir, '09-closeout', 'readiness.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ ...result, candidateFiles }, null, 2) + '\n');
  console.log(`${result.verdict}${result.reasons.length ? ':\n  - ' + result.reasons.join('\n  - ') : ''}\n→ ${path.relative(repoRoot, out)}`);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
}

module.exports = { decide, untaggedSpecs };
