---
name: qa-harness-setup
description: >-
  The /qa-harness-setup command: sets up the QA harness in this repo from the kit in qa-harness/
  (first time), changes it later (reconfigure), or shows what is set up (status). Interviews the
  person about their project and needs, records every variable and decision, decides which harness
  modules to build, and drives qa-harness/BOOTSTRAP.md. Use when the person types /qa-harness-setup
  or asks to set up, install, reconfigure or check the QA harness ("set up the QA harness", "add the
  staging instance", "we now need PDF reports", "what modules are on?"). Run in the MAIN chat only:
  it must ask the person questions.
argument-hint: "[status | reconfigure <what>]"
---

# /qa-harness-setup

This is the **single entry point** of the QA harness kit kept in this repo:

```
<repo>/
  .claude/skills/qa-harness-setup/SKILL.md   ← this command
  qa-harness/
    BOOTSTRAP.md                             ← the setup phases
    blueprint/                               ← method, contracts, module catalog
    templates/                               ← agents, skills, config templates
```

Main chat only (a subagent cannot ask the person questions). Keep `qa-harness/` and this skill
tracked in git so the whole team shares one blueprint.

## Pick the mode

| Situation | Mode |
| --- | --- |
| Argument `status`, or the person asks what is set up | **Status** |
| No `qa-harness.config.json` at the repo root (or it is incomplete) | **First-time setup** |
| Config exists and the person wants a change (argument `reconfigure <what>` or their words) | **Reconfigure** (section at the end) |
| Config exists and no change asked | Show **Status**, then ask: reconfigure something · nothing |

`qa-harness/` missing → say the kit is not in this repo and ask the person to unzip it into the repo
root; stop.

### Status

Read `qa-harness.config.json` and `qa-harness.decisions.md` and show in a few lines: product,
instances (writable or read-only), roles, tracker, pipeline level, flows, modules ON / OFF with the
reason, any `assumed — confirm later` answers, and the agents and skills present in `.claude/`.
Change nothing.

### First-time setup

Read `qa-harness/BOOTSTRAP.md` fully and follow its phases in order, stopping after each one for the
person's go-ahead. Its **Phase 2 is the interview below**. Resume support: if some phases were done
in an earlier session (files exist), say which, and continue from the first unfinished phase.

## The interview

You gather **what this project needs** from the harness, so that only the useful parts get built.
The harness is not one fixed package: the core is always built, every optional module is built only
when an answer here calls for it.

## Outputs

| File | What | Tracked |
| --- | --- | --- |
| `qa-harness.config.json` | every value (schema: `qa-harness/blueprint/06-config.md`), including `modules` | yes |
| `qa-harness.decisions.md` | every decision, the answer, the reason, the date, and what it switches on or off | yes |
| `.env.example` | env var **names** only | yes |

`qa-harness.decisions.md` format, one block per decision:

```markdown
### D07 — Concurrent runs on a shared instance
**Answer:** No — one tester per instance at a time
**Reason:** small team, each tester has their own instance
**Effect:** module `instance-lock` OFF
**Decided:** 2026-01-15 by <tester name>
```

## How to interview

1. **Discover first.** Read the repo, `.env.example`, existing config and `qa-harness.decisions.md`
   (on a reconfigure: change only what the person asked about; show the current answer first).
2. **Ask only what you could not find.** Group up to 4 questions per prompt, with concrete options,
   the recommended one first and marked *(Recommended)*, each option saying what it switches on.
3. **Never ask for secrets** (passwords, tokens, OTPs). Ask for env var *names* only.
4. **Explain consequences in one line** when an answer turns a module on or off.
5. **Play it back.** After all sections, show a summary: values, decisions, and the module plan (ON /
   OFF with the reason). Change what the person corrects. Write the files only after their yes.
6. **Unsure answers** get the recommended default, recorded as `assumed — confirm later`, and are
   listed in the handover.

## Sections and questions

`→` shows what an answer drives (config path or module from `qa-harness/blueprint/07-modules.md`).

### S1 — Project and team

| # | Question | Options (recommended first) | → |
| --- | --- | --- | --- |
| Q1 | Product name? | free text | `product.name` |
| Q2 | How many people will run the harness? | just me · 2–5 · more than 5 | informs D07, D16 |
| Q3 | What should the harness mainly do for you? (multi-select) | test stories from the tracker · write regression tests for features · fix failing tests · regression reports for stakeholders | which flows to enable (`pipeline.flows`) |

### S2 — Environments

| # | Question | Options | → |
| --- | --- | --- | --- |
| Q4 | Which instances / environments will you test? | list (e.g. `qa`, `staging`, `client-a`) | `instances[].name` |
| Q5 | For each: env var holding its base URL? | e.g. `QA_URL` | `instances[].baseUrlEnv` |
| Q6 | Which instances may tests change data on? | per instance: writable · read-only | `instances[].writable` |
| Q7 | Does any instance mirror another one's UI and data? | no · yes, `<a>` mirrors `<b>` | `instances[].cloneOf` |
| Q8 | Safe default instance for data-changing tests? | one writable instance | `product.defaultInstance` |
| D07 | Can two people (or a person and CI) run tests on the **same** instance at the same time, and would that break tests? | no, never happens *(Recommended for small teams)* · yes, and runs interfere | module `instance-lock` |

### S3 — Accounts and access

| # | Question | Options | → |
| --- | --- | --- | --- |
| Q9 | Roles tests sign in as? | list (e.g. admin, editor, viewer) | `roles[].name` |
| Q10 | Env var names for each role's email and password? | naming pattern, e.g. `<INSTANCE>_ADMIN_EMAIL` | `roles[].emailEnv/passwordEnv` |
| Q11 | Which roles exist on which instances? | matrix | `instances[].roles` |
| Q12 | Do the test accounts use SSO or MFA? | no, plain login · SSO · MFA | login approach (BOOTSTRAP Phase 1.5 D2) |
| Q13 | Shared accounts or records the harness must never change? | list / none | `protected` |
| Q14 | May tests create their own data (and delete it in the same run)? | yes, on writable instances · no, read-only tests only | module `data-cleanup` ON/OFF; Manual-only rules |

### S4 — Features

| # | Question | Options | → |
| --- | --- | --- | --- |
| Q15 | Features to cover first, and where each exists? | list × instances | `features[]` |
| Q16 | Which of them create, edit or delete data? | per feature | `features[].changesData` |
| Q17 | A real page for the sample page object + spec? | page name / URL | BOOTSTRAP Phase 4 |

### S5 — Issue tracker

Skip the rest of this section if Q18 is "none".

| # | Question | Options | → |
| --- | --- | --- | --- |
| Q18 | Issue tracker? | Jira · none for now | `tracker.type`; modules `history-check`, reporter |
| Q18b | Does your organisation allow the Atlassian MCP (an Atlassian admin may need to approve it)? | yes · not sure · no → no tracker for now | BOOTSTRAP Phase 1.5 D1 |
| Q19 | Jira site and project key? | text | `tracker.site`, `projectKey` |
| Q20 | Story and bug issue types? | read from Jira metadata, confirm | `storyIssueType`, `bugIssueType` |
| Q21 | Bug summary format? | `[Area] what broke` · team format | `summaryFormat` |
| Q22 | Labels on harness-filed bugs? | always · release label proposed / not · never used | `labels` |
| Q23 | Custom fields to fill on bugs (e.g. Raised By)? | read from Jira metadata, confirm | `customFields` |
| Q24 | Link types: bug failing an acceptance criterion / related? | read link types, confirm (e.g. Blocks / Relates) | `links` |
| Q25 | QA statuses used (in progress, passed, failed, retest failed) and statuses never to propose? | read the workflow, confirm | `statuses` |
| D26 | Should the harness ever file in the tracker? | draft only, I file myself *(Recommended to start)* · file what I approve | `pipeline.defaultTracker` |
| D27 | Should the harness move ticket statuses (always asking first)? | yes · no, I move them | skill `qa-tracker-status` ON/OFF |

### S6 — Pipeline and quality gates

| # | Question | Options | → |
| --- | --- | --- | --- |
| D28 | Test stories end to end (requirements → plan → by-hand testing → defects → regression tests)? | yes · no, ad-hoc agents only | story pipeline ON/OFF |
| D29 | How strictly must the pipeline be enforced? | AI-followed rules (Level 1) *(Recommended to start)* · code-enforced gates and isolation (Level 2) | `pipeline.level`; modules `gates`, `isolation-guard`, `defect-promotion`, `run-summary` as code |
| D30 | Who reviews generated tests? | the `/code-review` skill · a human reviewer · both | I7 gate wording |
| D31 | Failed runs needed before a failure can become a bug? | 2 *(Recommended)* · 1 · 3 | `pipeline.minConfirmations` |
| D32 | After a story is done: check regression readiness (repeat runs, tags, review) before merging? | yes · no | module `readiness-check` |
| D33 | Coverage view per story / release (AC → test → result → bug)? | yes · no | module `traceability` |
| D34 | Retest fixed bugs through linked tests? | yes · no | module `retest` |

### S7 — Running and reporting regression

| # | Question | Options | → |
| --- | --- | --- | --- |
| D35 | How will regression suites be run? | from the chat / npm scripts · also in CI | module `runner`; CI notes |
| D36 | Need repeat runs to catch flakes (e.g. run a suite 3×)? | yes · no | `runner` repeats option |
| D37 | Regression report for stakeholders? | none (Playwright HTML is enough) · PDF summary · HTML summary | module `regression-report` |
| D38 | Draft tracker bugs from a regression run's failures? | yes (drafts, approved before filing) · no | module `regression-defects` |

### S8 — Harness maintenance

| # | Question | Options | → |
| --- | --- | --- | --- |
| D39 | Measure the healer's verdict quality with an offline eval when its instructions change? | yes *(Recommended when the healer files bugs)* · no | module `healer-eval` |
| D40 | Guard tests for the harness itself (one copy of each rule, no real ticket keys in agents/skills)? | yes *(Recommended)* · no | module `harness-self-tests` |
| D41 | Existing agents/skills in the repo: merge the harness into them? | merge (never duplicate) · keep theirs, add only missing roles | Phase 5 |
| Q42 | Commands for type-check, lint, run one spec (if the repo does not show them)? | text | template placeholders |
| Q43 | Will commits / PRs be made from this machine by the harness (always asked first)? | no · yes | `gh` login (Phase 1.5 D3); readiness-check commit step |

## Module plan

Build the plan from the answers using the **Needed when** column of `qa-harness/blueprint/07-modules.md`.
Write it to `qa-harness.config.json`:

```json
"modules": {
  "core":     ["framework", "agents", "orchestrator"],
  "enabled":  ["run-summary", "defect-promotion", "history-check", "traceability"],
  "disabled": { "instance-lock": "D07: one tester per instance", "regression-report": "D37: none" }
}
```

Every disabled module has the decision id and reason. Show the plan to the person before writing.

## Reconfigure

When run again: read `qa-harness.decisions.md`, show the decisions related to the request, ask only
what changes, update both files (keep old decisions, mark them `superseded by Dxx`), and list the
build work the change causes (modules to add or remove, config, `.env.example`). Do the build only
after the person's yes, following `qa-harness/blueprint/07-modules.md`.
