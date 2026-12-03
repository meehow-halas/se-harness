# Brief: 03-skills

You execute one stage of the plan `docs/orchestration-contract/` in the repo se-harness (`seh`, npm `se-harness`). Read `CLAUDE.md`/`AGENTS.md` at repo root first; it wins over this brief.

Context:
- seh ships skills, five product agents (Architect, Designer, Implementer, Consultant, Reviewer) and references. The session running a work skill is the orchestrator; there is no orchestrator agent and none may be added (`docs/prd.md`, decision 10).
- `docs/prd.md` is normative. Plan decisions: `docs/orchestration-contract/README.md` (Decisions, Findings).
- Shipped dirs (`agents/ packs/ skills/ brainstorm/ references/ scripts/ src/`) need a version bump + CHANGELOG in the same change set; that is stage 04 only.

Constraints:
- Change only the files in the spec's Scope In.
- No commits, pushes, PRs. No `.env`. No new dependencies.
- Do not edit `README.md`.
- Tests: assert observable behaviour (files, exit status), not source text.

Done = every acceptance criterion in the spec below holds, with the spec's verification run and its real output reported.

---

# 03 Skills use the contract

## Goal

The in-scope skills read the contract instead of repeating its rules, and every drift found in stage 01 is gone.

## Scope

In:
- `skills/{runit,doit,checkit,shipit,planit,designit}/SKILL.md`: full contract (Q2).
- `skills/{grillit,scopeit,learnthelesson}/SKILL.md`: the reply-language rule only (Q2).
- `references/AGENTS.md` if it repeats a moved rule.

Out:
- `skills/setit-se` (Q2). `agents/*.md`. Skill-specific rules listed in Findings.
- Behaviour beyond the approved wordings.

## Decisions

Q1, Q2, stage 01 approval.

## Detailed plan

1. In each skill, near the top (after the guard), one line: follow `.seh/references/orchestration.md` (sections named), the way skills already point to `.seh/references/session-fanout.md`.
2. Remove each paragraph whose rule is now in the contract. Keep skill-specific additions (e.g. which agents a skill launches, its own stops) and phrase them as additions to the contract rule, not a restatement.
3. Where a skill had a drifting copy, it now gets the contract behaviour; note each such change for the changelog (stage 04).
4. Skill frontmatter `description` unchanged unless it states a moved rule.

## Acceptance criteria

- [ ] Every in-scope skill named in Findings for a rule points to the contract and no longer holds its own copy of that rule (grep for the Findings phrases returns only `references/orchestration.md`, plus skill-specific lines listed in Findings).
- [ ] The three language-only skills point to the contract for R1 and hold no other contract rule changes.
- [ ] Skill-specific rules from Findings are still present in their skill.
- [ ] `skills/setit-se/SKILL.md` and `agents/` unchanged (`git diff --stat`).
- [ ] `npm test` passes.
- [ ] Fresh-context review: for each skill, following the skill + contract gives the approved behaviour for R1–R9 (no rule lost).

## Verification

- `npm test`
- `git diff --stat` scope check.
- Review agent reads each skill + contract, checks no rule from Findings is lost or doubled.

## Files

- `skills/*/SKILL.md` (nine listed), `references/AGENTS.md` (if needed)

## Depends on

02 `done`.
