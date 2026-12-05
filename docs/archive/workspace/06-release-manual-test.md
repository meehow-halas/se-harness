# 06 Release, guide and manual test

## Goal

Record the change per project rules, document the workspace mode for users, and prove it end to end on a real two-repo workspace.

## Scope

In:
- `CHANGELOG.md`, `package.json` (`version`).
- `docs/guide/` (setup, workflow, worktrees: workspace sections).
- `docs/workspace/manual-test.md` (new).

Out:
- `README.md` unless the user asks. Tagging, PR, commits (only on request).

## Decisions

Q8 (README).

## Detailed plan

Agent part:
1. Version: newest `CHANGELOG.md` entry untagged → add under it; otherwise next minor (Q8, approved).
2. CHANGELOG: Added: workspace mode (registry file, root setup, `<project>/<basename>`, cross-repo `depends`, fan-out across repos). Changed: scripts block in a workspace root.
3. Guide: workspace layout, setup, choosing a project, cross-project tasks, limits per host from the spike.
4. `manual-test.md` with the scenario and recorded output (pattern `docs/archive/designer-agent/manual-test.md`).

User part (interactive, one host at least, Claude Code first):
5. Temp workspace with `api/` and `web/` (each a git repo with `origin`); `seh install` in the root; `/_setit-se`: list accepted, per-project questions with defaults, `seh.workspace.json` and both configs written.
6. `/_runit` "add endpoint X in api and show it in web": two tasks, `web` depends on `api`; branches and PRs in the right repos.
7. `/_shipit` on both: `api` first, `web` after its dependency is merged.
8. Single-project regression: a normal repo install and one `/_runit` behave as before.

## Acceptance criteria

- [ ] CHANGELOG and version per Q8.
- [ ] Guide covers the workspace mode; no contradiction with the PRD.
- [ ] `manual-test.md` has the scenario and recorded output.
- [ ] User confirms steps 5–8.
- [ ] `npm test` passes.

## Verification

- `npm test`; user confirmations for steps 5–8.

## Files

- `CHANGELOG.md`, `package.json`, `docs/guide/*.md`, `docs/workspace/manual-test.md`

## Depends on

05 `done`.
