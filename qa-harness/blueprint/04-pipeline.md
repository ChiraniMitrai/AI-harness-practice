# 04 — Story pipeline

Turns a tracker story into: tested-by-hand results, filed defects, and regression tests for the
conditions that passed. **Test by hand first; automate for regression only.** A condition that fails
by hand gets a bug now and its automated test after the fix.

## Stages

| # | Stage | Worker | Reads (only) | Writes | Gate |
| --- | --- | --- | --- | --- | --- |
| 1 | `requirements` | agent `requirements` | the tracker story | `01-requirements/story.md` | auto: passes when AC headings exist |
| 2 | `plan` | agent `planner` | `01-requirements/story.md` | `02-plan/plan.md` | **human approves** |
| 3 | `explore` | agent `explorer` | `02-plan/plan.md` + `01-requirements/story.md` | `03-explore/explore.json` + QA report | **human approves** |
| 4 | `generate` | agent `generator` | `02-plan/plan.md` only (+ regression scope) | specs, page objects, `04-generate/generated.json` | code review + human go-ahead to run |
| 5 | `run` | orchestrator / driver | `generated.json` | `05-run/summary.json` | — |
| 6 | `triage` | agent `healer` | `05-run/summary.json` + failing specs | `06-triage/triage.json` | only when the run is red |
| 7 | `defects` | orchestrator / driver | explore findings + triage | `07-defects/defects.json` | **human approves** |
| 8 | `report` | agent `reporter` | `07-defects/defects.json` | `08-report/drafts.md` → `filed.json` | **human approves the exact drafts** |

Stages 4–6 run only for conditions that **passed** in `explore`, and only when the goal includes
regression tests. If none passed, go from `explore` straight to `defects`.

## Run folder

```
.qa-runs/<KEY>/
  state.json            # stage, status, goal, history
  STATUS.md             # human-readable status
  _inbox/
    handoff.json        # { stage, subagentType, prompt } for the next agent stage
    questions.json      # at most 3 blocking questions from the current stage
    answers.json        # the person's answers, keyed by question id
  01-requirements/ 02-plan/ 03-explore/ 04-generate/ 05-run/ 06-triage/ 07-defects/ 08-report/
  09-closeout/          # manual checks, readiness verdict
.qa-runs/_retest/<BUG-KEY>/latest.json
```

Promoted copies (tracked): `specs/<feature>/<KEY>.md` (approved plan), `specs/<feature>/<KEY>.manual.md`.

## State machine

`state.json.status` is one of:

| Status | Orchestrator does |
| --- | --- |
| `needs-handoff` | Spawn a **fresh** subagent with `handoff.json` (`subagentType`, `prompt` verbatim). Then advance. |
| `needs-input` | Ask the person the questions (one prompt, ≤ 3), write `answers.json`, advance. Never answer for them. |
| `awaiting-approval` | Show the stage digest; ask Approve · Change something · Stop. |
| `blocked` | Explain the error in plain words; offer retry-after-fix · skip stage · stop. |
| `done` | Close-out, then the final summary. |

**Goal** (set at start, changeable mid-run): `stopAfter` (a stage or none), `tracker: never|ask`,
`regression: yes|no`, `instance`.

## Isolation (why stages must not see everything)

- `generate` never reads the story (only the approved plan): tests follow the reviewed plan, not raw
  ticket wording.
- `triage` never reads the story or the plan: it judges from the app and the test, so it cannot
  "fix" a test to match its own expectations.
- `report` reads only the approved defect list.
- No stage reads another story's run, archived runs, or another stage's answers.

Enforce it with a **PreToolUse guard hook** in each agent's frontmatter that denies the stage's
forbidden paths. The hook acts only while a pipeline stage is active: the orchestrator writes
`.qa-runs/.active.json` (`{ key, stage }`) before a handoff and removes it after; with no active
stage (ad-hoc mode) the hook allows everything. The guard stops accidents, not adversaries.

## Artifact contracts

### `01-requirements/story.md`

Header: `**Instances:**`, `**Roles:**`, `**Source updated:**` (the story's last-updated timestamp,
copied exactly, for drift detection). Sections: Ticket · Attachments and design sources (readable /
unread) · Intention · Testable conditions · Out of scope · Actors · Preconditions · Open questions ·
Parked for human decision · Planner instructions. Each condition:

```markdown
### <KEY>-AC1 — <short title>
**Criterion:** <one testable statement>
**Observable:** <what a tester sees; behaviour, not a selector>
**Source:** summary | description | AC | attachment:<file> | comment
**Instances:** all (unconfirmed) | <list + reason>
**Roles:** <roles> | unspecified
**Priority:** must | should | could
```

Preconditions use `<KEY>-Pn`. Ids never change meaning. Linked issues and comments are **Parked**
unless the person promotes them.

### `02-plan/plan.md`

Header (above the first `##`): `**Feature folder:**`, `**Playwright project:**`, `**Roles:**`, and
`**Instances:**` (a *restriction*, required when the suite changes data). Sections in order:
Conventions (I1–I7) · Surface explored · Scenarios · Suggested coverage (outside the ACs) · Manual
only · Per-instance observations · Open questions.

```markdown
### S1. <title>
**Covers:** <KEY>-AC1, <KEY>-P1
**Priority:** must | should | could
**Spec:** `tests/<feature>/<scenario>.spec.ts`
**Role / project:** …
**Steps:** 1. … 2. …
**Expected:** …
```

Suggested coverage uses `### X1.` with `**Risk:**` and never an AC id. Manual checks use
`### M1 — <what>` with `**Covers:**`, `**Why manual:**`, steps, expected.

### `03-explore/explore.json`

```json
{
  "key": "<KEY>",
  "instance": "<instance>",
  "conditions": [{ "id": "<KEY>-AC1", "result": "pass|fail|blocked|not-tested", "evidence": "…", "scenario": "S1" }],
  "findings": [{
    "title": "…", "verdict": "product-defect|spec-conflict|observation",
    "acIds": ["<KEY>-AC1"], "steps": ["…"], "expected": "…", "actual": "…",
    "reproductions": 2, "reproducedEveryTime": true, "screenshots": ["…"],
    "historyCheck": { "query": "…", "matches": [] }, "clarification": null
  }],
  "created": ["…"], "cleanedUp": ["…"]
}
```

A defect must reproduce from a fresh start at least twice; if it ever does not, it is held as a flake.

### `04-generate/generated.json`

`{ key, specs: [{ file, covers: [ids], tags }], pageObjects: [...], dataFiles: [...], projects: [real Playwright project names], gates: { lint, typecheck, codeReview: "pending" }, skippedScenarios: [{ id, reason }] }`.
Every test is tagged `@<KEY>` and `@<priority>`; X scenarios also `@implicit`.

### `05-run/summary.json`

Per failing test: `test`, `file`, `line`, `project`, `instance`, `error`, `confirmations` (failed
runs), `passedOnAnyRun`, evidence paths. Produced from Playwright's JSON report, never by an agent.

### `06-triage/triage.json`

```json
{ "key": "<KEY>", "healed": [{
  "test": "…", "file": "…", "project": "…", "instance": "…",
  "verdict": "test-defect|product-defect|flake|spec-conflict",
  "confirmations": 2, "passedOnAnyRun": false,
  "instancesFailed": [], "instancesPassed": [], "acIds": [],
  "signature": "short-stable-id", "diagnosis": "…", "error": "…",
  "historyCheck": { "query": "…", "matches": [{ "key": "…", "status": "…", "statusCategory": "…", "summary": "…", "sameSymptom": true }] },
  "regressionOf": null, "clarification": null, "renamedTo": null
}]}
```

`file`, `confirmations`, `passedOnAnyRun` are copied from the summary unchanged. Every
`test-defect` is re-run once after triage to confirm the fix.

### `07-defects/defects.json`

Built mechanically (no agent) by the **promotion policy**:

- A failure becomes a defect only if: verdict `product-defect`, never passed on a re-run, enough
  confirmations, a `historyCheck` is recorded, and no **closed** same-symptom match unless
  `regressionOf` names it.
- `spec-conflict` never becomes a bug: it becomes a **clarification** (a question on the story).
- Everything else is listed as withheld, with the reason.

### `08-report/drafts.md` → `filed.json`

Drafts list every intended write with exact content. `filed.json` accounts for every input defect
and clarification: `filed`, `comments`, `deduped`, `verification`, `approval`.

## Verdicts and the history check

| Verdict | Meaning |
| --- | --- |
| `test-defect` | The test's assumption was wrong; fixed (in page object / data first, spec last) |
| `product-defect` | Product misbehaves against a requirement nobody changed |
| `flake` | Intermittent or environmental (`passedOnAnyRun`) |
| `spec-conflict` | Product consistently differs from the requirement and it is unclear which is right |

**History check** (required before `product-defect` or `spec-conflict`): search the tracker for bugs
in **any** status with the same symptom (behaviour words, 2–3 searches), open plausible hits, record
query and matches.

| History shows | Verdict |
| --- | --- |
| Nothing with the same symptom | `product-defect` |
| An open bug, same symptom | `product-defect` (reporter dedupes to a comment) |
| A closed issue, same symptom | `spec-conflict`, unless it was fixed and came back → `product-defect` + `regressionOf` |
| Unsure | `spec-conflict` |

## Close-out (after `done`)

1. **Manual checks**: export the plan's M checks as a checklist; record results the person reports.
2. **Story status**: propose the QA status (fail if a filed bug fails an AC; success only when
   nothing is open); ask; move.
3. **Regression readiness** (asked first): run the story's specs N times per instance, check tags
   and code review, run suites the change touches; verdict `ready` / `not-ready` with reasons.
4. **Traceability matrix**: AC → scenario → spec → result → bug → manual check.

## Other flows

- **Retest a bug**: find tests linked to the bug (filings + `@<BUG-KEY>` tags), move to QA in
  progress (asked), run them, propose the result status (asked), offer a retest comment (asked).
- **Rerun a story**: archive the old run (never delete), diff the conditions against the archive.
- **Story drift**: before continuing a run, compare the story's change log after `Source updated`;
  a description or AC change means the extract may be stale: offer start-over.
