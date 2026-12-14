# A UI design belongs to its task
Goal: A UI change asked for while a task is planned, built or reviewed becomes part of that task, not a separate design file. A design file a task was built from is archived with that task, so `docs/designs/` holds no orphans.
Planning: complete
Source: conversation 2026-12-13 (the user saw design files left behind after `/_planit` and `/_doit`)

Written 2026-12-14, after the work was done (commit `ef65a13`, [PR 106](https://github.com/meehow-halas/se-harness/pull/106)). It records what was built. There are no stage prompts.

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [UI change goes into the task's spec](01-ux-change-in-spec.md) | agent | done | `npm test`; independent read of `designit`, agents and PRD against the criteria |
| 02 | [Design files archived with their tasks](02-archive-design.md) | agent | done | `node --test scripts/archive-design.test.js`; `npm test` |

Both stages shipped in one commit and one version. 02 does not need the result of 01.

## Findings
- `/<prefix>designit` did not know about a current task: every launch wrote `docs/designs/<slug>.design.md` with no task key. Its trigger covers any conversation about UI, so remarks after `/_doit` landed there.
- After acceptance the Reviewer archived only the spec, prompt and log, also when the log had a `design: <path>` row.
- `start-task` moves only those three files into the worktree, so an uncommitted design file stayed in the launch checkout.

## Decisions
- Q1: Build both parts, A (stage 01) and B (stage 02). (user approved the proposal)
- Q2: Version minor, 3.2.1 → 3.3.0. 3.2.1 was not tagged, so its changelog entry was renamed, not added to. (user approved with Q1)
- Q3: Existing orphaned design files get no automatic cleanup: they cannot be matched to tasks reliably. The user reviews them by hand. (part of the approved proposal)
- Q4: A UI change to an unfinished task goes into the spec, like the Designer stage of `/<prefix>planit`, not into a file linked to the task. (part of the approved proposal)
- Q5: A finished task (`done`, or its PR open or merged) takes no change: a design file and a new task with `relates`. (part of the approved proposal; the PR check was added during the work)
- Q6: The design file names its tasks in a `tasks:` line that the Architect fills. The script reads it to know who still uses the file, also when the logs are in a tracker. (agent, during the work)
- Q7: Change from the proposal: `start-task` does not copy the design file to the worktree. `archive-design` takes the uncommitted file from the launch checkout itself. (agent, during the work; reported to the user)
- Q8: A `ux change:` log row makes older reviews stale and restarts the count of three Reviewer rounds. (agent, during the work; reported to the user)

## Gaps found by the check and fixed (2026-12-14)
An independent check of the merged `eca6a7d` found five gaps. They were fixed afterwards, still in 3.3.0 (not tagged). The fixes were checked with `npm test` and, for G2, a new test that fails on the old script. There was no second independent check.
- G1 (01): rebuilding a spec from its design file lost later UX changes. Fix: the Architect keeps every `ux change:` logged after the first `design:` row with that path; it wins over the file.
- G2 (02): a design file left uncommitted in a linked git worktree was not found. Fix: `archive-design` looks in every checkout of the user for the uncommitted copy that names the task.
- G3 (01): without a working `gh`, `pr-state` blocked a UX change. Fix: `designit` goes by the status and says that the PR could not be checked.
- G4 (01): two places in `docs/guide/` described the old Designer behaviour. Fix: updated.
- G5 (01): an extra review round could run after a `ux change:` row. Fix: the Reviewer compares that row with the review-started row, which is always logged, not with the final review.
- Also: the Reviewer's notes for git or `worktree` off said "items 1–3"; they now include the archive moves (3b).

## Known limits
- The task is recognised from the conversation by the model. A new session that names no task does not recognise it.
- Task recognition and the agent instructions were not tried in a live session.
- A design file without a `tasks:` line is archived by the first accepted task that used it, also when other tasks share it.
