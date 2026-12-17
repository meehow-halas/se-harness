# Brief 04: Adapters for Cursor, OpenCode, OMP and Codex

You implement stage 04 of the plan in `docs/run-gate/README.md` in the `se-harness` repo. You see only this brief, so the full spec is copied below.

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

Read first: `docs/run-gate/host-probe.md`, `scripts/run-gate`, `src/cli.js` (hook functions), the two existing plugin files.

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
- Status is the `Status` cell of row 04 in `README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Spec (full copy)
### Goal
Every host that stage 02 classed `full` gets the same guard through a thin adapter. Every other host has its limit documented.

### Scope in
Adapters, install and uninstall, tests, and a host support table in the PRD.

### Scope out
Changes to the decision logic of `run-gate`, except a defect found here. Imitating a hook with prompt text.

### Decisions
Q1, A4, A6.

### Detailed plan
- An adapter only translates the host's input to `run-gate prompt` / `run-gate check` and the answer back. It holds no rules.
- Cursor and Codex: extend the JSON hooks file, in the shape captured in stage 02. Codex keeps its trust step in `/hooks`; `/<prefix>setit-se` already tells the user about it, so extend that message.
- OpenCode and OMP: a plugin or extension file. Decide whether to extend the existing check-update file or add a second one. OMP removes only a file that is byte-for-byte seh's, so an upgrade must recognise the previous version's file and not leave it as foreign.
- A host without a limit on continuations relies on the limit in `run-gate` (3).
- `partial`, `none` or `unverified`: install no guard, list the missing capability in the PRD, and ask the user whether that host stays out or gets its own follow-up. Q1 asked for all five, so this is the user's call.

### Acceptance criteria
- [ ] Each `full` host passes the same contract cases: arm, block, release by receipt, registered stop, limit, failure allows the end. Inputs are captures from stage 02.
- [ ] Each `full` host blocked one premature end in a live run, with its output recorded.
- [ ] Install, reinstall, upgrade from 3.4.0 and uninstall work for every host and keep foreign content.
- [ ] The PRD table shows all five hosts with version, class and limits.
- [ ] The user decided about every host that is not `full`.

### Verification
1. The adapter tests, for example `node --test references/omp-*.test.js references/opencode-*.test.js`
2. `node --test src/cli.test.js`
3. `npm test`
4. Live run per `full` host; the user approves trust prompts and sign-ins.

### Files
`references/hosts.json`, `references/opencode-*.js`, `references/omp-*.js`, `src/cli.js`, `src/cli.test.js`, `skills/setit-se/SKILL.md`, `docs/prd.md`, `CHANGELOG.md`.

Version: no bump (Q5).

### Depends on
03 (`done`).
