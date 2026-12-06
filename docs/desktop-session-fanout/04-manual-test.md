# 04 — Manual test in seh-desktop

## Goal
The user confirms the sehd path end to end in seh-desktop and that nothing changed outside it.

## Scope
- In: running `docs/desktop-session-fanout/manual-test.md` scenarios 1–5 in a test repo with seh installed from this branch.
- Out: fixes (a failure becomes a gap: fix now or a new stage).

## Decisions
—

## Detailed plan
Install seh from this branch into a test repo (`seh install`, then `/_setit-se`). Run each scenario; report the result per scenario.

## Acceptance criteria
- [ ] Scenario 1 (no `SEHD_SOCKET`): unchanged behaviour — user confirms.
- [ ] Scenario 2 (Claude Code orchestrator, dependency wave on `[sehd]` wake) — user confirms.
- [ ] Scenario 3 (Cursor: refusal → manual, nothing started) — user confirms.
- [ ] Scenario 4 (`needs_input`: no wake until answered) — user confirms.
- [ ] Scenario 5 (multi-key `runit` via sehd) — user confirms.

## Verification
Explicit confirmation from the user per scenario; record the run date in `manual-test.md`.

## Files
`docs/desktop-session-fanout/manual-test.md`.

## Depends on
03 (`done`).
