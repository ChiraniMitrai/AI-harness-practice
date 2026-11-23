# 02 — Test authoring invariants (I1–I7)

Every plan, spec, page object and fix obeys these. In the target repo they live in **one** place,
the `qa-invariants` skill; agents and other skills cite them by id (`I4`) and never restate them.
Where a rule is enforced by a tool, the tool is named.

- **I1 — Fixtures only.** Specs import `{ test, expect }` from `@fixtures`, never from
  `@playwright/test`. Use fixture-injected page objects, not raw `page` selectors in specs.

- **I2 — Page objects and tiers.** Every page has an object under `pages/<feature>/` extending
  `BasePage` (Tier 1/3) or the base page class (Tier 2), registered with `PageRegistry.register()`
  in `pages/<feature>/index.ts` and wired in `fixtures/page.fixtures.ts`. Instance differences go in
  `_overrides/<instance>/`, never in `if (instance === …)` branches inside specs.

- **I3 — Where values live.**
  - In `data/shared/<feature>.data.ts`: the feature's base route (the page object's `readonly path`),
    any route or URL pattern used in 2+ places, identifiers reused across specs.
  - Not in a data file: a literal used once (inline it); values discoverable at runtime (I5);
    locators and accessible-name patterns (page objects); per-instance values
    (`data/<instance>/<feature>.data.ts`); credentials (I6).
  - `DataLoader` merges the top level only: a nested override restates the whole nested block.

- **I4 — No hardcoded routes in specs.** No first-party route path or URL-matching regex as a literal
  in `tests/**` (navigation, `toHaveURL`, `waitForURL`, `page.url()` checks). Read it from the feature
  data file. *Enforced by* an ESLint `no-restricted-syntax` rule scoped to `tests/**`
  (`npx eslint "tests/<feature>/**/*.spec.ts"`).

- **I5 — Runtime data detection.** Never hardcode values the app renders (scores, counts, names,
  titles, paths, percentages, dates). Assert a format or pattern, set membership, or a before/after
  change; discover real values at runtime (`.first()`, reading the DOM or API). When a feature or
  record may not exist on an instance, detect it and `test.skip()` with the reason instead of failing.

- **I6 — Credentials.** Resolve only through the `data/shared/auth.data` helpers
  (`resolveCredentials`, `getRequiredEnv`). Never write a password, token, email or any `.env` value
  into a spec, fixture, page object, data file, plan, report or tracker ticket.

- **I7 — Verify, do not self-certify.** Before writing a spec: I4 lint and a type-check pass. After
  writing: record the code review as `pending` and ask for an independent review (the main chat runs
  `/code-review` or a human reviews). Never claim a check you did not run; quote the result you saw.

## Self-audit (planner and generator, before writing)

- No value copied from exploration used as an expected result (I5).
- Any URL check names its data-file source (I4, I3).
- Credentials appear only as role names (I6).
- Instance scope is explicit per scenario; needed overrides and data files are listed (I2).

## Common mistakes

A spec written before its page object and data file exist; importing from `@playwright/test`; a route
inlined; a value seen once used as an expectation; `networkidle` waits; raising a timeout to hide a
flake; claiming a review that did not happen.
