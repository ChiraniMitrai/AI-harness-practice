# 03 — Guardrails

Hard limits for every agent, skill and orchestrator. The target repo keeps them in the
`qa-ui-tests` skill (side effects, test runs) and `qa-defects` / `qa-tracker-status` skills (tracker
writes); agents point at them.

## 1. Tracker writes need approval of the exact text

- Nothing is written to the tracker (issue, comment, link, status change, attachment) without the
  person approving **that exact draft**. One approval covers one write set; the next one asks again.
- Draft first (to a file the person can read and edit), ask, then file exactly what was approved.
- Dedupe against the tracker right before every create.
- Subagents never move statuses; only the main chat does, after asking.
- A run can be set to `jira: never`: drafts are produced, nothing is filed.

## 2. Test runs are asked for and kept small

- Never start a full suite or a whole-feature run on your own. Name the spec(s) and wait for a yes.
- While writing or fixing: run only the spec that changed or failed (one test with `-g` if possible).
  Never re-run specs that already passed.
- At most **2 focused attempts** per failing test, then stop and record it (generator:
  `test.fixme()` with actual vs expected; healer: decide the verdict).
- Long runs go to the background; tell the person the browser is about to open.
- Browser agents run **headed** unless the person says otherwise.

## 3. Side effects on shared environments

The test environments may be real: accounts are real identities, emails really leave. Automation
must not:

- create or delete real accounts, send invites, emails or SMS, change licences or seats;
- change or delete data owned by the **protected accounts/records** listed in config;
- change data on an instance marked `writable: false` in config.

Cover such forms' **validation** with the request intercepted (`page.route` abort/fulfil) and
assert whether the request was sent. Anything that needs the real call goes under **Manual only**
in the plan, with the reason.

Data a test or explorer creates is its own: it deletes all of it in the same run, and only that.
No cross-run pools of leftover data. Tests that need data use what **they** created, never whatever
happens to exist on the instance.

## 4. Secrets and privacy

- Credentials only in `.env`; agents never type credentials into a browser (they use signed-in seeds).
- No passwords, tokens, emails, tenant ids or internal hostnames in plans, specs, reports, tickets,
  or in the kit itself.
- QA reports that name real accounts stay local (gitignored).

## 5. Ticket-agnostic setup

Agents, skills, evals, docs and code never name a real ticket. Use placeholders (`<KEY>`) and
fictional examples (`ACME-123`). A real ticket key appears only in run state and artifacts.

## 6. Scope discipline

- A stage reads only its declared inputs (see `04-pipeline.md`, isolation).
- Never delete or rewrite a spec that already passes.
- Never edit outside the files a stage owns; a needed change elsewhere is reported, not made.
- Commits, pushes and PRs only when the person asks.
