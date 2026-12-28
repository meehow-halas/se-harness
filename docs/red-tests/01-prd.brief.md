# Brief 01

You work in the `se-harness` repo (repository root = working directory). Read `CLAUDE.md` first; `docs/prd.md` wins over every other doc. Implement the spec below and nothing else.

Constraints: Edit only docs/prd.md. No commits, pushes or PRs. Do not touch `.env` files. No new dependencies or external actions without consent. Other sessions may have uncommitted work in this checkout: do not revert or stage what is not yours. Files are in English.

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

## Spec (copied from `docs/red-tests/01-prd.md`)

## 01 PRD: red test rules

Goal: `docs/prd.md` says what an agent does with a red check, in every mode, before any code changes.

Scope in: `docs/prd.md` only. Scope out: scripts, agents, skills, guide, changelog.

Decisions: Q1, Q2, Q3.

### Detailed plan

1. **Implementer** (the rule "fails on code they did not touch: stop"): replace it with three cases.

| Case | Behaviour, every mode unless named |
|------|-----------|
| Own code or own test | Fix it. Stop only after three different failed attempts, listed in the report. |
| Untouched code, green on the base | A regression from this task. Fix it, same limit. |
| Untouched code, red on the base | Proof first: the same check on the base with its output. Do not repair it. `interactive`: one question, go on or stop. `critical`, `autonomous`: record `open: <item> — pre-existing: <evidence>` and go on. |

   No proof possible: stop with `BLOCKED:`. The expected failure of a reproducing test stays an exception.
2. **Close-out**, category `pre-existing`: it no longer always stops the run; it follows the table.
3. **Debt protocol**: a red test of the phase stops the run only after the three attempts.
4. **Task status and close**, `Tests`: `set-status <task> implemented|done --pre-existing "<failing test>"` (repeatable). Contract: tests green → passes, the option is noted as unused; red → the same command on the base; base green → `BLOCKED:`; a name missing in either output → `BLOCKED:`; base cannot be checked out or git off → `BLOCKED:`; else passes with `tests: pre-existing`, both output paths and the names in the receipt. Without the option a red result is refused as today.
5. **Reviewer**: compares the failing tests of both outputs. A failure not on the base is ❌. It no longer stops on a proven failure. The PR body names it.
6. **Auto-merge** and `/<prefix>shipit`: `merge-pr` refuses a task whose receipt has a failure on the base; the key counts as not finished, its dependents are `blocked`, the run report names the reason.
7. **Run gate**: `run-gate stop <run> --blocked <text> --evidence <text> --kind tests|other`; `tests` also needs three different `--attempt <text>` or `--base-output <file>`.
8. **BLOCKED examples** and the decisions list: update the example "project tests failing on untouched code"; add one decision with the rejected options (agent-supplied proof, unchanged gate, auto-merge, config key).

### Acceptance criteria

- [ ] The three cases and the mode differences are in the PRD once, and other sections refer to them.
- [ ] No PRD sentence still says that every failure in untouched code stops the run.
- [ ] The `set-status`, `merge-pr` and `run-gate` contracts name every refusal above.
- [ ] User consent: the user accepts the PRD diff.

Verification: `grep -nE "did not touch|untouched code|pre-existing" docs/prd.md`, each hit agrees with the table; then the user reads the diff.

Files: `docs/prd.md`. No version bump (documentation only).

Depends on: nothing in this plan; `docs/project-rules-mirror/` committed first.

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row 01 in `docs/red-tests/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
