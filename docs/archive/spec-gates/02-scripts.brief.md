# Brief 02

You work in the `se-harness` repo (repository root = working directory). Read `CLAUDE.md` first; `docs/prd.md` wins over every other doc. Implement the spec below and nothing else.

Constraints: Edit only the files named in the scope. A test exercises the real command and fails when the promised behaviour breaks; stub only an external boundary. Run only the touched test files, never the full `npm test`. Do not write outside the repo and the system temp directory. No commits, pushes or PRs. Do not touch `.env` files. No new dependencies or external actions without consent. Other sessions may have uncommitted work in this checkout: do not revert or stage what is not yours. Files are in English.

Definition of done: every acceptance criterion is met with evidence, except those that need user consent or the user's confirmation.

## Plan context

### Decisions
- Q1: Gates live in the spec. The Architect proposes them, the user approves them with the spec. Three kinds: `command`, `source`, `human`. (a static project command does not know what the task is about)
- Q2: `agents.testCommand` is removed. The task names the command. A project may add standing gates in the config; the default is none. Full test suites run in CI or when the user asks in the conversation.
- Q3: Rules and time limits are the same in `interactive`, `critical` and `autonomous`. The mode says what an agent asks, not how long the user can wait. (the user works live in every mode)
- Q4: In a phase the agent runs only the narrowest check of what it just changed, and nothing when the tool cannot narrow it. It never runs the whole suite. An unstable test is repeated alone, never by looping the suite.
- Q5: One run of a command gate per state of the code. The Reviewer and `done` use the stored result until the code changes.
- Q6: A command gate has a hard time limit, after which seh kills its processes. One gate command runs at a time on a machine, with a lower CPU priority.
- Q7: Only a person can waive a gate. Without one the task ends with an open PR that names the unmet gate, and it is never auto-merged.
- Q8: Whether a gate can be checked is settled before coding, not at the end. `environment` does not close a gate.
- Q9: A design source (for example Figma) wins over the text of the spec, unless the log holds a decision of the user. The spec links exact nodes. The Designer does not invent a value the source holds. The Implementer reads the node before coding that view and logs what it read.
- Q10: No screenshots, no launching the app and no visual comparison unless the spec asks for them. Their absence is neither an open item nor a ⚠️. (costly, and not needed when the source is read)
- Q11: Setup migration: `false` is removed without a question; a command gets one question: make it a standing gate, or remove it (recommended).
- Q12: Version 5.0.0, approved by the user on 2026-12-28.
- Q13: No manual test stage. The user tries 5.0.0 later; what fails then is handled as separate bugs, not in this plan.

### Assumptions
Design choices not asked one by one, shown to the user with the plan.
- A1: The time limit is 180 s by default, key `agents.gates.timeLimit`; the user may change it in the local config, because it depends on the machine.
- A2: The Architect writes at most three gates, standing ones included. More needs a reason in the spec.
- A3: A spec without a `### Gates` section (written before 5.0.0) counts as one `command` gate for the change. `- none — <reason>` is a valid section; the Reviewer judges the reason.
- A4: The Architect says what a command gate proves. The Implementer picks the command, because it writes the test. The command includes typecheck or lint of the changed scope when the project has them and they fit the limit.
- A5: A command over the limit is not red, it is unmet: the Implementer narrows it once, then Q7 applies. A red command stays a red check as today, `--pre-existing` included; the base run uses the task's command and the same limit.
- A6: With PRs disabled (as in `ifm` and `se-harness-desktop`) there is no open PR to end on, so a task with an unmet gate stays `in review` and the report names the gate.
- A7: The state of the code is a hash of the project's files without seh files, the changelog and the version value itself, so the Reviewer's bump does not trigger a new run. Tasks that share one checkout see each other's edits; their narrow commands may run again.
- A8: The lock and nothing else is kept in the system temp directory, because it must cover all projects of a machine. It is not a file in the user's home.
- A9: Processes that leave the process group (Docker containers, the Nx daemon) are not killed by the limit. The guide says so.
- A10: `origin` has no `v4.0.0` tag (checked 2026-12-28), so by the versioning rules the `4.0.0` changelog entry is renamed to `5.0.0` and extended. If 4.0.0 is tagged first, 5.0.0 gets its own entry.

### Limits
- A regression outside the task is found by CI or by a full run on request, not by the gate. In `se-harness-desktop` CI runs on PRs to `main` only; adding it for `dev` belongs to that project.
- A script proves that a command ran and that a source record exists. It cannot prove that the source was read carefully.
- Reading the source does not catch everything a picture would, for example elements that overlap with unusual data. The user sees that at acceptance.

## Spec (copied from `docs/spec-gates/02-scripts.md`)

## 02 Gate script and status checks

Goal: the scripts enforce the contracts of stage 01.

Scope in: new `scripts/gate`, `scripts/gate.cjs` and `scripts/gate.test.js`; `scripts/task-state.cjs`, `scripts/set-status` (header), `scripts/merge-pr`, `scripts/lib-project.sh` if it lists scripts; their tests and helpers (`scripts/set-status*.test.js`, `scripts/merge-pr.test.js`, `scripts/artifacts.test.js`, `test/set-status-store.js`, `test/task-store.js`); `package.json` version and `CHANGELOG.md`. Scope out: agents, skills, templates, guide, config merging (stage 03).

Decisions: Q1, Q3, Q5, Q6, Q7, Q12; assumptions A1, A3, A5–A8, A10.

### Detailed plan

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

### Acceptance criteria

- [ ] `gate run` with a passing command: `met`; a second call on the same code runs nothing (the fixture counts runs); a code change makes it run again.
- [ ] A commit of the same content, a changelog entry, a log row and a version bump do not make a gate `stale`; a change of a dependency version in the same file does.
- [ ] A command over the limit, with a child process that ignores TERM: `timed-out` shortly after a limit set in the config (not the default), and no process of the group is left.
- [ ] Two `gate run` calls from two different projects never overlap; a lock left by a dead process does not block.
- [ ] `implemented` is refused for an open, `red`, `stale` or `timed-out` gate, with status and receipt unchanged, and passes when all are `met`, `waived` or `unmet`. An open `human` gate stops `done`, not `implemented`.
- [ ] `set-status` runs no command: a fixture whose config still has `agents.testCommand` leaves no trace of it.
- [ ] A spec without the section needs one command; `none — <reason>` needs nothing; an empty reason is refused.
- [ ] `--pre-existing` works as before with the task's command, in a fixture whose base branch is not `main`.
- [ ] With PRs off `done` is refused for an `unmet` gate; with all git operations on it passes.
- [ ] A standing gate runs the command from the config; `--command` with it is refused.
- [ ] Two red gates with different failures on the base pass with one name each, and are refused when one gate has no name.
- [ ] `merge-pr` calls no `gh pr merge` for a task with an `unmet` gate.
- [ ] All of it also works with git off, in a workspace and with a separate seh repo, as far as `set-status` does today.

Verification: `node --test scripts/gate.test.js`, then `node --test` on each other touched test file. Tests use limits of a second or two; no test waits for the default.

Files: as in scope.

Depends on: 01 (`done`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row 02 in `docs/spec-gates/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
