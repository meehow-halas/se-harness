# Brief 05: Guide, end-to-end check, version

You implement stage 05 of the plan in `docs/run-gate/README.md` in the `se-harness` repo. You see only this brief, so the full spec is copied below.

## Context
`seh` is a harness of skills, agents and POSIX scripts for coding assistants. In a real run (063) an agent on seh 3.4.0 read only the skill file, skipped the Consultant and the Reviewer, and ended its turn with status `todo`, although the text rules forbade it. This plan moves that control from text to a host hook and a status script.

Decisions:
- Q1: the stop hook targets all five hosts; capabilities are probed first.
- Q2: the status script checks the transition and the log, and runs the tests itself.
- Q3: an early end needs a reason registered by a script.
- Q4: no test command configured means refusal; `false` means no tests.
- Q5: the version is agreed with the user in stage 05.
- Q7: during a task nobody asks the user about a version bump; only the Reviewer bumps, after acceptance, and picks the level itself.
- A1: the host arms the guard from the raw prompt; scripts take `--run <id>`.
- A2: the hook trusts receipts, not status text.
- A3: 3 blocks without progress, then the end is allowed with a warning.
- A4: a hook error allows the end with a warning.
- A5: guarded skills are `runit`, `doit`, `checkit`.
- A6: a host without the needed events gets no hook, and the docs say so.

Read first: `docs/run-gate/host-probe.md`, the PRD sections changed in stages 01 to 04, `docs/guide/`.

## Constraints
- Read `CLAUDE.md` first; its Tests and Versioning rules apply. `docs/prd.md` is the norm: change it together with the behaviour.
- No commits, pushes or PRs. No `.env` files. No new dependencies, installs or external actions without the user's consent.
- Do not edit `README.md` in the repo root. Never write to `~/.claude/` or another machine-wide path.
- Text in shipped files uses `{{prefix}}`, not a fixed prefix. Scripts are POSIX `sh` plus Node, and answer `OK`, `UNCHANGED` or `BLOCKED:`.
- Do not weaken or delete tests. Do not widen the scope; report what you find outside it.

## Definition of done
Every acceptance criterion below is met with evidence, and the Verification commands were run with their real output.

## Roles
- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol
- Status is the `Status` cell of row 05 in `README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Spec (full copy)
### Goal
The guard works on a real task, users know what it does and how to get out of it, and the version is agreed.

### Scope in
`docs/guide/`, `docs/README.md`, backlog item 004, an end-to-end scenario file, version and changelog.

### Scope out
The root `README.md`, unless the user asks. Commit, push, PR, tag and updating other projects, unless the user asks.

### Decisions
Q5.

### Detailed plan
- Guide: what the guard does, what a block looks like, how to end a run on purpose, the test command, supported hosts, and what the guard does not prove.
- `docs/run-gate/manual-test.md` with the scenarios: full run to `done`; premature end; red tests; a real blocked run; a question in `critical`; a question in `autonomous`; two parallel sessions; update from 3.4.0 with no test command.
- Run the scenarios in a scratch project on Claude Code. Run the premature end on the model used in the 063 run (Haiku), because that is where the failure happened.
- Backlog 004: keep the log helper, remove the status part.
- Version: list what changed for an existing project, propose a level, and ask the user. Then bump `package.json` and turn the `Unreleased` lines into the version entry. Fetch tags first; add to an untagged entry instead of creating a second one.

### Acceptance criteria
- [ ] Every scenario has a recorded result; a failure is fixed or accepted by the user.
- [ ] The guide agrees with the PRD on skills, statuses, hosts and the limit.
- [ ] Backlog 004 describes only the log helper.
- [ ] User consent: the version level.
- [ ] `package.json` and `CHANGELOG.md` carry the agreed version and cover stages 01 to 04.

### Verification
1. `npm test`
2. The scenarios in `manual-test.md`
3. The user confirms the version and the result.

### Files
`docs/guide/`, `docs/README.md`, `docs/backlog/004-file-tracker-status-log-scripts.md`, `docs/run-gate/manual-test.md`, `package.json`, `CHANGELOG.md`.

### Depends on
04 (`done`).
