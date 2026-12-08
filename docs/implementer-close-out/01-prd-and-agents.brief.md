# Brief: stage 01 — PRD and agents

Repo: /Users/michal.halas@stxnext.pl/projects/se-harness. Read `CLAUDE.md` first (tests, versioning, do not commit, do not touch `.env`, README only where this spec says). Do not edit files outside the scope below.

## Context
- Problem: across 11 `/_doit` runs in se-harness-desktop the Implementer left doable work as "not done" (impossibility claims without an attempt, skipped Consultant passes, stops between phases, spec requirements left without reason, should-fix waved off, false "no tsconfig"). Pushed by the user, almost everything was done in one turn and exposed more than 10 real bugs. Plan and decisions: `docs/implementer-close-out/README.md`.
- `docs/prd.md` is normative; agents and skills must match it. Agent and skill sources: `agents/`, `skills/`, `references/` (installed with a `{{prefix}}` placeholder; keep it).
- Do not bump the version or edit CHANGELOG in this stage.

## Spec (copy of `01-prd-and-agents.md`)

Goal: The PRD and the Implementer, Consultant and Reviewer agents define a mandatory close-out step before `implemented`, where every open item has an allowed category with evidence, and the Reviewer turns an open item without them into ❌.

## Scope
In:
- `docs/prd.md`: `### Implementer`, `### Consultant (quality loop)`, `### Reviewer`, `### Log (*.log.md)` (new `open:` item, per-phase Consultant verdict).
- `agents/implementer.md`, `agents/consultant.md`, `agents/reviewer.md`.

Out:
- Skills, `learnthelesson`, CHANGELOG, version (stage 02). Guide and README (stage 03).
- No new script, config key, role or status.
- Defects the analysis found in se-harness-desktop (`projectStore.test.ts`, duplicated shell error text, …): that repo's work.

## Decisions
Q1 (Reviewer is the challenger), Q2 (verification recipes are lessons), Q3 (checklist + Reviewer, no script), Q4 (should-fix applied by default). See `README.md`.

## Detailed plan

### Implementer: close-out step
New section, run before the Workflow step that sets `implemented`; mandatory in every mode and after every Reviewer fix round.
1. **Requirements and AC.** Walk every requirement and acceptance criterion of the spec. Each is `met` with evidence produced after the last change (test name, command with output, or measurement), or it is an open item.
2. **Consultant.** Every phase has a Consultant verdict in the log (see Log). Every `should-fix` is applied, or skipped with an allowed reason (Q4).
3. **Open items, closed list of categories:**
   - `decision Q<n>`: asked of the user (interactive / critical) and recorded; in `autonomous` the recorded decision.
   - `environment`: the attempt (command or steps with real output) and which verification lesson was read, or that none exists.
   - `deferred`: cites the spec line or the PRD **Deferred** entry that puts it out of scope.
   - `pre-existing`: a project check fails on code this task did not touch; evidence is the same check on the base with output. The existing PRD rule then applies (stop and tell the user). It is not repeated as "probably pre-existing" in later reports.
   Anything else is done before `implemented`. Not reasons: "v1 limit", "cosmetic", "cheap", "out of scope" without a citation, "in a later phase", "needs reading more files".
4. **Claims of impossibility or absence** ("cannot run", "not installed", "no tsconfig", "no access"): before writing one, read the verification lessons (`docs/lessons/`, group `general`), the project's scripts (`package.json` or equivalent) and `command -v <tool>`, then try at least one way. A tool that must be installed is a `decision` (ask), not `environment`.
5. **"Fixed" / "works"** only with evidence produced after the change. Otherwise the item is open (unverified) and goes through point 3.
6. **New verification method.** When the Implementer finds a way to verify that no lesson describes (for example starting the app with CDP, a live CLI run), its report offers `/<prefix>learnthelesson`. With `agents.lessons.enabled: false` it only records the method in the log.
7. **Log and report.** Each open item is one line of the consolidated entry: `open: <item> — <category>: <evidence>`. The report lists open items with the same categories. Handed-off work (CHANGELOG to the Reviewer) is not an open item: report it under "handed off".

### Implementer: no stop between phases
The run does not end or report between phases unless there is a `BLOCKED:` line or a `Q<n>` question. "I'd rather not do it in one go" or "needs reading more files" is not a stop.

### Implementer: should-fix (Q4)
Replace "you may apply or skip" (`agents/implementer.md:247`) with "apply by default". A skip needs one reason from the closed list: contradicts the spec; outside this phase's files; reopens an Architect decision. A skipped item gets one log line with that reason.

### Log: Consultant verdict per phase
Each Consultant pass leaves an item in the consolidated entry: `C<phase>: <verdict> (pass <p>)`, also for `continue` with no findings. PRD **Log** lists `open:` and this item next to `C<id>:`.

### Consultant
- A wrong result on valid input, even a rare one, is `must-fix` (correctness), not `should-fix`.
- No "acceptable for v1", "acceptable if noted" or equivalent without citing the spec or PRD Deferred.
- Project checks come from `package.json` (or equivalent) scripts; "no tsconfig" without reading the scripts is not a finding.

### Reviewer (challenger; Q1, Q3)
New ❌ cases (they start a fix round):
- An `open:` item with no allowed category or no evidence of the attempt. The Reviewer first probes the claim cheaply and read-only (`command -v`, project scripts, verification lessons, file existence); a disproved claim is ❌ with that evidence ("says X is impossible: `<command>` shows it is available").
- A requirement or AC that is neither `met` with evidence nor an open item in an allowed category, including an AC marked "unverified" with no attempt. A requirement is not accepted with status `done` under "Open items".
- A phase with no Consultant verdict in the log.
- A `should-fix` skipped without an allowed reason.
The Reviewer runs the project's test and typecheck scripts from `package.json` (or equivalent) in every round, not only "when an AC depends on it" (`agents/reviewer.md:197`); a failure on code nobody on this task touched stays a stop.
"Do not turn leftover `should-fix` into ❌" (`agents/reviewer.md:206`) becomes: a `should-fix` skipped without an allowed reason is ❌; one skipped with an allowed reason is not. The Reviewer description ("spec compliance only") adds "and the Implementer's close-out". Caps unchanged: 3 rounds; the same ❌ with no code change ends the loop.

## Acceptance criteria
- [ ] `agents/implementer.md` has the close-out step before `implemented`: 4 categories, the list of non-reasons, the claim rule (lessons, scripts, `command -v`, one attempt), "fixed only with evidence", and the `open:` item.
- [ ] `agents/implementer.md` forbids ending the run between phases without `BLOCKED:` or `Q<n>`.
- [ ] `agents/implementer.md`: `should-fix` applied by default, skip only with a reason from the closed list; "may apply or skip" no longer appears.
- [ ] `agents/implementer.md`: a Consultant verdict item per phase in the consolidated entry.
- [ ] `agents/consultant.md`: wrong result on valid input is `must-fix`; "acceptable for v1" banned without a citation; checks from project scripts.
- [ ] `agents/reviewer.md`: the 4 new ❌ cases, probing a claim before the verdict, project test and typecheck scripts every round, the changed should-fix rule.
- [ ] `docs/prd.md` Implementer, Consultant, Reviewer and Log describe the same behaviour as the agents. `grep -n "may apply or skip\|Do not turn leftover\|Not Consultant’s \`should-fix\` list\|when an AC depends on it" docs/prd.md agents/*.md`: every hit removed or consistent with the new rule.
- [ ] `npm test` passes. This stage adds no tests: prompt text has no behaviour to exercise, and CLAUDE.md rules out source-scan tests.

## Verification
- `npm test`; quote the result.
- An independent agent reads the changed agents and PRD and traces three cases from the analysis: (1) 037 C1.3, a correctness bug called "acceptable for v1"; (2) 035 "can't run Electron" with no attempt; (3) 029 phase 2 never sent to Consultant. Each must end as `must-fix` or ❌, with `path:line`.

## Files
`docs/prd.md`, `agents/implementer.md`, `agents/consultant.md`, `agents/reviewer.md`. Version and CHANGELOG: stage 02.

## Depends on
—

## Definition of done
Every acceptance criterion met, tests run, real output quoted.

## Status protocol
Status is the `Status` cell of row 01 in `docs/implementer-close-out/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
