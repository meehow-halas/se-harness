# 02 Gate script and status checks

Goal: the scripts enforce the contracts of stage 01.

Scope in: new `scripts/gate`, `scripts/gate.cjs` and `scripts/gate.test.js`; `scripts/task-state.cjs`, `scripts/set-status` (header), `scripts/merge-pr`, `scripts/lib-project.sh` if it lists scripts; their tests and helpers (`scripts/set-status*.test.js`, `scripts/merge-pr.test.js`, `scripts/artifacts.test.js`, `test/set-status-store.js`, `test/task-store.js`); `package.json` version and `CHANGELOG.md`. Scope out: agents, skills, templates, guide, config merging (stage 03).

Decisions: Q1, Q3, Q5, Q6, Q7, Q12; assumptions A1, A3, A5–A8, A10.

## Detailed plan

1. **Spec gates.** Parse `## Gates` from the spec in its store (file or tracker, also archived). A malformed line or a repeated id is `BLOCKED:` naming the line. No section: one implied gate `G1 command`. Standing gates from `agents.gates.always` get ids `P1`, `P2`….
2. **`gate` subcommands** as in the PRD contract. Results go into the task's receipt under `gates`, keyed by id, with a hash of the gate's text: a changed gate line makes its result `stale`. Reuse the workspace and `--project` handling of the other scripts.
3. **`gate run`:**
   - the command runs through `sh -c` in the task's checkout, with output saved in `.seh/local/test-output/`;
   - own process group; at the limit the group gets TERM, then KILL, and the result is `timed-out`. An interrupt of `gate` itself also ends the group;
   - `nice` for the command;
   - a machine-wide lock in the system temp directory, per user. Waiting for it does not count against the limit and is itself limited; a lock whose process is gone is taken over.
4. **State of the code:** a hash over tracked and untracked, not ignored files (with git off: the tree without dependency and build output directories, as the version check does). Left out: the seh directories under `docs/`, `CHANGELOG.md`, and the version value in known version files and `package-lock.json`. It must not write to the git index or the object store, and committing the same content does not change it.
5. **`set-status`:** replace the test run with the gate checks. `--pre-existing` keeps its contract and runs the task's command of each red gate on the base, under the same limit and lock. With several red gates each needs one given name in both its outputs.
6. **`merge-pr`:** refuse a task with an `unmet` gate, besides a failure on the base.
7. **Version:** `package.json` to `5.0.0`, changelog per A10, with `File format:` lines for the spec section and the receipt.

## Acceptance criteria

- [x] `gate run` with a passing command: `met`; a second call on the same code runs nothing (the fixture counts runs); a code change makes it run again.
- [x] A commit of the same content, a changelog entry, a log row and a version bump do not make a gate `stale`; a change of a dependency version in the same file does.
- [x] A command over the limit, with a child process that ignores TERM: `timed-out` shortly after a limit set in the config (not the default), and no process of the group is left.
- [x] Two `gate run` calls from two different projects never overlap; a lock left by a dead process does not block.
- [x] `implemented` is refused for an open, `red`, `stale` or `timed-out` gate, with status and receipt unchanged, and passes when all are `met`, `waived` or `unmet`. An open `human` gate stops `done`, not `implemented`.
- [x] `set-status` runs no command: a fixture whose config still has `agents.testCommand` leaves no trace of it.
- [x] A spec without the section needs one command; `none — <reason>` needs nothing; an empty reason is refused.
- [x] `--pre-existing` works as before with the task's command, in a fixture whose base branch is not `main`.
- [x] With PRs off `done` is refused for an `unmet` gate; with all git operations on it passes.
- [x] A standing gate runs the command from the config; `--command` with it is refused.
- [x] Two red gates with different failures on the base pass with one name each, and are refused when one gate has no name.
- [x] `merge-pr` calls no `gh pr merge` for a task with an `unmet` gate.
- [x] All of it also works with git off, in a workspace and with a separate seh repo, as far as `set-status` does today.

Verification: `node --test scripts/gate.test.js`, then `node --test` on each other touched test file. Tests use limits of a second or two; no test waits for the default.

Files: as in scope.

Depends on: 01 (`done`).
