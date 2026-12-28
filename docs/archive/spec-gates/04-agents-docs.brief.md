# Brief 04

You work in the `se-harness` repo (repository root = working directory). Read `CLAUDE.md` first; `docs/prd.md` wins over every other doc. Implement the spec below and nothing else.

Constraints: Edit only the files named in the scope. The PRD section **Gates** is the source; do not add a rule it does not have. Run only the test named in the spec, never the full `npm test`. No commits, pushes or PRs. Do not touch `.env` files. No new dependencies or external actions without consent. Other sessions may have uncommitted work in this checkout: do not revert or stage what is not yours. Files are in English.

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

## Spec (copied from `docs/spec-gates/04-agents-docs.md`)

## 04 Agents, skills, templates, guide

Goal: every agent and skill follows the PRD section **Gates**, and nothing tells an agent to run a whole suite or take screenshots on its own.

Scope in: `agents/*.md`, `skills/{planit,doit,runit,checkit,shipit,designit,testit}/SKILL.md` where they touch the subject, `references/{spec.feature,prompt.prompt,log.log,design.design,orchestration,AGENTS,AGENTS.project,AGENTS.workspace,BLOCKED}.md`, `docs/guide/`, `CHANGELOG.md`. Scope out: scripts, `setit`, the root `README.md`, `docs/prd.md` (a contradiction found there goes into the report).

Decisions: Q1, Q3–Q10; assumptions A2–A6, A9.

### Detailed plan

1. **Architect:** writes `## Gates` (at most three), shows them with the spec for approval, turns a design link into a `source` gate with exact node links, and never leaves a "match X" requirement without a gate. A `Design:` file keeps its source links.
2. **Designer:** where a source exists, refers to its node and adds only what it lacks (states, accessibility, behaviour with unusual data). No value that the source holds is written from memory; with no tool to read it, the Designer says so and leaves the value to the source.
3. **Implementer:** feasibility check before phase 1; reads each source right before coding that view and records it with `gate read`; phase checks per Q4; `gate run` once at close-out; no app launch or screenshot unless the spec asks. Its workflow step "run the project's checks for the code you touched" and the *Rules, tests, files* paragraph change accordingly.
4. **Consultant:** a missing broad test run is not a finding.
5. **Reviewer:** no test, typecheck or lint runs of its own; judges coverage; checks source records; runs only `stale` gates, the reproducing test of a bug included; checks that every gate is settled before `close-task`; lists `human` gates in the acceptance question, so one answer can settle them; names `unmet` gates in the PR body. A missing screenshot is not a ⚠️.
6. **Critic:** unchanged. It sees only the UX section, and the user approves the gates with the spec.
7. **Orchestration and skills:** reports of `doit`, `runit` and `shipit` list each gate with its state; only the user's own words count for `accept` and `waive` (X2).
8. **Templates:** the `## Gates` section with a one-line comment per kind; the prompt template points to it.
9. **Guide:** `workflow.md` explains gates with one software and one non-software example, the limit and what it does not kill (A9); `run-gate.md` and `examples.md` lose the test command.
10. **Changelog:** Added, Changed and Removed lines for users.

### Acceptance criteria

- [ ] `grep -rnE "testCommand|project.s.{0,4} test" agents skills references docs/guide` finds only the migration in `setit`, or lines about writing a test.
- [ ] The Implementer and the Reviewer each say in one place what they run, and the two do not overlap.
- [ ] No agent file repeats the full gate rules of another; shared text is in `references/orchestration.md`.
- [ ] Replaying GG-2186 on paper: the Figma link becomes a gate, the Designer's sizes come from the node, a missing Screen Recording permission changes nothing, and `implemented` is refused without a source record. The report quotes the line that causes each result.
- [ ] Nothing in the texts assumes a language, a framework or a test tool, apart from marked examples.
- [ ] Skill descriptions still name intent, with no word lists.

Verification: the greps, then `node --test src/cli.test.js` (install copies and renders the files).

Files: as in scope. Version already 5.0.0; extend the same changelog entry.

Depends on: 03 (`done`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row 04 in `docs/spec-gates/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
