# 01 — Framework architecture

A Playwright + TypeScript framework for **one product deployed on several instances** (environments
or tenants) whose UI may be identical, slightly different, or completely different per instance.

**Goal:** one spec per scenario, whatever the number of instances. Instance differences are absorbed
by page-object overrides and data overrides, never by `if (instance === …)` in specs.

---

## Instance variation: three tiers

| Tier | Meaning | Where the difference lives |
| --- | --- | --- |
| 1 — Shared | Same UI on every instance | Base page object only |
| 2 — Extended | Mostly the same; an instance adds/removes/changes a few elements | `_overrides/<instance>/` class that **extends** the base |
| 3 — Isolated | Completely different UI, or the feature exists on one instance only | `_overrides/<instance>/` class that extends `BasePage` directly, or an instance-exclusive feature |

## Directory layout

```
config/
  instances.ts            # instance list + currentInstance + dataInstance (read from qa-harness.config.json + .env)
  urls.ts                 # instance → base URL (env var names from config)
lib/
  BasePage.ts             # abstract base for all page objects
  PageRegistry.ts         # instance-aware page factory
  DataLoader.ts           # shared data + per-instance override merge
  helpers/                # generic helpers only (network, a11y, scroll, visual, session)
pages/
  components/             # generic, parameterised widgets (no product selectors): *.Comp.ts
  <feature>/
    <Feature>Page.ts
    <Part>.Comp.ts        # page-scoped sub-objects, beside their page
    index.ts              # PageRegistry.register(...)
    _overrides/<instance>/<Feature>Page.ts
fixtures/
  index.ts                # the ONLY place specs import { test, expect } from
  page.fixtures.ts        # wires page objects via PageRegistry
  auth.fixtures.ts
data/
  shared/<feature>.data.ts
  shared/auth.data.ts     # credential resolution from env (resolveCredentials, getRequiredEnv)
  <instance>/<feature>.data.ts   # only when values differ per instance
tests/
  _setup/auth.setup.ts    # login once per instance × role, saves storage state
  seed.spec.ts            # public seed page for browser agents
  seed-auth.spec.ts       # signed-in seed (one project per role)
  <feature>/<scenario>.spec.ts   # folder per FEATURE, never per instance
specs/
  <feature>/<KEY>.md      # promoted test plans (traceability)
qa-harness.config.json    # every project-specific value (see 06-config.md)
```

`tests/` is organised **by feature**. A shared feature folder runs once per instance via several
Playwright projects pointing at the same files.

## Core classes

```ts
// lib/BasePage.ts
export abstract class BasePage {
  constructor(protected readonly page: Page) {}
  abstract readonly path: string;                       // from the feature data file (I3)
  async navigate() { await this.page.goto(this.path); }
  async waitForReady() { await this.page.waitForLoadState('domcontentloaded'); }
}

// lib/PageRegistry.ts
export class PageRegistry {
  private static entries = new Map<string, { base: Ctor; overrides?: Partial<Record<Instance, Ctor>> }>();
  static register(name: string, entry: { base: Ctor; overrides?: Partial<Record<Instance, Ctor>> }) { this.entries.set(name, entry); }
  static create<T>(name: string, page: Page): T {
    const e = this.entries.get(name);
    if (!e) throw new Error(`Page "${name}" not registered`);
    const Cls = e.overrides?.[dataInstance] ?? e.base;
    return new Cls(page) as T;
  }
}

// lib/DataLoader.ts — top-level spread only: nested overrides must restate the whole nested block
export function loadData<T>(shared: T, overrides: Partial<Record<Instance, Partial<T>>> = {}): T {
  return { ...shared, ...(overrides[dataInstance] ?? {}) };
}
```

## `currentInstance` vs `dataInstance` (clones)

Some instances run a **copy** of another instance's UI and data (e.g. a QA instance that mirrors a
client). Two keys keep that clean:

| Key | Drives | Source |
| --- | --- | --- |
| `currentInstance` | base URL, login, storage state, setup projects, identity guards | `INSTANCE` env var |
| `dataInstance` | test data overrides, page-object overrides | `<INSTANCE>_DATA_SOURCE` env var → `cloneOf` in config → `currentInstance` |

Repointing a clone is a one-line `.env` change; specs never change.

## Playwright projects

Generated from `qa-harness.config.json`, never hand-listed per feature:

- `setup-<instance>-<role>` projects: log in once, save storage state, always headless.
- `Seed` (public) and `Seed (<ROLE>)` (signed-in) for browser agents.
- Feature projects `Chrome - <Feature> (<instance>)`: one per (feature × allowed instance), bound to
  that instance's URL and storage state. A feature's allowed instances come from its config entry
  (`features[]`), which also marks suites that **change data** so they run only on writable instances.

`fullyParallel: false` keeps order within a file. Output goes under one `out/` folder.

## Components

- `pages/components/` holds only generic widgets with no product knowledge (they take a root
  locator). A page-scoped `.Comp.ts` moves there only when a second page needs it.

## Path aliases

`@fixtures`, `@config/*`, `@lib/*`, `@pages/*`, `@components/*`, `@data/*`.

## Adding things

| Situation | Add |
| --- | --- |
| New page, all instances alike | Page object + registry entry + fixture + data file + spec |
| Page differs on one instance | `_overrides/<instance>/` class; spec unchanged |
| Data differs on one instance | `data/<instance>/<feature>.data.ts`; spec unchanged |
| Feature on one instance only | Feature entry with `instances: ["<that one>"]` |
| New instance | Instance entry in config + `.env` keys; nothing in specs |

## New-page checklist

- [ ] Page object extends `BasePage` (Tier 1/3) or the base page class (Tier 2)
- [ ] Registered in `pages/<feature>/index.ts`, wired in `fixtures/page.fixtures.ts`
- [ ] `readonly path` comes from `data/shared/<feature>.data.ts`
- [ ] Spec imports from `@fixtures`, has no instance branching, no route literals
- [ ] Feature listed in `qa-harness.config.json` `features[]` with its instances
