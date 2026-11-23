import { dataInstance, type Instance } from '@config/instances';

/**
 * Shared feature data merged with the current data instance's override.
 * Top-level spread only: a nested override must restate the whole nested block (I3).
 */
export function loadData<T extends object>(shared: T, overrides: Partial<Record<Instance, Partial<T>>> = {}): T {
  return { ...shared, ...(overrides[dataInstance] ?? {}) };
}
