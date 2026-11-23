# QA Harness — Bootstrap Instructions (for an AI coding agent)

You are an AI coding agent (e.g. Claude Code) working inside a **target repository**. Your job is to
set up an agentic QA harness there: a Playwright UI test framework plus a small team of agents and
skills that plan, test by hand, automate, heal and report defects for the product under test.

This kit contains **no code or data from any real project**. It holds the method (`blueprint/`) and
generic templates (`templates/`). Everything specific to the target project comes from the target
repository itself and from the person you are working with.

**Where the kit lives:** inside the target repo, at `qa-harness/` (this file, `blueprint/`,
`templates/`), with the entry command at `.claude/skills/qa-harness-setup/` (`/qa-harness-setup`).
The person normally starts setup by typing `/qa-harness-setup`, which runs this file. Paths here are
relative to `qa-harness/` unless they start at the repo root. The kit stays in the repo, tracked,
after setup.

Read this file to the end before you do anything.

---

## Ground rules (apply to every phase)

1. **Ask before every write outside the repo** (issue tracker, chat, email, git push, PR). Draft
   the exact text first and wait for an explicit yes. One yes covers one action.
2. **Never run a full test suite.** Before any test run, say which spec(s) you will run and wait
   for a yes. Run only what you need.
3. **No secrets in files.** Credentials live in `.env` (gitignored). Only `.env.example` with
   placeholder values is committed.
4. **No invented project facts.** Routes, roles, instances, Jira fields, statuses: read them from
   the repo, the live app or the tracker, or ask. Never guess and never copy examples from this kit
   as real values (kit examples use fictional names such as `ACME-123`, "Orders", `client-a`).
5. **One agent per role.** Never create two agents that do the same job for different entry points
   (see `blueprint/05-agents.md`, "No duplicate agents"). If the target repo already has agents or
   skills, merge into them instead of adding look-alikes.
6. **Small, reviewable steps.** End each phase with a short summary and the files you created or
   changed, and wait for the person's go-ahead before the next phase.
7. **Do not commit** unless the person asks. Never add AI co-author trailers unless asked.

---

## Phase 0 — Read the kit

Read, in order:

| File | What it gives you |
| --- | --- |
| `blueprint/01-architecture.md` | Framework layout: page objects, tiers, registry, data loader, fixtures, multi-instance config |
| `blueprint/02-invariants.md` | Test authoring rules I1–I7 every plan, spec and fix must obey |
| `blueprint/03-guardrails.md` | What agents may never do (side effects, tracker writes, test runs, secrets) |
| `blueprint/04-pipeline.md` | Story pipeline: stages, gates, artifacts, isolation, state |
| `blueprint/05-agents.md` | The agent roster, the two modes, tools, checkpoints, the orchestrator |
| `blueprint/06-config.md` | `qa-harness.config.json` schema: every project-specific value in one file |
| `blueprint/07-modules.md` | Core + optional modules: when each is needed, its contract, its acceptance tests |
| `../.claude/skills/qa-harness-setup/SKILL.md` | The `/qa-harness-setup` command: setup interview, decisions, module plan, reconfigure |
| `templates/` | Agent, skill and config templates with `{{PLACEHOLDERS}}` |

**The harness is not built whole.** The core is always built; each optional module is built only
when the setup interview (Phase 2) shows this project needs it.

## Phase 1 — Discover the target repository (read-only)

Find out, without changing anything:

- Language and package manager; whether TypeScript is used; Node version.
- Whether Playwright is installed (version, `playwright.config.*`, existing projects).
- Existing test folders, page objects, fixtures, helpers, lint config, path aliases.
- Existing `.claude/` agents, skills, commands, `.mcp.json`, `CLAUDE.md`.
- Git state (branch, uncommitted changes).

Report a short inventory: **reuse** (exists and fits the blueprint), **adapt** (exists, needs
changes), **create** (missing). Wait for the go-ahead.

## Phase 1.5 — Prerequisites, dependencies and account access

Three steps: **check** (read-only, show a ✅ / ❌ table) → **install** (only what the person approves)
→ **authenticate** (the person does the logins; you verify). Only the base needs are installed here;
dependencies of optional modules are installed in Phase 6 when a module needs them. If the person
has not yet decided on a tracker or PRs, defer D1 / D3 until after the Phase 2 interview. Do not start Phase 2 until every
required row is ✅ or the person has explicitly accepted a gap (e.g. "no tracker for now").

### A. System tools (check; never install system software yourself — tell the person how)

| Item | Check | Required |
| --- | --- | --- |
| Node.js (current LTS) | `node --version` | yes |
| npm (or the repo's package manager) | `npm --version` | yes |
| Git | `git --version` | yes |
| Claude Code, signed in | `claude --version`; the session works | yes |
| GitHub CLI, signed in | `gh --version`, `gh auth status` | only for PRs / private kit repo |

### B. Project dependencies (list them, ask once, then install)

| Package / step | Why |
| --- | --- |
| `@playwright/test` (a version that provides `run-test-mcp-server`; check with `npx playwright --version` and `npx playwright run-test-mcp-server --help`) | test runner + the browser MCP server the agents use |
| Browser binaries: `npx playwright install chromium` | headed runs and agent browsing |
| `typescript`, `@types/node` | type-check gate (I7) |
| `dotenv` (and `cross-env` on Windows-heavy teams) | `.env` loading, cross-platform env vars |
| `eslint` + the config the I4 rule needs | route-literal gate (I4) |

Use the repo's package manager and lockfile; add as dev dependencies; do not upgrade unrelated
packages. Afterwards: `npx tsc --noEmit` runs, `npx playwright --version` prints.

### C. MCP servers and Claude Code setup

1. Merge `templates/mcp.example.json` into `.mcp.json` (only the servers the person wants).
2. Ask the person to restart Claude Code (or reload MCP) and open `/mcp`.
3. `playwright-test` must show **connected**. If not: the `@playwright/test` version lacks the MCP
   server, or `node_modules` is missing — fix B first.
4. Check `/agents` lists the six roles after Phase 5, and that the `/code-review` skill is available
   (the I7 review gate). If it is not, agree with the person who reviews instead (a human reviewer).
5. Offer a `.claude/settings.json` allowlist for the read-only and test commands the harness runs
   (`npx tsc`, `npx eslint`, `npx playwright test`, the MCP tools), so the person is not prompted on
   every call. Show it and ask before writing.

### D. Account authentication (the person logs in; you never see a password)

**Rule:** never ask for, read back, print or store a password, token or OTP. Never paste secrets
into the chat. If the person pastes one, tell them to rotate it and do not reuse it.

**1. Issue tracker (Jira / Confluence through the Atlassian MCP)**

- The person runs `/mcp` → `atlassian` → **Authenticate**. A browser opens; they sign in with their
  own work account and approve access to the right Atlassian site.
- If the site is not offered or access is refused, their Atlassian organisation admin may need to
  allow the Atlassian MCP / third-party AI access. Until then, set `tracker.type: "none"` or
  `pipeline.defaultTracker: "never"` and continue; the tracker stages are skipped.
- **Verify (read-only):** call `getAccessibleAtlassianResources` → pick the site → save its
  `cloudId` in config. Then read one known issue the person names with `getJiraIssue` and confirm
  the project key, the story and bug issue types, and the custom field ids (`getJiraIssueTypeMetaWithFields`).
  Make **no** write to verify access.
- The harness acts as the signed-in person: everything it files appears under their name. Say so.

**2. Test accounts for the app under test**

- The person gets the test credentials from their team (password manager / lead), never from you.
- They fill `.env` themselves from `.env.example` (base URLs + one email/password pair per role per
  instance). You may check that the **keys** exist and are non-empty; never print the values.
- **Verify:** with the person's yes, run the auth setup project for **one** instance and role
  (`setup-<instance>-<role>`). It logs in once and saves storage state (gitignored). On failure show
  the error, not the credentials.
- **SSO / MFA accounts:** scripted login usually cannot pass MFA. Options to offer: dedicated test
  accounts without MFA (ask the app team), or the person signs in by hand once and saves the session
  (`npx playwright codegen --save-storage=<path>`), which the setup project then reuses until it
  expires. Never store OTP seeds in the repo.
- Use only the accounts listed for testing. Record which ones are **protected** (Phase 2) — the
  harness must never change their data.

**3. GitHub (optional — PRs, or cloning a private copy of this kit)**

- The person runs `gh auth login` (and `gh auth setup-git` for private repos). Verify with
  `gh auth status`. Nothing is pushed or opened without a separate yes.

**4. Other optional integrations**

- Design tools (e.g. a Figma MCP) only if the person wants design attachments read; otherwise
  designs stay "unread" in the requirements extract. Same pattern: the person authenticates via
  `/mcp`, you verify with one read-only call.

### E. Gate

Show the final table (A–D, each ✅ / ❌ / accepted gap with the reason) and wait for the go-ahead.

## Phase 2 — Setup interview (requirements for the harness itself)

1. The kit already lives in the repo (`qa-harness/` and `.claude/skills/qa-harness-setup/`); keep it
   there and tracked, so the team shares one blueprint and later reconfigures work.
2. Follow `.claude/skills/qa-harness-setup/SKILL.md` in the main chat: discover first, ask only what
   is missing (≤ 4 questions per prompt, options with consequences), never ask for secrets.
3. Play back the values, decisions and **module plan** (ON / OFF with reasons). Change what the
   person corrects.

Output (only after the person's yes): `qa-harness.decisions.md` (every decision with reason and
effect) and the answers that Phase 3 writes into config.

## Phase 3 — Write the configuration

1. Create `qa-harness.config.json` from `templates/qa-harness.config.example.json` with the
   interview answers, including `modules`. Validate it against `blueprint/06-config.md`.
2. Create or update `.env.example` with placeholder keys only (base URLs, role credentials).
3. Add to `.gitignore`: `.env`, auth storage state, run output, `.qa-runs/`, QA report folders,
   eval results.

## Phase 4 — Framework scaffold

Follow `blueprint/01-architecture.md`. Reuse what exists; create only what is missing:

- `config/` instance + URL resolution driven by `qa-harness.config.json` and `.env`.
- `lib/BasePage`, `lib/PageRegistry`, `lib/DataLoader`.
- `fixtures/index.ts` exporting `{ test, expect }`, page fixtures, auth setup per instance × role.
- `data/shared/auth.data` credential helpers; one example feature data file.
- `playwright.config.*` with setup projects and feature projects generated from config.
- The I4 lint rule (no route literals in `tests/**`).
- Two seed specs for browser-based agents: a public seed and a signed-in seed per role.
- One **sample** page object + spec for a page the person names (not invented), proving the chain.

Gate: type-check clean, lint clean. Then ask to run the sample spec once on the safe instance.

## Phase 5 — Agents and skills

Create them from `templates/` into `.claude/agents/` and `.claude/skills/`, filling every
`{{PLACEHOLDER}}` from the config. Rules:

- Exactly the roster in `blueprint/05-agents.md`. No extra agent per entry point.
- Skip what the decisions turned off: no `reporter` and no tracker tools in agents when there is no
  tracker; no `qa-tracker-status` skill when status moves are off; no `explorer` / `requirements`
  when the story pipeline is off (keep them only if the person wants ad-hoc use).
- Trim the orchestrator's routes to the flows that are on.
- If the repo already has an agent for a role, merge the template into it and keep the existing
  name; do not add a second one.
- Skills hold the method; agents hold only role, inputs, outputs, tools and boundaries, and point
  at the skills. Never restate a rule in two places: reference it.
- Copy `templates/mcp.example.json` into `.mcp.json` (merge if one exists).

Gate: run the **duplication check** from `blueprint/05-agents.md` and show its result.

## Phase 6 — Modules

Build exactly `modules.enabled` from `qa-harness.config.json`, following `blueprint/07-modules.md`.
Nothing that is in `modules.disabled`.

For each module, in the order of the catalog:

1. Say what you will build and which decision asked for it.
2. *Rule* modules: make sure the skill text is present (and remove it for disabled ones).
3. *Code* modules (`scripts/qa-harness/`): write the catalog's acceptance tests first, with fictional
   data, then the code. Install any extra dependency only after asking.
4. Ask before running `node --test scripts/qa-harness/`; show the result.
5. Wire it in: npm scripts, the orchestrator step that uses it, `.gitignore` for its outputs.

Pipeline level (decision D29): **Level 1** = the orchestrator keeps `.qa-runs/<KEY>/state.json` and
follows `blueprint/04-pipeline.md`; **Level 2** adds the `gates` and `isolation-guard` modules (keep
the guard hook block in each agent; delete it at Level 1).

Later changes go through the setup skill's **reconfigure** (it updates decisions, config and the
module plan, then this phase builds or removes the difference).

## Phase 7 — Verify

1. Type-check and lint clean.
2. Each agent file has valid frontmatter (`name`, `description`, `tools`) and names only tools that
   exist (`.mcp.json` servers connected).
3. `/mcp` shows every configured server connected; `/agents` lists exactly the six roles.
4. Tracker access re-checked with one read-only call (if a tracker is configured).
5. Auth setup passes for every instance × role the person will use (with their yes, one by one).
6. Duplication check passes (Phase 5).
6b. Every enabled code module's tests pass; no file exists for a disabled module.
7. Leak check: no value from this kit's fictional examples ended up as real config, no secret is in
   any tracked file, and `.env` / storage state / run folders are gitignored.
8. With the person's yes: a dry run of the pipeline on one real story with tracker writes disabled
   (`tracker: never`), stopping after the test plan.

## Phase 8 — Handover

Give the person:

- What was created, adapted and reused (file list).
- How to use it: "test `<KEY>` on `<instance>`" (story pipeline), "plan tests for `<feature>`",
  "fix failing tests in `<suite>`" (ad-hoc mode).
- The module plan: what is ON, what is OFF and why, and any `assumed — confirm later` answers.
- How to change it later: "reconfigure the QA harness" (the `qa-harness-setup` skill).
- What they must still do: fill `.env`, connect MCP servers, decide what to commit.

## Definition of done

- [ ] Phase 1.5 table all ✅ (or gaps accepted by the person, with reasons).
- [ ] Tracker and app accounts authenticated by the person; verified read-only; no secret seen or stored.
- [ ] `qa-harness.decisions.md` records every decision; `qa-harness.config.json` complete and valid
      (including `modules`); `.env.example` has every key, no values.
- [ ] Every enabled module built and tested; nothing built for a disabled one.
- [ ] Framework chain works: sample spec passes on the safe instance.
- [ ] Exactly one agent per role; one orchestrator skill; duplication check passes.
- [ ] No `{{PLACEHOLDER}}` left in `.claude/` or config.
- [ ] Guardrails present in the skills and agents (tracker writes, test runs, side effects).
- [ ] Dry run reached the plan gate with no tracker writes.

---

## Appendix A — Preparing for the interview

The full question list lives in one place: `.claude/skills/qa-harness-setup/SKILL.md` (sections
S1–S8). The person can read it beforehand and prepare answers, mainly:

- instances, their base-URL env var names, which are writable, any clones;
- roles, credential env var names, SSO/MFA, protected accounts;
- features to cover first and which change data;
- tracker details (site, project key, issue types, fields, link types, QA statuses) and whether the
  organisation allows the Atlassian MCP;
- which optional capabilities they want (reports, retests, coverage view, healer eval, concurrency
  on shared instances).

Never prepare or share passwords, tokens or OTPs: only env var *names*.
