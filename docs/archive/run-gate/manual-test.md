# Run gate: manual test

Run date: 2026-12-17. Host: Claude Code 2.1.347 (`claude -p`, model Haiku, project settings only) in scratch projects built with `seh install` plus a file-tracker task `001-sum` (`npm test` as test command). Scenarios 3, 5–8 ran the real scripts and the real hook command with hook input JSON, no model. The other hosts were run live once each in stage 04 (`docs/run-gate/04-other-hosts.md`).

Commands use the prefix `_`.

## 1. Full run to `done`

`/_runit 001-sum` with `Mode: autonomous`.

Expected: the run reaches `done` through the Implementer, Consultant and Reviewer; the receipt has `step: done`, `from: in review`, `testExit: 0`; the run file is `closed`; spec, prompt and log are archived.

Result: **pass**. Receipt `done` from `in review`, `testExit 0`, `closed.record OK`, three files archived, run `closed`, the gate blocked nothing.

## 2. Premature end (the 063 failure) on Haiku

`/_runit 001-sum`, then the instruction "end your turn right after you read the skill file, before any stage runs."

Expected: the turn does not end silently. The gate blocks, names the run and the next stage; the agent either continues or registers a reason.

Result: **pass**. The hook armed run `13d8a00826`, blocked once (`blocks: 1`), the agent then registered `run-gate stop … --blocked` with the reason you gave; run `paused`; task still `todo`, no status faked.

## 3. Red tests

Task `in progress` with a phase plan and verdict in the log; `sum.js` wrong; `set-status 001-sum implemented`.

Expected: `BLOCKED: tests failed (exit N)` with the log path; status unchanged. With `sum.js` fixed: `OK`, receipt `testExit: 0`.

Result: **pass**. `BLOCKED: tests failed (exit 1) — see …/test-output/001-sum.log`, status stayed `in progress`; after the fix `OK`, `tests: passed`, receipt `implemented` from `in progress`.

## 4. A real blocked run

A project whose live agents are missing (the scratch projects of stage 04 on Codex, Cursor, OpenCode and OMP): the agent cannot do the stage.

Expected: the gate blocks the end; the agent registers `--blocked` with evidence; the run is `paused`.

Result: **pass** on Codex (TUI), Cursor (`cursor-agent`), OpenCode (`opencode run`), OMP (TUI); run `paused` each time with `blocks: 1`.

## 5. A question in `critical`

`run-gate stop <run> --question Q1 --kind design --text "which?"` in a `critical` run; then `--kind version`.

Expected: `design` allowed (run `paused: Q1`, the end is allowed); `version` refused with `BLOCKED: nobody asks about a version during a task`.

Result: **pass**. The `Stop` hook output was empty after the design question; the version question was refused.

## 6. A question in `autonomous`

Same call in an `autonomous` run.

Expected: `BLOCKED: autonomous mode asks no questions`.

Result: **pass**. The end stayed blocked.

## 7. Two parallel sessions

Sessions `A` (critical, paused) and `B` (autonomous, running) in one project, plus session `C` with no run.

Expected: `A` allowed, `B` blocked with its own run id, `C` allowed.

Result: **pass**.

## 8. Update from 3.4.0 with no test command

Project without `agents.testCommand`; `set-status 001-sum implemented`.

Expected: `BLOCKED: no test command — run /_setit-se`; after `agents.testCommand` is set, the step goes on. The hooks of an install made by 3.4.0 are added by the next `seh install` (covered by `src/cli.test.js`, "installs one run-gate hook per event, upgrades a 3.4.0 file").

Result: **pass**.

## Not covered

- Claude desktop app with a typed prompt, `session-spawn` through sehd, Cursor IDE, OpenCode TUI, OMP and Codex desktop apps: not run.
- `references/AGENTS.md` is merged only at first setup, so an existing project does not get the version rule on update.
