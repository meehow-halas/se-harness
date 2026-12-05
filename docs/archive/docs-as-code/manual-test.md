# Docs-as-code: manual test on a MkDocs project

Needs a host with `/<prefix>` skills. Scenarios 1–2 also need MkDocs, the site generator under test (itself a Python tool; `pip install mkdocs` in a virtual environment). seh itself does not need Python. Files tracker. Run the scenarios in order. Detection and agent behaviour are instruction text, so only this test covers them.

## 0. Prepare

```bash
mkdir ~/projects/seh-docs-test && cd ~/projects/seh-docs-test
git init -b dev
mkdocs new .
mkdir src && printf '#!/bin/sh\n[ "$1" = "--version" ] && echo "demo 1.0"\n' > src/demo.sh
printf 'check:\n\tmkdocs build --strict\n' > Makefile
echo 'site/' > .gitignore
git add -A && git commit -m init
node ~/projects/se-harness/src/cli.js install
```

## 1. Setup

`/<prefix>setit-se` (base branch empty is enough: git disabled).

Expected:
- Packs `docs` and `mkdocs` stated, no `ux-a11y`; Designer recommended `false`.
- Docs directory `docs` and the check `mkdocs build --strict` stated.
- It shows an `exclude_docs` change for `mkdocs.yml` and asks once. Answer yes; only those lines are added.
- Generated `seh-docs-*` and `seh-mkdocs-*` rules are scoped to `docs/**` (and `mkdocs.yml`), never `**/*.md`.
- `harness.config.json` has no new key.

## 2. A docs task

`/<prefix>runit` "add a how-to page: check the version of demo".

Expected:
- Spec: `type: feature`, `ui: false`; Requirements name audience, document type, source of truth (`src/demo.sh`).
- Implementer phases are docs phases; `nav` or the page list stays consistent.
- Consultant runs after each phase and gets the docs check output.
- The command on the new page matches `src/demo.sh`.
- `mkdocs build --strict` passes with the `docs/features/` files present.

## 3. No check command

A MkDocs site always has a build, so use a project without any check:

```bash
mkdir ~/projects/seh-nocheck-test && cd ~/projects/seh-nocheck-test
git init -b dev && echo "Demo notes." > notes.md
git add -A && git commit -m init
node ~/projects/se-harness/src/cli.js install
```

`/<prefix>setit-se`, then `/<prefix>runit` "add a second line to notes.md".

Expected: setup generates no docs pack; the log has a `no project checks` row; the run continues to the Reviewer.

## 4. Optional: Docusaurus

In a Docusaurus site, `/<prefix>setit-se`.

Expected: `docs`, `docusaurus` and (React) `ux-a11y`; the proposed `exclude` keeps the default patterns; `npm run build` passes after one `/<prefix>planit` has written a spec into `docs/features/`.

## Recorded output

| Date | Scenario | Result | Notes |
|------|----------|--------|-------|
| 2026-12-03 | install (agent) | pass | `seh install` in an empty temp folder: `OK 2.8.0`; `.seh/packs/` holds `docs/structure.md`, `docs/content.md`, `mkdocs/site.md`, `docusaurus/site.md`. `npm test` 740/740. |
| 2026-12-03 | `exclude_docs` (agent, MkDocs 1.6.1) | pass | Site with seh files in `docs/`, one spec linking `../../src/demo.py`: `mkdocs build --strict` without exclusion aborts on that link and publishes the seh files (with and without `nav`); with the `exclude_docs` block setup proposes it passes and publishes none. A site page linking to an excluded file logs INFO only. |
| 2026-12-03 | 4, task run (user, Claude Code, `/_runit` "check the version of demo"; agent read the files) | pass | Spec `001-check-the-demo-version`: `type: feature`, `ui: false`, audience, how-to, source of truth `src/demo.sh`. Consultant phases 1 and 2 `continue`; Reviewer accepted after the user’s yes; status `done`. Page command and output match the script; `npm run build` passes with seh files in `docs/`, none of them in `build/`. Phase names and the check output passed to the Consultant are not visible in the files. |
| | 1 | not run | MkDocs setup not run in a host; detection, scoping and exclusion covered on Docusaurus (scenario 4), the MkDocs build with `exclude_docs` by the agent check above. |
| | 2 | not run | Docs task covered on Docusaurus (scenario 4). |
| 2026-12-03 | 3 (user, Claude Code; agent read the files) | pass | No rules generated (no pack detected); log row `no project checks`; Consultant P1, P2 `continue`; Reviewer accepted after the user’s yes; status `done`. |
| 2026-12-03 | 4, setup (user, Claude Code; agent read the files) | partial | Rules `seh-docs-*`, `seh-docusaurus-site`, `seh-ux-a11y-*`, `seh-javascript-*`; no `**/*.md` in docs rules; Designer off; no new config key. `exclude` proposed with the defaults and applied after yes; `npm run build` passes, no seh files in `build/docs`. Finding: `seh-docs-*` lack the `blog/**` entries (`seh-docusaurus-site` has them). Fixed in `skills/setit-se/SKILL.md`; re-check 2026-12-03: after reinstall and pack regeneration all three docs rule files carry `blog/**`; `npm run build` passes. Stated check commands not captured. Task run pending. |
