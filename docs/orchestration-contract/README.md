# Orchestration contract

Goal: one shared contract for the main session that orchestrates seh agents (`references/orchestration.md`, installed as `.seh/references/orchestration.md`). Work skills reference it instead of repeating the rules: launch payload, passing mode and language, stopping on `BLOCKED:` / `Q<n>`, checking state in the store after a subagent report, not duplicating an agent procedure. No sixth agent (PRD decision 10).

Planning: complete

Source: conversation 2026-12-03 (orchestrator role for the main agent)

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Audit](01-audit.md) | mixed | planned | `git status` scope; spot-check `path:line`; user approves wordings and version level |
| 02 | [Contract file and PRD](02-contract-prd.md) | agent | planned | `node --test src/cli.test.js`; `npm test`; PRD diff review |
| 03 | [Skills use the contract](03-skills.md) | agent | planned | `npm test`; `git diff --stat`; fresh-context rule-loss review |
| 04 | [Release](04-release.md) | agent | planned | `npm test`; changelog vs Findings review |

## Decisions

- Q1: drifts found by the audit are unified in this plan (the contract holds one version of each rule). Version: patch for fixes; minor only if a new rule appears, then the user approves the level first. (rejected: pure refactor with drifts only reported; adding new rules)
- Q2: full contract in the skills that launch agents: `runit`, `doit`, `checkit`, `shipit`, `planit`, `designit`. The reply-language rule comes from the contract in the other work skills too: `grillit`, `scopeit`, `learnthelesson`. `setit-se` is out (install-owned, own cycle). (rejected: orchestrating skills only; all skills incl. `setit-se`)
- Q3: no ordering against `docs/worktree-run/`: the user dropped that plan (2026-12-03).
- Q4: four stages: audit (with user approval) → contract + PRD → skills → release. (rejected: three stages; one stage)

## Assumptions

- `references/` is copied whole by `seh install` (`src/cli.js:13`), so the new file needs no CLI change, only a test.
- The audit may show a rule is skill-specific; such rules stay in their skill.
