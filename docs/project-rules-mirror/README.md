# Project rules mirrored into the workspace root
Goal: in a separate seh repo, agents started in the workspace root load the project's own host rules. `/<prefix>setit` writes and refreshes them. Minor version.
Planning: complete
Source: "a plan for the feature (minor) with _mapit, no code changes"; the team works inside the project, the user from the root one level up.

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | PRD: mirrored project rules | mixed | done | user accepts the PRD diff |
| 02 | Script and tests | agent | in progress | `node --test scripts/rules-mirror.test.js` |
| 03 | Setup, guide, version | agent | in progress | `npm test` |

## Decisions
- Q1: one small root rule per project rule, glob prefixed with the project directory, body points to the original (the host picks it by path, as with lessons; no user file is edited)
- Q2: rules only; no project skills or agents (project `AGENTS.md` is already covered by the pointer rule)
- Q3: a script in `.seh/scripts/`, run by setup on every run and by hand after a pull; no session hook
- Q4: every source rule goes to every root host; identical duplicates give one mirror
- Q5: three stages

## Assumptions
- Script name `rules-mirror`; contract `OK` with `written:` / `removed:`, `UNCHANGED`, `BLOCKED:`.
- Mirror name `mirror-<project>-<path-slug><rulesExt>`: not `seh-*`, because a pack regenerate deletes those.
- A project rule with no path scope (`alwaysApply`, description only, unreadable frontmatter) is scoped to `<project dir>/**`.
- Without `artifacts` in `seh.workspace.json` nothing is mirrored.
- No config key to turn it off.
