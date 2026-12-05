# 03 Scripts

## Goal

`.seh/scripts/` work for workspace projects: run against the right subrepo, accept `<project>/<basename>` keys, gate cross-repo `depends`, and plan fan-out across repos. Single-project behaviour unchanged.

## Scope

In:
- `scripts/lib.sh` and the scripts that take a task key (`start-task`, `push-task`, `open-pr`, `merge-pr`, `pr-state`, `record-change`, `return-to-base`, `update-from-base`, `next-task`, `commit-task`, `fanout-plan`, `jira`, `ado` as needed).
- Their `*.test.js` files; a workspace fixture helper for tests.

Out:
- Skills, agents (stage 05). Setup (stage 04). CLI unless stage 01/02 found a need.

## Decisions

Q1, Q2, Q4, Q5 (README); script resolution as written in the PRD (stage 02).

## Detailed plan

1. Project resolution (`scripts/lib.sh:42`): keep "git toplevel of cwd". Add workspace awareness: when cwd is a workspace root (has `seh.workspace.json`, not a git repo), a script that needs a project stops with `BLOCKED: run from a project directory (<names>)` instead of falling back to `pwd`. If the PRD chose a `--project <name>` argument, implement that instead and resolve it through `seh.workspace.json`.
2. Keys: a script given `<project>/<basename>` checks that `<project>` is the current project (or resolves it, per 1); a mismatch is `BLOCKED:`. Branch, worktree and file names use the basename only.
3. `next-task`: per-repo counter stays; document that numbers are per project.
4. `depends` gate helper: for `<project>/<basename>`, read that project's status where it lives (files tracker in that repo, or its tracker per its config). Unknown project: `BLOCKED:`.
5. `fanout-plan`: accept `<project>/<basename>` keys; mode (parallel / sequential) decided per project from that project's config; a cross-project `depends` orders waves as today.
6. Tests: a temp workspace (root with `seh.workspace.json`, two subrepos with their own `harness.config.json` and different base branches, not `main`/`dev`). Assert exit status, `OK` / `BLOCKED:` lines, branches and worktrees created in the right repo, and that a single-project fixture behaves as before.

## Acceptance criteria

- [ ] A script run in subrepo `api` acts only on `api` (refs, worktrees, config); a test fails if it touches `web`.
- [ ] Run in the workspace root, a project-scoped script is `BLOCKED:` with the project list.
- [ ] `<project>/<basename>` works where a key is taken; mismatched project is `BLOCKED:`.
- [ ] Cross-repo `depends` gate reads the other project's status; tested with done / not done.
- [ ] `fanout-plan` plans keys across projects with per-project mode.
- [ ] Existing script tests unchanged and green.

## Verification

- `node --test scripts/<changed>.test.js` per script, then `npm test`.

## Files

- `scripts/lib.sh`, changed scripts and their tests.

## Depends on

02 `done`.
