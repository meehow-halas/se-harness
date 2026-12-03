# 02 Contract file and PRD

## Goal

Add `references/orchestration.md` with the approved wordings from stage 01 and make the PRD name it as the contract of the session that runs a work skill.

## Scope

In:
- New `references/orchestration.md`.
- `docs/prd.md`: package table `references/` row (`docs/prd.md:19`) and the place(s) where the PRD states the rules moved to the contract (from Findings), so the PRD and the contract say the same.
- `src/cli.test.js`: install test asserts `.seh/references/orchestration.md` is copied.

Out:
- Skills (stage 03). `CHANGELOG.md`, `package.json`, guide (stage 04).
- A new agent or role, a new skill, a new config key (PRD decision 10; Q1).
- `README.md`.

## Decisions

Q1, Q2, Q4, plus the approval decision from stage 01.

## Detailed plan

1. `references/orchestration.md`, English, same style as `references/session-fanout.md`:
   - Opening: who follows it (the session running a work skill; not agents, not fan-out-child-specific beyond what Findings say), and that the skill text wins only where the skill states a skill-specific rule.
   - One section per approved rule (R1… from Findings), the approved wording, `/{{prefix}}<name>` for skill names, as `session-fanout.md` does (install renders the token).
   - No duplication of agent procedures; point to the live agent file rule.
2. PRD: references row lists the orchestration contract; where a moved rule is stated, the PRD keeps the norm and names `references/orchestration.md` as where skills read it. Do not reword unrelated text.
3. Test: in `src/cli.test.js` extend the install test that checks `session-fanout.md` (`src/cli.test.js:260`) or add one: after `seh install`, `.seh/references/orchestration.md` exists and equals the source.

## Acceptance criteria

- [ ] `references/orchestration.md` exists and holds every approved rule from Findings, nothing else.
- [ ] Each rule in the contract matches the approved wording (diff against Findings).
- [ ] PRD references row names the contract; no PRD statement contradicts the contract.
- [ ] Install test fails if `orchestration.md` is not copied (check by temporarily renaming the source, then restoring).
- [ ] `node --test src/cli.test.js` passes.

## Verification

- `node --test src/cli.test.js`
- `npm test`
- PRD diff review.

## Files

- `references/orchestration.md` (new), `docs/prd.md`, `src/cli.test.js`

## Depends on

01 `done`.
