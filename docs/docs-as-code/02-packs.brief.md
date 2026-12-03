# Brief: 02-packs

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

# 02 Rule packs

## Goal

Add the docs rule packs: one generator-neutral `docs` pack and one pack each for MkDocs and Docusaurus, in the existing pack format, copied by `seh install`.

## Scope

In:
- New `packs/docs/`, `packs/mkdocs/`, `packs/docusaurus/` (markdown rule files with `paths:` frontmatter, like `packs/python/modules.md`).
- `src/cli.test.js`: install test for the new packs.

Out:
- Detection in `setit-se` (stage 03). Agents, spec template (stage 04). PRD (stage 01). `CHANGELOG.md` (stage 05).
- Sphinx and other generators (Q1). Shipping linter or `vale` configs.

## Decisions

Q1, Q4 (README).

## Detailed plan

1. Read `packs/python/modules.md`, `packs/ux-a11y/*.md` and `packs/csharp/*.md` for format and tone: one-line, observable rules; "follow the project's existing practice" first.
2. `paths:` in source packs: the generator default (`docs/**/*.md`, plus `docs/**/*.mdx` and `blog/**/*.{md,mdx}` for Docusaurus). Stage 03 rewrites them to the detected docs dir; the source default never is `**/*.md` (Q4).
3. `packs/docs/` (generator-neutral), for example `structure.md` and `content.md`:
   - one H1 per page; heading levels without skips; page title matches the nav entry;
   - relative links to pages and anchors that exist; no bare URLs for internal pages;
   - images with alt text; fenced code blocks with a language;
   - one document type per page (tutorial, how-to, reference, explanation; Diátaxis); reference content is not duplicated, link to it;
   - a code sample or command is one the project's code supports (name the source of truth when it is not obvious);
   - follow the project's prose linter (`vale`, `markdownlint`) when it exists; do not add one.
4. `packs/mkdocs/`: `mkdocs.yml` `nav` updated when pages are added, moved or removed; `docs_dir` respected; admonitions and extensions only those enabled in `mkdocs.yml` (`markdown_extensions`); `mkdocs build --strict` is the build check when used. Its `paths:` also cover `mkdocs.yml`.
5. `packs/docusaurus/`: front matter (`id`, `title`, `sidebar_position` / `slug`) consistent with the existing pages; `sidebars.*` updated when the sidebar is hand-written; MDX only where the page needs components; admonition syntax `:::note`; versioned docs (`versioned_docs/`) changed only when the task names a version. Its `paths:` also cover `sidebars.*` and `docusaurus.config.*`.
6. Check each rule against the generator's current docs before writing it (state the doc page read); drop a rule you cannot confirm.
7. Test: in `src/cli.test.js`, next to "installs the dotnet packs" (`src/cli.test.js:327`), add a test: after `seh install`, `.seh/packs/{docs,mkdocs,docusaurus}/` exist, every file equals the source, every file has `paths:` frontmatter, and no `paths:` entry is `**/*.md`.

## Acceptance criteria

- [ ] Three new pack dirs with rule files in the existing format.
- [ ] No pack `paths:` entry is `**/*.md` or another repo-wide markdown glob.
- [ ] Every rule is one observable line; generator rules cite a checked doc page in the stage report.
- [ ] The install test fails when a new pack dir is removed (check by renaming, then restoring).
- [ ] `node --test src/cli.test.js` passes.

## Verification

- `node --test src/cli.test.js`
- `npm test`
- Pack review against MkDocs and Docusaurus docs.

## Files

- `packs/docs/*.md`, `packs/mkdocs/*.md`, `packs/docusaurus/*.md` (new), `src/cli.test.js`

## Depends on

01 `done`.
