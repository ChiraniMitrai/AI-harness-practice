import dotenv from 'dotenv';
import path from 'node:path';
import { harness, repoRoot, type InstanceConfig } from './harness';

dotenv.config({ path: path.join(repoRoot, '.env'), quiet: true });

export type Instance = string;

/** Env-var prefix for an instance: "client-a" → "CLIENT_A". */
export function envPrefix(instance: Instance): string {
  return instance.toUpperCase().replace(/[^A-Z0-9]/g, '_');
}

export function getInstance(name: Instance): InstanceConfig {
  const inst = harness.instances.find((i) => i.name === name);
  if (!inst) {
    const known = harness.instances.map((i) => i.name).join(', ');
    throw new Error(`Unknown instance "${name}". Configured instances: ${known}`);
  }
  return inst;
}

/** Drives base URL, login, storage state and identity guards. Source: INSTANCE env var. */
export const currentInstance: Instance = getInstance(process.env.INSTANCE ?? harness.product.defaultInstance).name;

/** Drives test-data and page-object overrides. Source: <INSTANCE>_DATA_SOURCE → cloneOf → currentInstance. */
export const dataInstance: Instance = getInstance(
  process.env[`${envPrefix(currentInstance)}_DATA_SOURCE`] ?? getInstance(currentInstance).cloneOf ?? currentInstance,
).name;
