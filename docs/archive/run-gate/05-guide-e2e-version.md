# 05: Guide, end-to-end check, version

## Goal
The guard works on a real task, users know what it does and how to get out of it, and the version is agreed.

## Scope in
`docs/guide/`, `docs/README.md`, backlog item 004, an end-to-end scenario file, version and changelog.

## Scope out
The root `README.md`, unless the user asks. Commit, push, PR, tag and updating other projects, unless the user asks.

## Decisions
Q5.

## Detailed plan
- Guide: what the guard does, what a block looks like, how to end a run on purpose, the test command, supported hosts, and what the guard does not prove.
- `docs/archive/run-gate/manual-test.md` with the scenarios: full run to `done`; premature end; red tests; a real blocked run; a question in `critical`; a question in `autonomous`; two parallel sessions; update from 3.4.0 with no test command.
- Run the scenarios in a scratch project on Claude Code. Run the premature end on the model used in the 063 run (Haiku), because that is where the failure happened.
- Backlog 004: keep the log helper, remove the status part.
- Version: list what changed for an existing project, propose a level, and ask the user. Then bump `package.json` and turn the `Unreleased` lines into the version entry. Fetch tags first; add to an untagged entry instead of creating a second one.

## Acceptance criteria
- [x] Every scenario has a recorded result; a failure is fixed or accepted by the user.
- [x] The guide agrees with the PRD on skills, statuses, hosts and the limit.
- [x] Backlog 004 describes only the log helper.
- [x] User consent: the version level.
- [x] `package.json` and `CHANGELOG.md` carry the agreed version and cover stages 01 to 04.

## Verification
1. `npm test`
2. The scenarios in `manual-test.md`
3. The user confirms the version and the result.

## Files
`docs/guide/`, `docs/README.md`, `docs/backlog/004-file-tracker-status-log-scripts.md`, `docs/archive/run-gate/manual-test.md`, `package.json`, `CHANGELOG.md`.

## Depends on
04 (`done`).
