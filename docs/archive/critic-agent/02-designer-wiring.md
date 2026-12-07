# 02 Designer wiring, skills, PRD, CHANGELOG, version 3.1.0
Goal: The critic runs before a UX design or UI spec becomes `ready`; the Designer revises once; the PRD, CHANGELOG and version reflect the new role.

## Scope
In: `agents/designer.md` (critique step before `ready`); `skills/designit/SKILL.md` and `skills/planit/SKILL.md` (launch critic, then Designer once more when needed); `references/orchestration.md` (critic in the launch list, run as a subagent launched by the skill); `docs/prd.md` (six agents, Critic row, Designer section); `CHANGELOG.md` (3.1.0 Added entry); `package.json` version 3.1.0.
Out: `README.md` (do not touch), `docs/guide/` (only where it states the agent count; check and note), critic definition (stage 01).

## Decisions
- Q3: trigger only for `ui: true` (designit: the design file; planit: the spec after the Designer).
- Q4: version 3.1.0 (minor), approved.

## Spec
- Designer: after the `draft` write and read-back, the skill launches `critic` with `Design file:`, or `Spec key:` plus a quoted `Spec UX section:` (README Q5). On `VERDICT: revise` the Designer runs once more to revise on `must` and `should` items it accepts, records rejected items with reason as `D<n>`, then sets `ready` (design file). The critic must run in every mode: the first designit run leaves the file `draft` until the critique round ends (README G3). If a `must` item is not resolved, the file stays `draft` and the report says why.
- `interactive` mode: show the critic's report to the user with the draft, as the draft is shown now.
- planit and designit: launch the critic only when the design or spec has `ui: true`; otherwise no change.
- PRD: "five agents" becomes six; roles table gets Critic (model sonnet, read-only, UX review, no edits); Designer section mentions the critique step.
- CHANGELOG: `## [3.1.0]` (Keep a Changelog: Added): critic role, Designer critique step.

## Acceptance criteria
- [ ] `agents/designer.md` describes the critique step before `ready`, one revision round, and the unresolved-`must` outcome.
- [ ] `skills/designit/SKILL.md` and `skills/planit/SKILL.md` launch critic only for `ui: true`.
- [ ] `references/orchestration.md` lists critic in the launch payload and says it runs as a subagent launched by the skill.
- [ ] `docs/prd.md`: no remaining "five agents" text; Critic row in the roles table.
- [ ] `CHANGELOG.md` has a `3.1.0` entry under Added; `package.json` version is `3.1.0`.
- [ ] Critic runs in `interactive`, `critical` and `autonomous` designit runs (README G3); interactive shows the critic report with the draft (G4).
- [ ] No "five roles" left in `docs/prd.md` or `docs/guide/setup.md` (G5).
- [ ] `npm test` output quoted in the report.

## Verification
`npm test` (quote real output). Trace in the report: which file launches the critic and when, and how the Designer's second run is triggered.

## Files
`agents/designer.md`, `skills/designit/SKILL.md`, `skills/planit/SKILL.md`, `references/orchestration.md`, `docs/prd.md`, `CHANGELOG.md`, `package.json`, optionally `docs/guide/*.md` (agent count only).

Depends on: 01 (`done`).
