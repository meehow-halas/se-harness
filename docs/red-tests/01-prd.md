# 01 PRD: red test rules

Goal: `docs/prd.md` says what an agent does with a red check, in every mode, before any code changes.

Scope in: `docs/prd.md` only. Scope out: scripts, agents, skills, guide, changelog.

Decisions: Q1, Q2, Q3.

## Detailed plan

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

## Acceptance criteria

- [ ] The three cases and the mode differences are in the PRD once, and other sections refer to them.
- [ ] No PRD sentence still says that every failure in untouched code stops the run.
- [ ] The `set-status`, `merge-pr` and `run-gate` contracts name every refusal above.
- [ ] User consent: the user accepts the PRD diff.

Verification: `grep -nE "did not touch|untouched code|pre-existing" docs/prd.md`, each hit agrees with the table; then the user reads the diff.

Files: `docs/prd.md`. No version bump (documentation only).

Depends on: nothing in this plan; `docs/project-rules-mirror/` committed first.
