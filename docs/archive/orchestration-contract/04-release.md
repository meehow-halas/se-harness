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
