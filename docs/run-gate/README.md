# Run gate: stop hook and scripted status
Goal: A pipeline run (`/<prefix>runit`, `/<prefix>doit`, `/<prefix>checkit`) cannot end silently before its expected result, and a task status changes only through a script that checks the evidence for that step. The host and the scripts enforce this, not the agent's reading of the rules.
Planning: complete
Source: conversation 2026-12-16, analysis of the `/_runit` 063 session in se-harness-desktop

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Status script, test command, agents](01-status-script.md) | agent | in progress | `node --test scripts/set-status.test.js scripts/close-task.test.js`, then `npm test` |
| 02 | [Probe the hooks of five hosts](02-host-probe.md) | mixed | planned | `host-probe.md` has a real capture or a stated gap for every host and question |
| 03 | [Run gate core and Claude Code](03-gate-core-claude.md) | agent | planned | `node --test scripts/run-gate.test.js src/cli.test.js`, then `npm test`; live replay of the 063 failure |
| 04 | [Adapters: Cursor, OpenCode, OMP, Codex](04-other-hosts.md) | mixed | planned | adapter tests, then `npm test`; one live blocked stop per supported host |
| 05 | [Guide, end-to-end check, version](05-guide-e2e-version.md) | mixed | planned | end-to-end scenarios; version agreed with the user |

Order: 01 → 02 → 03 → 04 → 05.

## Decisions
- Q1: The stop hook covers all five hosts in the first version: Claude Code, Cursor, OpenCode, OMP, Codex. (user chose "all 5 hosts"; host capabilities are confirmed by a probe before the adapters are written)
- Q2: The status script checks the allowed transition and the log entries for the step (phases, Consultant verdicts, Reviewer report), and runs the project's test command from config itself; a red test refuses the change. Applies to file, Jira and ADO status. Needs a new config key for the test command. (user chose "log + tests by script")
- Q3: Before the expected status, a guarded run may end only after a script registered the reason: `BLOCKED` with evidence of the attempt, or a question `Q<n>` the mode allows (`autonomous`: none). Waiting for background work and a user interrupt are always allowed. (user chose "stop through a script")
- Q4: With no test command configured the status script refuses (`BLOCKED: no test command …`). `/<prefix>setit-se` asks for it and proposes a detected one; a project without tests sets an explicit `false`. (user chose "refuse until set")
- Q5: The version level is not decided in the plan. The user agrees it after the work is done, in the last stage. (user's words: the version will be agreed once the task is done)
- Q6: Five stages, in the order above. (user chose "5 stages")
- Q7: During a task nobody asks the user about a version bump. Only the Reviewer bumps, after acceptance, and picks the level itself, minor and major included; the report names the level and the reason. The rule sits in the `AGENTS.md` that seh installs and wins over project rules; the status script refuses `implemented` when a version changed, in the version files of the common tech stacks and per app in a monorepo; the gate refuses a version question in every mode. Consuming projects need no manual change. (added after approval at the user's request: bump questions keep interrupting `runit`, and seh should work without ad-hoc edits in projects)
- Q8: Specs, prompts and their decisions hold no bump, level or target version. The Architect states incompatible changes as facts; the Reviewer sets the version at acceptance. Bump lines in older specs are ignored. (user: specs are implemented in any order, so a planned version goes out of date)
- Q9: After acceptance one script, `close-task`, records the change and archives the task's files; `done` is refused until it ran. The session that runs the pipeline must not narrow the Reviewer's job or close the task for it. (user asked for it after the 064 run)

## Assumptions
Design choices made while writing the specs, not asked one by one. Approving the plan approves them.
- A1: The host arms the guard from the raw prompt and hands the agent a run id. Scripts take `--run <id>`, so parallel sessions in one checkout do not mix.
- A2: Status changes leave a receipt. The stop hook trusts the receipt, not the status text, so a hand-edited `status:` line does not end a run.
- A3: After 3 blocks in a row with no new receipt or registration the hook lets the run end, records `gave-up` and warns the user. It never reports success.
- A4: An error inside the hook lets the session end with a visible warning. A broken hook must not trap the user.
- A5: Guarded skills: `runit`, `doit`, `checkit`. `shipit` and other skills are not guarded in this version.
- A6: A host that cannot arm or block gets no stop hook, and the docs say so. Nothing is simulated in prompt text.

## Limits
- The script proves that tests ran and that log entries exist. It cannot prove that a Consultant verdict or a Reviewer row in the log was written by that agent or that a review was good.
- The gate refuses a question declared as `version`. It cannot recognise a version question declared as another kind.
- The version check knows a fixed list of version files. A version kept in source code or derived from git tags is covered by the text rule only.
- `record-change` writes one `CHANGELOG.md` per seh project. Separate changelogs per app in a monorepo are out of scope.
- The guard does not choose the model. The Implementer still runs inline on the session's model.

## Evidence
- The 063 run worked on seh 3.4.0, which already had the *No stop between phases* rule (`agents/implementer.md:220`). It read only `SKILL.md`, not `orchestration.md` or `implementer.md`, ran no seh script, launched no Consultant or Reviewer, bumped the version against `agents/implementer.md:183`, and ended its turn with status `todo`.
- The 064 run (same day, `critical` mode, git off) launched the Reviewer for a report only. The Reviewer accepted and wrote no log row and no status. The main session set `implemented` after the review, skipped `in review`, stopped on a bump question, and after the user's complaint wrote the Reviewer row and `done` itself without reading `reviewer.md`, so the files were not archived until the user asked.
- So the guard must be armed by the host, from the user's prompt. A guard armed by an agent or by a seh script would not have been active in that run.
- Claude Code docs (read 2026-12-16): `UserPromptSubmit` gets the raw typed line, for example `/_runit …`. `Stop` can return `decision: "block"` with a `reason`; its input has `session_id`, `stop_hook_active`, `last_assistant_message` and `background_tasks`. After 8 consecutive blocks the host ends the turn; a tool call resets that count.
- Codex docs (read 2026-12-16, through a summary): `Stop` and `UserPromptSubmit` exist. Not stated: whether `prompt` is the raw `$<prefix>runit` text, and any cap on blocks.
- Cursor, OpenCode, OMP: not confirmed.

## Reversed decisions
- `docs/archive/reviewer-bumps-version/README.md` (3.4.0): the Reviewer asked the user for a minor or major level. It now decides and reports (Q7).
- `docs/archive/implementer-bump-owner/README.md` Q1 ("not a product error"): the cause is the project's own rules, but seh has to settle the conflict, because they stop a seh run (Q7).
- `docs/archive/implementer-close-out/README.md` Q3 ("No gate script"): the 063 run skipped the checklist that decision relied on.
- PRD **Deferred**, "Status or log helpers for the files tracker in `.seh/scripts/`": the status part enters scope at the user's request. Log helpers stay deferred.
