# Templates

Copy into the target repo during BOOTSTRAP Phase 5:

| Template | Goes to |
| --- | --- |
| `agents/*.md` | `.claude/agents/` |
| `skills/*/SKILL.md` | `.claude/skills/<name>/SKILL.md` — only those the module plan needs |

The setup skill is not a template: it ships ready at `.claude/skills/qa-harness-setup/` and is the
`/qa-harness-setup` command. `qa-harness/blueprint/` stays where it is (tracked in the repo); the
setup skill, the orchestrator and module builds read it there.
| `qa-harness.config.example.json` | `qa-harness.config.json` (filled from the interview) |
| `mcp.example.json` | `.mcp.json` (merge if one exists) |

## Placeholders

Most project values are **read at runtime** from `qa-harness.config.json`, so templates stay generic.
Only these are filled at copy time:

| Placeholder | Filled with |
| --- | --- |
| `{{PRODUCT_NAME}}` | `product.name` |
| `{{FRAMEWORK_TYPECHECK}}` | the repo's type-check command, e.g. `npx tsc --noEmit` |
| `{{ROUTE_LINT}}` | the I4 lint command for one feature, e.g. `npx eslint "tests/<feature>/**/*.spec.ts"` |
| `{{RUN_ONE_SPEC}}` | the repo's command to run one spec on one instance, headed |

`<KEY>`, `<feature>`, `<instance>`, `<role>` are **not** placeholders: they stay as written and are
filled per run.

After copying, `grep -r "{{" .claude qa-harness.config.json` must return nothing.

## Pipeline level

Agent templates include the guard hook block commented as *Level 2 only*. With Level 1 (no driver),
delete that `hooks:` block.
