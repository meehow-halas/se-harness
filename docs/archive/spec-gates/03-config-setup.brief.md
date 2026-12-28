# Brief 03

You work in the `se-harness` repo (repository root = working directory). Read `CLAUDE.md` first; `docs/prd.md` wins over every other doc. Implement the spec below and nothing else.

Constraints: Edit only the files named in the scope. Run only the touched test files, never the full `npm test`. No commits, pushes or PRs. Do not touch `.env` files. No new dependencies or external actions without consent. Other sessions may have uncommitted work in this checkout: do not revert or stage what is not yours. Files are in English.

Definition of done: every acceptance criterion is met with evidence, except those that need user consent or the user's confirmation.

## Plan context

### Decisions
- Q1: Gates live in the spec. The Architect proposes them, the user approves them with the spec. Three kinds: `command`, `source`, `human`. (a static project command does not know what the task is about)
- Q2: `agents.testCommand` is removed. The task names the command. A project may add standing gates in the config; the default is none. Full test suites run in CI or when the user asks in the conversation.
- Q3: Rules and time limits are the same in `interactive`, `critical` and `autonomous`. The mode says what an agent asks, not how long the user can wait. (the user works live in every mode)
- Q4: In a phase the agent runs only the narrowest check of what it just changed, and nothing when the tool cannot narrow it. It never runs the whole suite. An unstable test is repeated alone, never by looping the suite.
- Q5: One run of a command gate per state of the code. The Reviewer and `done` use the stored result until the code changes.
- Q6: A command gate has a hard time limit, after which seh kills its processes. One gate command runs at a time on a machine, with a lower CPU priority.
- Q7: Only a person can waive a gate. Without one the task ends with an open PR that names the unmet gate, and it is never auto-merged.
- Q8: Whether a gate can be checked is settled before coding, not at the end. `environment` does not close a gate.
- Q9: A design source (for example Figma) wins over the text of the spec, unless the log holds a decision of the user. The spec links exact nodes. The Designer does not invent a value the source holds. The Implementer reads the node before coding that view and logs what it read.
- Q10: No screenshots, no launching the app and no visual comparison unless the spec asks for them. Their absence is neither an open item nor a ⚠️. (costly, and not needed when the source is read)
- Q11: Setup migration: `false` is removed without a question; a command gets one question: make it a standing gate, or remove it (recommended).
- Q12: Version 5.0.0, approved by the user on 2026-12-28.
- Q13: No manual test stage. The user tries 5.0.0 later; what fails then is handled as separate bugs, not in this plan.

### Assumptions
Design choices not asked one by one, shown to the user with the plan.
- A1: The time limit is 180 s by default, key `agents.gates.timeLimit`; the user may change it in the local config, because it depends on the machine.
- A2: The Architect writes at most three gates, standing ones included. More needs a reason in the spec.
- A3: A spec without a `### Gates` section (written before 5.0.0) counts as one `command` gate for the change. `- none — <reason>` is a valid section; the Reviewer judges the reason.
- A4: The Architect says what a command gate proves. The Implementer picks the command, because it writes the test. The command includes typecheck or lint of the changed scope when the project has them and they fit the limit.
- A5: A command over the limit is not red, it is unmet: the Implementer narrows it once, then Q7 applies. A red command stays a red check as today, `--pre-existing` included; the base run uses the task's command and the same limit.
- A6: With PRs disabled (as in `ifm` and `se-harness-desktop`) there is no open PR to end on, so a task with an unmet gate stays `in review` and the report names the gate.
- A7: The state of the code is a hash of the project's files without seh files, the changelog and the version value itself, so the Reviewer's bump does not trigger a new run. Tasks that share one checkout see each other's edits; their narrow commands may run again.
- A8: The lock and nothing else is kept in the system temp directory, because it must cover all projects of a machine. It is not a file in the user's home.
- A9: Processes that leave the process group (Docker containers, the Nx daemon) are not killed by the limit. The guide says so.
- A10: `origin` has no `v4.0.0` tag (checked 2026-12-28), so by the versioning rules the `4.0.0` changelog entry is renamed to `5.0.0` and extended. If 4.0.0 is tagged first, 5.0.0 gets its own entry.

### Limits
- A regression outside the task is found by CI or by a full run on request, not by the gate. In `se-harness-desktop` CI runs on PRs to `main` only; adding it for `dev` belongs to that project.
- A script proves that a command ran and that a source record exists. It cannot prove that the source was read carefully.
- Reading the source does not catch everything a picture would, for example elements that overlap with unusual data. The user sees that at acceptance.

## Spec (copied from `docs/spec-gates/03-config-setup.md`)

## 03 Config and setup

Goal: `agents.testCommand` is gone, `agents.gates` merges correctly, and setup migrates existing projects.

Scope in: `scripts/config.cjs`, `scripts/config.test.js`, `test/config-cases.json`, `references/harness.config.json`, `references/harness.config.md`, `skills/setit/SKILL.md`, `skills/moveit/SKILL.md` if it names the key, `CHANGELOG.md`. Scope out: other skills and agents (stage 04).

Decisions: Q2, Q11; assumption A1.

### Detailed plan

1. **Layers.** `agents.gates.always`: team only, shared and project lists added, shared first, like `agents.roles.*.checklist`. `agents.gates.timeLimit`: normal override, also from the local config. A local `always` is refused, because one user could weaken or change the team's gates.
2. **Validation.** `timeLimit` is a positive number; an `always` entry has a known `kind`, a `text`, a `command` when the kind is `command`, and a known or absent `when`. Otherwise `BLOCKED:` naming the key.
3. **Old key.** A config that still has `agents.testCommand` does not break the scripts before setup has run; the key is ignored.
4. **`setit`.** Remove the test command question and its rows. Migration on a later run, per project in a workspace: `false`, empty or missing → remove silently; a command → one question with the recommendation to remove it, the other option writes it as a standing `command` gate. Say in the question that a standing gate runs in every task and is stopped at the time limit. New parameter rows for `agents.gates`.
5. **References.** The template config has no `testCommand` and an empty `agents.gates.always`; `harness.config.md` describes both keys and the layer table.
6. **Changelog:** `File format:` line for the removed and the new keys and for the merging.

### Acceptance criteria

- [ ] `test/config-cases.json` has cases for `always` (shared plus project, order) and for `timeLimit` in every layer; the tests run them.
- [ ] A local `agents.gates.always` is refused; a local `timeLimit` wins.
- [ ] Each invalid shape of point 2 is `BLOCKED:` and names the key.
- [ ] An old config with `testCommand` still loads.
- [ ] `grep -rn "testCommand" skills references` finds only the migration in `setit`.
- [ ] The migration covers a single project, a workspace and a separate seh repo.

Verification: `node --test scripts/config.test.js` and `node --test src/cli.test.js`.

Files: as in scope. Version already 5.0.0 from stage 02; extend the same changelog entry.

Depends on: 02 (`done`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row 03 in `docs/spec-gates/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
