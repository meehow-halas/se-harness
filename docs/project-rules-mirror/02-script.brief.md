# Brief 02-script

Feature: in a separate seh repo (seh files in the workspace root, projects in subdirectories), agents started in the root must load the project's own host rules (e.g. `<dir>/.cursor/rules`). Plan: `docs/project-rules-mirror/` in the se-harness repo.

Decisions: Q1 one small root rule per project rule, glob prefixed with the project directory, body points to the original. Q2 rules only. Q3 a script in `.seh/scripts/`, run by setup and by hand, no hook. Q4 every source rule goes to every root host; identical duplicates give one.

Context: `docs/prd.md` (**Separate artifacts repo**, pointer rules, lesson rules), `references/hosts.json`, `references/project-pointer.md`, `scripts/lessons-render.cjs`, `skills/setit/SKILL.md` (**Root generation**).

Your spec, in full:

# 02: Script and tests

## Goal
`.seh/scripts/rules-mirror` does what the PRD of stage 01 says.

## Scope
In: `scripts/rules-mirror` (POSIX wrapper), `scripts/rules-mirror.cjs`, `scripts/rules-mirror.test.js`, `mirror-*` entries in `rules-section` of `references/codex-adapters.cjs` and in the section `scripts/lessons-render.cjs` writes. Out: skills, docs, version.
Decisions: Q1-Q4.

## Detailed plan
- Follow `scripts/lessons-render(.cjs)`: run in the workspace root, projects from `scripts/workspace.cjs`, read and check all first, write only on success.
- Read Cursor `globs` (comma string or list), Claude `paths`, `alwaysApply`, `description`.
- A broken registry or `hosts.json` is `BLOCKED:`; a rule with unreadable frontmatter is mirrored with `<dir>/**` and reported as `warning:`.

## Acceptance criteria
- [ ] Tests run the real script on a fixture with a project directory other than the project name, two projects, nested source rules.
- [ ] Tests cover: globs prefixed; unscoped -> `<dir>/**`; every root host gets the mirror; identical duplicates give one; colliding names with different content give two; a removed source removes its mirror; second run `UNCHANGED`; `seh-*` sources and escaping symlinks skipped; non-`mirror-*` root files and all project files untouched; no `artifacts` -> `UNCHANGED`.
- [ ] `lessons-render` and `rules-section` keep mirror entries in `AGENTS.md`.

## Verification
`node --test scripts/rules-mirror.test.js`, `node --test scripts/lessons-render.test.js references/codex-adapters.test.js`

## Files
As in Scope. Test files are not copied by `seh install`.

## Depends on
01 `done`.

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
