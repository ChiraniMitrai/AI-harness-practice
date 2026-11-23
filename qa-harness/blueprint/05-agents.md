# 05 — Agents, skills and the orchestrator

## No duplicate agents

**One agent per role.** An agent is defined by *what it does*, not by *who calls it*. Do not create a
"story" planner and a separate "interactive" planner, or a pipeline healer and a maintenance healer:
that doubles the files, lets the copies drift apart, and makes it unclear which one a request should
use. Each agent has **two modes** chosen by its input:

| Mode | Triggered when the prompt… | Input | Output | Human checkpoints |
| --- | --- | --- | --- | --- |
| `story` | names a run artifact path under `.qa-runs/<KEY>/` | the stage's declared input file | the stage's artifact at the given absolute path | via `_inbox/questions.json`; the orchestrator owns the gates |
| `ad-hoc` | names a feature, URL, plan item or failing tests | the person's request | files in the repo + a chat report | the boundary table in the agent's skill section; STOP and return the question |

The method (how to plan, explore, generate, heal, report) is identical in both modes and lives in the
skills. The agent file holds only: role, the two mode rows (inputs/outputs), tools, boundaries.

### Duplication check (run after setup and after any agent change)

1. List every agent's `name` and first sentence of `description`. No two may describe the same job.
2. No agent name differs from another only by a prefix/suffix (`x` vs `story-x`, `x-v2`).
3. Every rule appears in exactly one skill; agents reference rules by skill + section, never copy them.
4. Exactly one orchestrator skill exists; no orchestrator agent or duplicate command.
5. Exactly one setup skill (`qa-harness-setup`); setup questions live only there.

## Roster

| Agent | Role | Browser | Tracker access | Model tier |
| --- | --- | --- | --- | --- |
| `requirements` | Story → testable conditions (`<KEY>-ACn`) | no | read story, comments, attachments | standard |
| `planner` | Conditions or a feature → test plan, after exploring the live app | yes (explore) | none | strongest |
| `explorer` | Test the plan **by hand** in the live app; judge each condition | yes | read-only (history check) | standard |
| `generator` | Plan → page objects, data, specs (one scenario at a time) | yes (validate locators) | none | standard |
| `healer` | Failing tests → diagnose, fix test-defects, classify the rest | yes (debug) | read-only (history check) | standard |
| `reporter` | Approved defects → tracker drafts → file on approval | no | read + write (after approval only) | standard |

`run` and `defects` are mechanical stages (orchestrator or driver), not agents.

### Mode notes per agent

- **planner** — story: input `01-requirements/story.md`, writes `02-plan/plan.md`, scenarios carry
  AC ids. ad-hoc: input is the person's feature/URL, scenario ids `S1…`, saves
  `specs/<feature>/<scope>-test-plan.md`; never overwrites a feature's curated catalog plan.
- **explorer** — story only (by-hand testing of a story). For ad-hoc exploratory testing the person
  can still call it with a feature and a checklist; same method, report in chat.
- **generator** — story: all S/X scenarios of the approved plan (or the regression scope), writes
  `generated.json`. ad-hoc: one plan item from the prompt (suite, test name, file, seed, steps); no
  manifest; asks before registering a new feature folder in config.
- **healer** — story: input `05-run/summary.json`, writes `triage.json`, runs the history check.
  ad-hoc: input is the named failing tests (start with one focused run), report in chat; without
  tracker access, `product-defect` / `spec-conflict` are *suspected* only and the test is not bent.
- **reporter** — story: `07-defects/defects.json`. ad-hoc: defects from a regression run report the
  person points at. Two phases always: draft → approval → file.

## Frontmatter template

```yaml
---
name: <role>
description: <one sentence: what it does>. Modes: story (prompt names .qa-runs/<KEY>/ paths) and ad-hoc (prompt names a feature, plan item or failing tests).
tools: <only what the role needs: file tools + the role's browser/tracker tools>
model: <tier>
hooks:
  PreToolUse:
    - matcher: "^(Read|Edit|MultiEdit|Write|Grep|Bash|PowerShell)$"
      hooks:
        - type: command
          command: node
          args: ["${CLAUDE_PROJECT_DIR}/scripts/qa-harness/guard.js", "--role", "<role>"]
          timeout: 10
---
```

(The hook only applies when Level 2 tooling exists; with Level 1, omit it and rely on the prompt's
boundaries.)

## Human-in-the-loop from a subagent

A subagent cannot prompt the person. At each checkpoint it STOPs and returns its findings plus one
explicit question as its final message; the main chat relays it and re-invokes the agent with the
answer. In story mode it writes `_inbox/questions.json` (≤ 3) instead. Agents never answer their own
questions and never treat an earlier stage's answer as approval.

Ad-hoc checkpoints (defined in the skill section of each role):

| Role | Checkpoints |
| --- | --- |
| planner | conventions → surface explored → scenario titles → instances to explore → per-instance table → full draft |
| generator | page objects + tiers → created files + type-check → instances → per-instance table → full spec + gate results |
| healer | tests to run → failures found → diagnosis + verdict → each edit → result after each fix |

## Skills

| Skill | Holds | Used by |
| --- | --- | --- |
| `qa-orchestrator` | Goal intake, routing (story / feature / heal / retest / release view), driving stages, digests, close-out, decisions table | main chat only |
| `qa-invariants` | I1–I7 (the only copy) | all agents |
| `qa-requirements` | Story extract schema and fetch rules | `requirements` |
| `qa-ui-tests` | Seeds, side effects, test-run limits; sections Planner / Explorer / Generator / Healer, each with both modes and ad-hoc checkpoints | `planner`, `explorer`, `generator`, `healer` |
| `qa-defects` | Verdicts, history check, triage JSON, reporter phases, tracker conventions (from config), dedupe | `explorer`, `healer`, `reporter` |
| `qa-tracker-status` | QA status moves: propose, check current status, find transition, ask, move, record (only when module `tracker-status` is on) | main chat only |
| `qa-harness-setup` | Requirements for the harness itself: interview, decisions, module plan; reconfigure later | main chat only (setup / reconfigure) |

## The orchestrator

**One** orchestrator, as a **skill** run by the main chat (`/qa`), because a subagent cannot spawn
other subagents. It routes every request:

| The person wants | Route |
| --- | --- |
| test / retest / continue a story | story pipeline (`04-pipeline.md`) |
| tests for a feature with no story | `planner` (ad-hoc) → `generator` (ad-hoc, per item) → gates → `healer` if red |
| fix failing existing tests | `healer` (ad-hoc) |
| retest a fixed bug | retest flow |
| coverage for a release | traceability matrix over the release's stories |

It never does a stage's work itself (the chat may hold context the stage must not see), never
auto-approves a checkpoint, and keeps a todo list per queue item so long runs survive compaction.
There is no separate orchestrator command or agent.
