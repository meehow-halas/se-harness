# 03 Agents and skills

## Goal

Agents and skills select, remember and pass the target branch as the PRD (stage 01) describes, using the scripts from stage 02.

## Scope

In:
- `agents/implementer.md`: `Target branch:` launch line → `start-task --target`; log row `target: <branch>`; launch vs logged mismatch → `BLOCKED:`.
- `agents/reviewer.md`: target from launch line or log row; `--target` on `start-task --existing`, `open-pr`, `merge-pr`, `update-from-base`, `return-to-base`; `depends` gate per Q15.
- `agents/architect.md` only where it reads `pr-state` or the `depends` gate.
- `skills/runit`, `skills/doit`, `skills/checkit`, `skills/planit`, `skills/shipit` `SKILL.md`: intent → target and generated name (Q2, Q9); `start-target` before `start-task`; `Target branch:` to agents; `pr-state` `base:` handling.
- shipit: name at the go-ahead, `start-target` once, sixth child line, waves/skip by Q15, optional `open-target-pr` at the end on request (Q1), run report header fields.

Out: scripts (02), guide/CHANGELOG/version (04).

## Decisions

Q1, Q2, Q4, Q5, Q7, Q9, Q12, Q15.

## Detailed plan

1. Implementer start: launch target or logged target (log wins only when no launch line; both and different → `BLOCKED:`); `start-task <task> --target <b>`; write log row once.
2. Reviewer: same resolution; every base-aware script gets `--target`; final report names the target.
3. runit/doit: target on request → generated or given name → `start-target` → pass `Target branch:`; existing task with a logged target and no request → use the logged one.
4. checkit: no new target; reads the logged one (review continues where implementation went).
5. planit: its `pr-state` check treats a PR into any base as existing work (Q5).
6. shipit: as in scope; children never call `start-target`.

## Acceptance criteria

- [x] Every caller of a base-aware script passes `--target` when a target is in effect, and never otherwise.
- [x] The child prompt in `skills/shipit/SKILL.md` and `references/session-fanout.md` is identical (five lines, plus `Target branch:` only with a target).
- [x] No skill or agent composes raw `git`/`gh` for the target.
- [x] Wording without a target is unchanged in meaning (diff review).
- [x] `npm test` passes (including any test that checks skill or agent files, e.g. `src/cli.test.js`).

## Verification

Diff review against `docs/prd.md` (stage 01); `npm test`.

## Files

`agents/implementer.md`, `agents/reviewer.md`, optionally `agents/architect.md`, `skills/{runit,doit,checkit,planit,shipit}/SKILL.md`, `references/session-fanout.md` (only if stage 01 left it out of sync).

## Depends on

02 (`done`).
