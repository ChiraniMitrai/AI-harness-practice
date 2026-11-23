# QA harness — decisions

Every setup decision, with the answer, the reason and what it switches on or off. Change these only
through `/qa-harness-setup reconfigure <what>`; superseded decisions stay here, marked
`superseded by Dxx`.

Answers marked `assumed — confirm later` took the recommended default.

---

## S1 — Project and team

### Q1 — Product name — superseded by D44
**Answer:** Scheduler
**Reason:** name used by the stories in the KAN project (e.g. "Scheduler Dashboard")
**Effect:** `product.name`
**Decided:** 2026-11-16 by cbhagya

### Q2 — People running the harness
**Answer:** Just me
**Reason:** single tester
**Effect:** informs D07 (no instance lock)
**Decided:** 2026-11-16 by cbhagya

### Q3 — What the harness mainly does
**Answer:** test Jira stories · write regression tests for features · fix failing tests · regression reports for stakeholders
**Reason:** full QA workflow wanted
**Effect:** `pipeline.flows` = story, feature, heal (+ retest from D34, release from D33); drives D37/D38
**Decided:** 2026-11-16 by cbhagya

## S2 — Environments

### Q4 — Instances
**Answer:** one instance, `qa`
**Reason:** only one test environment
**Effect:** `instances[0].name = "qa"`
**Decided:** 2026-11-16 by cbhagya

### Q5 — Base URL env var
**Answer:** `QA_URL`
**Reason:** harness naming pattern `<INSTANCE>_URL`
**Effect:** `instances[0].baseUrlEnv`; `.env.example`
**Decided:** 2026-11-16 by cbhagya

### Q6 — Writable instances
**Answer:** `qa` is writable
**Reason:** tests may create and clean up their own data there
**Effect:** `instances[0].writable = true`; data-changing suites allowed on qa
**Decided:** 2026-11-16 by cbhagya

### Q7 — Clones
**Answer:** none
**Reason:** single instance
**Effect:** `cloneOf = null`
**Decided:** 2026-11-16 by cbhagya

### Q8 — Default instance for data-changing tests
**Answer:** `qa`
**Reason:** the only (writable) instance
**Effect:** `product.defaultInstance = "qa"`
**Decided:** 2026-11-16 by cbhagya

### D07 — Concurrent runs on a shared instance
**Answer:** No — one tester, one instance
**Reason:** Q2 = just me
**Effect:** module `instance-lock` OFF
**Decided:** 2026-11-16 by cbhagya

## S3 — Accounts and access

### Q9 — Roles
**Answer:** `scheduler`, `admin`
**Reason:** stories target the Scheduler role; admin covers non-scheduler access checks (e.g. access-restriction ACs)
**Effect:** `roles[]`
**Decided:** 2026-11-16 by cbhagya

### Q10 — Credential env var names
**Answer:** per role email + password: `<INSTANCE>_SCHEDULER_EMAIL`, `<INSTANCE>_SCHEDULER_PASSWORD`, `<INSTANCE>_ADMIN_EMAIL`, `<INSTANCE>_ADMIN_PASSWORD`
**Reason:** each account has its own password
**Effect:** `roles[].emailEnv/passwordEnv`; `.env.example`
**Decided:** 2026-11-16 by cbhagya

### Q11 — Roles per instance
**Answer:** both roles on `qa`
**Reason:** single instance
**Effect:** `instances[0].roles`
**Decided:** 2026-11-16 by cbhagya

### Q12 — SSO / MFA
**Answer:** plain email + password
**Reason:** test accounts have no SSO/MFA
**Effect:** scripted login per role in `tests/_setup/auth.setup.ts`, storage state saved under `.auth/` (gitignored)
**Decided:** 2026-11-16 by cbhagya

### Q13 — Protected accounts / records
**Answer:** both test accounts (scheduler, admin)
**Reason:** shared accounts; changing them breaks every test
**Effect:** `protected.accounts`; never change their profile, roles, permissions or owned data
**Decided:** 2026-11-16 by cbhagya

### Q14 — Tests create their own data
**Answer:** Yes, on qa (created and deleted in the same run)
**Reason:** qa is writable; operation-lists needs data
**Effect:** module `data-cleanup` ON
**Decided:** 2026-11-16 by cbhagya

## S4 — Features

### Q15/Q16 — First features and data changes
**Answer:** `dashboard` (all instances, read-only) · `operation-lists` (qa, changes data)
**Reason:** first story (Scheduler Dashboard) and its linked operation lists
**Effect:** `features[]`
**Decided:** 2026-11-16 by cbhagya

### Q17 — Sample page object + spec
**Answer:** Login page
**Reason:** public page; proves URL + auth chain with no data risk
**Effect:** BOOTSTRAP Phase 4 sample; feature folder `login` (all instances, read-only) added to `features[]`
**Decided:** 2026-11-16 by cbhagya

## S5 — Issue tracker

### Q18 / Q18b — Tracker and Atlassian MCP
**Answer:** Jira, through the Atlassian MCP (allowed; authenticated and verified read-only)
**Reason:** stories live in Jira
**Effect:** `tracker.type = "jira"`; module `history-check` ON; `reporter` agent built
**Decided:** 2026-11-16 by cbhagya

### Q19 — Site and project
**Answer:** `chirani-bhagya.atlassian.net`, project `KAN`
**Reason:** site holding the stories under test (verified by reading one story)
**Effect:** `tracker.site`, `cloudId`, `projectKey`
**Decided:** 2026-11-16 by cbhagya

### Q20 — Issue types
**Answer:** Story / Bug
**Reason:** read from KAN metadata
**Effect:** `storyIssueType`, `bugIssueType`
**Decided:** 2026-11-16 by cbhagya

### Q21 — Bug summary format
**Answer:** `[Area] what broke`
**Reason:** recommended; scannable
**Effect:** `tracker.summaryFormat`
**Decided:** 2026-11-16 by cbhagya

### Q22 — Labels
**Answer:** always `qa-harness`; no release label
**Reason:** marks harness-drafted bugs
**Effect:** `tracker.labels`
**Decided:** 2026-11-16 by cbhagya

### Q23 — Custom fields on bugs
**Answer:** none
**Reason:** KAN Bug has no "Raised By"-style field (read from metadata)
**Effect:** `tracker.customFields = []`
**Decided:** 2026-11-16 by cbhagya

### Q24 — Link types
**Answer:** `Blocks` (bug fails an acceptance criterion) / `Relates` (related)
**Reason:** read from site link types
**Effect:** `tracker.links`
**Decided:** 2026-11-16 by cbhagya

### Q25 — QA statuses
**Answer:** KAN has no QA statuses (To Do, In Progress, In Review, Done). Mapped for reference only; Done, In Review, To Do never proposed
**Reason:** status moves are off (D27)
**Effect:** `tracker.statuses`
**Decided:** 2026-11-16 by cbhagya

### D26 — Filing in the tracker
**Answer:** Draft only, I file myself
**Reason:** recommended to start
**Effect:** `pipeline.defaultTracker = "never"`
**Decided:** 2026-11-16 by cbhagya

### D27 — Ticket status moves
**Answer:** No, I move them
**Reason:** KAN has no QA statuses to map
**Effect:** module `tracker-status` OFF; skill `qa-tracker-status` not installed
**Decided:** 2026-11-16 by cbhagya

## S6 — Pipeline and quality gates

### D28 — Story pipeline end to end
**Answer:** Yes
**Reason:** Q3 includes "test Jira stories"
**Effect:** story pipeline ON; modules `run-summary`, `defect-promotion` ON (as code); `requirements` and `explorer` agents built
**Decided:** 2026-11-16 by cbhagya

### D29 — Enforcement level
**Answer:** Level 1 (AI-followed rules)
**Reason:** recommended to start
**Effect:** `pipeline.level = 1`; modules `gates`, `isolation-guard` OFF; no guard hook in agents
**Decided:** 2026-11-16 by cbhagya

### D30 — Reviewer of generated tests
**Answer:** the `/code-review` skill
**Reason:** available in this Claude Code install
**Effect:** I7 review gate wording: main chat runs `/code-review`
**Decided:** 2026-11-16 by cbhagya

### D31 — Confirmations before a bug
**Answer:** 2
**Reason:** recommended; filters most flakes
**Effect:** `pipeline.minConfirmations = 2`
**Decided:** 2026-11-16 by cbhagya

### D32 — Regression readiness check
**Answer:** Yes
**Reason:** confirm new tests are stable before relying on them
**Effect:** module `readiness-check` ON (3 repeats, `pipeline.promoteRepeat`); stops at a candidate file list (no commits, Q43)
**Decided:** 2026-11-16 by cbhagya

### D33 — Coverage view
**Answer:** Yes
**Reason:** AC → test → result → bug per story / release
**Effect:** module `traceability` ON; flow `release`
**Decided:** 2026-11-16 by cbhagya

### D34 — Retest fixed bugs
**Answer:** Yes
**Reason:** re-run linked tests when a bug is fixed
**Effect:** module `retest` ON; flow `retest`
**Decided:** 2026-11-16 by cbhagya

## S7 — Running and reporting regression

### D35 — How regression runs
**Answer:** from the chat / npm scripts
**Reason:** recommended
**Effect:** module `runner` ON
**Decided:** 2026-11-16 by cbhagya

### D36 — Repeat runs
**Answer:** Yes
**Reason:** catch flakes
**Effect:** `runner` `repeat:<n>` option
**Decided:** 2026-11-16 by cbhagya

### D37 — Stakeholder report
**Answer:** HTML summary
**Reason:** no extra dependencies
**Effect:** module `regression-report` ON (HTML)
**Decided:** 2026-11-16 by cbhagya

### D38 — Bug drafts from regression failures
**Answer:** Yes (drafts, approved before filing)
**Reason:** Jira configured; filing stays manual (D26)
**Effect:** module `regression-defects` ON
**Decided:** 2026-11-16 by cbhagya

## S8 — Harness maintenance

### D39 — Healer eval
**Answer:** No, not yet
**Reason:** nothing is filed automatically yet
**Effect:** module `healer-eval` OFF
**Decided:** 2026-11-16 by cbhagya

### D40 — Harness self-tests
**Answer:** Yes
**Reason:** recommended
**Effect:** module `harness-self-tests` ON
**Decided:** 2026-11-16 by cbhagya

### D41 — Existing agents / skills
**Answer:** not applicable — repo has no agents and no skills besides `qa-harness-setup`
**Reason:** discovered in Phase 1
**Effect:** Phase 5 creates all six roles fresh
**Decided:** 2026-11-16 by cbhagya

### Q42 — Commands
**Answer:** type-check `npx tsc --noEmit` · lint `npx eslint "tests/<feature>/**/*.spec.ts"` · one spec `npx playwright test <file> --project "<project>" --headed` — `assumed — confirm later`
**Reason:** repo has no scripts yet; standard defaults
**Effect:** template placeholders `{{FRAMEWORK_TYPECHECK}}`, `{{ROUTE_LINT}}`, `{{RUN_ONE_SPEC}}`
**Decided:** 2026-11-16 by cbhagya

### Q43 — Commits / PRs from this machine
**Answer:** No, I commit myself
**Reason:** recommended
**Effect:** no `gh` login needed; `readiness-check` has no commit step
**Decided:** 2026-11-16 by cbhagya

## Reconfigurations

### D44 — Product name (supersedes Q1)
**Answer:** Infix
**Reason:** matches the app's own page title ("Log in - Infix"); "Scheduler" is the role and the dashboard's name, not the product
**Effect:** `product.name`; the opening line of the six agents in `.claude/agents/`
**Decided:** 2026-11-16 by cbhagya
