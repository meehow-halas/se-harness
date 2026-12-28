# Brief 01

You work in the `se-harness` repo (repository root = working directory). Read `CLAUDE.md` first; `docs/prd.md` wins over every other doc. Implement the spec below and nothing else.

Constraints: Edit only `docs/prd.md`. Write plain, short English; keep the heading names other files refer to, or list the ones you changed in the report. Do not implement anything. No commits, pushes or PRs. Do not touch `.env` files. No new dependencies or external actions without consent. Other sessions may have uncommitted work in this checkout: do not revert or stage what is not yours. Files are in English.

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

## Spec (copied from `docs/spec-gates/01-prd.md`)

## 01 PRD: gates

Goal: `docs/prd.md` defines gates, their life in a task, and what replaces `agents.testCommand`, before any code changes.

Scope in: `docs/prd.md` only. Scope out: scripts, agents, skills, guide, changelog, README.

Decisions: Q1–Q10; assumptions A1–A9.

### Detailed plan

1. **New section "Gates"** next to **Task status and close**, the single place for the rules; other sections refer to it.

   Spec section, after **Acceptance criteria**:

   ```markdown
   ## Gates

   - G1 command: the tests of the Active Events tile pass
   - G2 source: tile layout, https://www.figma.com/design/…?node-id=536-7707
   - G3 human: legal accepts the consent text
   ```

   Ids are stable and not reused. `- none — <reason>` is allowed.

   | Kind | Met when | Recorded by |
   |------|----------|-------------|
   | `command` | the task's command exits 0 within the limit, on the current state of the code | `gate run` |
   | `source` | the Implementer read every linked item before coding and recorded what it took from it | `gate read` |
   | `human` | a person accepted it, in their own words | `gate accept` |

   Examples from more than one field: a test filter, a docs build, an API contract, a style guide, a legal text.
2. **Script contract** `.seh/scripts/gate <subcommand> <task> …`, with the usual `OK` / `UNCHANGED` / `BLOCKED:` output:

   | Call | Effect |
   |------|--------|
   | `list <task>` | gates of the spec and standing gates, each with its state: `open`, `met`, `stale`, `red`, `timed-out`, `waived`, `unmet` |
   | `run <task> <G> --command "<cmd>"` | runs it in the task's checkout with limit, lock and lower priority; `UNCHANGED` without a run when the same command is already met on this state of the code |
   | `read <task> <G> --source <link or path> --took "<values>"` | records one item of a source |
   | `accept <task> <G> --words "<verbatim>"` | records the acceptance of a `human` gate |
   | `waive <task> <G> --words "<verbatim>"` | records that a person gave the gate up |
   | `unmet <task> <G> --reason "<text>"` | records a gate that could not be met and nobody waived |

3. **`set-status`.** `implemented` needs every `command` and `source` gate `met`, `waived` or `unmet`; `done` also needs every `human` gate settled. A `red` or `stale` command, or an open gate, is `BLOCKED:` naming the gate and the call to run. `set-status` itself runs no command, except the base run of `--pre-existing`. The **Tests** paragraph and the table column "tests pass" are replaced.
4. **Unmet gates.** Who may waive, by mode: `interactive` and `critical` ask one `Q<n>`; `autonomous` asks nothing and records `unmet`. A task with an `unmet` gate: the PR body names it, `merge-pr` refuses it, `/<prefix>shipit` counts it as not finished. With PRs disabled the task stays `in review` (A6).
5. **Feasibility.** Before phase 1 the Implementer checks that each gate can be checked (tool present, source readable, a person available in this mode). A gate that cannot: the rule of point 4, before any code.
6. **Implementer.** Phase checks per Q4. **Red checks** and **Close-out** refer to gates; `environment` cannot close a gate. Looping a suite to chase an unstable test is forbidden: run that test alone, or record an open item.
7. **Reviewer.** Runs no project tests, typecheck or lint of its own. It judges whether each command covers the acceptance criteria (too narrow or beside the point is ❌) and whether `gate read` covers every link of a `source` gate. It runs a gate again only when it is `stale`, also after resolving merge conflicts.
8. **Design sources.** Q9 and Q10. A design link in the request or an attached design becomes a `source` gate by default. An agent that has no tool to read the source says so and writes no values for what the source covers. The PRD line "Figma or images are only a text link" is replaced.
9. **Config.** `agents.testCommand` is removed from every section. New `agents.gates`: `timeLimit` (seconds, team or local) and `always` (list of standing gates `{ kind, text, command?, when? }`, `when`: `ui` or `bug`; team only; shared and project lists are added, shared first). A missing key means 180 and no standing gate.
10. **Setup.** Q11. The test command question is removed.
11. **Decisions list:** one new decision that replaces the test part of the status script decision and names the rejected options: a faster static command (`affected` was still too slow), full tests only at night, visual comparison by default, no gate at all.

### Acceptance criteria

- [x] The gate rules are in one section; other sections refer to it without repeating them.
- [x] `grep -n "testCommand" docs/prd.md` finds only the migration and the decision that removes it.
- [x] No sentence tells an agent to run the project's whole test suite during a task.
- [x] Every `BLOCKED:` case of `gate`, `set-status` and `merge-pr` is named.
- [x] Limits and unmet-gate rules are the same in all three modes, apart from who is asked.
- [x] The PRD states that screenshots and visual comparison happen only when the spec asks for them.
- [x] User consent: the user accepts the PRD diff. (accepted 2026-12-28)

Evidence: independent check 2026-12-28 of `docs/prd.md` (sections **Gates**, **Task status and close**, **Reviewer**); the two gaps and the contradictions it found were fixed afterwards and checked by grep, not by a second independent run.

Verification: the greps above and `grep -niE "figma|screenshot|test suite|project.s test" docs/prd.md`, each hit agrees with the new section; then the user reads the diff.

Files: `docs/prd.md`. No version bump (documentation only).

Depends on: nothing.

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row 01 in `docs/spec-gates/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
