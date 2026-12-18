# 02: Probe the hooks of five hosts

## Goal
Know from real runs, not from documentation, whether each host can arm the guard from a prompt and stop the end of a turn. The result decides what stages 03 and 04 build.

## Scope in
Claude Code, Cursor, OpenCode, OMP, Codex. Throwaway probe hooks in a scratch project outside this repo. One result file, `docs/archive/run-gate/host-probe.md`.

## Scope out
Product code, changes to user-wide host settings, and any change in an existing project.

## Decisions
Q1, Q7, A6.

## Detailed plan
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

## Acceptance criteria
- [x] `host-probe.md` answers all ten questions for each host with a trimmed raw capture, or states `unverified` with the attempted command and its output.
- [x] Each host has a version, a date and a class.
- [x] Captures contain no tokens, e-mail addresses or private paths.
- [x] `git status` shows only files under `docs/archive/run-gate/`.
- [x] User consent was given before any install, sign-in or trust approval.

## Verification
Rerun the probe for one `full` host and compare it with the recorded capture.

## Files
`docs/archive/run-gate/host-probe.md`. Reference: `references/hosts.json`, `references/opencode-check-update.js`, `references/omp-check-update.js`.

Version: none, documentation only.

## Depends on
01 (`done`).
