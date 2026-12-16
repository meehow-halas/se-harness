# 01: Status script, test command, agents

## Goal
One script, `set-status`, makes every status change during implementation and review. It refuses an illegal step, missing log evidence or red tests, in the same way for file, Jira and ADO status.

## Scope in
- `scripts/set-status` and its test.
- Config key `agents.testCommand`, its template, its PRD text and its `/<prefix>setit-se` question.
- Implementer, Reviewer, orchestration and skill text that writes or describes a status change.
- PRD: remove the status half of the Deferred item "Status or log helpers for the files tracker", keep log helpers deferred, describe the script, add a Decisions entry.

## Scope out
- Hooks, run ids and receipts' consumers (stage 03). This stage writes the receipt only.
- A log-writing helper.
- The Architect's first `todo` and tracker `create`.
- The reset in `docs/backlog/planit-reset-status-after-implemented.md`.

## Decisions
Q2, Q4, A2.

## Detailed plan
Command: `set-status <task> <step> [--run <id>]`. `<step>` is one of `"in progress"`, `implemented`, `"in review"`, `done`. These are step names; the script maps them to `agents.statuses`, or to the tracker step (`inProgress`, `codeReview`, `inReview`, `done`).

Allowed transitions, matching the current agent rules:

| To | From |
|----|------|
| `in progress` | `todo`, `in review` (open ❌), `in progress` (resume, `UNCHANGED`) |
| `implemented` | `in progress` |
| `in review` | `implemented`, `in review` (later round, `UNCHANGED`) |
| `done` | `in review` |

Evidence, read from the store where the log lives:

| To | Required |
|----|----------|
| `in progress` | spec and prompt exist |
| `implemented` | a `phases:` entry; a `C<phase>: <verdict>` item for every phase of the newest one; a close-out row; tests pass |
| `in review` | nothing beyond the transition |
| `done` | a Reviewer report row later than the newest `implemented` work; no open ❌ in it; tests pass |

- The log row must therefore be written before the status. Today the Implementer sets the status first and then appends the row (`agents/implementer.md`, step 4). Change that order, and the Reviewer's where it differs.
- Read the exact row formats from `references/log.log.md`, `agents/implementer.md` and `agents/reviewer.md`. If the Reviewer's row has no form a script can read reliably, define one short fixed line for it in `agents/reviewer.md` and the PRD.
- Tests: run `agents.testCommand` in the task worktree (the launch checkout when git or `worktree` is off). Exit 0 passes. Anything else prints `BLOCKED: tests failed (exit <n>) …` with the path of the saved output. Never change the status on a refusal.
- `agents.testCommand`: a non-empty string is the command, `false` means the project has no tests (the output says `tests: none`), missing or empty is `BLOCKED: no test command — run /{{prefix}}setit-se`. It is a shared project key, not a local override: a local value would let one user weaken the gate. The PRD must say that the string is run by the shell and comes from the committed config.
- Store: use the existing rule (bound task and `agents.tracker.write.status`) and call the existing `jira` / `ado` `transition` verbs. A `null` map stays `UNCHANGED` and still counts as a successful step.
- With tracker status ON, `done` is set after the last enabled git operation, as today. Files are already archived then, so the script must also find the task under `docs/archive/`.
- Receipt on `OK` and `UNCHANGED`: `.seh/local/receipts/<task>.json` in the launch checkout, also when called from a task worktree, with task, step, store, time, run id if given, test exit code and the hash of the log it checked. `.seh/local/` is already gitignored.
- `setit-se`: ask once when the key is missing, propose a command detected from the repo, write the answer. Add the key to the parameter-change table. In a workspace the key is per project.
- Allowlist: if the permission setup lists seh scripts one by one, add this script.

## Acceptance criteria
- [ ] Every allowed transition changes the status; every other pair is `BLOCKED:` and leaves the store unchanged.
- [ ] `implemented` is refused when one phase of the newest `phases:` entry has no Consultant verdict, and when there is no close-out row.
- [ ] `done` is refused without a Reviewer row, with an open ❌, and when the only Reviewer row is older than the last fix round.
- [ ] A red test command refuses `implemented` and `done`, the status stays unchanged, and the output path is printed.
- [ ] Missing key refuses, `false` passes with `tests: none`.
- [ ] The script uses configured status strings; the fixture uses non-default ones.
- [ ] File, Jira and ADO stores pass the same cases, with only the HTTP boundary stubbed.
- [ ] A receipt from a worktree call lands in the launch checkout; a refusal writes none.
- [ ] `agents/`, `skills/` and `references/` contain no instruction to set these statuses by editing the file or calling `transition` directly.
- [ ] `docs/prd.md` describes the script and the key, and the Deferred list has only the log helper.

## Verification
1. `node --test scripts/set-status.test.js`
2. `node --test scripts/jira.test.js scripts/ado.test.js scripts/config.test.js`
3. `npm test`

## Files
`scripts/set-status`, `scripts/set-status.test.js`, `scripts/lib.sh`, `scripts/config.cjs`, `references/harness.config.json`, `references/harness.config.md`, `references/orchestration.md`, `agents/implementer.md`, `agents/reviewer.md`, `skills/{setit-se,doit,runit,checkit}/SKILL.md`, `docs/prd.md`, `CHANGELOG.md`.

Version: do not bump `package.json`. Collect changelog lines under an `Unreleased` heading; the version is agreed in stage 05 (Q5).

## Depends on
Nothing.
