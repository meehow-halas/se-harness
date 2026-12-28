# Brief 01-prd

Feature: in a separate seh repo (seh files in the workspace root, projects in subdirectories), agents started in the root must load the project's own host rules (e.g. `<dir>/.cursor/rules`). Plan: `docs/project-rules-mirror/` in the se-harness repo.

Decisions: Q1 one small root rule per project rule, glob prefixed with the project directory, body points to the original. Q2 rules only. Q3 a script in `.seh/scripts/`, run by setup and by hand, no hook. Q4 every source rule goes to every root host; identical duplicates give one.

Context: `docs/prd.md` (**Separate artifacts repo**, pointer rules, lesson rules), `references/hosts.json`, `references/project-pointer.md`, `scripts/lessons-render.cjs`, `skills/setit/SKILL.md` (**Root generation**).

Your spec, in full:

# 01: PRD

## Goal
`docs/prd.md` defines the mirrored project rules before any code.

## Scope
In: the separate artifacts repo sections (pointer rules, generated files, later run, remove a project, **Git** script table), Codex `rules-section`. Out: code, skills, guide, version. Files in the projects and single-project mode do not change.
Decisions: Q1-Q4.

## Detailed plan
Specify:
- Sources: every `rulesDir` of `references/hosts.json` inside each registered project directory, subdirectories too. Skipped: `seh-*` files; symlinks that leave the project. `lesson-*` files of the project are sources (the team's own rules).
- Targets: every `rulesDir` in the root, file `mirror-<project>-<path-slug><rulesExt>`; two sources with one slug and different content get distinct names; identical content gives one.
- Scope: the source `globs` / `paths`, each prefixed with `<project dir>/`; none -> `<project dir>/**`. Frontmatter in the target host's shape.
- Body: the source description and an instruction to read `<project dir>/<source path>` and follow it. No rule text is copied. The body names the project.
- Refresh: changed sources rewrite, vanished sources remove; only `mirror-*` files are touched.
- `rulesIndex: "agents-md"`: mirrors are listed in the seh-managed `AGENTS.md` section. OpenCode: covered by the `instructions` glob.
- Removing a project, or the last one, removes its mirrors.
- Project repos are never written. The script does not commit.

## Acceptance criteria
- [ ] Each bullet of the detailed plan is stated in `docs/prd.md`, with no contradiction with the pointer rule and lesson rule text.
- [ ] The user accepted the PRD diff (user consent).

## Verification
Read the diff against the bullets; user confirms.

## Files
`docs/prd.md`

## Depends on
Nothing.

## Constraints
No commits, no push, no `.env`, no new dependencies or external actions without the user's consent. Never edit a project repo's files. Follow `CLAUDE.md` of this repo (tests assert observable behaviour; shipped changes need a changelog line).

## Definition of done
Every acceptance criterion met with evidence.

## Status protocol
- Status is the `Status` cell of row NN in `README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Roles
- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.
