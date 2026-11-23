---
name: qa-invariants
description: Test Authoring Invariants I1–I7 for this repo's Playwright specs (fixtures only, page-object tiers, where values live, no route literals, runtime data detection, credentials, verify-don't-self-certify). Read before planning, generating, healing or reporting.
---

# Test Authoring Invariants (I1–I7)

This is the **only** copy of these rules. Agents, skills and docs cite them by id; change a rule
here and nowhere else.

- **I1 — Fixtures only.** Specs import `{ test, expect }` from `@fixtures`, never from
  `@playwright/test`. Use fixture-injected page objects, not raw `page` selectors.
- **I2 — Page objects and tiers.** Every page has an object under `pages/<feature>/` extending
  `BasePage` (Tier 1/3) or the base page class (Tier 2), registered with `PageRegistry.register()` in
  `pages/<feature>/index.ts` and wired in `fixtures/page.fixtures.ts`. Instance differences go in
  `_overrides/<instance>/`, never in `if (instance === …)` branches in specs. Tiers: **1** same UI
  everywhere; **2** small override class; **3** different UI or one instance only.
- **I3 — Where values live.** `data/shared/<feature>.data.ts` holds the feature's base route (the
  page object's `readonly path`), routes/URL patterns used in 2+ places, and identifiers reused
  across specs. Not in a data file: one-off literals (inline them), runtime-discoverable values
  (I5), locators, per-instance values (`data/<instance>/<feature>.data.ts`), credentials (I6).
  `DataLoader` merges the top level only: nested overrides restate the whole nested block.
- **I4 — No hardcoded routes in specs.** No first-party route path or URL-matching regex as a
  literal in `tests/**`. Read it from the feature data file. Enforced by `npx eslint "tests/<feature>/**/*.spec.ts"`.
- **I5 — Runtime data detection.** Never hardcode values the app renders (scores, counts, names,
  titles, paths, percentages, dates). Assert a format/pattern, set membership, or before/after;
  discover with `.first()`. When a feature or record may be absent on an instance, detect it and
  `test.skip()` with the reason.
- **I6 — Credentials.** Only through `@data/shared/auth.data` helpers (`resolveCredentials`,
  `getRequiredEnv`). Never write a password, token, email or `.env` value into a spec, fixture, page
  object, data file, plan, report or ticket.
- **I7 — Verify, do not self-certify.** Before and after writing a spec: `npx eslint "tests/<feature>/**/*.spec.ts"` and
  `npx tsc --noEmit` exit clean. Record `codeReview: "pending"`; the main chat or a human runs
  the review. Never claim a check you did not run; quote what you saw.
