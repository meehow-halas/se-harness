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
