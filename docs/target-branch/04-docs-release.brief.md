# Brief: 04-docs-release

You execute one stage of the plan in `docs/target-branch/` in the se-harness repo (`seh`: skills, agents, rule packs, small CLI).

## Context
- Read first: `AGENTS.md` (project rules), `docs/target-branch/README.md` (decisions Q1–Q15, assumptions), `docs/prd.md` (normative; wins over everything else).
- Shipped directories: `agents/`, `packs/`, `skills/`, `brainstorm/`, `references/`, `scripts/`, `src/`. Skill names in `skills/` have no prefix; `{{prefix}}` is rendered at install.
- Git scripts are POSIX `sh` in `scripts/`, sourcing `scripts/lib.sh`; output contract `OK` / `UNCHANGED` / `BLOCKED: <reason> — <what to do>`.
- Tests: `npm test`; `*.test.js` next to the unit; assert observable behaviour (exit status, output contract, files, git refs, `gh` argv), vary every input the contract reads, never restate the implementation.

## Constraints
- Version and CHANGELOG are this stage's job (Q6); `README.md` stays unchanged.
- Do not edit `README.md`.
- No commits, no pushes, no `.env`, no new dependencies, nothing outside this repo.
- Do not touch files of other stages beyond what this spec lists.
- Without a target, behaviour must stay exactly as today.

## Definition of done
Every acceptance criterion below holds, the listed verification passes with real output quoted, and the stage spec checkboxes are ticked.

## Spec (copied)

# 04 Guide, changelog, version

## Goal

Users can find and use the target branch, and the change ships as 2.5.0.

## Scope

In:
- `docs/guide/worktrees.md`, `docs/guide/workflow.md`, `docs/guide/examples.md` (a shipit run with a target branch).
- `package.json` version `2.5.0`; `CHANGELOG.md` entry `[2.5.0]` (Added / Changed).
- `docs/README.md` index row for this plan.

Out: root `README.md` (not without the user's explicit request).

## Decisions

Q6.

## Detailed plan

1. Guide: when to use a target, how to ask (with and without a name), what stays on the target, the optional final PR, that seh never merges into the base.
2. CHANGELOG: Added `start-target`, `open-target-pr`, `--target`, log row `target:`; Changed `pr-state` (any base, `base:`), shipit child prompt.
3. Version 2.5.0.

## Acceptance criteria

- [ ] Guide text matches the PRD (no behaviour the PRD does not state).
- [ ] Every relative link in the touched docs resolves.
- [ ] `package.json` is `2.5.0`; `CHANGELOG.md` has `[2.5.0]` with today's date.
- [ ] `README.md` unchanged.
- [ ] `npm test` passes.

## Verification

Link check on touched files; diff review against PRD; `npm test`.

## Files

`docs/guide/*.md` (listed above), `docs/README.md`, `package.json`, `CHANGELOG.md`.

## Depends on

03 (`done`).
