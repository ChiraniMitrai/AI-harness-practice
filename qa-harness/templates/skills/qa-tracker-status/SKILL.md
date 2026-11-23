---
name: qa-tracker-status
description: Move a story or bug to the right QA status at each testing step (in progress when testing starts, passed / failed when it ends, the same for a bug retest), always asking first. Main chat only. Use from the orchestrator's checkpoints or when the person asks to set a ticket's QA status.
---

# QA status moves

A status change is a **tracker write**. Every move is shown to the person and needs their explicit
yes, each time. Never move a ticket as a side effect. Main chat only: subagents never move tickets.

Statuses come from `qa-harness.config.json` → `tracker.statuses`. Never propose a status in
`neverPropose` unless the person names it themselves.

## When

| Event | Target |
| --- | --- |
| story testing starts (goal goes past the plan) | `inProgress` |
| story run done and close-out finished | `failed` if a filed bug fails an AC; `passed` only when every check passed, no defect is unfiled, no clarification is waiting, every manual check is recorded passed; otherwise **nothing** (say what is open) |
| bug retest starts | `inProgress` |
| bug retest result | pass → `passed`; fail → `failed` (or `retestFailed` when configured and reachable) |
| run goal `tracker: never` | nothing; list the move under "left for a human" |

## Steps

1. **Target** from the table (or the person's own target).
2. **Current status:** `getJiraIssue` with `fields: ["status"]` only (do not pull story text into the
   chat during a run). Already there → record `already`, stop. Somewhere the workflow does not expect
   → ask: move anyway · leave it.
3. **Transition:** `listJiraIssueTransitions`; pick the one whose **target status name** equals the
   target (case-insensitive). Transition names differ from status names. Never reuse a transition id
   from an earlier call. None leads there → show the reachable statuses and ask. Never chain two
   moves without asking about each; never take a developer's step on their behalf.
4. **Ask:** "Move `<KEY>` from **<current>** to **<target>** (transition "<name>")? <why>" →
   **Move it** · **Leave it**.
5. **Move** with `transitionJiraIssue` (transition id only; no fields, no comment through the
   transition — comments are a separate, separately approved write).
6. **Record** in the run (`state.json` → `trackerStatus[]`): `{ to, from, transition, result:
   moved|declined|unavailable|already|failed, at }`. Report the landed status.
