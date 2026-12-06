# Session fan-out through seh-desktop (sehd)

Goal: session fan-out (`references/session-fanout.md`: `/{{prefix}}shipit` and multi-key `planit` / `doit` / `checkit` / `runit`) starts child sessions through `sehd` when the session runs in seh-desktop with orchestration on. A `sehd` refusal falls back to `manual`. Without `SEHD_SOCKET` nothing changes.

Planning: complete

Source: docs/backlog/012-se-harness-desktop-session-fanout.md

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [session-spawn script](01-session-spawn-script.md) | agent | planned | `node --test scripts/session-spawn.test.js`; `npm test` |
| 02 | [Reference, skills, PRD](02-reference-skills-prd.md) | agent | planned | `npm test`; `git diff --stat`; fresh-context review against the spec |
| 03 | [Release](03-release.md) | agent | planned | `npm test`; changelog vs stages 01–02 |
| 04 | [Manual test in seh-desktop](04-manual-test.md) | user | planned | user runs `manual-test.md` and confirms each scenario |

## Decisions

- Q1: `SEHD_SOCKET` in env → try `sehd session start` first, regardless of `sessionSpawn` in `hosts.json` (`claude-code` included); a refusal → `manual` with the reason. (In seh-desktop Claude Code runs as the CLI, without the `start_session` tool.) (rejected: `start_session` first)
- Q2: the sehd path applies to every fan-out skill: `shipit`, `planit`, `doit`, `checkit`, `runit` (shared `session-fanout.md` §3, §5). (rejected: shipit only)
- Q3: new POSIX script `scripts/session-spawn` (detects `SEHD_SOCKET` + `SEHD_TOKEN` + `sehd` on PATH, builds `sehd session start|list|get` argv, `OK` / `UNCHANGED` / `BLOCKED:` contract); behaviour tests with a stub `sehd` on PATH. (rejected: instructions in skills only, not testable)
- Q4: four stages: script → reference, skills, PRD → release → manual test (user). (rejected: 3 or 2 stages)

## Assumptions

- `sehd` contract as in the backlog file (seh-desktop 016, `done`). `sehd session wait` is not used (untested in the background). No change to `hosts.json` or `fanout-plan`.
- `package.json` is 3.0.0, not tagged (latest tag `v2.11.0`, fetched 2026-12-06): this change goes into the 3.0.0 entry of `CHANGELOG.md` with no new number. If 3.0.0 is tagged before stage 03, propose 3.1.0 (minor) and wait for approval.
- A refusal on the **first** start of a wave → the whole wave goes `manual` (nothing started). A refusal after at least one child started (for example the child limit) → the remaining keys are not started, are reported with the reason, and are retried on the next wake.
- omp as orchestrator and Codex are seh-desktop questions; the refusal fallback covers them, so no host-specific code here.
