'use strict';
// Module data-cleanup: tests delete what they create, in the same run, and only that.
// Used by fixtures/data.fixtures.ts (the `testData` fixture).

/** Unique per-run prefix, e.g. "qa202601151000k3f9". Letters/digits only, safe in any name field. */
function newRunPrefix(now = new Date(), rand = Math.random) {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}`;
  const suffix = Math.floor(rand() * 36 ** 4).toString(36).padStart(4, '0');
  return `qa${stamp}${suffix}`;
}

class CleanupRegistry {
  /** @param {string} prefix the run prefix every created record name starts with */
  constructor(prefix) {
    if (!prefix) throw new Error('CleanupRegistry needs a run prefix');
    this.prefix = prefix;
    /** @type {{ kind: string, id: string, remove: () => Promise<unknown> }[]} */
    this.items = [];
  }

  /** Name for a record this test creates: "<prefix>-<base>". */
  name(base) {
    return `${this.prefix}-${base}`;
  }

  /** True only for names this run created. */
  owns(name) {
    return typeof name === 'string' && name.startsWith(`${this.prefix}-`);
  }

  /** Register a created record and how to delete it. Call right after the create succeeds. */
  track(kind, id, remove) {
    this.items.push({ kind, id, remove });
  }

  /** Delete every tracked record, newest first. Never throws; returns what was deleted and what failed. */
  async cleanup() {
    const deleted = [];
    const failed = [];
    for (const item of [...this.items].reverse()) {
      try {
        await item.remove();
        deleted.push({ kind: item.kind, id: item.id });
      } catch (e) {
        failed.push({ kind: item.kind, id: item.id, error: e instanceof Error ? e.message : String(e) });
      }
    }
    this.items = [];
    return { deleted, failed };
  }
}

/** Crash recovery: delete only the given names that carry this run's prefix. Returns the deleted names. */
async function sweep(names, prefix, removeByName) {
  const reg = new CleanupRegistry(prefix);
  const mine = names.filter((n) => reg.owns(n));
  for (const n of mine) await removeByName(n);
  return mine;
}

module.exports = { CleanupRegistry, sweep, newRunPrefix };
