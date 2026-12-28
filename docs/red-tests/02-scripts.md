# 02 Scripts and tests

Goal: the scripts enforce the contracts from stage 01.

Scope in: `scripts/task-state.cjs`, `scripts/set-status` (header), `scripts/merge-pr`, `scripts/run-gate.cjs`, `scripts/run-gate` (header), their tests. Scope out: agents, skills, guide, `package.json`.

Decisions: Q1, Q2.

## Detailed plan

1. `set-status --pre-existing "<failing test>"`, repeatable, only for `implemented` and `done`; another step or an empty name is `BLOCKED:`.
2. On a red result with the option: resolve the base commit (merge-base of the task's HEAD with `agents.baseBranch`, or with the target), add a detached temporary worktree beside the task worktrees, run the same command there, remove the worktree also after a failure or a signal. Save the base output next to the existing test log under another name. Reuse the existing helpers for the base and target refs.
3. Refuse per the PRD contract. A refusal changes no status and no receipt.
4. Receipt: `testExit` keeps the real exit code; a new field holds the names, the base commit and both output paths. A later green run removes the field.
5. `merge-pr`: refuse when the task's receipt has that field: `BLOCKED: <task> has test failures that exist on <base> — review and merge its PR yourself`. A PR that is already merged stays `UNCHANGED`.
6. `run-gate stop --blocked`: `--kind tests|other` required; `tests` needs three different non-empty `--attempt`, or `--base-output` naming an existing non-empty file. The refusal says what to add. The hint printed when a turn is blocked shows the new form.

## Acceptance criteria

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
