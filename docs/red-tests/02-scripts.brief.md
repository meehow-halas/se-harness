# Brief 02

You work in the `se-harness` repo (repository root = working directory). Read `CLAUDE.md` first; `docs/prd.md` wins over every other doc. Implement the spec below and nothing else.

Constraints: Edit only the scripts and tests named in the spec. A test must exercise the real command and fail when the promised behaviour breaks. No commits, pushes or PRs. Do not touch `.env` files. No new dependencies or external actions without consent. Other sessions may have uncommitted work in this checkout: do not revert or stage what is not yours. Files are in English.

Definition of done: every acceptance criterion is met with evidence, except those that need user consent.

## Plan context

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

## Spec (copied from `docs/red-tests/02-scripts.md`)

## 02 Scripts and tests

Goal: the scripts enforce the contracts from stage 01.

Scope in: `scripts/task-state.cjs`, `scripts/set-status` (header), `scripts/merge-pr`, `scripts/run-gate.cjs`, `scripts/run-gate` (header), their tests. Scope out: agents, skills, guide, `package.json`.

Decisions: Q1, Q2.

### Detailed plan

1. `set-status --pre-existing "<failing test>"`, repeatable, only for `implemented` and `done`; another step or an empty name is `BLOCKED:`.
2. On a red result with the option: resolve the base commit (merge-base of the task's HEAD with `agents.baseBranch`, or with the target), add a detached temporary worktree beside the task worktrees, run the same command there, remove the worktree also after a failure or a signal. Save the base output next to the existing test log under another name. Reuse the existing helpers for the base and target refs.
3. Refuse per the PRD contract. A refusal changes no status and no receipt.
4. Receipt: `testExit` keeps the real exit code; a new field holds the names, the base commit and both output paths. A later green run removes the field.
5. `merge-pr`: refuse when the task's receipt has that field: `BLOCKED: <task> has test failures that exist on <base> — review and merge its PR yourself`. A PR that is already merged stays `UNCHANGED`.
6. `run-gate stop --blocked`: `--kind tests|other` required; `tests` needs three different non-empty `--attempt`, or `--base-output` naming an existing non-empty file. The refusal says what to add. The hint printed when a turn is blocked shows the new form.

### Acceptance criteria

- [ ] Red on both, name in both outputs: `OK`, `tests: pre-existing`, status changed, both outputs on disk.
- [ ] Red on the task, green on the base: `BLOCKED:`, status and receipt unchanged.
- [ ] A name missing in the base output (a new failure, or a base that could not run): `BLOCKED:`.
- [ ] Red without the option: refused as before. Git off: refused with the option.
- [ ] After success, refusal and a crashing command: no temporary worktree left in `git worktree list`, the user's checkout and uncommitted files unchanged.
- [ ] The base follows the configured base branch and a target; fixtures do not use `main`.
- [ ] `merge-pr` refuses with the field and calls no `gh pr merge`; without it, it merges as before.
- [ ] `run-gate stop`: no kind, two attempts, three equal attempts and a missing file are refused; three different attempts, a real file and `other` pause the run.

Verification: `node --test scripts/set-status.test.js scripts/set-status-file.test.js scripts/run-gate.test.js` and the `merge-pr` test file; run the files in parallel.

Files: as in scope. The changelog line is written in stage 03.

Depends on: 01 (`done`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row 02 in `docs/red-tests/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
