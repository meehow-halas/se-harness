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

- [x] Guide text matches the PRD (no behaviour the PRD does not state).
- [x] Every relative link in the touched docs resolves.
- [x] `package.json` is `2.5.0`; `CHANGELOG.md` has `[2.5.0]` with today's date.
- [x] `README.md` unchanged.
- [x] `npm test` passes.

## Verification

Link check on touched files; diff review against PRD; `npm test`.

## Files

`docs/guide/*.md` (listed above), `docs/README.md`, `package.json`, `CHANGELOG.md`.

## Depends on

03 (`done`).
