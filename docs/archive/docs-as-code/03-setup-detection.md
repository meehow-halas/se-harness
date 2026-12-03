# 03 Setup detection

## Goal

`/<prefix>setit-se` detects MkDocs and Docusaurus, generates the docs packs scoped to the detected docs dir, and states the project's docs check commands so the user can object.

## Scope

In:
- `docs/prd.md`: detection conditions and the exclusion sentence (Q8).
- `skills/setit-se/SKILL.md`: **Rule packs** section (`skills/setit-se/SKILL.md:426`), and the place where setup states detected checks, if any.

Out:
- Pack contents (stage 02). Agents (stage 04). New config key (Q4: none). Designer recommendation (Q5: unchanged).

## Decisions

Q1, Q4, Q5, Q8 (README).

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
6. Q8: when a docs dir holds seh files, show the generator config change that excludes them and apply it only after a yes.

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

- `skills/setit-se/SKILL.md`, `docs/prd.md`

## Depends on

02 `done`.
