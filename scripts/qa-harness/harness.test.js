'use strict';
// Module harness-self-tests: keeps the harness honest (runs against the real repo files).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { repoRoot, loadConfig, OPTIONAL_MODULES } = require('./lib/config');

const claude = path.join(repoRoot, '.claude');
const ROLES = ['explorer', 'generator', 'healer', 'planner', 'reporter', 'requirements'];

function files(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p, ext) : p.endsWith(ext) ? [p] : [];
  });
}

const agentFiles = () => files(path.join(claude, 'agents'), '.md');
const skillFiles = () => files(path.join(claude, 'skills'), '.md');
const read = (f) => fs.readFileSync(f, 'utf8');
const relp = (f) => path.relative(repoRoot, f).split(path.sep).join('/');

test('config validates (incl. every optional module listed exactly once)', () => {
  const cfg = loadConfig();
  assert.equal(OPTIONAL_MODULES.length, 16);
  assert.ok(cfg.modules.enabled.length + Object.keys(cfg.modules.disabled).length === 16);
});

test('each invariant I1–I7 is defined only in qa-invariants', () => {
  for (const f of [...agentFiles(), ...skillFiles()]) {
    if (relp(f).includes('skills/qa-invariants/')) continue;
    assert.doesNotMatch(read(f), /\*\*I[1-7] — /, `${relp(f)} restates an invariant; cite it by id instead`);
  }
  const inv = read(path.join(claude, 'skills', 'qa-invariants', 'SKILL.md'));
  for (let i = 1; i <= 7; i++) assert.match(inv, new RegExp(`\\*\\*I${i} — `), `I${i} missing from qa-invariants`);
});

test('agents and skills contain no real ticket key of tracker.projectKey', () => {
  const key = loadConfig().tracker.projectKey;
  const re = new RegExp(`\\b${key}-\\d+\\b`);
  for (const f of [...agentFiles(), ...skillFiles()]) {
    assert.doesNotMatch(read(f), re, `${relp(f)} names a real ticket; use <KEY> or ACME-123`);
  }
});

test('no {{PLACEHOLDER}} left in .claude/ or the config', () => {
  for (const f of [...agentFiles(), ...skillFiles(), path.join(repoRoot, 'qa-harness.config.json')]) {
    if (relp(f).includes('skills/qa-harness-setup/')) continue; // the setup skill documents placeholders
    assert.doesNotMatch(read(f), /\{\{[A-Z_.]+\}\}/, `${relp(f)} has an unfilled placeholder`);
  }
});

test('exactly the six role agents and one orchestrator skill exist', () => {
  const names = agentFiles().map((f) => /^name:\s*(\S+)/m.exec(read(f))[1]).sort();
  assert.deepEqual(names, ROLES);
  const skills = fs.readdirSync(path.join(claude, 'skills'));
  assert.deepEqual(skills.filter((s) => /orchestr/.test(s)), ['qa-orchestrator']);
  assert.ok(!names.some((n) => /orchestr/.test(n)), 'no orchestrator agent');
});

test('agent hooks match the pipeline level', () => {
  const level = loadConfig().pipeline.level;
  for (const f of agentFiles()) {
    const front = read(f).split('---')[1];
    const role = /^name:\s*(\S+)/m.exec(front)[1];
    if (level >= 2) assert.match(front, new RegExp(`guard\\.js", "--role", "${role}"`), `${relp(f)} lacks its guard hook`);
    else assert.doesNotMatch(front, /hooks:/, `${relp(f)} has a hook block at Level 1`);
  }
});

test('skills of disabled modules are absent', () => {
  const cfg = loadConfig();
  const exists = (s) => fs.existsSync(path.join(claude, 'skills', s));
  assert.equal(exists('qa-tracker-status'), cfg.modules.enabled.includes('tracker-status'));
});
