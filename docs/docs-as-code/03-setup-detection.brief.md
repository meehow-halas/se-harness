# Brief: 03-setup-detection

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

# 03 Setup detection

## Goal

`/<prefix>setit-se` detects MkDocs and Docusaurus, generates the docs packs scoped to the detected docs dir, and states the project's docs check commands so the user can object.

## Scope

In:
- `skills/setit-se/SKILL.md`: **Rule packs** section (`skills/setit-se/SKILL.md:426`), and the place where setup states detected checks, if any.

Out:
- Pack contents (stage 02). Agents (stage 04). New config key (Q4: none). Designer recommendation (Q5: unchanged).

## Decisions

Q1, Q4, Q5 (README).

## Detailed plan

1. Detection table rows:
   - `mkdocs`: `mkdocs.yml` (or `mkdocs.yaml`).
   - `docusaurus`: `docusaurus.config.{js,ts,mjs,cjs}` or `@docusaurus/core` in the manifest.
   - `docs`: generated whenever `mkdocs` or `docusaurus` matched; never alone.
2. Scope rule (next to the monorepo rule): rewrite the docs packs' `paths:` to the detected docs dir, relative to the repo root:
   - MkDocs: `docs_dir` from `mkdocs.yml` (default `docs`), plus `mkdocs.yml` itself for the `mkdocs` pack.
   - Docusaurus: `docs/` or the `path` of the docs plugin / preset in `docusaurus.config.*`, plus `blog/` when present, plus `sidebars.*` and the config file for the `docusaurus` pack.
   - Never widen to `**/*.md`. If the docs dir cannot be read (dynamic config), use the generator default and say so.
   - Monorepo: as other packs, prefix with the tree path.
3. State the result as with other packs: which docs packs, which dir, and the docs check commands found (`package.json` scripts, `Makefile`, CI workflow, `vale`/`markdownlint` config), so the user can object. No check found: say that agents will log "no project checks" (Q3).
4. Docusaurus and `ux-a11y`: no new rule; it already matches through React in the manifest. Add one sentence so the reader of the table sees why (Q5).
5. `packsIgnored` works for `docs`, `mkdocs`, `docusaurus` unchanged.

## Acceptance criteria

- [ ] Detection table has `docs`, `mkdocs`, `docusaurus` rows with the conditions above.
- [ ] The scope rule names the docs dir sources and forbids `**/*.md`.
- [ ] Setup states docs packs, docs dir and check commands (or their absence).
- [ ] No new config key; Designer recommendation text unchanged.
- [ ] `npm test` passes.

## Verification

- `npm test`
- Diff review of `skills/setit-se/SKILL.md`.

## Files

- `skills/setit-se/SKILL.md`

## Depends on

02 `done`.
