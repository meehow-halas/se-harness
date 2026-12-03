# Brief: 01-audit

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

# 01 Audit

## Goal

Find every orchestration rule the main session follows in the in-scope skills, where each one lives, and where the copies differ. For each rule, propose the one wording the contract will hold. The user approves the wordings and the version level before stage 02.

## Scope

In:
- Read only: `skills/{runit,doit,checkit,shipit,planit,designit,grillit,scopeit,learnthelesson}/SKILL.md`, `references/session-fanout.md`, `references/AGENTS.md`, `docs/prd.md` (the sections on skills, modes, language, fan-out).
- Write: section `## Findings` in this plan's `README.md` (the audit result).

Out:
- Any change to `skills/`, `references/`, `agents/`, `docs/prd.md`.
- `skills/setit-se` (Q2).
- Rules inside agent files (`agents/*.md`); only rules the session running the skill follows.

## Decisions

Q1 (unify drifts in this plan), Q2 (skill scope), Q4 (four stages).

## Detailed plan

1. Rule categories to look for (at least):
   - R1 reply language (`Reply in the language of the user's latest message…`, `Conversation language:`).
   - R2 mode resolution and passing `Mode:` to every agent (`interactive` / `critical` / `autonomous`, intent words).
   - R3 launch payload: which lines go to which agent (`Mode:`, `Conversation language:`, `Worktree:`, `Target branch:`, `User approval:`, `Design:`, task key).
   - R4 follow the live agent file for this host (`<agentsDir>/<role>.md` from `hosts.json`), do not duplicate its procedure; inline vs subagent (Implementer inline, Consultant/Designer/… subagent).
   - R5 stop on `BLOCKED:` / `Q<n>` from an agent: stop and report, do not continue the pipeline, do not answer for the user.
   - R6 after an agent finishes: read status / artifacts from their store before reporting (not from the agent's report alone).
   - R7 explicit user request (`--user-request "<the user's words>"`, verbatim, never for seh's own steps).
   - R8 guard (config missing, `.seh/VERSION` ≠ `seh.generatedFrom`).
   - R9 fan-out child line (`Fan-out child: yes`) handling.
   - Any other rule found in two or more skills.
2. For each rule: table row `| R | Rule | Skills (path:line) | Same / Differs | Difference | Proposed wording | Behaviour change? |`.
3. A difference counts only when it changes what the session does. Different wording with the same effect is `Same`, noted as wording-only.
4. Mark rules that are skill-specific (must stay in the skill) separately: they do not go to the contract.
5. Version level: patch if every proposed wording keeps the behaviour of at least one existing skill copy and adds no new rule or config key; otherwise minor, listed as such.

## Acceptance criteria

- [ ] `README.md` has `## Findings` with one row per rule R1–R9 plus any extra rule found in two or more skills.
- [ ] Every row lists all in-scope skills that hold the rule, with `path:line`.
- [ ] Every `Differs` row names the concrete behaviour difference and one proposed wording.
- [ ] Skill-specific rules are listed apart, with the reason they stay in the skill.
- [ ] A proposed version level (patch / minor) with the reason.
- [ ] No file outside `docs/orchestration-contract/README.md` changed (`git status`).
- [ ] User approval of the proposed wordings and the version level (recorded as a decision in README).

## Verification

- `git status --porcelain` shows only `docs/orchestration-contract/`.
- Spot-check 3 `path:line` references against the files.
- User confirms the findings and the level.

## Files

- `docs/orchestration-contract/README.md` (Findings)

## Depends on

Nothing (`Planning: complete`).
