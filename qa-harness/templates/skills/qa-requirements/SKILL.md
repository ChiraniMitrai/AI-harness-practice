---
name: qa-requirements
description: Schema and fetch rules for turning a tracker User Story into a requirements extract (testable conditions <KEY>-ACn / <KEY>-Pn, attachments inventory, parked items, planner instructions). Used by the requirements agent.
---

# Requirements extract

You extract **what must be true**. No test planning, no selectors, no browser.

## Fetch

1. Read `qa-harness.config.json` → `tracker` (`cloudId`, `projectKey`, `storyIssueType`).
2. `getJiraIssue` (with attachments and issue links), then `listJiraIssueComments`, then
   `listJiraIssueRemoteIssueLinks` for web links (design files, wiki pages).
3. If the issue type is not the story type but the description has AC-like bullets (`*`, `-`,
   Given/When/Then): extract them **and** ask blocking Q1 "Treat this issue type as a story?".
4. Tracker unavailable: sparse extract + blocking question. Never invent a ticket.
5. Inventory every attachment and design link: name, kind, readable | unread (with reason). Download
   readable files to `<runsDir>/<KEY>/01-requirements/attachments/` (never commit binaries). Unread
   designs are not in-scope conditions.
6. Linked issues, comments, parent epic: **Parked** unless the person promotes them. A one-line
   dependency note is fine; never copy another ticket's ACs.

## Blocking questions (max `pipeline.maxBlockingQuestions`, including type confirmation)

Ask (in `questions.json`) only when unknown after fetching:

1. Instance scope — the default instance only, or every instance in config.
2. Roles — which config roles the story applies to.
3. Fixture feasibility — whether a needed tenant state can exist on the test instance, or those
   conditions are `should` and may self-skip.

Honour `answers.json`; never re-ask an answered id.

## Output (these sections, nothing else)

Header after the title:

```markdown
**Instances:** all (unconfirmed) | <list>
**Roles:** <roles> | unspecified
**Source updated:** <the issue's last-updated timestamp, copied exactly>
```

1. Ticket — key, type, status, summary, URL
2. Attachments and design sources — one line each
3. Intention — who, job to be done, success
4. Testable conditions:

```markdown
### <KEY>-AC1 — <short title>
**Criterion:** <one testable statement from the ticket>
**Observable:** <what a tester sees; behaviour, not a selector>
**Source:** summary | description | AC | attachment:<file> | url:<host> | comment
**Instances:** all (unconfirmed) | <list + reason>
**Roles:** <roles> | unspecified
**Priority:** must | should | could
```

Preconditions: `### <KEY>-Pn — …`, same fields. Ids never change meaning. Every AC bullet in the
description maps to an ACn or is listed under Parked.

5. Out of scope — only if stated; else `Not stated in the ticket.`
6. Actors / roles
7. Preconditions / constraints — no secrets, no tenant ids
8. Test surface notes — existing page objects found with Grep/Glob that may be reused; never
   invented classes
9. Open questions (non-blocking)
10. Parked for human decision
11. Planner instructions — copy verbatim:
    - Treat this extract as the only requirement source. Risk-based checks the ACs do not state go
      under **Suggested coverage (outside the ACs)** as X scenarios, never as new ACn.
    - Carry every `<KEY>-ACn` / `<KEY>-Pn` id onto the scenarios that cover it.
    - Explore the live app (headed) before writing locators. Ticket words are product language, not
      accessible names.
    - Exploration failed: blocking open question; locators `TBD — live confirmation required`.
    - Required plan header: `**Feature folder:**`, `**Playwright project:**`, `**Roles:**`.
