# 07 — Module catalog

The harness = **core** (always) + **modules** (only when the setup interview calls for them). The
`qa-harness-setup` skill decides the plan; this file says what each module does, when it is needed,
its contract, and how to prove it works. Build only modules listed in
`qa-harness.config.json` → `modules.enabled`.

**Forms:**
- *rule* — instructions in a skill; the AI follows them (Level 1).
- *code* — a small Node module under `scripts/qa-harness/` with unit tests (Level 2, or when the
  module is code by nature).

For every *code* module: write the acceptance tests below first (fictional data only: `ACME-123`,
"Orders"), then the code, and run `node --test scripts/qa-harness/` with the person's yes.

---

## Core (always built)

| Part | Where |
| --- | --- |
| framework | `01-architecture.md` (config, BasePage, registry, data loader, fixtures, auth setup, seeds, I4 lint) |
| agents | `05-agents.md` (six roles, two modes) |
| orchestrator | `qa-orchestrator` skill (routes the flows the interview enabled) |
| invariants + guardrails | `qa-invariants`, `qa-ui-tests`, `qa-defects` skills |

---

## Pipeline enforcement

### `run-summary` — failures from a Playwright run → `05-run/summary.json`

- **Needed when:** story pipeline ON (D28). Code at Level 2; at Level 1 still recommended as code
  (counting re-runs by hand is error-prone).
- **Contract:** in: Playwright JSON report(s) of the first run + re-runs; out: `summary.json` with,
  per failing test, `test, file, line, project, instance, error, confirmations, passedOnAnyRun,
  evidence{screenshots,traces}`; `green: true` when nothing failed.
- **Rules:** `confirmations` = number of runs where it failed; `passedOnAnyRun` = passed in any run;
  a test skipped in all runs is not a failure; file paths normalised relative to the repo.
- **Acceptance tests:** (1) fail, fail → confirmations 2, passedOnAnyRun false; (2) fail, pass →
  passedOnAnyRun true; (3) all pass → `green: true`, empty list; (4) a skipped test is not listed;
  (5) the same title in two projects counts separately.

### `gates` — artifact validators between stages

- **Needed when:** pipeline Level 2 (D29). At Level 1 the orchestrator checks the same list by eye.
- **Contract:** `validate(stage, artifactPath) → { ok, errors[] }`.
- **Checks:** requirements: at least one `### <KEY>-AC` heading, `**Source updated:**` present.
  plan: header has `**Feature folder:**`, `**Playwright project:**`, `**Roles:**`; every AC id
  appears on an S scenario, an M check or under Open questions; every S/X has Priority and Spec; X
  scenarios carry no AC id; an `**Instances:**` restriction, if present, is in the header and names
  configured instances; a data-changing feature has a restriction to writable instances. explore:
  one condition row per AC/P id, results in the allowed set. generated: every spec under
  `tests/<feature>/`, projects exist in the Playwright config, every test tagged `@<KEY>`. triage:
  every summary failure present, `historyCheck` on every product-defect / spec-conflict,
  `clarification` on every spec-conflict.
- **Acceptance tests:** one passing fixture per stage; one failing fixture per check above, each
  producing exactly that error.

### `isolation-guard` — PreToolUse hook that keeps stages blind to what they must not see

- **Needed when:** pipeline Level 2 (D29).
- **Contract:** `node scripts/qa-harness/guard.js --role <role>`; reads the hook JSON on stdin; if
  `.qa-runs/.active.json` is absent → allow; else deny tool calls touching the role's forbidden
  paths, printing a JSON deny decision with the reason.
- **Forbidden:** generator → `01-requirements/`; healer → `01-requirements/`, `02-plan/`, promoted
  plan copies under `specs/`, and searches rooted at the repo root or `specs/`; reporter → everything
  except its inputs; every role → other keys' runs, archived runs, other stages' answers.
- **Acceptance tests:** each role × forbidden path → deny; own inputs → allow; no active marker →
  allow; Bash/PowerShell commands naming a forbidden path → deny; Glob is not checked.
- **Known limit:** stops accidents, not an adversary (paths built at runtime get through). Say so.

### `defect-promotion` — triage + explore findings → `07-defects/defects.json`

- **Needed when:** story pipeline ON. Code recommended at both levels (this decides what reaches the
  tracker).
- **Contract:** in: `triage.json`, `explore.json`, config (`minConfirmations`, `closedStatusWords`);
  out: `{ defects[], clarifications[], withheld[{ item, reason }] }`.
- **Rules:** the promotion policy in `qa-defects`: product-defect + never passed + confirmations ≥
  min + historyCheck present + no closed same-symptom match unless `regressionOf`; spec-conflict →
  clarification; explorer findings use `reproductions` as confirmations and
  `reproducedEveryTime: false` → withheld as flake.
- **Acceptance tests:** (1) clean product-defect → defect; (2) passedOnAnyRun → withheld (flake);
  (3) confirmations below min → withheld; (4) no historyCheck → withheld; (5) closed same-symptom
  match, no regressionOf → withheld; (6) same with regressionOf → defect; (7) spec-conflict →
  clarification; (8) a status like "Dev Done" is open, "Won't Fix" is closed.

### `history-check` — search the tracker before calling a bug

- **Needed when:** tracker is Jira (Q18). *Rule* in `qa-defects`; without a tracker, healer and
  explorer verdicts are "suspected" only.
- **Check:** the healer eval case "closed issue, same symptom" (if `healer-eval` is ON) must score
  `spec-conflict`.

---

## Data and environments

### `data-cleanup` — tests delete what they create, in the same run

- **Needed when:** Q14 = tests may create data.
- **Contract:** a fixture/helper that registers every created record (`track(kind, id)`) and deletes
  them in teardown, even when the test fails; an optional teardown project that removes records with
  the run's unique prefix left by a crashed run (only that run's prefix, never other data).
- **Rules:** unique per-run prefix on created names; never touch records without the prefix; never
  touch protected accounts; tests use their own created data, never pre-existing instance data.
- **Acceptance tests:** create → test fails → record still deleted; two parallel runs do not delete
  each other's records; a record without the prefix is never deleted.

### `instance-lock` — one run per shared instance at a time

- **Needed when:** D07 = runs on the same instance interfere. **Off by default.**
- **Contract:** acquire `<instance>` lock (file or shared store) with holder name and start time
  before a run; release after; stale locks older than a configured time can be taken over after the
  person confirms; the orchestrator reports "held by X since T" and asks wait · stop.
- **Acceptance tests:** acquire free → ok; acquire held → refused with holder; release → free;
  stale → offered for takeover; release by non-holder → refused.

---

## Running and reporting

### `runner` — one command for regression runs

- **Needed when:** D35 (any regression running beyond single specs). Code.
- **Contract:** `npm test -- <instance>:<suite>[:headed]` → resolves the Playwright projects for that
  feature × instance from config and runs them; `repeat:<n>` (D36) runs n times and merges results;
  `all` runs every feature allowed on the instance; refuses a data-changing suite on a read-only
  instance; output under `paths.output`.
- **Acceptance tests (resolution only, no browser):** `qa:orders` → the right project names;
  unknown instance/suite → clear error; data-changing suite on read-only instance → refused;
  `repeat:3` → three runs planned.

### `regression-report` — stakeholder summary of a regression run

- **Needed when:** D37 = PDF or HTML summary.
- **Contract:** in: merged Playwright JSON results; out: `paths.output/reports/<date>-<instance>.(pdf|html)`
  from a fixed template: totals (passed / failed / flaky / skipped), per-feature table, failures with
  one-line error, environment, date, run command. Data fields only: no commentary added by the AI.
- **Acceptance tests:** a fixture result set renders every template field; zero failures renders
  the "all passed" variant; skipped and flaky are counted separately.

### `regression-defects` — tracker drafts from a regression run

- **Needed when:** D38 = yes and a tracker exists.
- **Contract:** in: a regression run's results; the `healer` (ad-hoc) classifies failures first;
  out: drafts in the Reporter format for `product-defect` rows only; filing goes through the
  `reporter` agent's approval phase. Never files directly.
- **Check:** a run with only flakes produces no drafts.

### `readiness-check` — is a story's new test set ready for regression?

- **Needed when:** D32 = yes.
- **Contract:** run the story's `@<KEY>` specs `pipeline.promoteRepeat` times per chosen instance;
  check every test is tagged; check `gates.codeReview` is done; run existing suites that share
  changed page objects / fixtures / data; out `09-closeout/readiness.json` `{ verdict: ready |
  not-ready, reasons[], candidateFiles[] }`.
- **Acceptance tests (decision logic):** all green + tagged + reviewed → ready; one flaky repeat →
  not-ready "unstable"; review pending → not-ready; shared suite red → not-ready naming it.

### `traceability` — AC → scenario → spec → result → bug → manual check

- **Needed when:** D33 = yes.
- **Contract:** in: run folders for the given keys; out: `paths.output/traceability/<name>.md`, one
  row per condition, plus "no run for" keys. Includes **ac-diff**: conditions added / removed /
  changed between a run and its archived predecessor.
- **Acceptance tests:** a condition covered by two specs lists both; a manual-only condition shows
  its M check; a key with no run is listed; ac-diff detects add, remove, text change.

### `retest` — re-run the tests linked to a fixed bug

- **Needed when:** D34 = yes.
- **Contract:** find tests from `filed.json` of any run (archived included) and specs tagged
  `@<BUG-KEY>`; run them; verdict `pass | fail | inconclusive` (inconclusive when the test is still
  `test.fixme()` for that bug); save `.qa-runs/_retest/<BUG-KEY>/latest.json`.
- **Acceptance tests:** linking from a filing; linking from a tag; fixme → inconclusive.

### `tracker-status` — QA status moves, always asked

- **Needed when:** D27 = yes. *Rule* (`qa-tracker-status` skill); delete the skill when off.

---

## Harness maintenance

### `healer-eval` — offline scoring of the healer's verdicts

- **Needed when:** D39 = yes.
- **Contract:** `evals/healer/cases/*.json`, each a **fictional** failure: the evidence a diagnosis
  would collect, what a tracker search returns, and the expected verdict (+ `regressionOf`,
  `sameSymptom`, whether a clarification is required). A runner sends the healer's real instructions
  + one case to the model with no tools, parses the triage row, and scores deterministically:
  verdict, honest history (no invented issues, statuses copied exactly), sameSymptom, regressionOf,
  usable clarification, and what `defect-promotion` does with it. `--runs n` repeats;
  `--ablate history` removes the History check from the instructions and **must** score worse (if it
  scores 100%, the cases are too easy). Results gitignored.
- **Starter cases (one per kind):** stale locator (test-defect) · intermittent timeout (flake) · new
  bug (product-defect) · open duplicate (product-defect, dedupe) · came back after fix
  (product-defect + regressionOf) · behaviour changed on purpose (spec-conflict) · unclear
  (spec-conflict).
- **Rule:** when the healer gets a real run wrong, add a fictional case of the same kind. A case
  validator rejects keys matching the real `tracker.projectKey`.

### `harness-self-tests` — keep the harness honest

- **Needed when:** D40 = yes.
- **Checks (node tests):** each invariant id I1–I7 is defined only in `qa-invariants` (others cite
  ids); agents and skills contain no real ticket key of `tracker.projectKey` (placeholders only); no
  `{{PLACEHOLDER}}` left; exactly the six role agents and one orchestrator skill exist; at Level 2
  every agent carries the guard hook for its own role; config validates.
