# 02 Implementer finishes doable open items before `implemented`

## Goal
After this stage the Implementer does every open item it can do itself before it sets `implemented`, and never ends a run with a question about such an item. A question to the user is allowed only for a `decision Q<n>` the user must make, or as a `BLOCKED:` line.

## Scope
In:
- `agents/implementer.md`, `## Close-out`, point 3 (open items): state that an action the agent can run itself is done before `implemented`, not asked. Examples: re-running a Consultant pass on a fix, running a check on a copy of a file, verifying behaviour on the pre-fix code by a temporary copy that is restored afterwards.
- `agents/implementer.md`, `Not reasons` list: add "asks whether to do it" and "waits for approval" for agent-doable actions.
- `agents/implementer.md`, `No stop between phases` (line ~220): a run ends early only with `BLOCKED:` or a recorded `Q<n>` decision. A question of the form "shall I do X?" for an action the agent can run is not a stop in any mode.
- `agents/implementer.md`: forbid destructive git operations on uncommitted work to check a baseline (for example `git checkout` on a modified file); use a copy or `git stash` with a restore check.
- `CHANGELOG.md`: extend the `[3.4.0]` entry from stage 01 (Changed). No second entry, no second bump.

Out:
- Reviewer rules and the version step (stage 01).
- Consultant caps and fate rules.
- `references/AGENTS.md` and `AGENTS.md` (the rule is about the Implementer's own run).
- `package.json` version: already 3.4.0 from stage 01.

## Decisions
- Q1 and Q2 (README) carry over. Q3: stage 02 runs after stage 01.

## Acceptance criteria
- [x] `agents/implementer.md` Close-out point 3 states that an action the agent can run itself (for example a Consultant re-run or a check on a copy) is done before `implemented`, and is not put to the user. Evidence: `agents/implementer.md:277`.
- [x] `agents/implementer.md` says that a "shall I do X?" question for an agent-doable action ends no run in any mode; a run ends early only with `BLOCKED:` or a recorded `Q<n>` decision. Evidence: `agents/implementer.md:220`.
- [x] The `Not reasons` list contains "asks whether to do it" and "waits for approval" for agent-doable actions. Evidence: `agents/implementer.md:277`.
- [x] `agents/implementer.md` forbids `git checkout`/`git restore` on uncommitted work to check a baseline, and requires a copy or stash with a restore check. Evidence: `agents/implementer.md:277`.
- [x] `CHANGELOG.md` `[3.4.0]` has a Changed line for this rule; `package.json` remains `3.4.0`. Evidence: `CHANGELOG.md:9-10`, `package.json:3`.
- [x] `npm test` passes; output quoted. Evidence: `# tests 849`, `# pass 849`, `# fail 0` (background run, same command).

## Verification
`npm test` (full run, as project rules say). Quote the real output. Then grep `agents/implementer.md` for "asks whether", "waits for approval", "git checkout", "stop" to confirm each criterion by hand.

## Files / materials
- `agents/implementer.md`, `CHANGELOG.md`.

## Depends on
01 (`done`).
