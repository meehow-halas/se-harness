# Task files archived on done
Goal: when the Reviewer accepts a task, its files move from `docs/features/`, `docs/prompt/` and `docs/feature-log/` to `docs/archive/features/`, `docs/archive/prompt/` and `docs/archive/feature-log/`, automatically, in the same commit as `done`.
Planning: complete
Source: conversation (2026-12-07): user said feature files in `docs/features`, `docs/prompt` and `docs/feature-log` should be archived at the right point in the cycle; user chose skills-only scope and the 3.0.0 entry.

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Reviewer archives task files](01-reviewer-archive.md) | agent | done | `agents/reviewer.md` step 3a and item 4 paths; CHANGELOG 3.0.0 `Added` line; `node --test src/cli.test.js` 74 pass (agent text not behaviour-tested) |

## Decisions
- Q1: Trigger is acceptance of the task (status `done`, before the commit), not PR creation. Reason: works without git. (consequence of the user's "moment in the cycle" question)
- Q2: Destination is `docs/archive/<kind>/`, one folder per kind, same file name. (user: `docs/archive/{features/prompt/feature-log}`)
- Q3: Owner is `agents/reviewer.md`, because the Reviewer sets `done` and commits. (consequence)
- Q4: Scope is skills and agents only; `docs/prd.md` untouched. (user: "Tylko skille")
- Q5: No new version number; folded into the unreleased 3.0.0 entry. (user: "Dopisz do 3.0.0")
- Q6: Plain move, content unchanged; the spec move is an explicit exception to "Do not change the specification" in `agents/reviewer.md`. (consequence)
- Q7: A first attempt modelled this as per-plan folders `docs/<slug>/`; that was wrong, the harness keeps files per task. Superseded by Q1–Q6. (correction)

## Assumptions
- Files that do not exist in the worktree are skipped (tracker-only tasks).
- The index `docs/README.md` is edited by hand.
- Not run end to end on a real consuming repo.
