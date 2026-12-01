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

# 05 Release and manual test

## Goal

Record the change in `CHANGELOG.md` / `package.json` per project rules and prove the whole flow on a real `omp`: install, setup, catalog, a work skill run.

## Scope

In:
- `CHANGELOG.md`, `package.json` (`version`).
- `docs/omp-support/manual-test.md` (new): scenario and the recorded run.

Out:
- Tagging, PR, commits (only on request).

## Decisions

Q8 (README): version handling.

## Detailed plan

Agent part:
1. Version: if the newest `CHANGELOG.md` entry (`2.7.0` at planning time) is still untagged (`git tag -l v<version>` empty), add the OMP lines under it (Added / Changed) without bumping. Otherwise propose `2.8.0` (minor: new host, new `hosts.json` fields) and wait for the user's consent before writing.
2. CHANGELOG lines: Added: OMP host (paths, commands, `omp-md` agents, `.mdc` rules, extension update check, `.omp/settings.json` alias suppression). Changed: `skillHide: "frontmatter"` on Cursor and OpenCode rows (same output).
3. Write `manual-test.md`: steps and expected results for the user part, plus the scripted checks below with their recorded output.
4. Scripted checks in a fresh temp repo after `node <repo>/src/cli.js install` and a completed setup (from the user part): `omp --mode rpc` command list shows `/<prefix>runit` as `file` source and only one `skill:<prefix>runit` (no `claude/…` or `agents/…` aliases); `omp -p` asked to list its available skills shows no work skill; `.omp/agents/*.md` load (ask the model to list task agents).

User part (in `omp`, interactive):
5. In the temp repo run `/<prefix>setit-se` (first run) in `omp`; accept defaults; check that it reports host `omp` and generates `.omp/agents`, `.omp/skills`, `.omp/commands`, `.omp/rules`, `.omp/settings.json`, and shows the OMP notice.
6. Restart `omp`: no error from the extension (an update notice only if a newer tag exists).
7. Run `/<prefix>doit` (or `/<prefix>runit`) on a tiny local task (files tracker): Architect, Implementer, Consultant launch as OMP subagents; the run completes or stops with a valid `BLOCKED:`.

## Acceptance criteria

- [ ] `CHANGELOG.md` has the OMP lines under the correct version; `package.json` `version` matches; a bump to a new version only after user consent.
- [ ] `manual-test.md` exists with the scenario and recorded agent-part output.
- [ ] Scripted checks pass (output quoted in `manual-test.md`).
- [ ] User confirms step 5 (setup on OMP).
- [ ] User confirms step 6 (extension starts cleanly).
- [ ] User confirms step 7 (work skill with subagents on OMP).
- [ ] `npm test` green.

## Verification

- `npm test`
- Scripted checks output; user confirmations for steps 5–7.

## Files

- `CHANGELOG.md`, `package.json`, `docs/omp-support/manual-test.md`
- Pattern: `docs/archive/designer-agent/manual-test.md`

## Depends on

04 (`done`).
