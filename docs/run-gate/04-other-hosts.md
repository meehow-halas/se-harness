# 04: Adapters for Cursor, OpenCode, OMP and Codex

## Goal
Every host that stage 02 classed `full` gets the same guard through a thin adapter. Every other host has its limit documented.

## Scope in
Adapters, install and uninstall, tests, and a host support table in the PRD.

## Scope out
Changes to the decision logic of `run-gate`, except a defect found here. Imitating a hook with prompt text.

## Decisions
Q1, A4, A6.

## Detailed plan
- An adapter only translates the host's input to `run-gate prompt` / `run-gate check` and the answer back. It holds no rules.
- Cursor and Codex: extend the JSON hooks file, in the shape captured in stage 02. Codex keeps its trust step in `/hooks`; `/<prefix>setit-se` already tells the user about it, so extend that message.
- OpenCode and OMP: a plugin or extension file. Decide whether to extend the existing check-update file or add a second one. OMP removes only a file that is byte-for-byte seh's, so an upgrade must recognise the previous version's file and not leave it as foreign.
- A host without a limit on continuations relies on the limit in `run-gate` (3).
- `partial`, `none` or `unverified`: install no guard, list the missing capability in the PRD, and ask the user whether that host stays out or gets its own follow-up. Q1 asked for all five, so this is the user's call.

## Acceptance criteria
- [x] Each `full` host passes the same contract cases: arm, block, release by receipt, registered stop, limit, failure allows the end. Inputs are captures from stage 02.
- [x] Each `full` host blocked one premature end in a live run, with its output recorded.
- [x] Install, reinstall, upgrade from 3.4.0 and uninstall work for every host and keep foreign content.
- [x] The PRD table shows all five hosts with version, class and limits.
- [ ] The user decided about every host that is not `full`. Cursor and OMP (`partial`) are installed because the user chose "probe and adapters now"; the user still confirms them.

## Verification
1. The adapter tests, for example `node --test references/omp-*.test.js references/opencode-*.test.js`
2. `node --test src/cli.test.js`
3. `npm test`
4. Live run per `full` host; the user approves trust prompts and sign-ins.

## Files
`references/hosts.json`, `references/opencode-*.js`, `references/omp-*.js`, `src/cli.js`, `src/cli.test.js`, `skills/setit-se/SKILL.md`, `docs/prd.md`, `CHANGELOG.md`.

Version: no bump (Q5).

## Depends on
03 (`done`).

## Result (2026-12-17)

- Adapters: `scripts/run-gate.cjs` `HOSTS` (codex, cursor, opencode, omp), `references/opencode-run-gate.js`, `references/omp-run-gate.js`, gate hooks in `references/hosts.json`, `src/cli.js` install/uninstall.
- Tests: `references/run-gate-adapters.test.js` (32 cases over the real install and `run-gate`; Codex and Cursor inputs are the captures in `test/fixtures/hosts/`, OpenCode and OMP run the shipped file with a fake host object).
- Live blocked stop, one per host, in a scratch project: Codex TUI ("Blocked by hook" with the gate's reason), Cursor `cursor-agent` (the gate's follow-up message started a new turn), OpenCode `opencode run` and OMP TUI (run armed, one block, the agent then registered a stop). In each the agent stopped on missing live agents after the block; that was the scratch project, not the gate.
- Found live: Cursor also runs `.claude/settings.json` hooks with Cursor's input. The Claude Code hook now ignores input that has `cursor_version`.
