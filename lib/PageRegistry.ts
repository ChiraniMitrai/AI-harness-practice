import type { Page } from '@playwright/test';
import { dataInstance, type Instance } from '@config/instances';
import type { BasePage } from './BasePage';

type PageCtor = new (page: Page) => BasePage;

interface Entry {
  base: PageCtor;
  overrides?: Partial<Record<Instance, PageCtor>>;
}

/** Instance-aware page factory: picks the `_overrides/<dataInstance>/` class when one is registered. */
export class PageRegistry {
  private static readonly entries = new Map<string, Entry>();

  static register(name: string, entry: Entry): void {
    this.entries.set(name, entry);
  }

  static create<T extends BasePage>(name: string, page: Page): T {
    const entry = this.entries.get(name);
    if (!entry) throw new Error(`Page "${name}" is not registered (pages/<feature>/index.ts)`);
    const Cls = entry.overrides?.[dataInstance] ?? entry.base;
    return new Cls(page) as T;
  }
}
