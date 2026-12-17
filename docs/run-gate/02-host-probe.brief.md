# Brief 02: Probe the hooks of five hosts

You implement stage 02 of the plan in `docs/run-gate/README.md` in the `se-harness` repo. You see only this brief, so the full spec is copied below.

## Context
`seh` is a harness of skills, agents and POSIX scripts for coding assistants. In a real run (063) an agent on seh 3.4.0 read only the skill file, skipped the Consultant and the Reviewer, and ended its turn with status `todo`, although the text rules forbade it. This plan moves that control from text to a host hook and a status script.

Decisions:
- Q1: the stop hook targets all five hosts; capabilities are probed first.
- Q2: the status script checks the transition and the log, and runs the tests itself.
- Q3: an early end needs a reason registered by a script.
- Q4: no test command configured means refusal; `false` means no tests.
- Q5: the version is agreed with the user in stage 05.
- Q7: during a task nobody asks the user about a version bump; only the Reviewer bumps, after acceptance, and picks the level itself.
- A1: the host arms the guard from the raw prompt; scripts take `--run <id>`.
- A2: the hook trusts receipts, not status text.
- A3: 3 blocks without progress, then the end is allowed with a warning.
- A4: a hook error allows the end with a warning.
- A5: guarded skills are `runit`, `doit`, `checkit`.
- A6: a host without the needed events gets no hook, and the docs say so.

The orchestrator passes on the user's answers about installs, sign-ins and trust. Work in a new scratch directory, never in an existing project.

## Constraints
- Read `CLAUDE.md` first; its Tests and Versioning rules apply. `docs/prd.md` is the norm: change it together with the behaviour.
- No commits, pushes or PRs. No `.env` files. No new dependencies, installs or external actions without the user's consent.
- Do not edit `README.md` in the repo root. Never write to `~/.claude/` or another machine-wide path.
- Text in shipped files uses `{{prefix}}`, not a fixed prefix. Scripts are POSIX `sh` plus Node, and answer `OK`, `UNCHANGED` or `BLOCKED:`.
- Do not weaken or delete tests. Do not widen the scope; report what you find outside it.

## Definition of done
Every acceptance criterion below is met with evidence, and the Verification commands were run with their real output.

## Roles
- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol
- Status is the `Status` cell of row 02 in `README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Spec (full copy)
### Goal
Know from real runs, not from documentation, whether each host can arm the guard from a prompt and stop the end of a turn. The result decides what stages 03 and 04 build.

### Scope in
Claude Code, Cursor, OpenCode, OMP, Codex. Throwaway probe hooks in a scratch project outside this repo. One result file, `docs/run-gate/host-probe.md`.

### Scope out
Product code, changes to user-wide host settings, and any change in an existing project.

### Decisions
Q1, Q7, A6.

### Detailed plan
For each host record its version, then answer with a raw capture:
1. Which event fires when the user sends a prompt, and does it carry the raw `/_runit KEY` (Codex: `$_runit KEY`)?
2. Can that event add context the agent sees?
3. Which event fires at the end of a turn? Does it fire for subagents too?
4. Can it make the agent continue, with what output, and does the agent see the reason?
5. Is there a host limit on repeated continuations?
6. Is there a stable session id shared by both events? Does it survive a resume?
7. Does the event show running background work? Does it fire on a user interrupt?
8. Does it work in interactive mode, in print mode and in a desktop app, where the host has them?
9. What must the user trust or approve before the hook runs?
10. Does the prompt event fire, with the raw first line, in a session that another session started (the child of a `/_shipit` or fan-out run, prompt `/_runit KEY` plus a `Mode:` line)? Test each way of starting sessions the host has: `start_session` in the Claude desktop app, `session-spawn` through sehd. The user agrees before such a session is started.

Known at planning time: `claude`, `cursor-agent`, `opencode` and `omp` are installed on the planning machine; `codex` is not. Installing Codex or signing in to a host needs the user. The Claude Code and Codex findings in the README come from documentation and still need a capture.

Classify each host: `full` (arms and blocks), `partial` (say what is missing), `none`. A host that could not be run is `unverified` with the attempt, and gets no adapter in stage 04 until it is probed.

### Acceptance criteria
- [ ] `host-probe.md` answers all ten questions for each host with a trimmed raw capture, or states `unverified` with the attempted command and its output.
- [ ] Each host has a version, a date and a class.
- [ ] Captures contain no tokens, e-mail addresses or private paths.
- [ ] `git status` shows only files under `docs/run-gate/`.
- [ ] User consent was given before any install, sign-in or trust approval.

### Verification
Rerun the probe for one `full` host and compare it with the recorded capture.

### Files
`docs/run-gate/host-probe.md`. Reference: `references/hosts.json`, `references/opencode-check-update.js`, `references/omp-check-update.js`.

Version: none, documentation only.

### Depends on
01 (`done`).
