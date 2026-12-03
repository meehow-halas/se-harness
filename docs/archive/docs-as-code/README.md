# Docs-as-code

Goal: seh works for documentation kept as code (Markdown / reStructuredText in git, built by a static site generator, checked in CI), in a standalone docs repo or a docs tree inside an app repo. Same product, same flow (`planit` → `doit` → `checkit`, `runit`, `shipit`), same agents: new rule packs with detection, plus docs-aware wording in agents and the spec template. No new agent, skill, CLI command, or config key.

Planning: complete

Source: conversation 2026-12-03 (can seh work outside SE; docs-as-code chosen as the first domain)

## Findings

| # | Area | Today | Impact |
|---|------|-------|--------|
| F1 | Product line | PRD: "A layer for software engineering work" (`docs/prd.md:3`) | Say that a docs-as-code project is a supported project kind |
| F2 | Checks | Implementer runs the project's own test/lint/typecheck (`agents/implementer.md:169`, `docs/prd.md:124`) | Docs equivalents fit as is: `mkdocs build --strict`, `docusaurus build`, `vale`, `markdownlint`, a link checker. Behaviour with **no** check command is not specified (Q3) |
| F3 | Packs | Detection table in `skills/setit-se/SKILL.md:430`; packs are `paths:`-scoped markdown (`packs/python/modules.md`) | New packs fit the existing mechanism; only new rows and files |
| F4 | Pack scope | A pack applies to its `paths:` globs | A docs pack on `**/*.md` would also hit seh's own files (`docs/features/*.feature.md`, `docs/prd.md`, `AGENTS.md`, lessons). Scope must come from the generator's docs dir (Q4) |
| F5 | Implementer phases | Example "model + tests, then API" (`agents/implementer.md:175`) | Add a docs example (structure → content → examples → links/nav) |
| F6 | Consultant | `must-fix`: correctness, broken tests, objective rule violations (`agents/consultant.md:59`) | Docs equivalents: build/link failure, claim contradicting the source of truth, a code sample that does not run, objective pack rule |
| F7 | Spec | `type: feature \| bug` (`agents/architect.md:172`), also used by `jira create --type` | Q2 |
| F8 | Designer | Recommended only when a UI stack is detected | Docs site alone is not a UI stack; Docusaurus (React) already matches `ux-a11y` via the manifest (Q5) |
| F9 | Version | 2.7.0 tagged; the orchestration contract landed as 2.7.1 (archived plan), not tagged locally; PRD decision 32 is this plan's | New packs = new behaviour → minor (Q6) |

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [PRD](01-prd.md) | agent | done | PRD diff review; only `docs/prd.md` changed |
| 02 | [Rule packs](02-packs.md) | agent | done | `node --test src/cli.test.js` (packs copied by install); pack review against generator docs |
| 03 | [Setup detection](03-setup-detection.md) | agent | done | `npm test`; diff review of `skills/setit-se/SKILL.md` detection table |
| 04 | [Agents and spec template wording](04-agents-spec.md) | agent | done | `npm test`; fresh-context review: no SE-only rule lost, no docs rule leaks into code tasks |
| 05 | [Release, guide, manual test](05-release-manual-test.md) | mixed | done | `npm test`; user runs `seh install` + `/_setit-se` + one `/_runit` on a sample MkDocs repo (`manual-test.md`) |

Stage summary (detail and briefs in the stage files; 04 depends only on 01):

- **01 PRD.** Product line (F1). Package table `packs/` row and the detection list (`docs/prd.md:700`): add the docs packs. State that "the project's own checks" include docs build / lint / link check, and what happens without any (Q3). New decision entry: docs-as-code is a project kind, not a second product.
- **02 Rule packs.** New `packs/docs/` (generator-neutral: one H1, heading levels without skips, relative links that resolve, alt text, fenced code with a language, one document type per page per Diátaxis, no duplicated reference content) and one pack per generator in Q1 (config/nav file, front matter, admonitions, cross-reference syntax, versioning). `paths:` per Q4.
- **03 Setup detection.** Rows in the `setit-se` detection table: `docs` when any generator matches; generator rows (`mkdocs.yml`, `docusaurus.config.*`). Scope globs to the generator's docs dir (`docs_dir` in `mkdocs.yml`, default `docs/`; Docusaurus `docs/` or the `path` of the docs plugin, plus `blog/` when present). State the detected check commands so the user can object. Monorepo: same rule as other packs.
- **04 Agents and spec template.** (Adjusted after review: Q9; two clauses in `agents/reviewer.md`.) Implementer phase example (F5); Consultant `must-fix` / `should-fix` docs equivalents (F6); Architect: for docs tasks, name the source of truth (code paths, OpenAPI, CLI `--help`) in Requirements and keep app code read-only (it already is); `references/spec.feature.md` comment for docs tasks (audience, document type). Reviewer unchanged.
- **05 Release.** `CHANGELOG.md` (Added: packs + detection; Changed: agent wording), `docs/guide/` note on docs-as-code projects, `docs/README.md` index, manual test record. Root `README.md` untouched unless the user asks (Q7).

## Decisions

All decided by the user (2026-12-03).

- Q1: generators in scope: MkDocs, Docusaurus. (rejected for now: Sphinx, Antora, Hugo, Jekyll, VitePress — add later as a row + pack each)
- Q2: no new spec `type`; a docs task is `feature` (new/changed content) or `bug` (wrong/broken content). Avoids touching `jira`/`ado` `create --type` and tracker maps. (rejected: `type: docs`)
- Q3: a project with no build/lint/link command is allowed: the Implementer records "no project checks" in the log and continues; the Consultant review is the only quality gate. (rejected: `BLOCKED` until a check exists; seh shipping its own checker)
- Q4: docs packs are scoped to the generator's docs dir only, never `**/*.md`; with no generator detected, no docs pack is generated. (rejected: global `**/*.md`; a new config key for the docs path)
- Q5: Designer recommendation unchanged (a docs generator alone is not a UI stack); Docusaurus keeps matching `ux-a11y` through React in the manifest, as today.
- Q6: minor bump (2.8.0, or join the untagged entry if `orchestration-contract` bumps first, per `AGENTS.md` Versioning).
- Q7: five stages as above; root `README.md` not changed. (rejected: one stage like `dotnet-packs` — agent wording and PRD scope are more than a pack drop)
- Q8: seh files inside a docs directory (found in stage 02, decided 2026-12-03): packs exempt them, and stage 03 setup proposes excluding them in the generator config, applied only after a yes; one sentence in the PRD. (rejected: leaving them in the site build)
- Q9 (stage 04 review): a docs task changes only documentation pages; its content and nav changes are `ui: false`, so the Designer stage does not block them. The Reviewer's check runs include docs checks. The Consultant judges samples by reading and gets docs check output in its launch.
- Q10 (stage 05): the manual test ran in Claude Code on a Docusaurus site and on a project without checks; a MkDocs setup in a host was not run (see `manual-test.md`).

## Assumptions

- Pack detection is instruction text in `skills/setit-se/SKILL.md`, not code, so automated tests cover only that `seh install` copies the new packs (as in `dotnet-packs`).
- The Implementer has no rule today for "no check command exists" (grep of `agents/` and `skills/` found none); Q3 adds one.
- Fact-checking docs against code is a Consultant/Reviewer reading task, not a new tool.

## Out of scope

- Non-file outputs (Google Docs, Confluence, Notion) and any domain outside docs-as-code.
- A seh-provided linter, link checker, or prose style config (`vale` styles stay the project's).
- New agents (technical writer, editor) or a docs-specific skill.
- Translation / i18n workflows of doc generators.
