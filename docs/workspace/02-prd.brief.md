# Brief: 02-prd

You execute one stage of the plan `docs/workspace/` in the repo se-harness (`seh`, npm `se-harness`). Read `CLAUDE.md`/`AGENTS.md` at repo root first; it wins over this brief.

Context:
- seh ships skills, five product agents (Architect, Designer, Implementer, Consultant, Reviewer), rule packs, references and POSIX scripts. Today one install = one project = one git repo; project root is the git toplevel (`scripts/lib.sh:42`).
- This plan adds a workspace mode: seh installed once in a non-git root whose subdirectories are separate git repos (projects). Each project keeps its own `harness.config.json`, task files, PRD, CHANGELOG and lessons in its repo; the root holds `.seh/`, host files and `seh.workspace.json` (project registry).
- `docs/prd.md` is normative. Plan decisions: `docs/workspace/README.md` (Findings, Decisions); host facts: `docs/workspace/spike.md` (from stage 01).
- Shipped dirs (`agents/ packs/ skills/ brainstorm/ references/ scripts/ src/`) need a version bump + CHANGELOG in the same change set; that is stage 06 only.

Constraints:
- Change only the files in the spec's Scope In.
- No commits, pushes, PRs. No `.env`. No new dependencies. No machine-wide writes.
- Do not edit `README.md`.
- Single-project behaviour must not change.
- Tests: assert observable behaviour (exit status, `OK` / `BLOCKED:`, files, git refs), not source text; fixtures must not use values someone would hardcode.

Done = every acceptance criterion in the spec below holds, with the spec's verification run and its real output reported.

---

# 02 PRD

## Goal

Describe the workspace mode in `docs/prd.md` (the only normative doc): layout, registry file, setup, task naming, cross-repo `depends`, scripts' project resolution, host limits from the spike.

## Scope

In:
- `docs/prd.md` only.

Out:
- Code, skills, agents, guide, `CHANGELOG.md`.

## Decisions

Q1–Q8 (README) and decisions added in stage 01.

## Detailed plan

Additions only; do not reword unrelated text:

1. Binding user flow: a second supported layout, **workspace**: `seh install` in a non-git root holding git subrepos; `/<prefix>setit-se` there (Q6). The single-project flow is unchanged.
2. New section **Workspace**: layout (Q1, Q2); `seh.workspace.json` (name → subdirectory; written by setup after acceptance; shape and validation; final name confirmed here) (Q3); a subrepo with its own `.seh/` is excluded with a warning (Q7); project selection by work skills and the `<project>/<basename>` key (Q4); cross-project work as separate tasks with `depends: [<project>/<basename>]` and the gate reading the other project's store (Q5); `/<prefix>shipit` across repos.
3. Install / generation tables: in a workspace, live agents, skills, rules and hooks go to the root host dirs; packs and lessons are scoped `<project>/**`; each project's `harness.config.json`, task files, PRD, `CHANGELOG.md` and lessons stay in its repo (Q2). State `AGENTS.md` handling per the spike (root file, subrepo files, what each host loads).
4. Git / scripts: scripts run with the project's directory as cwd (or the documented argument chosen in stage 03); project root stays the git toplevel; the workspace root is never a project. No script guesses a project.
5. Version check: every project's `seh.generatedFrom` is compared with the root `.seh/VERSION`.
6. Decisions: new entry, next free number: **A workspace is many projects under one seh install.** (a)–(h) from Q1–Q8 and the spike.
7. Deferred: add what was considered and left out (subrepo standalone + workspace side by side; monorepo workspace; shared config defaults).

## Acceptance criteria

- [ ] PRD describes workspace layout, registry, setup, task key, cross-repo `depends`, script resolution, version check.
- [ ] Host behaviour stated only as the spike found it (with date / versions).
- [ ] Single-project text keeps its meaning (diff review).
- [ ] Deferred list extended; new decision numbered without collision.
- [ ] Only `docs/prd.md` changed.

## Verification

- `git status`; PRD diff review.

## Files

- `docs/prd.md`

## Depends on

01 `done`.
