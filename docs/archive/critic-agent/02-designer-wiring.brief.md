# Brief: stage 02 — Designer wiring, skills, PRD, CHANGELOG, version 3.1.0

Repo: /Users/michal.halas@stxnext.pl/projects/se-harness. Read `CLAUDE.md` first: versioning (this stage is the bump: `package.json` 3.0.1 → 3.1.0, approved; one CHANGELOG entry), tests, do not commit, do not touch `.env`, do not edit `README.md`. Stage 01 (`critic` agent, config, tests) is already `done`; read `agents/critic.md` before you write about it.

## Goal
The critic reviews a UX design or UI spec before it becomes `ready`; the Designer revises once; PRD, CHANGELOG and version reflect the new role.

## Context
- `agents/designer.md`: spec contract (about lines 150–200, UX section and `UX:` criteria), design-file contract (`status` draft/ready, around lines 170–190), modes.
- Designer is a subagent (`references/orchestration.md:19`) and cannot launch another agent. The launching skill launches critic, then the Designer again.
- `skills/designit/SKILL.md` (launch Designer once, around lines 47–55) and `skills/planit/SKILL.md` (launch Designer conditional, around lines 60–70).
- `docs/prd.md`: line ~220 ("the set is Architect, Designer, Implementer, Consultant, Reviewer"), roles table (~line 513), Designer section (~line 529).

## Spec
- Designer: after the `draft` write and read-back, the skill launches `critic` with `Design file:`, or `Spec key:` plus a quoted `Spec UX section:` (README Q5). On `VERDICT: revise` the Designer runs once more to revise on `must` and `should` items it accepts, records rejected items with reason as `D<n>`, then sets `ready` (design file). The critic must run in every mode: the first designit run leaves the file `draft` until the critique round ends (README G3). Unresolved `must` keeps the file `draft` and the report says why.
- `interactive`: show the critic report together with the draft.
- designit and planit launch critic only when `ui: true`.
- PRD: five → six agents; Critic row in roles table (model sonnet, read-only, UX review); Designer section mentions the critique step.
- CHANGELOG: `## [3.1.0]` under Added: critic role and Designer critique step. `package.json` version `3.1.0`.
- `references/orchestration.md`: critic in the launch payload list; runs as a subagent launched by the skill.

## Do not change
Consultant, Implementer, Reviewer behaviour; `README.md`; stage 01 files except to read them.

## Acceptance criteria
- [ ] `agents/designer.md` describes the critique step before `ready`, one revision round, unresolved-`must` outcome.
- [ ] designit and planit launch critic only for `ui: true`.
- [ ] `references/orchestration.md` lists critic in the launch payload.
- [ ] `docs/prd.md` has no "five agents" text left; Critic row present.
- [ ] Critic runs in every designit mode (README G3); interactive shows the critic report (G4).
- [ ] No "five roles" in `docs/prd.md`, `docs/guide/setup.md` (G5).
- [ ] `CHANGELOG.md` `3.1.0` entry under Added; `package.json` version `3.1.0`.

## Verification
`npm test` (quote real output). Report: which file launches critic and when, and how the Designer's second run is triggered.

## Status protocol
Status is the `Status` cell of row `02` in `docs/critic-agent/README.md`. Values: `planned`, `in progress`, `gaps`, `done`.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check.
- Your report: changed files, tests run with real output, each criterion met/not met with `path:line` evidence.
