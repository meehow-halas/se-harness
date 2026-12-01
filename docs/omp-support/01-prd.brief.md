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

# 01 PRD

## Goal

Make OMP a supported host in `docs/prd.md`: the PRD (the only normative doc) describes the `omp` row, its adapters and limits before any code changes.

## Scope

In:
- `docs/prd.md` only.

Out:
- Code, `references/hosts.json`, skills, guide, `README.md`, `CHANGELOG.md` (later stages).

## Decisions

Q1–Q6 (README). Q7: five stages.

## Detailed plan

Edit the PRD in place, OMP additions only (do not reword unrelated text):

1. Intro (`docs/prd.md:3`): supported hosts add **OMP** (oh-my-pi, `omp`).
2. Package table, `references/` row (`:19`): `skillHide` values `frontmatter` (Cursor, OpenCode, OMP) or `openai-yaml` (Codex); `agentFormat` adds `omp-md`; new optional field `skillDedupe` (`omp-settings`: setup suppresses OMP aliases of seh skills read from other hosts' directories, see 7); `hooksShape` adds `omp-extension`. Keep "Code reads these fields; it does not branch on a host `id`."
3. Binding step 1 (`:51`): `skillsDir` list adds `.omp/skills/<prefix>setit-se`; `commandsDir` rows: OpenCode **and OMP** (`.omp/commands/`). On OMP a skill is also reachable as `/skill:<name>`.
4. No machine-wide writes (`:93`, `:139`): add `~/.omp/`.
5. Install table (`:107`, `:108`): host command rows "today OpenCode, OMP"; session-start hook list adds the OMP extension `.omp/extensions/seh-check-update.js` (`session_start`, runs `.seh/scripts/check-update --host omp`, shows non-empty output with `ctx.ui.notify`). OMP loads project extensions without a trust prompt.
6. Uninstall (`:114`): removes the OMP extension file seh wrote (only when it is seh's file).
7. Generation table (`:652`–`:655`):
   - Agents: an `omp-md` row writes markdown with `name`, `description`, `model` (from `agents.roles.<role>.model[omp]`), and `tools` mapped to OMP tool names (lowercase). OMP has no read-only field: Consultant read-only is the absence of `edit`/`write` plus instruction text. The seh `reviewer` overrides OMP's bundled `reviewer` agent in that repo (accepted).
   - Work skills: `skillHide: "frontmatter"` rows get `disable-model-invocation: true` (field-driven, replaces "Cursor and OpenCode copies"). Exception `learnthelesson` stays.
   - `skillDedupe: "omp-settings"`: setup merges `skills.ignoredSkills` in `.omp/settings.json` with `claude/<prefix><name>` and `agents/<prefix><name>` for every seh skill name; other keys and user entries untouched; uninstall does not remove them (setup-owned, like the OpenCode `instructions` glob). Why: OMP also reads `.claude/skills` and `.agents/skills`; differing copies appear as aliases visible to the model.
   - Rule packs: OMP uses `rulesExt: ".mdc"` (`description`, `globs`, `alwaysApply`). `globs` is advisory on OMP (listed with the description, body read on demand), like Codex scope.
8. Lesson rules (`:904`): OMP loads `alwaysApply: true` rules into the prompt (checked 2026-12-01, omp 19.4.0).
9. Decisions: new **31. OMP is the fifth host: a row plus adapters.** (a)–(g) covering: skills dir and aliases (`skillDedupe`), commands `.omp/commands` beating `.opencode/commands`, `omp-md` agents, `.mdc` rules, extension hook without trust, `modelSuggest` = OpenCode's set, `reviewer` override. Mention verification date 2026-12-01 / omp 19.4.0.
10. Grep the PRD for every other place that lists hosts ("Claude Code, Cursor, OpenCode", "four hosts", "Codex") and add OMP where the sentence enumerates supported hosts.

## Acceptance criteria

- [ ] `docs/prd.md:3` lists five hosts including OMP.
- [ ] `references/` row documents `skillHide: frontmatter`, `agentFormat: omp-md`, `skillDedupe: omp-settings`, `hooksShape: omp-extension`.
- [ ] Install, uninstall and generation sections name the OMP paths: `.omp/skills`, `.omp/commands`, `.omp/agents`, `.omp/rules` (`.mdc`), `.omp/brainstorm`, `.omp/extensions/seh-check-update.js`, `.omp/settings.json`.
- [ ] `~/.omp/` is listed as a forbidden machine-wide path.
- [ ] Decision 31 exists, records the 2026-12-01 / omp 19.4.0 verification, and Q1–Q5.
- [ ] No sentence enumerating supported hosts omits OMP (`grep -n "OpenCode" docs/prd.md` reviewed).
- [ ] Nothing outside `docs/prd.md` changed.

## Verification

- `git diff --stat` shows only `docs/prd.md`.
- Diff review against the criteria; `npm test` not needed (no code).

## Files

- `docs/prd.md`
- Input: `docs/omp-support/README.md` (Findings, Decisions), `docs/backlog/omp-host-support.md`.
- No version bump in this stage (docs only; `docs/` is not a shipped directory).

## Depends on

Nothing.
