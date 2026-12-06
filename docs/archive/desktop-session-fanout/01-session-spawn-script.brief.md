# Brief: stage 01 — executor prompt

You execute one stage of the plan `docs/desktop-session-fanout/` in the se-harness repo (`~/projects/se-harness`).

## Context
- Product rules: `CLAUDE.md` / `AGENTS.md` in the repo root (tests, versioning, changelog). `docs/prd.md` is normative.
- Plan: `docs/desktop-session-fanout/README.md` (Decisions Q1–Q4, Assumptions). Source idea: `docs/backlog/012-se-harness-desktop-session-fanout.md` (verified `sehd` contract).
- `sehd` contract (seh-desktop 016): env `SEHD_SOCKET`, `SEHD_TOKEN`; `sehd session start --prompt <text> --name <KEY> [--harness <id>] [--model <m>]` → JSON `{id, name}`; `sehd session list` → array of `{id, name, harness, status, lifecycle{state, exit_code, reason}, orchestrator, started_at, last_turn_end}`; `sehd session get <id>` → same + `last_reply` (may be `null`); refusal = exit 1, reason on stderr. Wake: the app pastes `[sehd] <child> (<id>) is idle. See sehd session list.` into the idle orchestrator; `needs_input` does not wake.

## Constraints
- Do not commit, push, or open PRs. Do not touch `.env`. No new dependencies. No external actions.
- Change only the files listed in the spec's Scope. Do not edit `README.md` (repo root).
- Tests assert observable behaviour (exit status, `OK`/`UNCHANGED`/`BLOCKED:`, argv), not source text.

## Definition of done
Every acceptance criterion below is met, the spec's Verification commands pass, and you report each criterion with evidence (`path:line` or command output).

## Spec (copied)

# 01 — session-spawn script

## Goal
A POSIX helper `scripts/session-spawn` (installed as `.seh/scripts/session-spawn`) that is the only place a skill talks to `sehd`: detection, start, list and get, with the seh `OK` / `UNCHANGED` / `BLOCKED:` contract.

## Scope
- In: `scripts/session-spawn`, `scripts/session-spawn.test.js`.
- Out: skills, references, PRD, `hosts.json`, `fanout-plan`, CLI (`src/`), CHANGELOG (stage 03). No use of `sehd session wait`.

## Decisions
Q1, Q3 (README).

## Detailed plan
Subcommands (exact names may be refined; the contract below is what tests assert):

- `session-spawn detect`
  - `SEHD_SOCKET` and `SEHD_TOKEN` non-empty and `sehd` on PATH → `OK`, `spawn: sehd`.
  - Otherwise → `UNCHANGED`, `spawn: host` (the skill uses `sessionSpawn` from `hosts.json`). Exit 0.
- `session-spawn start --name <KEY> --prompt <text> [--model <m>]`
  - Not detected → `UNCHANGED`, `spawn: host`; `sehd` is not called.
  - Runs `sehd session start --prompt <text> --name <KEY> [--model <m>]`, prompt passed as one argv element (multi-line kept intact). No `--harness` (child uses the orchestrator's harness).
  - Exit 0 → `OK`, `id: <id>`, `name: <name>` read from the JSON.
  - Non-zero exit → `BLOCKED: sehd refused <KEY>: <first stderr line> — run the printed command in a new session` (exit 1). Unparsable JSON on exit 0 → `BLOCKED:` too.
  - Missing `--name` or `--prompt` → `BLOCKED:` usage.
- `session-spawn list [--name <KEY>]`
  - Runs `sehd session list`; prints `OK` and one line per session (filtered by exact `name` when given): `session: <name> id=<id> phase=<phase> status=<status> state=<lifecycle.state>`.
- `session-spawn get <id>`
  - Runs `sehd session get <id>`; prints `OK`, `name:`, `id:`, `phase:`, `status:`, `state:`, `last_turn_end:` (or `n/a`), then `last_reply:` followed by the reply text (or `n/a` when `null`).
- `phase` (computed, the only field skills decide on):
  - `finished`: `status` `idle` and `last_turn_end` set.
  - `failed`: `lifecycle.state` (or `status`) `exited` / `killed` / `lost`, or `error`.
  - `waiting`: `needs_input` (no wake will come for it).
  - `running`: anything else.
- `list` / `get` with `sehd` not detected → `UNCHANGED`, `spawn: host`. `sehd` failure → `BLOCKED:` with its stderr line.
- JSON parsing with `node` (as `pr-state`); `node` missing → `BLOCKED:`.

## Acceptance criteria
- [ ] `detect` prints `spawn: sehd` only when both env vars are set and `sehd` is on PATH; each missing piece alone gives `UNCHANGED` / `spawn: host`.
- [ ] `start` calls the stub with exactly `session start --prompt <text> --name <KEY>` (+ `--model` only when given); a multi-line prompt arrives as one argument, byte-equal.
- [ ] `start` prints `OK`, `id:`, `name:` from the stub's JSON (fixture ids not equal to the key).
- [ ] `start` with stub exit 1 prints `BLOCKED:` containing the stub's stderr reason; exit status non-zero.
- [ ] `start` / `list` / `get` without detection never invoke `sehd` (stub records no call) and print `UNCHANGED`.
- [ ] `list --name K` returns only sessions with name `K`; `phase` is right for each of: idle+last_turn_end, idle without last_turn_end, needs_input, exited, killed, lost, error.
- [ ] `get` prints `last_reply:` text (multi-line) or `n/a` for `null`.
- [ ] `npm test` green; `seh install` copies `session-spawn` and not its test (existing CLI test covers `*.test.js` exclusion; add the file to any explicit script list if one exists).

## Verification
`node --test scripts/session-spawn.test.js`, then `npm test`.

## Files
`scripts/session-spawn` (new, executable), `scripts/session-spawn.test.js` (new). Pattern: `scripts/pr-state`, `scripts/lib.sh` (`ok` / `unchanged` / `blocked`), stub-on-PATH tests like `scripts/git-ops.test.js:69`.

Version/CHANGELOG: stage 03.

## Depends on
—
