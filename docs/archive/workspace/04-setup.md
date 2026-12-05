# 04 Workspace setup

## Goal

`/<prefix>setit-se` run in a workspace root detects the subrepos, writes `seh.workspace.json` after acceptance, configures each project in its repo, and generates agents, skills, rules and hooks once in the root with per-project scoping.

## Scope

In:
- `skills/setit-se/SKILL.md`.
- `references/`: workspace file template; `AGENTS.md` template additions if the PRD requires a root workspace section.
- `src/cli.js` and `src/cli.test.js` only if install in a non-git root needs a change (checked in stage 01).

Out:
- Work skills, agents (stage 05). Scripts (stage 03).

## Decisions

Q3, Q6, Q7 (README); PRD (stage 02).

## Detailed plan

1. Workspace detection: root is not a git repo and has first-level subdirectories that are git repos → offer the workspace mode; list candidates; a subrepo with its own `.seh/` is excluded with a warning (Q7). User accepts / edits the list → write `seh.workspace.json`.
2. Per project, in list order: the existing first-run / later-run questions (PRD detection, base branch, git ops, change record, language, tracker…), defaults from the previous project's answers (Q6); write `<project>/harness.config.json` with `seh.generatedFrom` = root `.seh/VERSION`. Role models are asked once (generated files are shared).
3. Generation in the root: agents, work skills, hooks once; packs detected per project and scoped `<project>/**` (monorepo rule); lessons from each `<project>/docs/lessons/` rendered with `<project>/` scope.
4. `AGENTS.md`: per the PRD (root file and/or per-project files); same accept-before-write rule as today.
5. Later run: add / remove a project from the list; per-project parameter change asks which project first; version mismatch in any project regenerates root files and updates every project's `seh.generatedFrom`.
6. Single-project setup text unchanged; the workspace path branches early.

## Acceptance criteria

- [ ] Setup text covers detection, list acceptance, `seh.workspace.json`, per-project loop with defaults, root generation with `<project>/**` scope, lessons per project, later-run add/remove, version check across projects.
- [ ] A subrepo with its own `.seh/` is excluded with a warning.
- [ ] Single-project branch reads as before (diff review).
- [ ] `npm test` passes; CLI test added only if the CLI changed.

## Verification

- `npm test`; diff review of `skills/setit-se/SKILL.md`.

## Files

- `skills/setit-se/SKILL.md`, `references/` (workspace template), `src/cli.js` / `src/cli.test.js` if needed.

## Depends on

03 `done`.
