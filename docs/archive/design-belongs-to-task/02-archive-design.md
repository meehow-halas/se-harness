# 02 Design files archived with their tasks
Goal: After acceptance, a design file moves to `docs/archive/designs/` with the last unfinished task that uses it.

## Scope
In:
- `scripts/archive-design` (new) and its test, `scripts/lib-project.sh` (`--done` takes a value).
- `agents/architect.md` (`tasks:` line), `agents/designer.md`, `agents/reviewer.md` (item 3b), `references/design.design.md`, `references/AGENTS.md`.
- `docs/prd.md`, `docs/guide/examples.md`, `CHANGELOG.md`.

Out:
- `docs/designs/ux-conventions.md`: never archived.
- Design files no task was built from, and orphans from before 3.3.0 (Q3).
- `start-task` (Q7).

## Decisions
Q1, Q2, Q3, Q6, Q7. See `README.md`.

## Detailed plan
1. The Architect adds the task's basename to the file's `tasks: [...]` line. This is its only edit of a design file.
2. After acceptance, before `commit-task`, the Reviewer runs `archive-design <task> <path>` for each design path in the task's log. A `BLOCKED:` or `UNCHANGED` does not stop the run.
3. The script takes the launch checkout's copy when it is uncommitted there, else the worktree's. The launch checkout is the one whose uncommitted copy names the task, else the main one. It writes the file to `docs/archive/designs/` in the worktree and removes the copies it replaced. A committed launch copy stays until the merge.
4. Another task in `tasks:` that is not finished keeps the file: `UNCHANGED`, `design: kept`, `used_by:`. A task is finished when its files are in `docs/archive/` of its worktree, its branch or the project, or when the Reviewer passes `--done <task>` after reading the status in the tracker.
5. A name already used in the archive gets `-2`, `-3`.
6. The script does not stage or commit, and works with git disabled and in a workspace.

## Acceptance criteria
- [x] An uncommitted design file moves from the launch checkout (the main one or a linked git worktree) into the task worktree; other design files stay.
- [x] A committed one moves on the task branch, and the launch checkout stays clean.
- [x] An edited or only staged file is archived with its latest content, and the launch checkout ends clean.
- [x] A shared file is kept while another task is unfinished and archived by the last one.
- [x] `--done` counts only for the task it names.
- [x] Works with git disabled, without a `tasks:` line, and in a workspace for the named project only.
- [x] An archived file with the same name is not overwritten.
- [x] Any path other than `docs/designs/<slug>.design.md` is `BLOCKED:`, `ux-conventions.md` included.
- [x] The Architect fills `tasks:`, and the Reviewer runs the script before `commit-task` and commits the printed paths.
- [x] `docs/prd.md` and `references/AGENTS.md` describe the script.
- [x] `npm test` passes.

## Verification
- `node --test scripts/archive-design.test.js`, then `npm test`.
- An independent agent checks each criterion with `path:line` and the test output.

## Depends on
Nothing.
