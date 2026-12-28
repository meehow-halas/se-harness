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
