# 04 Agents, skills, templates, guide

Goal: every agent and skill follows the PRD section **Gates**, and nothing tells an agent to run a whole suite or take screenshots on its own.

Scope in: `agents/*.md`, `skills/{planit,doit,runit,checkit,shipit,designit,testit}/SKILL.md` where they touch the subject, `references/{spec.feature,prompt.prompt,log.log,design.design,orchestration,AGENTS,AGENTS.project,AGENTS.workspace,BLOCKED}.md`, `docs/guide/`, `CHANGELOG.md`. Scope out: scripts, `setit`, the root `README.md`, `docs/prd.md` (a contradiction found there goes into the report).

Decisions: Q1, Q3–Q10; assumptions A2–A6, A9.

## Detailed plan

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

## Acceptance criteria

- [x] `grep -rnE "testCommand|project.s.{0,4} test" agents skills references docs/guide` finds only the migration in `setit`, or lines about writing a test.
- [x] The Implementer and the Reviewer each say in one place what they run, and the two do not overlap.
- [x] No agent file repeats the full gate rules of another; shared text is in `references/orchestration.md`.
- [x] Replaying GG-2186 on paper: the Figma link becomes a gate, the Designer's sizes come from the node, a missing Screen Recording permission changes nothing, and `implemented` is refused without a source record. The report quotes the line that causes each result.
- [x] Nothing in the texts assumes a language, a framework or a test tool, apart from marked examples.
- [x] Skill descriptions still name intent, with no word lists.

Verification: the greps, then `node --test src/cli.test.js` (install copies and renders the files).

Files: as in scope. Version already 5.0.0; extend the same changelog entry.

Depends on: 03 (`done`).
