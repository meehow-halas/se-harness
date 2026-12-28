# Red tests: fix, prove, go on
Goal: an agent does not stop on a red test it can fix itself. A failure that already exists on the base does not end an `autonomous` or `critical` run when a script has proved it. `run-gate` refuses a test stop without attempts or proof.
Planning: complete
Source: conversation 2026-12-28; an `autonomous` `/_doit` run stopped after 6 minutes on a wrong assertion in a test file it had just written

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | PRD: red test rules | mixed | planned | user accepts the PRD diff |
| 02 | Scripts and tests | agent | planned | `node --test` on the touched `scripts/*.test.js` |
| 03 | Agents, skills, guide, changelog | agent | planned | `npm test` |

## Decisions
- Q1: `set-status` proves a failure on the base itself: with an explicit option and a red result it runs `agents.testCommand` on a clean base; base green → refused, base red → passes and both outputs are saved; the Reviewer compares the failing tests (an exit code does not show a new failure next to an old one)
- Q2: a task with a failure on the base is never auto-merged: it ends with an open PR that names the failure (a merge is hard to undo, a red suite hides new regressions)
- Q3: with a proven failure on the base `interactive` asks one question (go on or stop); `critical` and `autonomous` go on

## Assumptions
- Three different attempts before a stop, in every mode. Different = another cause or another change, not the same command again.
- The option is `--pre-existing "<failing test>"`, repeatable. Each name must appear in both outputs. This also refuses a base that is red only because it could not run (for example missing dependencies).
- The base is the commit the task branch started from (merge-base with `agents.baseBranch` or the target), checked out in a temporary worktree next to the task worktrees and removed afterwards. No stash in the user's checkout. With git off there is no base, so the option is refused and the run stops as today.
- Lint and typecheck are not part of `agents.testCommand`: the Implementer proves those by hand on a copy of the base, as the close-out already asks.
- `run-gate stop --blocked` gets a required `--kind tests|other`, because the text of a reason cannot be recognised in every language. An agent can still declare `other`; the kind is checked, not the text, as with questions.
- No new config key.
- Version: 4.0.0 has no tag on `origin` (checked 2026-12-28), so the change joins that entry without a bump. If 4.0.0 is released first, propose a minor and wait for approval.
- `docs/project-rules-mirror/` is in progress with uncommitted changes in `docs/prd.md` and `CHANGELOG.md`. Start stage 01 after that plan is committed.
