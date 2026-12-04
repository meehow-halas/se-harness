# Bug reproduction before the fix

Goal: for `type: bug` tasks, seh reproduces the defect and names its root cause before changing production code, red-green when the project has tests.

Planning: complete

Source: conversation 2026-12-04

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [PRD](01-prd.md) | agent | done | `npm test`; PRD diff review |
| 02 | [Agents, references, guide, release](02-agents-release.md) | agent | done | `npm test`; diff review |

## Decisions

- Q1: red-green (failing test first, same test green after the fix) is required for `type: bug` when the project has tests; otherwise substitute evidence. Full TDD for features is out. (user decision)
- Q2: defect cannot be reproduced → depends on mode. `interactive`: ask for missing data or consent to a hypothesis-based fix; `critical`: one question, stop; `autonomous`: fix only when the cause can be shown from the code, log `not reproduced`, else `BLOCKED:`. (rejected: always `BLOCKED`; always fix with a note)
- Q3: the Reviewer checks the `repro:` log entries and the test, and runs the test on the task branch; no run against the base, no new git script. (rejected: red run on base; log only)
- Q4: two stages: PRD first, then shipped files and release. No manual test stage. (rejected: one stage; manual test stage)
- Q5: version 2.9.0 (minor, approved). (rejected: major)
- Q6: Q5 superseded (2026-12-04, user decision): no bump in this change; the entry sits under `[Unreleased]` and the version is chosen at the `dev` → `main` PR. Mentions of 2.9.0 in the stage files are history.

## Assumptions

- A bug task implemented before 2.9.0 and reviewed after it gets ❌ for missing evidence and goes through one fix round.
- "Project has tests" means it has a test command (`package.json` or equivalent).
- A separate `repro:` note prefix is enough; no log format or script change.
