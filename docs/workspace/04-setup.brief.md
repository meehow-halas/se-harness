# Brief: 04-setup

You execute one stage of the plan `docs/workspace/` in the repo se-harness (`seh`, npm `se-harness`). Read `CLAUDE.md`/`AGENTS.md` at repo root first; it wins over this brief.

Context:
- seh ships skills, five product agents (Architect, Designer, Implementer, Consultant, Reviewer), rule packs, references and POSIX scripts. Today one install = one project = one git repo; project root is the git toplevel (`scripts/lib.sh:42`).
- This plan adds a workspace mode: seh installed once in a non-git root whose subdirectories are separate git repos (projects). Each project keeps its own `harness.config.json`, task files, PRD, CHANGELOG and lessons in its repo; the root holds `.seh/`, host files and `seh.workspace.json` (project registry).
- `docs/prd.md` is normative. Plan decisions: `docs/workspace/README.md` (Findings, Decisions); host facts: `docs/workspace/spike.md` (from stage 01).
- Shipped dirs (`agents/ packs/ skills/ brainstorm/ references/ scripts/ src/`) need a version bump + CHANGELOG in the same change set; that is stage 06 only.

Constraints:
- Change only the files in the spec's Scope In.
- No commits, pushes, PRs. No `.env`. No new dependencies. No machine-wide writes.
- Do not edit `README.md`.
- Single-project behaviour must not change.
- Tests: assert observable behaviour (exit status, `OK` / `BLOCKED:`, files, git refs), not source text; fixtures must not use values someone would hardcode.

Done = every acceptance criterion in the spec below holds, with the spec's verification run and its real output reported.

---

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
