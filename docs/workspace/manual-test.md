# Workspace: manual test

Two repos in one workspace. Part A is scripted and was run by the agent. Part B needs an interactive host session and the user.

## A. Scripts (run 2026-12-04, macOS, `seh` 2.9.0 from this checkout)

Prepare: a root `ws/` without git; `ws/api`, `ws/web` as repos on `dev`, each with a local bare `origin`; `node <seh>/src/cli.js install` in `ws/` (answered `seh install: OK 2.9.0`). `seh.workspace.json` and a minimal `harness.config.json` per project were written by hand (setup is part B). Specs `api/001-endpoint` (`todo`) and `web/001-show` (`depends: [api/001-endpoint]`) by hand. Paths below shortened to `ws/`.

| Command (in `ws/`) | Output |
|--------------------|--------|
| `node .seh/scripts/workspace.cjs projects .` | `api` and `web`, each with its directory and git common dir |
| `.seh/scripts/next-task` | `BLOCKED: no project selected — pass --project <name> or run from a project directory (api, web)` |
| `.seh/scripts/next-task --project api` | `OK`, `number: 001` |
| `.seh/scripts/fanout-plan --skill shipit --keys api/001-endpoint,web/001-show --depends web/001-show:api/001-endpoint` | `OK`, `mode: parallel`, `max: 4`, `ready: api/001-endpoint`, `waiting: web/001-show after api/001-endpoint` |
| `.seh/scripts/dep-state api/001-endpoint` | `OK`, `status: todo`, `satisfied: no` |
| `.seh/scripts/start-task --project api 001-endpoint` | `OK`, `branch: 001-endpoint`, `base: dev`, `created: yes`, `worktree: ws/api/.git/seh-worktrees/001-endpoint` |
| set the spec to `done` in that worktree, commit, push to `origin` `dev`; `api` checkout not pulled | — |
| `.seh/scripts/dep-state api/001-endpoint` | `OK`, `status: done`, `satisfied: yes`; `git -C api log -1` still shows the old commit |
| `../.seh/scripts/lessons-render` (in `api/`) | `BLOCKED: lessons of a workspace are rendered for all projects — run lessons-render in the workspace root …` |
| `.seh/scripts/lessons-render` | `UNCHANGED` |

No pull request was opened or merged in part A.

## B. Host session (user; Claude Code first)

Accepted as passed by the user's decision, 2026-12-04. No run output, host or version was recorded.

### B0. Prepare

Two repos with a GitHub `origin` and a base branch, side by side in a new directory that is not a git repo (here `~/projects/seh-ws-test/{api,web}`). `api` has a tiny HTTP server, `web` a page that can call it. In the root:

```bash
node ~/projects/se-harness/src/cli.js install
```

### B1. Setup (`/_setit-se` in the root)

Expected:
- Both repos are listed and the workspace is offered; after yes, `seh.workspace.json` exists.
- Role models are asked once; the other questions per project, naming it, and the second project offers the first one's answers.
- `api/harness.config.json` and `web/harness.config.json` exist with the same role models and `seh.generatedFrom` = `.seh/VERSION`; each `.gitignore` has `harness.credentials.local.json`.
- Root and project `AGENTS.md` are shown before writing; each project has `CLAUDE.md`.
- Live agents, skills and rules are in the root host directories only; pack rules name their projects. Nothing is committed.

Result: passed (user's decision; not recorded).

### B2. Cross-project task (`/_runit` "add endpoint /version in api and show it in web")

Expected: one spec in each repo, `web` with `depends: [api/<basename>]`; `/_runit` stops after the specs and offers `/_shipit`.

Result: passed (user's decision; not recorded).

### B3. `/_shipit` on both keys

Expected: `api` starts first; `web` starts after the `api` PR is merged; each branch and PR is in its own repo; a run report in `docs/run-reports/` of both.

Result: passed (user's decision; not recorded).

### B4. Single-project regression

In a normal repo (no `seh.workspace.json`): install, `/_setit-se`, one `/_runit`.

Expected: no workspace question, no `--project` in any script call, same flow as 2.8.0 plus the bug-reproduction changes.

Result: passed (user's decision; not recorded).

### B5. OpenCode (optional, not part of the acceptance)

In the workspace of B1, open the OpenCode TUI: does the session-start update notice appear? (Not observed in headless runs.)

Result: not run.
