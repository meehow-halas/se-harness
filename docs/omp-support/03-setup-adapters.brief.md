# Brief: OMP support, stage
You are executing one stage of the plan in `docs/omp-support/` of the se-harness repo (`seh`, npm `se-harness`). OMP = oh-my-pi coding agent (`omp`, 19.4.0 verified 2026-12-01).

Context to read first:
- `AGENTS.md` / `CLAUDE.md` (project rules: tests, versioning, no README edits except Q6, no commits).
- `docs/omp-support/README.md` (Findings O1–O10, Decisions Q1–Q8, Assumptions).
- `docs/backlog/omp-host-support.md` (analysis and spike results).
- `docs/prd.md` (normative; after stage 01 it describes OMP).

Constraints:
- Change only the files the spec names. No commits, pushes, PRs. Do not touch `.env`. No new npm dependencies. No machine-wide writes (`~/.omp/`, `~/.claude/` …).
- Tests per AGENTS.md "Tests": assert observable behaviour (exit status, OK/UNCHANGED/BLOCKED, files, argv), vary inputs (non-default prefix), no source scans.
- Run the narrowest tests first, then `npm test`; report real output.
- Definition of done: every acceptance criterion below met, with evidence (path:line, command output).

Full spec:

# 03 Setup adapters

## Goal

`/<prefix>setit-se` generates a working OMP tree: `omp-md` agents, hidden work skills (field-driven), `.omp/settings.json` alias suppression, `.mdc` rule packs and lessons in `.omp/rules`, brainstorm files in `.omp/brainstorm`, and an OMP notice.

## Scope

In:
- `references/omp-adapters.cjs` (new) + `references/omp-adapters.test.js` (new).
- `skills/setit-se/SKILL.md` (Generation, Later run repair, notice).
- `scripts/lessons-render.test.js`: an OMP row case (no code change expected in `scripts/lessons-render.cjs`).

Out:
- Cursor `readonly` and OpenCode agent edits stay id-based (not part of Q2).
- Other skills' wording, guide, README (stage 04). Version (stage 05).

## Decisions

Q1, Q2, Q3, Q5 (README).

## Detailed plan

1. `references/omp-adapters.cjs` (CommonJS, no dependencies, CLI + `module.exports`, `BLOCKED:` + non-zero exit on bad input, like `references/codex-adapters.cjs`):
   - `agent <template.md> --model <value>`: prints the OMP agent file. Frontmatter: `name`, `description` from the template; `model` from `--model` (required, non-empty, as on other markdown hosts); `tools` mapped: `Read→read`, `Glob→glob`, `Grep→grep`, `Bash→bash`, `Write→write`, `Edit→edit`, `WebSearch→web_search`, `WebFetch→` the OMP tool that fetches URLs (verify the exact name with `omp` 19.x before coding: the built-in tool list, e.g. `omp --help` "Built-in Tools" or `omp read --help`; if URLs go through `read`, map to `read` and dedupe). Unknown tool name → `BLOCKED:`. Body unchanged.
   - `settings <path-to-.omp/settings.json> --prefix <p> [--old-prefix <q>]`: prints the merged JSON. Ensures `skills.ignoredSkills` contains `claude/<p><name>` and `agents/<p><name>` for every seh skill name (`setit-se`, `planit`, `designit`, `doit`, `checkit`, `runit`, `shipit`, `scopeit`, `grillit`, `learnthelesson`), each once; with `--old-prefix`, removes the old-prefix aliases seh would have written; keeps every other key and user entry and their order; missing file → minimal object; invalid JSON or non-array `ignoredSkills` → `BLOCKED:`. Re-run on its own output → identical bytes.
2. `skills/setit-se/SKILL.md`:
   - Live agents: `agentFormat` `omp-md` → run the helper per role, write `<agentsDir>/<role>.md`; on a model cell change regenerate that one file with the helper. No Cursor `readonly`, no OpenCode edits on that row.
   - Work skills: replace "When the host `id` is `cursor` or `opencode`" with "When the row has `skillHide` `frontmatter`" (same exceptions: not `setit-se`, not `learnthelesson`). Output for Cursor / OpenCode unchanged.
   - New `skillDedupe` `omp-settings` step: after work skills, run the `settings` helper and write `.omp/settings.json` (pass `--old-prefix` when `seh.generatedPrefix` differs). Invalid JSON → `BLOCKED: invalid JSON at .omp/settings.json — fix the file, then /<prefix>setit-se again`. Do not edit `.omp/config.yml`.
   - Rules: no new text needed beyond confirming `.mdc` shape applies to every `rulesExt` `.mdc` row (not "Cursor" by name, if the text says so).
   - Repair (later run): a missing OMP agent / skill / command / settings entry triggers the same repair as other hosts.
   - Notice after generation when a row has `hooksShape` `omp-extension` (field-driven, like the Codex notice): the update check runs at the next `omp` start; work skills are `/<prefix><name>` (also `/skill:<prefix><name>`); the seh `reviewer` agent overrides OMP's bundled `reviewer` in this repo; skill aliases from `.claude/skills` / `.agents/skills` are hidden through `.omp/settings.json`.
3. `scripts/lessons-render.test.js`: a hosts fixture with an OMP-like row (`rulesDir: ".omp/rules"`, `rulesExt: ".mdc"`) → `general` lesson gets `alwaysApply: true`, scoped lesson gets `description` + `globs` + `alwaysApply: false` in `.omp/rules/lesson-*.mdc`.

## Acceptance criteria

- [ ] `omp-adapters agent` on each of the five `agents/*.md` templates yields frontmatter with `name`, `description`, the given `model`, and lowercase OMP tool names; Consultant has no `edit`/`write`; body equals the template body.
- [ ] `omp-adapters agent` with an unknown tool or without `--model` → `BLOCKED:` and non-zero exit.
- [ ] `omp-adapters settings`: adds the 20 aliases for a non-default prefix; keeps user entries and other keys; idempotent; `--old-prefix` removes only old seh aliases; invalid JSON → `BLOCKED:`.
- [ ] `skills/setit-se/SKILL.md` contains no `id` is `cursor` or `opencode` condition for hiding skills; it reads `skillHide`; it describes `omp-md`, `skillDedupe` and the OMP notice by field.
- [ ] Lessons render test for the OMP-like row passes.
- [ ] `npm test` green.

## Verification

- `node --test references/omp-adapters.test.js`
- `node --test scripts/lessons-render.test.js`
- then `npm test`
- Diff review of `skills/setit-se/SKILL.md` against the criteria.

## Files

- `references/omp-adapters.cjs`, `references/omp-adapters.test.js` (new)
- `skills/setit-se/SKILL.md` (~`:325`–`:473`)
- `scripts/lessons-render.test.js`
- Patterns: `references/codex-adapters.cjs`, `references/codex-adapters.test.js`; OpenCode `opencode.json` merge rules in `skills/setit-se/SKILL.md:436`.

## Depends on

02 (`done`).
