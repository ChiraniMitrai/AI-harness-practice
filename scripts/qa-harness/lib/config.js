'use strict';
// qa-harness.config.json: loading, validation and project naming. The ONLY copy of these rules:
// config/harness.ts, playwright.config.ts and every script import them from here.
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..');

/** Optional modules from qa-harness/blueprint/07-modules.md. */
const OPTIONAL_MODULES = [
  'run-summary',
  'gates',
  'isolation-guard',
  'defect-promotion',
  'history-check',
  'data-cleanup',
  'instance-lock',
  'runner',
  'regression-report',
  'regression-defects',
  'readiness-check',
  'traceability',
  'retest',
  'tracker-status',
  'healer-eval',
  'harness-self-tests',
];

/** Instances a feature's suite may run on: its listed instances, writable ones only when it changes data. */
function featureInstances(cfg, feature) {
  const listed = feature.instances.includes('all')
    ? cfg.instances
    : cfg.instances.filter((i) => feature.instances.includes(i.name));
  return feature.changesData ? listed.filter((i) => i.writable) : listed;
}

/** "operation-lists" → "Operation Lists". */
function featureTitle(folder) {
  return folder
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** Playwright project name for a feature on an instance. */
function featureProjectName(folder, instance) {
  return `Chrome - ${featureTitle(folder)} (${instance})`;
}

function setupProjectName(instance, role) {
  return `setup-${instance}-${role}`;
}

/** Returns a list of error strings (empty = valid). */
function validateConfig(cfg) {
  const errors = [];
  const names = new Set(cfg.instances.map((i) => i.name));
  const roleNames = new Set(cfg.roles.map((r) => r.name));

  if (!names.has(cfg.product.defaultInstance)) {
    errors.push(`product.defaultInstance "${cfg.product.defaultInstance}" is not a configured instance`);
  }
  for (const inst of cfg.instances) {
    for (const role of inst.roles) {
      if (!roleNames.has(role)) errors.push(`instance "${inst.name}" lists unknown role "${role}"`);
    }
    if (inst.cloneOf !== null && !names.has(inst.cloneOf)) {
      errors.push(`instance "${inst.name}" cloneOf unknown instance "${inst.cloneOf}"`);
    }
  }
  for (const inst of cfg.instances) {
    const seen = new Set([inst.name]);
    let next = inst.cloneOf;
    while (next) {
      if (seen.has(next)) {
        errors.push(`cloneOf cycle starting at "${inst.name}"`);
        break;
      }
      seen.add(next);
      const nextInst = cfg.instances.find((i) => i.name === next);
      next = nextInst ? nextInst.cloneOf : null;
    }
  }
  for (const f of cfg.features) {
    for (const i of f.instances) {
      if (i !== 'all' && !names.has(i)) errors.push(`feature "${f.folder}" names unknown instance "${i}"`);
    }
    if (f.changesData && featureInstances(cfg, f).length === 0) {
      errors.push(`feature "${f.folder}" changes data but has no writable instance`);
    }
  }
  if (cfg.modules) {
    const listed = [...(cfg.modules.enabled || []), ...Object.keys(cfg.modules.disabled || {})];
    for (const m of OPTIONAL_MODULES) {
      const n = listed.filter((x) => x === m).length;
      if (n !== 1) errors.push(`module "${m}" must be listed exactly once in modules.enabled/disabled (found ${n})`);
    }
    for (const m of listed) {
      if (!OPTIONAL_MODULES.includes(m)) errors.push(`unknown module "${m}"`);
    }
    for (const [m, reason] of Object.entries(cfg.modules.disabled || {})) {
      if (!/^D\d+:/.test(reason)) errors.push(`disabled module "${m}" must give its decision id ("Dxx: reason")`);
    }
  }
  return errors;
}

function loadConfig(root = repoRoot) {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'qa-harness.config.json'), 'utf8'));
  const errors = validateConfig(cfg);
  if (errors.length) throw new Error(`qa-harness.config.json is invalid:\n- ${errors.join('\n- ')}`);
  return cfg;
}

/** A tracker match is closed when its category is Done or its status starts with a closed word. */
function isClosedStatus(match, closedStatusWords) {
  if ((match.statusCategory || '').toLowerCase() === 'done') return true;
  const status = (match.status || '').toLowerCase();
  return closedStatusWords.some((w) => status.startsWith(w.toLowerCase()));
}

module.exports = {
  repoRoot,
  OPTIONAL_MODULES,
  featureInstances,
  featureTitle,
  featureProjectName,
  setupProjectName,
  validateConfig,
  loadConfig,
  isClosedStatus,
};
