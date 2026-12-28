# Run gate

Describes the PRD section **Run gate**; the PRD wins.

A run of `/_runit`, `/_doit` or `/_checkit` cannot end its turn while a task is short of the status the skill promises, unless a script registered why. Before this, the rule lived only in the skill text, and a model could read the skill, skip stages and stop with the task at `todo`. Now the host stops it.

Two parts work together:

- **The hook** (`.seh/scripts/run-gate`, called by your host's stop hook). It arms a run when your prompt starts with a guarded skill and checks at every end of turn.
- **The status script** (`.seh/scripts/set-status`). A task moves forward only through it. It refuses an illegal step, a missing log entry or red tests, and it writes the receipt the hook trusts.

## What the gate wants

| Skill | The turn may end when each task is |
|-------|-------------------------------------|
| `/_doit` | `implemented` or later |
| `/_runit` | `done` |
| `/_checkit` | `done`, or `in progress` after `in review` (rejected) |

A task counts only with a receipt that carries this run's id. Editing the status by hand does not count.

## What a block looks like

The agent's turn does not end. It gets a message instead:

```
seh run gate: run 3f9a… is not finished. Expected: done.
001-sum: status todo; next stage: implementer (.claude/agents/implementer.md)
Do the next stage now; every status change is `.seh/scripts/set-status <task> <step> --run 3f9a…`.
If the run cannot go on, register why: blocked: …; question: …; fan-out: …
```

After 3 blocks with no progress the gate lets the turn end and warns you (`gave-up`). That run is **not finished**.

## Ending a run on purpose

The agent registers the reason with `run-gate stop <run> …`; the run is then paused and the turn may end.

| Reason | Command |
|--------|---------|
| Something broke and cannot be fixed here | `--blocked "<what stopped>" --evidence "<the failing line>" --kind other` |
| A red check the agent could not fix | `--blocked "<what stopped>" --evidence "<the failing line>" --kind tests`, plus `--attempt "<what was tried>"` three times or `--base-output <file>` |
| A decision is yours | `--question Q<n> --kind requirement\|design\|technical\|consent --text "<question>"` |
| Keys run in other sessions (fan-out) | `--handed-off <session>…` |

- `--kind` is required with `--blocked`. A `tests` stop is refused with fewer than three different attempts and no output of the base.
- In `autonomous` mode no question is allowed; the agent decides and records it.
- A question about the version is never allowed during a task. The Reviewer sets the version after acceptance.
- An interrupt (Esc) is never blocked.
- Your next ordinary prompt gets one line saying the run is paused. `run-gate resume <run>` continues it.

You can always stop yourself: close the host. Runs older than 14 days are cleaned up.

## Test command

`set-status` runs the project's tests itself before `implemented` and `done`. Set it in `/_setit` (`agents.testCommand`, team setting). `false` means the project has no tests. When the tests are red on the base too, `--pre-existing "<failing test>"` lets the step pass after the script has proved it (see [Red checks](workflow.md#red-checks)); such a task is not merged automatically. Until it is set, `set-status` refuses those two steps with `BLOCKED: no test command`. A project updated from 3.4.0 gets the question the next time `/_setit` runs.

## Hosts

| Host | Class | Notes |
|------|-------|-------|
| Claude Code | full | 8 blocks in a row is the host's own cap |
| Codex | full | Review the hooks once in `/hooks` ("Trust all"), or they do not run |
| OpenCode | full | Idle hook is experimental; probed with `opencode run` |
| OMP | partial | Interactive only; `omp -p` cannot continue. An interrupt ends the run |
| Cursor | partial | Interactive `cursor-agent` only, no hook in print mode; the host stops after 5 blocks |

`partial` means the gate works in the listed mode and nothing else. Probes and exact versions: `docs/archive/run-gate/host-probe.md`. Install puts the hooks in `.claude/settings.json`, `.codex/hooks.json` and `.cursor/hooks.json`, and the files `.opencode/plugins/seh-run-gate.js` and `.omp/extensions/seh-run-gate.js`. Uninstall removes them and keeps your own hooks.

## What the gate does not prove

- It proves that a receipt exists, the log has the phase plan and verdicts, and the tests passed when the status moved. It does not prove the code is right. The Reviewer still reads it.
- It guards only a run you typed (first line of the prompt). A skill the model loads by itself is not armed.
- A host not in the table has no guard.
- A hook that crashes lets the turn end, with a warning.
