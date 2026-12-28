# Brief 03

You work in the `se-harness` repo (repository root = working directory). Read `CLAUDE.md` first; `docs/prd.md` wins over every other doc. Implement the spec below and nothing else.

Constraints: Do not edit README.md in the repo root, scripts, or package.json. No commits, pushes or PRs. Do not touch `.env` files. No new dependencies or external actions without consent. Other sessions may have uncommitted work in this checkout: do not revert or stage what is not yours. Files are in English.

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

## Spec (copied from `docs/red-tests/03-agents-docs.md`)

## 03 Agents, skills, guide, changelog

Goal: agents and skills follow the new rules and use the new options; the guide describes them.

Scope in: `agents/implementer.md`, `agents/reviewer.md`, `skills/runit`, `skills/doit`, `skills/shipit`, `references/orchestration.md`, `references/BLOCKED.md`, `references/AGENTS.md`, `docs/guide/`, `CHANGELOG.md`. Scope out: root `README.md`, scripts, `.seh/` and generated copies.

Decisions: Q1, Q2, Q3.

### Detailed plan

1. Implementer **Stops**: the table of three cases, with the sentence "A red test in code or a test you wrote is work, not a stop". Align the close-out category `pre-existing`, the debt protocol and the `set-status implemented` step.
2. Reviewer: its stop list, the close-out check, the comparison of both outputs, the PR body, the same option on `done`, no `merge-pr` for such a task.
3. `runit`, `doit`: the final report lists the failure under open items. `shipit`: the key ends as an open PR; the report says a person has to merge it.
4. Orchestration R12: the `run-gate stop` form with `--kind`, `--attempt`, `--base-output`.
5. Guide: `workflow.md` (category and troubleshooting rows), `run-gate.md`, `examples.md`.
6. `CHANGELOG.md`, entry 4.0.0: lines under Added and Changed. Check on `origin` first that `v4.0.0` is still untagged.

### Acceptance criteria

- [ ] No shipped file still tells an agent to stop on every failure in untouched code.
- [ ] Every `run-gate stop --blocked` in shipped files has `--kind`.
- [ ] Mode behaviour in agents, skills and guide equals the PRD table.
- [ ] `CHANGELOG.md` covers the behaviour and the new options.
- [ ] `npm test` passes.
- [ ] Trial on a mock repo, `autonomous`: a wrong assertion in the agent's own test is fixed without a stop; a failure on the base ends in `implemented` with `tests: pre-existing`.

Verification: `grep -rnE "did not touch|untouched code|--blocked" agents skills references docs/guide`; `npm test`; the trial, its output quoted.

Files: as in scope.

Depends on: 02 (`done`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row 03 in `docs/red-tests/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
