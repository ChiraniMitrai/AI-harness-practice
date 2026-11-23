import fs from 'node:fs';
import path from 'node:path';
import * as rules from '../scripts/qa-harness/lib/config.js';

/** Shape of qa-harness.config.json (schema: qa-harness/blueprint/06-config.md). Only the parts the framework reads. */
export interface InstanceConfig {
  name: string;
  baseUrlEnv: string;
  writable: boolean;
  cloneOf: string | null;
  roles: string[];
}

export interface RoleConfig {
  name: string;
  emailEnv: string;
  passwordEnv: string;
}

export interface FeatureConfig {
  folder: string;
  instances: string[];
  changesData: boolean;
}

export interface HarnessConfig {
  product: { name: string; defaultInstance: string };
  instances: InstanceConfig[];
  roles: RoleConfig[];
  features: FeatureConfig[];
  paths: { seedPublic: string; seedAuth: string; plans: string; qaReports: string; output: string };
}

export const repoRoot = path.resolve(__dirname, '..');

/** Instances a feature's suite may run on (rule lives in scripts/qa-harness/lib/config.js). */
export function featureInstances(cfg: HarnessConfig, feature: FeatureConfig): InstanceConfig[] {
  return rules.featureInstances(cfg, feature) as InstanceConfig[];
}

export const featureProjectName: (folder: string, instance: string) => string = rules.featureProjectName;
export const setupProjectName: (instance: string, role: string) => string = rules.setupProjectName;

function load(): HarnessConfig {
  const cfg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'qa-harness.config.json'), 'utf8')) as HarnessConfig;
  const errors: string[] = rules.validateConfig(cfg);
  if (errors.length) {
    throw new Error(`qa-harness.config.json is invalid:\n- ${errors.join('\n- ')}`);
  }
  return cfg;
}

export const harness: HarnessConfig = load();
