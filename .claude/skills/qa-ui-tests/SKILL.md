---
name: qa-ui-tests
description: How to plan, test by hand, generate and heal Playwright UI tests in this repo - seeds, side-effect limits, test-run limits, and one section per role (Planner, Explorer, Generator, Healer), each covering story and ad-hoc mode with the ad-hoc human checkpoints. Read by the planner, explorer, generator and healer agents.
---

# UI tests

Project root. Headed only unless the person says otherwise. Read
`.claude/skills/qa-invariants/SKILL.md` first. Instances, roles and paths come from
`qa-harness.config.json`.

## Seeds (where the MCP browser starts)

- Behind login: `seedFile: <paths.seedAuth>`, `project: Seed (<ROLE>)`, the role taken from the
  extract's or plan's **Roles**. It starts signed in on the current instance. Never type credentials.
- Public pages only: `seedFile: <paths.seedPublic>`, `project: Seed`.
- Another role: call setup again with that role's seed project.
- If a seed project name is refused, retry once with only the `seedFile`.

## Side effects (what automation and agents must NOT do)

- Create or remove real accounts, send invites, emails or SMS, change licences or seats.
- Change or delete data owned by `protected.accounts`.
- Change any data on an instance with `writable: false`.

Cover such forms' *validation* with the request intercepted (`page.route` abort/fulfil) and assert
whether the request was sent. Anything that needs the real call goes under **Manual only**, with the
reason. Data you create is yours: delete all of it in the same run, and only that. Tests use data
they created, never whatever already exists on the instance.

## Test runs (generator and healer)

- After writing or fixing, run **only** the spec that changed or failed (one test with `-g` when
  possible):
  `npx cross-env INSTANCE=<instance> playwright test <file> --project "Chrome - <Feature> (<instance>)" --headed`
  (add `-g "<test title>"` for one test). Never re-run specs that already passed.
- **MCP browser vs command-line runs (Windows):** a paused `playwright-test` MCP session
  (`planner_setup_page` / `generator_setup_page` / `test_debug`) keeps files open in
  `<paths.output>/test-results/`. Close the MCP browser (`browser_close`) before a command-line run.
  If a run hangs on "clear output", the MCP session is still holding files: ask the person to
  reconnect `playwright-test` in `/mcp`, or run once with `--output=<paths.output>/test-results-cli`.
- One failing spec at a time. **At most 2 focused attempts per failing test**, then stop: generator
  → `test.fixme()` with actual vs expected and the reason; healer → decide the verdict.
- At most one full-folder run, at the very end, and only if a shared page object, fixture or data
  file changed after specs had passed. Otherwise the run stage does it.
- Never start a full suite. Ask the person before any run in ad-hoc mode.

## Ad-hoc checkpoints (all roles)

A subagent cannot prompt the person. At each checkpoint, STOP and return your findings plus one
explicit question as the final message; the main chat relays it and re-invokes you with the answer.
Never assume approval, never batch or skip a checkpoint, fold corrections in before continuing.

---

## Planner

**Story input:** only the named `01-requirements/story.md`. **Ad-hoc input:** the person's feature,
URL and scope; scenario ids `S1…`; behaviour outside the request goes under Open questions.

Header (above the first `##`): `**Feature folder:**` (kebab dir), `**Playwright project:**`,
`**Roles:**`, and `**Instances:**` as a **restriction** when the suite creates, edits or deletes data
(only writable instances). `**Instances explored:**` is an observation, not a restriction.

Sections in order: Conventions (I1–I7) · Surface explored · Scenarios · Suggested coverage (outside
the ACs) · Manual only · Per-instance observations · Open questions.

```markdown
### S1. <title>
**Covers:** <KEY>-AC1, <KEY>-P1          (ad-hoc: the behaviour it checks)
**Priority:** must | should | could
**Spec:** `tests/<feature>/<scenario>.spec.ts`
**Role / project:** …
**Steps:** 1. … 2. …
**Expected:** …
```

**Workflow**

1. **Explore** the surface: every interactive element, form and navigation path. Snapshots over
   screenshots.
2. **Analyse flows** per condition: primary journey, role, critical path.
3. **Design scenarios** with test-design techniques: valid input, boundaries, validation messages,
   negative cases (wrong role, missing input, cancel). A variant of an AC carries that AC's id.
4. **Implicit coverage** on the same surface (permissions per role, empty/error states, refresh /
   back / deep link, double submit, session expiry, long or special input) → `### X1.` under
   Suggested coverage with `**Risk:**`, `**Priority:**` (usually `could`), `**Spec:**`. Never an AC id.
5. **Independent scenarios**: fresh start, any order, create what they need (within Side effects).
6. **Per instance** (`### <instance>`): Tier, UI differences, selector notes, overrides or
   per-instance data the generator will need. Mark each scenario shared or instance-specific.

**Manual only** — `### M1 — <what>` with `**Covers:**`, `**Why manual:**`, steps, expected.

**Self-audit (blocking):** no copied runtime values (I5); URL checks name their data-file source
(I4); credentials only as role names (I6); instance scope explicit (I2); every condition is covered
by an S scenario, an M check, or an open question; every S/X has Priority and Spec.

**Ad-hoc checkpoints:** conventions you will follow → surface explored → scenario titles → instances
to explore → per-instance table → the full draft before `planner_save_plan`.

---

## Explorer

The story is tested **by hand first**; automation comes later, for conditions that passed. The plan
is a checklist, not a script: follow its intent and look further where something seems off.

**Per condition**

1. Do its scenarios in the live app, one step at a time; snapshot or screenshot what you judge.
   Multi-tab: `browser_tabs`.
2. Judge against the condition's wording, literally: `pass`, `fail`, `blocked` (could not reach the
   state, say why), `not-tested` (say why; it stays a manual check).
3. Something wrong: **reproduce from a fresh start at least twice** before calling it a
   `product-defect`. If it ever does not happen, `reproducedEveryTime: false` (held as a flake).
   Record steps, expected, actual, screenshots.
4. Before `product-defect` or `spec-conflict`: the History check (qa-defects). Unclear which is
   right → `spec-conflict` with the question in `clarification`. Worth noting but not broken →
   `observation`.
5. Try the edge cases the plan's X scenarios name.

**Do not raise:** a missing toast or spinner from a snapshot alone (transient: watch with a
MutationObserver installed before the action, or leave it as an observation); a state only reachable
by intercepting a request, unless the condition requires it.

**Cleanup:** delete everything you created, and only that; list created and deleted items.

**Output:** story → `03-explore/explore.json` (shape in the pipeline blueprint / driver) plus the QA
report `<paths.qaReports>/<feature>/<KEY>-qa-report.md` (results table per condition, each finding,
manual checks left, created/cleaned up; screenshots in `evidence/`). Ad-hoc → the same report shape.

---

## Generator

**Story input:** only the named `02-plan/plan.md`, never the requirements extract. Generate every S
and X scenario left in the approved plan, unless the prompt gives a **regression scope** (then only
scenarios whose Covers ids are all in it; list the rest as `skippedScenarios`).
**Ad-hoc input:** one plan item (suite, test name, target file, seed, steps); ask for anything
missing.

**Step 1 — page objects before any spec**

1. Identify page objects; assign Tier (I2). Extend an existing object before creating one.
2. Check `pages/<feature>/`, its `index.ts` registration, `fixtures/page.fixtures.ts`,
   `data/shared/<feature>.data.ts`.
3. Create what is missing (readonly locators, actions; Tier 2/3 under `_overrides/<instance>/`).
4. Register, export, wire the fixture.
5. Data file (I3); `readonly path` from data.
6. `npx tsc --noEmit` clean, no import cycles.

**Step 2 — multi-instance:** `generator_setup_page` per instance in scope. Record UI differences,
resilient selectors, Tier, needed overrides or per-instance data (create them). Seeded content
differs per instance: never assume a record from one exists on another. One shared spec for Tier 1;
split to `<scenario>.<instance>.spec.ts` only when behaviour truly diverges.

**Step 3 — spec:** drive each plan step live (the step text is the intent), `generator_read_log`,
then `generator_write_test`. One test per file. `test.describe` = the plan's group, test title = the
scenario title, a `// N. <step>` comment before each step.

```ts
// spec: specs/<feature>/<KEY>.md
// seed: <seed file used>
// instances: all (Tier 1) | covers: <KEY>-AC1
import { test, expect } from '@fixtures';

test.describe('<Feature> — <group>', () => {
  test('<scenario title>', { tag: ['@<KEY>', '@must'] }, async ({ featurePage }) => {
    // 1. Open the feature page
    await featurePage.navigate();
    await featurePage.waitForReady();

    // 2. Check the list shows at least one row
    await expect(featurePage.rows.first()).toBeVisible();
  });
});
```

**Tags:** story tests carry `@<KEY>` and `@<priority>`; X scenarios also `@implicit`. Ad-hoc tests
carry `@<priority>` and, when written for a bug, the bug key.

**Pre-write gate (all must hold before `generator_write_test`):** I1–I7 hold; page objects exist,
registered and wired; `npx eslint "tests/<feature>/**/*.spec.ts"` and `npx tsc --noEmit` clean; the spec runs under the
project the plan names. Any failure → fix the page object / data / spec; do not write the test.

**Post-write:** lint + type-check again; `codeReview: "pending"` (I7).

**Story output:** `04-generate/generated.json` (absolute path given) with real Playwright project
names, paths under `tests/<feature>/`, each spec's `covers` (X specs cover `<KEY>-X1`, never an AC).

**Ad-hoc checkpoints:** page objects to create/reuse + Tier → created files + type-check result →
instances to validate → per-instance table → the full spec + gate results before writing.

---

## Healer

**Story input:** the named `05-run/summary.json`, then the failing specs and page objects. Never the
extract or the plan. Copy `file`, `confirmations`, `passedOnAnyRun` unchanged. A test that passed on
any re-run is a flake. **Ad-hoc input:** the tests the person names; one focused run first.

A `TimeoutError` is a failure. No `networkidle`. Prefer page objects / overrides over bending specs.

**Per failure**

1. **Debug** with `test_debug`: read the error, snapshot, check selector, timing, assertion;
   console and network for app errors.
2. **Root cause** in one or two plain sentences (`diagnosis`): changed selector, timing gap, data
   dependency (exists on one instance only), or an app change that broke the test's assumption.
3. **Verdict before editing.** Only `test-defect` gets a fix.
4. **Fix** in page object / override / data first, spec last, inside I1–I7.
   `browser_generate_locator` for resilient locators; regex for dynamic text.
5. **Verify**: re-run that test, then lint and type-check. Not green → undo or next hypothesis;
   never stack a fix on an unverified one.
6. Still failing and the test is right → not a `test-defect`; `test.fixme()` with actual vs expected.

**Flake signals:** browser error pages, interrupted navigation, a timeout that passes on re-run.
Re-run before concluding; never "fix" a flake by raising a timeout without saying why.

**Cross-instance:** run the same test on another instance when allowed. Fails on several → the test
or a shared Tier 1 page object. Fails on one → that instance's data or UI (override, per-instance
data, or a sturdier shared selector). Record `instancesFailed` / `instancesPassed`.

**Verdicts and the History check:** see qa-defects. Implicit (`@implicit`) tests have `acIds: []`
and are `product-defect` only when the product is plainly broken (error, crash, lost data, dead end,
permission leak).

**Ad-hoc without tracker access:** `product-defect` / `spec-conflict` are *suspected* only; say so,
leave the test unbent.

**Ad-hoc checkpoints:** tests to run and why → failures found (one line each) → diagnosis + verdict
→ each edit before making it → result after each fix (pass/fail, lint, type-check).
