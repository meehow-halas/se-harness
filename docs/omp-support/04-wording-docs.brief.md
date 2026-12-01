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

# 04 Runtime wording and docs

## Goal

Every shipped text and user doc that enumerates hosts or explains host differences includes OMP, so skills behave right on OMP and users can find how to use it.

## Scope

In:
- Shipped text: `skills/shipit/SKILL.md`, `skills/grillit/SKILL.md`, `references/session-fanout.md`, `references/harness.config.md`, `references/BLOCKED.md`, `references/AGENTS.md`, and any other file under `skills/`, `agents/`, `references/`, `brainstorm/`, `packs/` that lists hosts (grep).
- Guide: `docs/guide/hosts.md`, `docs/guide/setup.md`, `docs/guide/lessons.md`, `docs/guide/examples.md`.
- Root `README.md`: OMP additions only (Q6).

Out:
- Rewording anything not about hosts. PRD (stage 01). Version (stage 05).

## Decisions

Q5, Q6 (README).

## Detailed plan

1. `grep -rn "Codex\|OpenCode\|Cursor" skills agents references brainstorm packs docs/guide README.md` and review each hit that enumerates hosts or host behaviour.
2. `sessionSpawn` `manual` lists ("Codex, Cursor, OpenCode") add OMP (`skills/shipit/SKILL.md:156`, `references/session-fanout.md`).
3. `skills/grillit/SKILL.md:50` host resolution: shared directories read by other tools: add that OMP also reads `.claude/skills`, `.opencode/skills` and `.agents/skills`, so the `Host:` line wins there as well.
4. Guide `hosts.md`: an OMP section in the same shape as the others: paths, invocation (`/<prefix><name>`, also `/skill:<prefix><name>`), agents (`omp-md`, read-only limits), rules (`.mdc`, advisory globs), update check (extension, no trust prompt), `.omp/settings.json` aliases, `reviewer` override, verified with omp 19.4.0 on 2026-12-01.
5. `setup.md`, `lessons.md`, `examples.md`, `README.md`: add OMP wherever hosts are listed; nothing else.

## Acceptance criteria

- [ ] No host enumeration in shipped text or the guide omits OMP (grep result reviewed and listed in the stage report).
- [ ] `skills/grillit/SKILL.md` names OMP among hosts that read other hosts' skill dirs.
- [ ] `docs/guide/hosts.md` has an OMP section covering the items in step 4.
- [ ] `README.md` diff contains only OMP additions.
- [ ] `npm test` green (shipped text changed).

## Verification

- `npm test`
- `git diff` review: only host-related lines changed.

## Files

Listed in Scope. Version / CHANGELOG: stage 05.

## Depends on

03 (`done`).
