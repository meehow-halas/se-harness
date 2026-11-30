# Brief: 01-prd-references

You execute one stage of the plan in `docs/target-branch/` in the se-harness repo (`seh`: skills, agents, rule packs, small CLI).

## Context
- Read first: `AGENTS.md` (project rules), `docs/target-branch/README.md` (decisions Q1–Q15, assumptions), `docs/prd.md` (normative; wins over everything else).
- Shipped directories: `agents/`, `packs/`, `skills/`, `brainstorm/`, `references/`, `scripts/`, `src/`. Skill names in `skills/` have no prefix; `{{prefix}}` is rendered at install.
- Git scripts are POSIX `sh` in `scripts/`, sourcing `scripts/lib.sh`; output contract `OK` / `UNCHANGED` / `BLOCKED: <reason> — <what to do>`.
- Tests: `npm test`; `*.test.js` next to the unit; assert observable behaviour (exit status, output contract, files, git refs, `gh` argv), vary every input the contract reads, never restate the implementation.

## Constraints
- Do not change `package.json` version or `CHANGELOG.md` (stage 04 does, Q6).
- Do not edit `README.md`.
- No commits, no pushes, no `.env`, no new dependencies, nothing outside this repo.
- Do not touch files of other stages beyond what this spec lists.
- Without a target, behaviour must stay exactly as today.

## Definition of done
Every acceptance criterion below holds, the listed verification passes with real output quoted, and the stage spec checkboxes are ticked.

## Spec (copied)

# 01 PRD and references

## Goal

The PRD and the shared references describe the target branch completely, so stages 02 and 03 implement a written contract.

## Scope

In:
- `docs/prd.md`: **Git** (target branch paragraph, script table rows for `start-target`, `open-target-pr`, `--target` on `start-task`, `update-from-base`, `open-pr`, `merge-pr`, `return-to-base`, `pr-state` lookup by head and `base:`), **Log** (row `target: <branch>`), `/<prefix>runit`, `/<prefix>doit`, `/<prefix>checkit`, `/<prefix>planit` rows (launch line, `pr-state` check), `### /<prefix>shipit` (opt-in, name, go-ahead, sixth child line, `start-target`, waves and skip by Q15, optional PR target → base, run report header), **`depends` gate** with a target.
- `references/session-fanout.md` (shipit child prompt with the optional sixth line), `references/BLOCKED.md` (new stops), `references/harness.config.md` only if it lists scripts or launch lines.

Out: scripts, agents, skills, guide, version, CHANGELOG. No config key (Q2).

## Decisions

Q1–Q9, Q12–Q15.

## Detailed plan

1. Git section: "Target branch" paragraph: on request only; created by `start-target`; never refreshed from base (Q3); never merged into base by seh; PR target → base only on request (Q1, Q13).
2. Script table: new rows, changed columns (`--target` reads the given branch instead of `agents.baseBranch` for the base of the task branch, update, PR base, merge base, return).
3. `pr-state`: heads as today, any base; output adds `base:`; open beats merged across bases; a caller with a target treats a PR into another base as described in Q15.
4. Log: row `target: <branch>` (agent `implementer`, action `target`); launch target ≠ logged target → `BLOCKED: <task> targets <logged> — rerun with that branch or without a branch`.
5. Skills: how intent selects a target and a generated name (Q2, Q9); `Target branch:` launch line (Q12).
6. shipit: go-ahead shows the target and whether a final PR target → base is requested; child prompt sixth line; run report header gets target, its commit before/after and the final PR URL.
7. New `BLOCKED:` lines in `references/BLOCKED.md`.

## Acceptance criteria

- [ ] Every decision Q1–Q9, Q12–Q15 is stated in `docs/prd.md` once, with no contradiction to existing text (old sentences that say "into `agents.baseBranch`" are qualified where a target applies).
- [ ] The script table lists `start-target` and `open-target-pr` with callers, config read and output contract (`OK` / `UNCHANGED` / `BLOCKED:`).
- [ ] `pr-state` contract documents `base:` and lookup into any base.
- [ ] Without a target, every described behaviour is unchanged (backward compatible).
- [ ] `references/session-fanout.md` and `references/BLOCKED.md` match the PRD.
- [ ] `npm test` passes.

## Verification

Diff review against the criteria; `npm test`.

## Files

`docs/prd.md`, `references/session-fanout.md`, `references/BLOCKED.md`, optionally `references/harness.config.md`.

## Depends on

None.
