# Brief: 01-host-spike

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

# 01 Host spike

## Goal

Verify on every supported host (Claude Code, Cursor Agent, OpenCode, Codex, OMP) what a session opened in a non-git workspace root with git subrepos loads and allows, so the PRD (stage 02) states only checked behaviour.

## Scope

In:
- `docs/workspace/spike.md` (new): probe setup, per-host results, sources, date, host versions.
- `docs/workspace/README.md`: Findings rows from the results; new decisions only via a user question.

Out:
- Any shipped file (`agents/ packs/ skills/ brainstorm/ references/ scripts/ src/`), `docs/prd.md`.

## Decisions

Q1, Q2, Q6, Q7 (README).

## Detailed plan

Probe layout (temp dir): root (no git) with `.seh/` from `node <seh-repo>/src/cli.js install`, two subrepos `api/` and `web/` (each `git init`, a commit, own `AGENTS.md`), hand-written root host files a generated setup would hold: one skill, one agent, a rule scoped to `api/**`, root `AGENTS.md`.

Checks per host (record yes / no / partial + evidence: command, output, doc link):
1. Root skills and agents load in a session opened in the root.
2. A rule with globs `api/**` loads when the agent reads or edits `api/...`, and not for `web/...`.
3. A subrepo `AGENTS.md` (and `CLAUDE.md` symlink on Claude Code) is loaded when working on its files; when, and how much.
4. Shell from the session can run in `api/` (`cd api && git status`, `.seh/scripts/...` from the root path) without a permission or trust problem specific to the layout.
5. A subagent can read and edit files in `api/` and in a worktree under `api/.git/seh-worktrees/<name>`.
6. The session-start hook runs from the root config.
7. Host tools that index or ignore by git (`.gitignore`, repo root detection) behave sensibly when the root is not a repo.

Where a host cannot be run locally, use its docs and mark the row `docs only`. Ask the user before installing a host.

## Acceptance criteria

- [ ] `spike.md` has a table host × checks 1–7 with evidence for every cell.
- [ ] Each `no` / `partial` has its impact on the plan stated (what the PRD or setup must do instead).
- [ ] README Findings updated; any needed new decision asked and recorded as `Q<n>`.
- [ ] No shipped file changed (`git status`).

## Verification

- `git status`; user reviews `spike.md`.

## Files

- `docs/workspace/spike.md`, `docs/workspace/README.md`
- Pattern: OMP findings in `docs/archive/omp-support/README.md`

## Depends on

`docs/archive/docs-as-code/` released (plan order, not a technical dependency).
