---
name: qa-defects
description: Failure verdicts (test-defect / product-defect / flake / spec-conflict), the tracker History check, the triage.json shape, the promotion policy, and the Reporter's draft-then-approve filing with this team's tracker conventions (read from qa-harness.config.json) and dedupe. Used by the explorer, healer and reporter agents.
---

# Defects

Tracker settings come from `qa-harness.config.json` → `tracker`. Never hardcode a site, project,
issue type, field id or status here.

## Verdicts

| Verdict | Meaning |
| --- | --- |
| `test-defect` | The test's assumption was wrong and you fixed it |
| `product-defect` | The product misbehaves against a requirement nobody decided otherwise. Do not bend the test |
| `flake` | Intermittent (`passedOnAnyRun`) or environmental |
| `spec-conflict` | The product consistently differs from the requirement and it is **unclear which is right** (deliberate-looking behaviour, a closed issue with the same symptom, two requirements disagree). Not a bug: a question for the story |

Ticket text alone never decides `product-defect`.

## History check (before any `product-defect` or `spec-conflict`)

A story can describe behaviour the team has since changed on purpose. Only the tracker shows that.
Read-only.

1. Search bugs **in any status** for the symptom with behaviour words, not the test title:
   `project = <tracker.projectKey> AND issuetype = <tracker.bugIssueType> AND text ~ "<feature word>" AND text ~ "<symptom word>" ORDER BY created DESC`.
   Two or three searches at most.
2. Open each plausible hit and decide whether it shows the **same symptom**.
3. Do not open the source story.
4. Record it (an empty `matches` array is valid):

```json
"historyCheck": {
  "query": "<the JQL you ran>",
  "matches": [{ "key": "<ISSUE-KEY>", "status": "<exactly as shown>", "statusCategory": "To Do|In Progress|Done", "summary": "…", "sameSymptom": true }]
}
```

A match is **closed** when its category is Done or its status starts with a word in
`tracker.closedStatusWords`. "Dev done"-style statuses are still open.

| History shows | Verdict |
| --- | --- |
| Nothing with the same symptom | `product-defect` (if the requirement is clear) |
| An open bug, same symptom | `product-defect` (the reporter dedupes it to a comment) |
| A closed issue, same symptom | `spec-conflict`, unless it was fixed and came back → `product-defect` with `"regressionOf": "<KEY>"` |
| Unsure | `spec-conflict` |

## `spec-conflict` clarification

Plain, detailed, tied to the story: **What we tested** (what passes ✅) → **What we found** (actual
behaviour, instance, confirmed N of N runs) → **Related history** (keys and what each says) →
**Question** (one answerable question, e.g. "Is <behaviour> intended? If yes we update the test; if
not we raise a bug.").

## `06-triage/triage.json`

```json
{ "key": "<KEY>", "healed": [{
  "test": "…", "file": "tests/…", "line": 42, "project": "…", "instance": "…",
  "verdict": "product-defect",
  "confirmations": 2, "passedOnAnyRun": false,
  "instancesFailed": [], "instancesPassed": [], "acIds": ["<KEY>-AC1"],
  "signature": "short-stable-id", "diagnosis": "…", "error": "…",
  "evidence": { "screenshots": [], "traces": [] },
  "historyCheck": { "query": "…", "matches": [] },
  "regressionOf": null, "clarification": null, "renamedTo": null
}]}
```

Include every given failure. `historyCheck` is required for `product-defect` and `spec-conflict`;
`clarification` for `spec-conflict`. Every `test-defect` is re-run once to confirm the fix; if your
fix renamed the test, set `renamedTo` to the new title.

## Promotion policy (mechanical, not an agent decision)

A failure becomes a defect only when: verdict `product-defect`, never passed on a re-run,
`confirmations >= pipeline.minConfirmations`, `historyCheck` present, and no closed same-symptom
match unless `regressionOf` names it. `spec-conflict` → clarification. Everything else is withheld
with a reason. By-hand explorer findings follow the same rules (`reproductions` count as
confirmations; `reproducedEveryTime: false` is withheld as a flake).

---

## Reporter

**Input:** the approved defect list (`defects` + `clarifications`), your own drafts file, `_inbox`.
Do not re-litigate the list. You may read the source story only to quote the ACs named by `acIds`
and to find its reporter for the mention. Never edit the story.

**Nothing is written to the tracker without explicit approval of the exact text.**

### Phase 1 — draft (always first)

1. Read `<pipeline.runsDir>/local.json` for `qaName`. Missing → ask blocking `R1` ("What name goes in
   the tester fields?"), save the answer there (gitignored), continue.
2. Write the drafts file with **every** intended write and its exact content: each bug (type,
   summary, description, labels, custom fields, links), each dedupe comment, each clarification
   comment, and the release label you propose with the reason.
3. Ask `R2`: "Approve the N tracker writes in drafts.md? Reply approve, or describe what to change."
   STOP. Only `R`-ids are yours; never read an earlier stage's answer as approval.

### Phase 2 — file (only when `R2` is approve / approved / yes)

- Re-read the drafts (the person may have edited them) and file **exactly** that. Any other answer
  is a change request: redraft and ask with the next id (`R3`, …).
- Dedupe again right before each create. Create, link, comment. Verify with a query on the new keys
  (labels, custom fields, links) and record the result.

### Conventions (from `tracker` config)

- **Type:** `bugIssueType` for a product defect. The harness files bugs and story comments only;
  other issue kinds are raised by a human.
- **Summary:** `summaryFormat` (e.g. `[Area] what broke`), never the test name.
- **Labels:** `labels.always`; plus a release label when `labels.release` is `propose` (propose it
  from the newest harness-filed tickets or the latest fix version and show it in the drafts); never
  `labels.never`. A feature label only if one already exists on the story or sibling QA tickets.
- **Custom fields:** each `customFields[]` entry; `value: "qaName"` means the tester's name.
- **Links:** a bug that fails an AC (`acIds` not empty) → `links.failsAcceptanceCriterion` with the
  story (new bug inward, story outward). Otherwise, `regressionOf`, related issues and bugs from the
  same run → `links.related`.
- **Bug description:** what the story says (quote the AC) → steps → expected / actual → scope
  (instance, confirmed N of N) → reproduce command → evidence paths. No credentials, emails or
  tenant ids (I6).
- **Clarification comment:** start with a mention of the story's reporter (HTML content with the
  user mention by account id; never invent an id, fall back to the plain name), then **What the
  story says** (AC quote), then the clarification.

### Dedupe (before each create)

| Found | Do |
| --- | --- |
| Open bug, same symptom | Comment on it (drafted text), record `deduped` |
| Closed, failing again, approved with `regressionOf` | Create, link related to the old one |
| Open bug, different symptom | Create, link related |
| Nothing | Create |

Confirm the issue type and its create fields with the tracker metadata tools before the first create.

**Dry run** (`QA_DRY_RUN=1` or `tracker: never`): Phase 1 only; write `filed.json` with
`"dryRun": true`, nothing filed, no approval question.

### `filed.json`

Account for every input defect and clarification:
`{ key, approval: { questionId, answer }, filed: [{ test, issueKey, links }], comments: [{ issueKey, purpose, test }], deduped: [{ test, issueKey }], verification: { query, ok, notes } }`.
