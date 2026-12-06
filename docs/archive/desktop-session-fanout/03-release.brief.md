# Brief: stage 03 — executor prompt

You execute one stage of the plan `docs/desktop-session-fanout/` in the se-harness repo (`~/projects/se-harness`).

## Context
- Product rules: `CLAUDE.md` / `AGENTS.md` in the repo root (tests, versioning, changelog). `docs/prd.md` is normative.
- Plan: `docs/desktop-session-fanout/README.md` (Decisions Q1–Q4, Assumptions). Source idea: `docs/backlog/012-se-harness-desktop-session-fanout.md` (verified `sehd` contract).
- `sehd` contract (seh-desktop 016): env `SEHD_SOCKET`, `SEHD_TOKEN`; `sehd session start --prompt <text> --name <KEY> [--harness <id>] [--model <m>]` → JSON `{id, name}`; `sehd session list` → array of `{id, name, harness, status, lifecycle{state, exit_code, reason}, orchestrator, started_at, last_turn_end}`; `sehd session get <id>` → same + `last_reply` (may be `null`); refusal = exit 1, reason on stderr. Wake: the app pastes `[sehd] <child> (<id>) is idle. See sehd session list.` into the idle orchestrator; `needs_input` does not wake.

## Constraints
- Do not commit, push, or open PRs. Do not touch `.env`. No new dependencies. No external actions, except `git fetch --tags origin` (the spec requires it; read-only).
- Change only the files listed in the spec's Scope. Do not edit `README.md` (repo root). Exception: the Status cell of row 03 in `docs/desktop-session-fanout/README.md` (see Status protocol).
- Tests assert observable behaviour (exit status, `OK`/`UNCHANGED`/`BLOCKED:`, argv), not source text.

## Definition of done
Every acceptance criterion below is met, the spec's Verification commands pass, and you report each criterion with evidence (`path:line` or command output).

## Status protocol

- Status is the `Status` cell of row 03 in `README.md` (the plan's `docs/desktop-session-fanout/README.md`). Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
- Blocked on consent: if `git tag` / `git fetch --tags origin` shows `v3.0.0` exists, make no changes to `CHANGELOG.md` or `package.json`, leave row 03 at `in progress` (it is not a gap), and report the question: propose 3.1.0 (minor) and wait for approval.

## Spec (copied)

# 03 — Release

## Goal
Changelog, user guide and the manual test script for the sehd fan-out path.

## Scope
- In: `CHANGELOG.md` (3.0.0 entry), `package.json` only if the version must change, `docs/guide/hosts.md` (and `workflow.md` if it describes fan-out hosts), `docs/desktop-session-fanout/manual-test.md` (new).
- Out: `README.md` (user did not ask), skills, scripts.

## Decisions
README Assumptions (version).

## Detailed plan
- `git fetch --tags origin`. If `v3.0.0` does not exist: add lines to the 3.0.0 entry (Added: `session-spawn`, sehd fan-out in seh-desktop; Changed: fan-out skills try sehd first when `SEHD_SOCKET` is set). If `v3.0.0` exists: stop and propose 3.1.0 (minor); wait for the user's approval.
- Guide: one short section on running fan-out inside seh-desktop (sehd first, refusal → printed commands, wake message, `needs_input` gives no wake).
- `manual-test.md`, scenarios matching the backlog acceptance criteria:
  1. No `SEHD_SOCKET` (Claude Code Desktop or CLI): `/_shipit` with two keys behaves as before.
  2. seh-desktop, Claude Code orchestrator: `/_shipit 01 02 03` (03 depends on 02) → 01 and 02 start with `--name`; turn ends; after 02 merges and the `[sehd]` wake, 03 starts.
  3. seh-desktop, Cursor session: start refused → reason shown, `manual` blocks printed, nothing started.
  4. Child in `needs_input`: parent gets no wake; after the user answers and the child goes `idle`, the wake comes and the wave continues.
  5. Multi-key `/_runit A B` in seh-desktop Claude Code: two children started by sehd.

## Acceptance criteria
- [ ] `CHANGELOG.md` has Added/Changed lines for this change under the correct (untagged) version; `package.json` matches.
- [ ] Guide describes the sehd path in user terms; PRD still wins (no new norm in the guide).
- [ ] `manual-test.md` has scenarios 1–5 with steps and expected results.
- [ ] `npm test` green.

## Verification
`npm test`; read the changelog lines against stages 01–02.

## Files
`CHANGELOG.md`, `docs/guide/hosts.md`, `docs/desktop-session-fanout/manual-test.md`.

## Depends on
02 (`done`).
