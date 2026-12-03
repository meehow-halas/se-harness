# Brief: 04-release

You execute one stage of the plan `docs/orchestration-contract/` in the repo se-harness (`seh`, npm `se-harness`). Read `CLAUDE.md`/`AGENTS.md` at repo root first; it wins over this brief.

Context:
- seh ships skills, five product agents (Architect, Designer, Implementer, Consultant, Reviewer) and references. The session running a work skill is the orchestrator; there is no orchestrator agent and none may be added (`docs/prd.md`, decision 10).
- `docs/prd.md` is normative. Plan decisions: `docs/orchestration-contract/README.md` (Decisions, Findings).
- Shipped dirs (`agents/ packs/ skills/ brainstorm/ references/ scripts/ src/`) need a version bump + CHANGELOG in the same change set; that is stage 04 only.

Constraints:
- Change only the files in the spec's Scope In.
- No commits, pushes, PRs. No `.env`. No new dependencies.
- Do not edit `README.md`.
- Tests: assert observable behaviour (files, exit status), not source text.

Done = every acceptance criterion in the spec below holds, with the spec's verification run and its real output reported.

---

# 04 Release

## Goal

Version bump, changelog and user guide for the change.

## Scope

In:
- `package.json` `version`, `CHANGELOG.md` new entry, `docs/guide/` (the page that describes skills and agents, likely `docs/guide/workflow.md`), `docs/README.md` (plan index on archive).

Out:
- `README.md` (project rule: only on explicit request). Tagging (after merge to `main`, user).

## Decisions

Q1 (patch for fixes; minor needs approval), stage 01 approval of the level.

## Detailed plan

1. `version` in `package.json`: the level approved in stage 01 (2.7.0 is tagged, so a new version: `2.7.1` for patch, `2.8.0` for minor).
2. `CHANGELOG.md`: new `## [<version>] - <date>` entry. Added: `references/orchestration.md`. Changed: each drift unified in stage 03, one line per behaviour change, by skill; wording-only moves as one line.
3. Guide: one short paragraph where the guide explains how skills run agents, naming the contract. The PRD wins.
4. After every stage `done`: archive the plan (`docs/archive/orchestration-contract/`), add it to the archive list in `docs/README.md`.

## Acceptance criteria

- [ ] `package.json` version equals the approved level bump of 2.7.0.
- [ ] `CHANGELOG.md` entry for that version lists every behaviour change from stage 03 Findings.
- [ ] Guide names `references/orchestration.md`; no contradiction with the PRD.
- [ ] `README.md` unchanged.
- [ ] `npm test` passes.
- [ ] User consent for a minor bump, if the level is minor.

## Verification

- `npm test`
- Changelog vs Findings review.

## Files

- `package.json`, `CHANGELOG.md`, `docs/guide/*.md`, `docs/README.md`

## Depends on

03 `done`.
