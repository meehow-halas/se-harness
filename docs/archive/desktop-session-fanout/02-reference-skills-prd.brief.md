# Brief: stage 02 — executor prompt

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

# 02 — Reference, skills, PRD

## Goal
`session-fanout.md` and the five fan-out skills use `.seh/scripts/session-spawn` before the host's `sessionSpawn`; the PRD records the norm.

## Scope
- In: `references/session-fanout.md` (§3 Start sessions, §5 Between waves, Rules), `skills/shipit/SKILL.md` (Resolve: sessions in progress; Start sessions; Wake; Manual hosts), fan-out paragraphs of `skills/planit`, `doit`, `checkit`, `runit` `SKILL.md`, `docs/prd.md` (scripts table row for `session-spawn`, **Session fan-out**, `/<prefix>shipit` children / manual hosts bullets, `scripts/` row in the package table).
- Out: `hosts.json`, `fanout-plan`, `start_session` path (unchanged when not detected), CHANGELOG and guide (stage 03), `README.md`.

## Decisions
Q1, Q2 (README). Refusal handling: README Assumptions.

## Detailed plan
- §3: before choosing by `sessionSpawn`, run `session-spawn detect`. `spawn: sehd` → for each `ready` key `session-spawn start --name <KEY> --prompt <the same checked prompt lines> [--model <role model>]`. The **Prompt check** applies unchanged. `title` = name: the key (qualified `<project>/<KEY>` in a workspace). No `background` (sehd has none): nothing is added to the prompt for it.
- Refusal (`BLOCKED:` from `start`): on the first start of the wave → print the `manual` blocks for every `ready` key with the reason, and stop; nothing else is started. After one or more children started → do not start the rest; report them with the reason; they are planned again on the next wake.
- Wake: no `wake_when_done`. After the starts end the turn (no active waiting, no `sehd session wait`). A message `[sehd] <name> (<id>) is idle…` arriving as a new turn is a wake: run §5.
- §5 with sehd: `session-spawn list` (or `get <id>`) per started key. `phase: finished` → as a session that ended (then `pr-state` for `shipit`); `failed` → ended without success (drop like `BLOCKED:`); `waiting` → still running, waiting on the user (no wake will come until it answers); `running` → `--running`. A final `BLOCKED:` is read from `last_reply` (`get`).
- `shipit` Resolve: status `in progress` / `implemented` / `in review` with sehd → `session-spawn list --name <KEY>`: a session with `phase` `running` or `waiting` → `--running`; none → plan as interrupted (same as desktop today).
- Report links: sehd sessions have no `#local_` link; report `<name> (<id>)`.
- `planit` / `doit` / `checkit` / `runit` gating sentence: "`sessionSpawn` is `start_session`" becomes "sessions can start (`session-spawn detect` prints `spawn: sehd`, or `sessionSpawn` is `start_session`)"; manual branch: also on a sehd refusal at the first start.
- Rules: children never spawn children holds for sehd (a `Fan-out child: yes` session never runs `session-spawn start`; sehd also refuses).
- PRD: row for `session-spawn` in the scripts table (callers: the fan-out parent; reads env `SEHD_SOCKET`, `SEHD_TOKEN`; output contract from stage 01); Session fan-out paragraph: detection order (sehd first, then `sessionSpawn`), refusal fallback, wake by `[sehd]` message.

## Acceptance criteria
- [ ] `session-fanout.md` §3 runs `session-spawn detect` before `sessionSpawn` and describes `start`, the refusal rule (first start vs later) and ending the turn after starts.
- [ ] §5 maps every `phase` value (`finished`, `failed`, `waiting`, `running`) to `--done` / drop / `--running` as above; `shipit` keeps `pr-state` as the finish test.
- [ ] `shipit` SKILL.md Resolve, Start sessions, Wake and Manual hosts cover the sehd path; no `start_session`-only wording left where sehd also applies.
- [ ] `planit`, `doit`, `checkit`, `runit` fan-out paragraphs start sessions on `spawn: sehd` and fall back to `manual` on refusal.
- [ ] Without detection every skill text gives the same behaviour as before (diff review: the `start_session` and `manual` branches unchanged in substance).
- [ ] PRD has the `session-spawn` row and the updated Session fan-out norm; no contradiction with `session-fanout.md`.
- [ ] `npm test` green.

## Verification
`npm test`; `git diff --stat` limited to the files in Scope; one fresh-context `Agent` checks each criterion with `path:line` evidence.

## Files
`references/session-fanout.md`, `skills/shipit/SKILL.md`, `skills/planit/SKILL.md`, `skills/doit/SKILL.md`, `skills/checkit/SKILL.md`, `skills/runit/SKILL.md`, `docs/prd.md`.

Version/CHANGELOG: stage 03.

## Depends on
01 (`done`).
