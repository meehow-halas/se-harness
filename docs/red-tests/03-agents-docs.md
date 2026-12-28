# 03 Agents, skills, guide, changelog

Goal: agents and skills follow the new rules and use the new options; the guide describes them.

Scope in: `agents/implementer.md`, `agents/reviewer.md`, `skills/runit`, `skills/doit`, `skills/shipit`, `references/orchestration.md`, `references/BLOCKED.md`, `references/AGENTS.md`, `docs/guide/`, `CHANGELOG.md`. Scope out: root `README.md`, scripts, `.seh/` and generated copies.

Decisions: Q1, Q2, Q3.

## Detailed plan

1. Implementer **Stops**: the table of three cases, with the sentence "A red test in code or a test you wrote is work, not a stop". Align the close-out category `pre-existing`, the debt protocol and the `set-status implemented` step.
2. Reviewer: its stop list, the close-out check, the comparison of both outputs, the PR body, the same option on `done`, no `merge-pr` for such a task.
3. `runit`, `doit`: the final report lists the failure under open items. `shipit`: the key ends as an open PR; the report says a person has to merge it.
4. Orchestration R12: the `run-gate stop` form with `--kind`, `--attempt`, `--base-output`.
5. Guide: `workflow.md` (category and troubleshooting rows), `run-gate.md`, `examples.md`.
6. `CHANGELOG.md`, entry 4.0.0: lines under Added and Changed. Check on `origin` first that `v4.0.0` is still untagged.

## Acceptance criteria

- [ ] No shipped file still tells an agent to stop on every failure in untouched code.
- [ ] Every `run-gate stop --blocked` in shipped files has `--kind`.
- [ ] Mode behaviour in agents, skills and guide equals the PRD table.
- [ ] `CHANGELOG.md` covers the behaviour and the new options.
- [ ] `npm test` passes.
- [ ] Trial on a mock repo, `autonomous`: a wrong assertion in the agent's own test is fixed without a stop; a failure on the base ends in `implemented` with `tests: pre-existing`.

Verification: `grep -rnE "did not touch|untouched code|--blocked" agents skills references docs/guide`; `npm test`; the trial, its output quoted.

Files: as in scope.

Depends on: 02 (`done`).
