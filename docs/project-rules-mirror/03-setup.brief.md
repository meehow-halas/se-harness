# Brief 03-setup

Feature: in a separate seh repo (seh files in the workspace root, projects in subdirectories), agents started in the root must load the project's own host rules (e.g. `<dir>/.cursor/rules`). Plan: `docs/project-rules-mirror/` in the se-harness repo.

Decisions: Q1 one small root rule per project rule, glob prefixed with the project directory, body points to the original. Q2 rules only. Q3 a script in `.seh/scripts/`, run by setup and by hand, no hook. Q4 every source rule goes to every root host; identical duplicates give one.

Context: `docs/prd.md` (**Separate artifacts repo**, pointer rules, lesson rules), `references/hosts.json`, `references/project-pointer.md`, `scripts/lessons-render.cjs`, `skills/setit/SKILL.md` (**Root generation**).

Your spec, in full:

# 03: Setup, guide, version

## Goal
Setup runs the mirror; the change is documented and versioned.

## Scope
In: `skills/setit/SKILL.md` (separate seh repo: root generation, every later run, repair, add and remove project), `skills/moveit/SKILL.md` (removing the last project also deletes `mirror-*`), `references/AGENTS.workspace.md` if it must name the command for after a pull, `docs/guide/setup.md`, `CHANGELOG.md`, `package.json`. Out: `README.md`, session hooks, new config keys.
Decisions: Q3.

## Detailed plan
- Setup runs `.seh/scripts/rules-mirror` after the `seh-*` rules and before the `AGENTS.md` section, on every run (project rules change without a seh version change).
- Version: minor, approved by the user. If `v4.0.0` is not tagged (fetch tags first), add to the 4.0.0 entry without a bump; else 4.1.0.
- The changelog entry starts with `File format:` (new file names in the consuming repo) and is under Added.

## Acceptance criteria
- [ ] `skills/setit/SKILL.md` runs the script at first run, later run, repair, add project and remove project.
- [ ] Guide says when to run it by hand and that a mirror only asks the agent to read the original.
- [ ] CHANGELOG and version follow the rule above.
- [ ] `npm test` passes.

## Verification
`npm test`; in a mock workspace one Claude Code session in the root edits a file in a project and loads the mirrored rule (user check).

## Files
As in Scope.

## Depends on
02 `done`.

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
