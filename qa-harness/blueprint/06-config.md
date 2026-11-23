# 06 — `qa-harness.config.json`

Every project-specific value lives in this one file at the repo root (secrets excluded: those are
`.env` only). Framework code, the driver and skills read it; nothing else hardcodes these values.
Skill templates use `{{config.path}}` placeholders that the bootstrap fills from this file, or that
agents read at runtime.

## Schema

```jsonc
{
  "product": {
    "name": "string",                       // display name, e.g. "Acme Portal"
    "defaultInstance": "string"             // safe instance for runs that change data
  },

  "instances": [
    {
      "name": "string",                     // kebab-case id, e.g. "qa", "client-a"
      "baseUrlEnv": "string",               // env var holding the base URL, e.g. "QA_URL"
      "writable": true,                     // false = tests may never change data here
      "cloneOf": "string | null",           // instance whose data + page overrides this one reuses
      "roles": ["string"]                   // roles that have accounts on this instance
    }
  ],

  "roles": [
    {
      "name": "string",                     // e.g. "admin", "editor", "viewer"
      "emailEnv": "string",                 // e.g. "<INSTANCE>_ADMIN_EMAIL" (<INSTANCE> is replaced)
      "passwordEnv": "string"               // e.g. "<INSTANCE>_PASSWORD"
    }
  ],

  "protected": {
    "accounts": ["string"],                 // role names or descriptions; never real emails
    "notes": "string"                       // what must never be changed, in plain words
  },

  "features": [
    {
      "folder": "string",                   // kebab-case dir under tests/ and pages/
      "instances": ["string"] ,             // or ["all"]
      "changesData": false                  // true → only writable instances
    }
  ],

  "tracker": {
    "type": "jira | none",
    "site": "string",                       // e.g. "your-site.atlassian.net"
    "cloudId": "string",                    // looked up once with the Atlassian MCP
    "projectKey": "string",                 // e.g. "ACME"
    "storyIssueType": "string",             // e.g. "Story"
    "bugIssueType": "string",               // e.g. "Bug"
    "summaryFormat": "string",              // e.g. "[{Area}] {what broke}"
    "labels": {
      "always": ["string"],                 // e.g. ["qa-generated"]
      "release": "propose | none",          // propose a release label from recent tickets
      "never": ["string"]
    },
    "customFields": [
      { "name": "string", "id": "string", "value": "qaName | string" }   // e.g. Raised By = qaName
    ],
    "links": {
      "failsAcceptanceCriterion": "string", // e.g. "Blocks"
      "related": "string"                   // e.g. "Relates"
    },
    "statuses": {
      "inProgress": "string",               // QA started
      "passed": "string",
      "failed": "string",
      "retestFailed": "string | null",
      "neverPropose": ["string"]            // release/backlog statuses the harness never proposes
    },
    "closedStatusWords": ["Done", "Closed", "Resolved", "Rejected", "Duplicate", "Won't Do"]
  },

  "modules": {                              // decided by the qa-harness-setup interview
    "core": ["framework", "agents", "orchestrator"],
    "enabled": ["string"],                  // module ids from 07-modules.md
    "disabled": { "<module-id>": "string" } // module id → "Dxx: reason"
  },

  "pipeline": {
    "flows": ["story", "feature", "heal", "retest", "release"],  // routes the orchestrator offers
    "level": 1,                             // 1 = orchestrator skill keeps state; 2 = gates + guard as code
    "runsDir": ".qa-runs",
    "defaultTracker": "never | ask",
    "defaultRegression": true,
    "minConfirmations": 2,                  // failed runs needed before a failure can become a defect
    "maxBlockingQuestions": 3,
    "promoteRepeat": 3                      // readiness: runs per instance
  },

  "paths": {
    "seedPublic": "tests/seed.spec.ts",
    "seedAuth": "tests/seed-auth.spec.ts",
    "plans": "specs",
    "qaReports": "qa-reports",
    "output": "out"
  }
}
```

## Rules

- No secrets, emails or tokens in this file. Env var **names** only.
- `qaName` (the tester's name for "Raised By"-style fields) is per person: stored in
  `<runsDir>/local.json` (gitignored), asked once.
- Instance and feature lists are the only source for Playwright project generation and for the
  pipeline's instance checks.
- `modules.enabled` and `modules.disabled` together list every optional module in `07-modules.md`
  exactly once; every disabled entry names the decision id that turned it off.
- Validate on load: unknown instance names in `features[].instances`, a `changesData` feature with
  no writable instance, or a `cloneOf` cycle are errors.

## Fictional example (do not reuse as real values)

```json
{
  "product": { "name": "Acme Portal", "defaultInstance": "qa" },
  "instances": [
    { "name": "qa", "baseUrlEnv": "QA_URL", "writable": true, "cloneOf": "client-a", "roles": ["admin", "viewer"] },
    { "name": "client-a", "baseUrlEnv": "CLIENT_A_URL", "writable": false, "cloneOf": null, "roles": ["admin", "viewer"] }
  ],
  "roles": [
    { "name": "admin", "emailEnv": "<INSTANCE>_ADMIN_EMAIL", "passwordEnv": "<INSTANCE>_PASSWORD" },
    { "name": "viewer", "emailEnv": "<INSTANCE>_VIEWER_EMAIL", "passwordEnv": "<INSTANCE>_PASSWORD" }
  ],
  "protected": { "accounts": ["admin", "viewer"], "notes": "Shared QA accounts: never edit their profile, roles or data." },
  "features": [
    { "folder": "orders", "instances": ["all"], "changesData": false },
    { "folder": "order-import", "instances": ["qa"], "changesData": true }
  ],
  "tracker": {
    "type": "jira", "site": "example.atlassian.net", "cloudId": "<looked-up>", "projectKey": "ACME",
    "storyIssueType": "Story", "bugIssueType": "Bug", "summaryFormat": "[{Area}] {what broke}",
    "labels": { "always": ["qa-generated"], "release": "propose", "never": ["automation"] },
    "customFields": [{ "name": "Raised By", "id": "customfield_00000", "value": "qaName" }],
    "links": { "failsAcceptanceCriterion": "Blocks", "related": "Relates" },
    "statuses": { "inProgress": "QA In Progress", "passed": "QA Passed", "failed": "QA Failed", "retestFailed": null, "neverPropose": ["Done", "Released"] },
    "closedStatusWords": ["Done", "Closed", "Resolved", "Rejected", "Duplicate", "Won't Do"]
  },
  "modules": { "core": ["framework", "agents", "orchestrator"], "enabled": ["run-summary", "defect-promotion", "history-check", "data-cleanup", "runner", "traceability", "retest", "tracker-status", "harness-self-tests"], "disabled": { "gates": "D29: Level 1", "isolation-guard": "D29: Level 1", "instance-lock": "D07: one tester per instance", "regression-report": "D37: Playwright HTML is enough", "regression-defects": "D38: no", "readiness-check": "D32: no", "healer-eval": "D39: not yet" } },
  "pipeline": { "flows": ["story", "feature", "heal", "retest"], "level": 1, "runsDir": ".qa-runs", "defaultTracker": "never", "defaultRegression": true, "minConfirmations": 2, "maxBlockingQuestions": 3, "promoteRepeat": 3 },
  "paths": { "seedPublic": "tests/seed.spec.ts", "seedAuth": "tests/seed-auth.spec.ts", "plans": "specs", "qaReports": "qa-reports", "output": "out" }
}
```
