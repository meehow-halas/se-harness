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
