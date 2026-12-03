# Brief: 04-agents-spec

You execute one stage of the plan `docs/docs-as-code/` in the repo se-harness (`seh`, npm `se-harness`). Read `CLAUDE.md`/`AGENTS.md` at repo root first; it wins over this brief.

Context:
- seh ships skills, five product agents (Architect, Designer, Implementer, Consultant, Reviewer), rule packs and references. This plan makes docs-as-code (MkDocs, Docusaurus) a supported project kind: new packs with detection and docs-aware agent wording; no new agent, skill, CLI command or config key.
- `docs/prd.md` is normative. Plan decisions: `docs/docs-as-code/README.md` (Findings, Decisions).
- Shipped dirs (`agents/ packs/ skills/ brainstorm/ references/ scripts/ src/`) need a version bump + CHANGELOG in the same change set; that is stage 05 only.

Constraints:
- Change only the files in the spec's Scope In.
- No commits, pushes, PRs. No `.env`. No new dependencies.
- Do not edit `README.md`.
- Tests: assert observable behaviour (files, exit status), not source text.

Done = every acceptance criterion in the spec below holds, with the spec's verification run and its real output reported.

---

# 04 Agents and spec template wording

## Goal

Agents handle a docs task as well as a code task: docs phases, docs `must-fix`, a named source of truth, and the no-check rule, without changing what they do on code tasks.

## Scope

In:
- `agents/implementer.md`, `agents/consultant.md`, `agents/architect.md`.
- `references/spec.feature.md` (comments only).

Out:
- `agents/reviewer.md` (spec compliance is already generic), `agents/designer.md` (Q5).
- New spec `type` (Q2), new agent, new skill, new config key.

## Decisions

Q2, Q3, Q5 (README).

## Detailed plan

1. Implementer:
   - Phases (`agents/implementer.md:175`): add a docs example next to "model + tests, then API": "structure and nav, then content, then examples and links".
   - Checks (`agents/implementer.md:169`): "project's test/lint/typecheck" also covers docs build / prose lint / link check when the project has them. When the project has no check command at all, write "no project checks" in the log and continue; this is not a stop (Q3). The stop rule for failing checks (`agents/implementer.md:56`) is unchanged.
   - "Write tests alongside" (`agents/implementer.md:171`): add "when the task changes code".
2. Consultant `must-fix` (`agents/consultant.md:59`): add docs equivalents in the same sentence style: a docs build or link check broken by this phase, a statement that contradicts the named source of truth, a code sample or command that does not match the code, an objective docs pack rule (e.g. image without alt text). Prose style stays `should-fix`.
3. Architect spec rules (`agents/architect.md:172`): for a docs task, Requirements name the audience, the document type, and the source of truth (code paths, OpenAPI file, CLI help) the content must match; `type` is `feature` or `bug` (Q2). Read-only on application code stays.
4. `references/spec.feature.md`: one comment line near `type:` saying a docs task is `feature` (new/changed content) or `bug` (wrong/broken content). No new field.
5. Keep agent bodies free of runtime config values (PRD rule, `docs/prd.md:646`).
6. Fresh-context review: read each changed agent as if on a code task; nothing in it changes for code. Then as if on a docs task; every docs rule above is reachable.

## Acceptance criteria

- [ ] Implementer has the docs phase example, the docs checks clause and the no-check rule; stop rule unchanged.
- [ ] Consultant `must-fix` lists the docs equivalents; `should-fix` / `notes` unchanged.
- [ ] Architect requires audience, document type and source of truth for docs tasks; `type` stays `feature | bug`.
- [ ] Spec template has the comment, no new field.
- [ ] No runtime config value baked into agent text.
- [ ] `npm test` passes.

## Verification

- `npm test`
- Fresh-context review (code task and docs task readings) reported.

## Files

- `agents/implementer.md`, `agents/consultant.md`, `agents/architect.md`, `references/spec.feature.md`

## Depends on

01 `done`. Independent of 02 and 03.
