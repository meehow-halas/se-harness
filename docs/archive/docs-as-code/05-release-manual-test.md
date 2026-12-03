# 05 Release, guide and manual test

## Goal

Record the change per project rules, document docs-as-code for users, and prove the flow on a real MkDocs repo.

## Scope

In:
- `CHANGELOG.md`, `package.json` (`version`).
- `docs/guide/setup.md` (**Rule packs**, `docs/guide/setup.md:126`) and, if needed, `docs/guide/workflow.md`.
- `docs/docs-as-code/manual-test.md` (new).

Out:
- `README.md` (Q7). Tagging, PR, commits (only on request).

## Decisions

Q6, Q7 (README).

## Detailed plan

Agent part:
1. Version: if the newest `CHANGELOG.md` entry is untagged (`git tag -l v<version>` empty; e.g. `docs/orchestration-contract/` released first without a tag), add the lines under it without a bump. Otherwise bump to `2.8.0` (minor, approved in Q6).
2. CHANGELOG: Added: `docs`, `mkdocs`, `docusaurus` packs and their detection, scoped to the docs dir. Changed: Implementer, Consultant, Architect handle docs tasks (phases, `must-fix`, source of truth); a project with no check command logs "no project checks" and continues.
3. Guide: in **Rule packs**, the three packs, their detection and docs-dir scope; one paragraph "Docs-as-code projects" (what is checked, `feature`/`bug`, no-check behaviour). The PRD wins; do not restate it in full.
4. `manual-test.md`, pattern `docs/archive/designer-agent/manual-test.md`: scenario below plus recorded output.

User part (interactive, any host):
5. Temp repo: `mkdocs new` (or a copy of a small MkDocs site), `git init`, remote `origin` optional. `node <seh-repo>/src/cli.js install`, then `/_setit-se`: setup reports `docs` + `mkdocs`, the docs dir, the check command (`mkdocs build --strict` if present) and writes rules scoped to `docs/`.
6. `/_runit` "add a how-to page for X" (files tracker): the spec names audience, document type, source of truth; Implementer phases are docs phases; Consultant reviews; Reviewer accepts or reports.
7. Remove the check command and run a small task: the log has "no project checks" and the run continues.

## Acceptance criteria

- [ ] `CHANGELOG.md` lines under the correct version; `package.json` matches.
- [ ] Guide describes docs packs and docs-as-code projects; no contradiction with the PRD.
- [ ] `manual-test.md` has the scenario and recorded output.
- [ ] User confirms steps 5, 6, 7.
- [ ] `npm test` passes.

## Verification

- `npm test`
- User confirmations for steps 5–7.

## Files

- `CHANGELOG.md`, `package.json`, `docs/guide/setup.md`, `docs/docs-as-code/manual-test.md`

## Depends on

02, 03, 04 `done`.
