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
