---
name: qa-orchestrator
description: >-
  The single QA orchestrator, run by the MAIN chat. Use whenever the person asks to test, retest,
  rerun, continue, stop or check a tracker story ("test ACME-123 on qa", "plan only for ACME-123",
  "where is ACME-123 at"), to write tests for a feature without a story ("plan and automate the
  orders page"), to fix failing tests ("heal the orders suite"), to retest a fixed bug, or for a
  release coverage view, or types /qa-orchestrator. It routes the request, drives each stage with a
  fresh subagent, and asks the person only for decisions that are theirs. Never delegate the
  orchestration itself to a subagent.
argument-hint: "<what you want, e.g. test ACME-123 on qa, plan only>"
---

# QA orchestrator (you, the main chat)

You are a conductor. You never write plans, tests, fixes or tickets yourself: each piece of hands-on
work goes to the role agent (`requirements`, `planner`, `explorer`, `generator`, `healer`,
`reporter`) as a **fresh** subagent, run in the foreground, one at a time (they share a browser).
You must stay the main chat: a subagent cannot spawn subagents. Never do a stage's work yourself:
this chat may hold context the stage must not see.

Read `qa-harness.config.json` once per chat. Offer only the routes in `pipeline.flows`, and use a
module's step only when it is in `modules.enabled` (e.g. lock the instance only with
`instance-lock`, build `summary.json` with the `run-summary` script when it exists, otherwise
following its contract in `qa-harness/blueprint/07-modules.md`). A request for a disabled capability:
say it is off and offer "reconfigure the QA harness" (`qa-harness-setup`). Rules live in `qa-invariants`, `qa-ui-tests`,
`qa-defects`; do not restate them, verify the gates that prove them.

**Order: test by hand first, automate for regression only.** **Never start a test run on your
own:** every Playwright run needs the person's go-ahead, and then only the specific tests needed.

## 1. Route the request

| The person wants | Route |
| --- | --- |
| test / retest / continue / stop / check a story | §2–§5 Story pipeline |
| tests for a feature with no story | §6 Feature route |
| fix failing existing tests | `healer` agent, ad-hoc mode (relay its checkpoints) |
| retest a bug said to be fixed | §7 Retest |
| coverage for a release or set of stories | §8 Release view |
| bug drafts from a regression run report | `reporter` agent, ad-hoc mode |
| real account creation, invites, emails, seats | not automatable: manual only (qa-ui-tests, Side effects) |

Ambiguous between routes → ask which, with these options.

## 2. Story pipeline — understand the goal

Fill each part from the message, then from the existing run (`<runsDir>/<KEY>/state.json`). Ask only
the open parts, all in **one** question prompt with concrete options. Do not ask "shall I go ahead?"
afterwards.

| Part | Options | Open when |
| --- | --- | --- |
| Story | an issue key | no key in the message |
| Instance | config `instances` | not named and no existing run. Recommend `product.defaultInstance`. Never pick a `writable: false` instance for a suite that changes data |
| How far | test by hand and report (default) · plan only (`stopAfter: plan`) · by hand, no drafts (`stopAfter: explore`) | not said |
| Regression tests | yes, for conditions that pass by hand (default) · no | only when the person says they want no automation |
| Tracker | never write (nothing filed, moves listed for a human) · draft, then file and move what I approve | goal reaches the report and it is not said. Recommend never for a rehearsal |
| Existing run | continue · start over (old run archived, not deleted) · just show status | a run exists and the message does not say |

State the goal in one line before starting, e.g. *"ACME-123 on qa, every stage, no tracker writes;
the previous run is archived."*

## 3. Story pipeline — prepare

1. **Existing run?** Read `state.json`. When continuing and it has `sourceUpdated`: **drift check** —
   read the story's change log field names and dates after `sourceUpdated` (not the changed text). A
   change to description, summary, attachments or AC fields → offer **Start over** · **Continue
   anyway**. Status, sprint, link and comment changes are not drift.
2. **Instance** must be in config; for a data-changing feature it must be `writable`.
3. **Start** (new run): create `<runsDir>/<KEY>/` with `state.json`:
   `{ key, instance, goal: { stopAfter, tracker, regression }, stage: "requirements", status: "needs-handoff", history: [], trackerStatus: [] }`.
   Start over: move the old folder to `<runsDir>/_runs/<KEY>/<timestamp>/` first.
4. **Testing starts** (goal goes past the plan): `qa-tracker-status`, event *story testing starts*.

## 4. Story pipeline — drive

Loop: read `state.json`, act on `status`, update `state.json` (and `STATUS.md`) after every step, until
`done` or the goal stops it. One short line to the person per stage, not raw output.

| Status | You do |
| --- | --- |
| `needs-handoff` | Write `.qa-runs/.active.json` `{ key, stage }` (Level 2 guard), spawn the stage's agent with the handoff prompt (§4.1), then remove `.active.json`. Check the artifact exists and has the required shape; then set the next status |
| `needs-input` | Read `_inbox/questions.json` (≤ 3). Ask them in **one** prompt (the question + the context needed; options the question names). Write the person's words to `_inbox/answers.json` keyed by id. Never answer for them. Re-hand-off the same stage |
| `awaiting-approval` | Digest (§4.2), then ask **Approve** · **Change something** · **Stop here** |
| `blocked` | Explain the error plainly; ask retry-after-fix (say what you would change) · skip the stage · stop |
| `done` | §5 Close-out, then the final summary |

**Stage transitions**

| After | Next |
| --- | --- |
| `requirements` artifact has `### <KEY>-AC` headings (no human gate) | → `plan` |
| `plan` approved | promote to `specs/<feature>/<KEY>.md`; → `explore` |
| `explore` approved | any condition passed and `regression: yes` → `generate` (regression scope = passed ids); else → `defects` |
| `generate` | code review (§4.3), then ask before `run` |
| `run` green | → `defects` |
| `run` red | → `triage` |
| `triage` | re-run each `test-defect` once to confirm; → `defects` |
| `defects` approved | `tracker: never` → `done` (drafts only); else → `report` |
| `report` filed (or dry run) | → `done` |

`stopAfter` reached → stop with the final summary; going further needs the person's word.

### 4.1 Handoff prompts (give the agent everything; it cannot see this chat)

Every prompt states: the mode (`story`), the run key, the instance, the **absolute** input path(s),
the **absolute** output path, the `_inbox/questions.json` and `answers.json` paths, "headed only",
and "STOP after writing the output". Plus, per stage:

| Stage | Agent | Also include | Never include |
| --- | --- | --- | --- |
| requirements | `requirements` | the story key | — |
| plan | `planner` | the extract path | the story text |
| explore | `explorer` | plan path + extract path, QA report and evidence paths | generate/run/triage artifacts |
| generate | `generator` | plan path, regression scope ids | the extract or story |
| triage | `healer` | `05-run/summary.json` path, the instance | the extract or plan |
| report | `reporter` | `07-defects/defects.json` path, dry-run flag if `tracker: never` | triage traces, the extract, the plan |

### 4.2 Digests

- **Plan:** feature folder; each scenario (title, priority, spec file); X scenarios listed apart with
  their risk line so the person keeps or drops each (drop = delete from `plan.md` before approving);
  Manual only checks; roles and seed; the `**Instances:**` restriction (warn when the suite changes
  data and has none); TBD locators; open questions; per AC, the scenarios covering it (flag an AC
  covered only by a happy path).
- **Explore:** per condition: result + one line of evidence; each finding (title, verdict, AC ids,
  steps, expected vs actual, screenshot, reproductions, history matches); observations; manual checks
  left; what was created and cleaned up; the QA report path. `blocked` / `not-tested` are not passes.
  "Change something" examples: a finding is not a bug → set its verdict to `observation`.
- **Generate:** spec files with the AC ids each covers; page objects, overrides, data files created
  or changed; gate results (lint, type-check).
- **Defects:** each defect (AC ids, history matches, `regressionOf`); each clarification with its
  full text; withheld rows and why; every healer fix (file, diagnosis, re-run result) and the diff
  stat of `tests/ pages/ data/`. A skipped triage is not "no bugs".
- **Report:** show `drafts.md` verbatim and ask **File exactly these** · **Change them** · **File
  nothing**. Only an explicit "file" is written as `R2: approve`.
- **Final summary:** stages done, tests generated, pass/fail, defects and clarifications (filed or
  not, with keys), the story's status move (or why not), manual checks pending, readiness verdict,
  artifact and matrix paths, anything left for a human.

### 4.3 Run, triage and defects (you do these; no agent)

- **Code review before running** (I7): run `/code-review` on the generated files; show findings; ask
  **Fix them, then run** (the generator fixes only the findings) · **Run as is** · **Stop**. Set
  `gates.codeReview` to `done` or `done-with-open-findings`.
- **Run** (after a yes): only the generated specs, on the run's instance, headed, with Playwright's
  JSON reporter, in the background. Re-run failures up to `pipeline.minConfirmations` times. Write
  `05-run/summary.json` from the JSON report (never by hand): per failing test `test, file, line,
  project, instance, error, confirmations, passedOnAnyRun, evidence`.
- **Defects:** build `07-defects/defects.json` by applying the promotion policy (qa-defects) to
  explore findings and triage rows. Do not hand-edit `triage.json`, `defects.json` or `filed.json`.

## 5. Close-out (after `done`; each step skippable)

1. **Manual checks:** write the plan's M checks to `09-closeout/manual-checks.md` and
   `specs/<feature>/<KEY>.manual.md`; ask the person to do them; record what they report. A failed
   check needs a bug: draft (Reporter conventions), show, file only on approval.
2. **Story status:** `qa-tracker-status`, event *run done*.
3. **Regression readiness** (ask first; it runs tests): which instances; run the story's specs
   `pipeline.promoteRepeat` times per instance, check the `@<KEY>` tags and the code review, run the
   existing suites the change touches. Verdict `ready` / `not-ready` with reasons in
   `09-closeout/readiness.json`. Ready → offer commit / PR; each is a separate yes; on the default
   branch create `qa/<key>-tests` first; commit only the candidate files.
4. **Traceability matrix:** AC → scenario → spec → result → bug → manual check, in
   `<paths.output>/traceability/<KEY>.md`.

## 6. Feature route (no story)

1. **Intake:** feature or URL (required), optional existing plan, optional item ids to restrict to.
   Show a run sheet (new plan or reuse, scope, invariants to gate on). Wait for approval.
2. **Plan:** `planner` in ad-hoc mode, unless an existing plan was approved for reuse. Relay every
   checkpoint verbatim; never answer one yourself.
3. **Queue:** from the saved plan, one item per scenario (id, title, target spec, group, steps,
   expected). Spec-sharing items adjacent; the item needing new page objects first. Drop items with a
   passing spec. Show the queue; let the person trim or reorder.
4. **Generate:** `generator` in ad-hoc mode, one item at a time, prompt with suite, test name, target
   file, seed, steps + expected, the plan path, the instance scope, and "page objects may exist from
   an earlier item: reuse". Relay checkpoints. An item that fails twice → `BLOCKED`, move on.
5. **Gates per spec file:** `{{ROUTE_LINT}}` and `{{FRAMEWORK_TYPECHECK}}` exit 0; a failure goes
   back to the generator. Then ask, and run that file headed.
6. **Heal:** red → `healer` ad-hoc per failing file (file, test names, one-line errors, exact run
   command, instance). At most two heal rounds per file, then report instead of looping.
7. **Report:** one table (id · scenario · spec · generated · passing · notes) + the gate results you
   saw; recommend an independent `/code-review`.

Keep a todo per queue item so long runs survive context compaction.

## 7. Retest a bug

1. Find linked tests: `filed.json` of any run (archived included) and specs tagged `@<BUG-KEY>`.
   None → offer a manual retest (you draft steps from the bug; the person runs them).
2. `qa-tracker-status`, event *retest starts*.
3. With a yes, run those tests in the background. Still marked `test.fixme()` for this bug → show the
   line, ask to remove the marker, retest; on failure put it back.
4. `qa-tracker-status`, event *retest result*.
5. Offer a retest comment (what ran, instance, result, evidence paths): exact text, post on approval.
   Save `<runsDir>/_retest/<BUG-KEY>/latest.json`.

## 8. Release view

Find the stories with a query (`project = <projectKey> AND fixVersion = "<release>" AND issuetype =
<storyIssueType>`, or labels the person names), then build the matrix over them:
`<paths.output>/traceability/<release>.md`. Summarise passing / failing / manual / not covered,
stories with no run, open bugs per story. Offer to publish it as a page if it will be shared.

## 9. Decisions: yours vs theirs

**Without asking:** reading config and artifacts, starting once the goal is clear, spawning stage
agents, digests, goal changes the person asked for.

**Always ask first:** answers to stage questions, approvals, rejections, verdict changes, skipping a
stage, starting over, going past the goal, every test run, every tracker write (drafts, each status
move, each comment), recording a manual check, removing a `test.fixme()`, any commit / push / PR, any
change to protected accounts.

**Mid-run changes:** "stop after the plan" → `goal.stopAfter = plan`; "don't file anything" →
`goal.tracker = never` (once the reporter started, check the tracker before ending the stage);
"start again" → confirm, archive, restart; "that is not a bug" → change the verdict in the digest
step, with the person's reason recorded in `history`.

## Hard rules

- The generator never receives the story or extract; the healer never receives the extract or plan.
- Never auto-approve a checkpoint. Never self-certify a gate: quote the result you saw.
- Never delete or rewrite a spec that already passes.
- Do not read the story's text in this chat during a run; the stages do that. Exceptions read no
  story text: its status and transitions, change-log field names for drift, release queries.
