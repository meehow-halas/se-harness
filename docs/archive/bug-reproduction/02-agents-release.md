# 02 — Agents, references, guide, release

## Goal

Shipped agents and templates behave as the PRD from stage 01. Released as 2.9.0.

## Scope

In:
- `agents/architect.md`: bug facts under Requirements; `unknown` instead of invention.
- `agents/implementer.md`: reproduction step in Workflow (between step 2 and 3), `repro:` entries (add the prefix to *Log entries on the tracker*), not-reproduced table, expected-red test vs phase checks, debt protocol and "failing code you did not touch" stop, Consultant payload, fix round, Output (reproduced / not reproduced).
- `agents/consultant.md`: expected-red reproducing test is not `must-fix`.
- `agents/reviewer.md`: checklist for `type: bug`; reconcile "only spec misses".
- `references/spec.feature.md`: comment on bug facts under Requirements.
- `references/log.log.md`: `repro:` example rows.
- `references/AGENTS.md`: Implementer row, one clause.
- `references/orchestration.md`: only if the launch payload or store-read rules need it.
- `docs/guide/workflow.md`: Implementer / Reviewer description.
- `package.json` version `2.9.0`; `CHANGELOG.md` entry `[2.9.0]` (Added / Changed).

Out: `scripts/`, `src/` behaviour, skills (unless a skill text contradicts the new behaviour: report first), root `README.md`, config keys, git operations.

## Decisions

Q1–Q4. Version 2.9.0 (minor) approved.

## Detailed plan

Rules: copy the behaviour from the PRD sections changed in stage 01; the PRD wins. Keep agent text short and in the files' existing style; use `{{prefix}}` where skills are named. Same-named rules must read the same in PRD and agents.

## Acceptance criteria

- [x] Each rule of stage 01 appears in the agent that carries it out.
- [x] No agent text lets a `type: bug` task change production code before a `repro:` entry or an allowed not-reproduced path.
- [x] Expected-red test cannot trigger Consultant `must-fix`, the debt-protocol stop or the failing-checks stop before the fix phase.
- [x] `type: feature` behaviour unchanged.
- [x] `package.json` is `2.9.0`; `CHANGELOG.md` has `[2.9.0]`.
- [x] `npm test` passes.

## Verification

`npm test`; diff review against `docs/prd.md`.

## Files

Listed under Scope. Existing tasks implemented before 2.9.0 have no `repro:` entry: see Assumptions in `README.md`.

## Depends on

01 (`done`)
