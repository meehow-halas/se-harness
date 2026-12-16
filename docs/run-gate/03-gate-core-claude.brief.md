# Brief 03: Run gate core and Claude Code

You implement stage 03 of the plan in `docs/run-gate/README.md` in the `se-harness` repo. You see only this brief, so the full spec is copied below.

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

Read first: `docs/run-gate/host-probe.md`, `src/cli.js` (hook functions), `scripts/set-status`, `references/orchestration.md`, the three skills.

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
- Status is the `Status` cell of row 03 in `README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Spec (full copy)
### Goal
In Claude Code a `runit`, `doit` or `checkit` run cannot end its turn before the expected status, unless a script registered an allowed reason. The decision logic is host-neutral.

### Scope in
- `scripts/run-gate` with the host-neutral logic, and its test.
- The Claude Code hooks: prompt submit and stop.
- Install and uninstall of more than one hook per host.
- Skill and orchestration text for the run id and for registering a stop.
- PRD: hooks, install-owned set, stops, Decisions.

### Scope out
Other hosts (04). `shipit` and other skills. Choosing the model. Blocking individual tools.

### Decisions
Q1, Q3, Q7, A1 to A6.

### Detailed plan
**Subcommands**

| Call | Caller | Effect |
|------|--------|--------|
| `run-gate prompt --host <id>` | prompt hook | arms a run when the raw prompt starts with a guarded skill; otherwise does nothing |
| `run-gate tasks <run> <key>…` | agent | names the run's tasks once they are known |
| `run-gate stop <run> --blocked <text> --evidence <text>` | agent | registers a blocked end |
| `run-gate stop <run> --question <Q<n>> --kind <kind> --text <text>` | agent | registers a user decision; refused in `autonomous`; kind `version` is refused in every mode |
| `run-gate stop <run> --handed-off <session>…` | agent | a fan-out parent whose keys run in other sessions |
| `run-gate resume <run>` | agent | continues a paused run |
| `run-gate check --host <id>` | stop hook | allows or blocks the end of the turn |

**Arming.** Read the prefix from `.seh/PREFIX`. Write `.seh/local/runs/<run>.json` with the session id, skill, time, launch checkout and mode if known. Add context for the agent: the run id, the expected status, the rule files of the skill that must be read before work, and how to register a stop. A new guarded prompt in the same session replaces the old run. The agent registers the mode with `tasks --mode <mode>`, because free text in any language cannot be classified by a script.

**Expected status**

| Skill | Run is complete when every task has a receipt from this run with |
|-------|-------------------------------------------------------------------|
| `doit` | `implemented` |
| `runit` | `done` |
| `checkit` | `done`, or `in progress` after a review with ❌ |

**Question kinds.** `--kind` is required and is one of `requirement`, `design`, `technical`, `consent`, `version`. `version` (a bump, its level, a release number) is always `BLOCKED:`, with a message that the Reviewer sets the version after acceptance and the run goes on. The list is in the skill text and in the output of an invalid call. The script checks the declared kind; it does not guess from the text, which can be in any language, so a question with a wrong kind passes.

**Runs started by another session.** A `/<prefix>shipit` or fan-out child gets `/<prefix>runit <KEY>` as its first prompt and must be armed like a typed one. Build this from the answer to question 10 in `host-probe.md`; if the event does not fire there, stop and bring it to the user. The `shipit` parent stays unguarded (A5).

**Check order:** no armed run for this session → allow. Complete → allow and close the run. Registered stop → allow and mark it paused. Background work or a scheduled wake-up reported by the host → allow, keep it armed. Third block in a row without a new receipt, registration or task list → allow, record `gave-up`, and warn the user with the last known status. Otherwise block, and name the run id, the current status, the next stage and its rule file, and the exact command to register a stop.

**Paused runs.** The next ordinary prompt gets one line of context: the run is paused on that reason, and `run-gate resume <run>` continues it when the message answers it. An unrelated question is then not blocked.

**A run that is complete before it starts.** `runit` on a `done` task, a failed guard or a usage error ends with a registered `--blocked`, where the evidence is the line of the failing check.

**Failure.** Missing Node, broken JSON or an unknown format allows the end and shows a warning. Remove run files older than 14 days when arming.

**Receipts.** `set-status --run <id>` from stage 01 writes the run id. Without `--run` a receipt does not complete a run, and the block message says so. `run-gate` never writes a status.

**Install.** `references/hosts.json` gets a list of hooks per host instead of one event, or a second field; choose the smaller change and keep `check-update` as it is. Install merges without touching foreign hooks, is idempotent, and upgrades a 3.4.0 file. Uninstall removes only seh's commands. Update the PRD's "full install-owned set".

**Skills.** Say once, in `references/orchestration.md`: use the run id, name the tasks, register every `BLOCKED:` and `Q<n>` before ending. The printed `BLOCKED:` line stays as it is. With no run id (an unsupported host) the rule does not apply. Skills loaded by the model without a typed command are not armed in this stage; record this in the PRD, or cover it if stage 02 captured a reliable event.

### Acceptance criteria
- [ ] Replaying the 063 sequence (guarded prompt, work with no seh script, end of turn with status `todo`) blocks, with a reason that names the next stage.
- [ ] A typed `/<prefix>runit` is armed with the default and with a custom prefix; `/other`, a mention in the middle of a sentence and an ordinary prompt are not.
- [ ] Each skill is released by its own expected receipt and not by another task's, another run's or an older one.
- [ ] A hand-edited `status: done` does not release the run.
- [ ] `--question` is refused in `autonomous`; `--blocked` is refused without evidence.
- [ ] `--question` with kind `version` is refused in every mode and the run stays armed; a missing or unknown kind is refused and the allowed kinds are printed.
- [ ] A child session started by `/<prefix>shipit` is armed: the prompt event fixture is the capture from stage 02, and a premature end in such a session is blocked.
- [ ] Two sessions in one checkout do not affect each other; a receipt written in a worktree releases its run.
- [ ] Running background work allows the end and the run stays armed.
- [ ] The third block without progress is followed by a warning and `gave-up`; progress resets the count.
- [ ] Broken state or input allows the end with a warning.
- [ ] Install twice gives one copy of each hook and keeps foreign hooks; uninstall restores the foreign content; an upgrade from a 3.4.0 fixture works.
- [ ] A live Claude Code session in a scratch project is blocked once and then continues the pipeline by itself.

### Verification
1. `node --test scripts/run-gate.test.js`
2. `node --test src/cli.test.js`
3. `npm test`
4. Live: scratch project, `seh install` from this checkout, a small task, `/_runit`, with the captured hook output.

### Files
`scripts/run-gate`, `scripts/run-gate.test.js`, `scripts/set-status`, `src/cli.js`, `src/cli.test.js`, `references/hosts.json`, `references/orchestration.md`, `references/BLOCKED.md`, `references/session-fanout.md`, `skills/{runit,doit,checkit}/SKILL.md`, `docs/prd.md`, `CHANGELOG.md`.

Version: no bump (Q5).

### Depends on
02 (`done`), with Claude Code classed `full`. Any other class stops this stage for a user decision.
