import path from 'node:path';
import { repoRoot } from './harness';
import type { Instance } from './instances';

/** Saved signed-in session for one instance × role (gitignored under .auth/). */
export function storageStatePath(instance: Instance, role: string): string {
  return path.join(repoRoot, '.auth', `${instance}-${role}.json`);
}
