# Brief: 01-prd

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

# 01 PRD

## Goal

Make docs-as-code a supported project kind in `docs/prd.md` (the only normative doc) before any shipped file changes: product line, packs, detection, project checks for docs, behaviour without checks.

## Scope

In:
- `docs/prd.md` only.

Out:
- Packs, skills, agents, references, guide, `CHANGELOG.md`, `package.json` (later stages).
- `README.md`.

## Decisions

Q1–Q4, Q6, Q7 (README).

## Detailed plan

Edit in place, docs-as-code additions only (do not reword unrelated text):

1. Product line (`docs/prd.md:3`): software engineering work **including documentation kept as code** (Markdown in git, built by MkDocs or Docusaurus). Same product, same flow.
2. Package table `packs/` row (`docs/prd.md:16`): add the docs packs (`docs`, `mkdocs`, `docusaurus`).
3. Project checks (`docs/prd.md:124`): the project's own checks include a docs build, prose lint and link check when the project has them (e.g. `mkdocs build --strict`, `docusaurus build`, `vale`, `markdownlint`). A project with no check command at all: the Implementer records "no project checks" in the log and continues; the Consultant is then the only quality gate (Q3). This applies to every project, not only docs.
4. Detection list (`docs/prd.md:700`): add MkDocs (`mkdocs.yml`) and Docusaurus (`docusaurus.config.*`) with the `docs` pack; docs packs are scoped to the generator's docs dir only, never `**/*.md`; no generator detected = no docs pack (Q4). Docusaurus keeps matching `ux-a11y` through React in the manifest (Q5).
5. Spec type: state that a docs task is `feature` (new or changed content) or `bug` (wrong or broken content); no new `type` (Q2). Put it where the PRD defines spec frontmatter.
6. Decisions: new entry with the next free number (31 is OMP; `docs/orchestration-contract/` may take 32): **Docs-as-code is a project kind, not a second product.** (a) packs + detection, (b) docs-dir scope, (c) no-check behaviour, (d) `feature`/`bug` only, (e) out: other generators, non-file outputs, seh-shipped linters.
7. Grep the PRD for statements that only fit code ("application code", "tests") in rules the docs case must follow; where a rule must also hold for docs, add the docs reading in one clause. Do not rewrite agent rules that stay code-only.

## Acceptance criteria

- [ ] `docs/prd.md:3` names docs-as-code (MkDocs, Docusaurus) as supported.
- [ ] Packs row and detection list name `docs`, `mkdocs`, `docusaurus` and the docs-dir scope.
- [ ] The no-check behaviour is stated once and does not contradict the Implementer stop rule for failing checks.
- [ ] Spec frontmatter section says docs tasks use `feature` / `bug`.
- [ ] New decision entry exists, numbered without collision.
- [ ] Only `docs/prd.md` changed (`git status`).

## Verification

- `git status`; PRD diff review.

## Files

- `docs/prd.md`

## Depends on

None.
