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

## Status management

Executor is `user`: there is no brief. The orchestrator (Claude) runs this checklist and owns the Status cell of row 04 in `docs/desktop-session-fanout/README.md`. Values: `planned`, `in progress`, `gaps`, `done`.

- Gate: row 03 must be `done`. Otherwise `BLOCKED: 03 is not done`, status stays `planned`.
- When the user starts the run: set row 04 to `in progress` as the first action. Show the scenarios 1–5 as a checklist from this spec.
- Tick a criterion here (`- [x]`) only on the user's explicit confirmation for that scenario, right away. Silence, "probably fine" or a partial report is not confirmation; ask about the missing part.
- A scenario the user reports as failed is a gap, not a pending consent: set row 04 to `gaps`, list the gap with the user's report, and ask one question: fix now (Recommended) or add a new stage.
- A scenario still awaiting the user's answer keeps row 04 at `in progress`.
- Set row 04 to `done` only when all five criteria are ticked, and record the run date in `manual-test.md`.
- Do not edit `manual-test.md` results or the criteria on the user's behalf.

## Files
`docs/desktop-session-fanout/manual-test.md`.

## Depends on
03 (`done`).
