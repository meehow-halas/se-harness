# Host spike: session in a non-git workspace root

Date: 2026-12-04. Stage: [01](01-host-spike.md).

## Hosts

| Host | Version | How checked | Run settings |
|------|---------|-------------|--------------|
| Claude Code | 2.1.335 | `claude -p --output-format stream-json` | model `sonnet`, `--setting-sources project,local --strict-mcp-config`, clean environment |
| Cursor Agent | 2026.12.02-5c6ebdc | `cursor-agent -p --trust` | model Composer 2.5; the user's CLI allowlist applies |
| OpenCode | v2.3.0 | `opencode run --standalone --format json` | user's global config applies |
| Codex | not installed (npm latest 0.174.0) | **docs only** | |
| OMP | 19.4.0 | `omp -p --mode json --no-session` | user's `tools.approvalMode: yolo` |

All runs are headless. Interactive trust dialogs and TUI behaviour were not exercised.

## Probe setup

Probe in `/private/tmp/seh-ws-spike/`:

- `ws/` (no git): `node src/cli.js install` → `seh install: OK 2.9.0` (also confirms that install works in a non-git directory).
- `ws/api/`, `ws/web/`: `git init`, one commit, own `AGENTS.md` and `CLAUDE.md` symlink. `api` has a worktree `.git/seh-worktrees/probe`.
- `ws/` host files, by hand: `AGENTS.md` + `CLAUDE.md` symlink; `probe-skill` in every `skillsDir`; `probe-agent` in every `agentsDir`; in every `rulesDir` a rule scoped to `api/**` and an unscoped rule; `.opencode/opencode.json` `instructions: [".opencode/rules/*.md"]`.
- Every file carried a random marker. "Loaded" means the model reported the marker without searching for it.
- Session-start hook: `SEH_CHECK_REMOTE` pointed at a local repo tagged `v97.3.1`.
- `single/`: one git repo with a worktree, as the single-project control.

The probe was first built in the session scratchpad. Claude Code refuses instruction files there (`[CLAUDE.md] not loading …: it … is in a session's scratchpad`), so it was moved.

## Results

| Check | Claude Code | Cursor Agent | OpenCode | Codex (docs only) | OMP |
|-------|-------------|--------------|----------|-------------------|-----|
| 1 Root skills and agents | yes | yes | yes | partial | yes |
| 2 `api/**` rule | yes | partial | partial | no | partial |
| 3 Subrepo `AGENTS.md` | partial | no | yes | no | no |
| 4 Shell in `api/` | partial | partial | yes | partial | yes |
| 5 Subagent edits `api/` and worktree | partial | yes | yes | partial | yes |
| 6 Session-start hook | yes | yes | partial | partial | yes |
| 7 Search / ignore with non-git root | yes | partial | partial | partial | yes |

## Evidence

### Claude Code

1. yes. `init` event: skills `_setit-se`, `probe-skill`; agents `probe-agent`. Root `CLAUDE.md` and the unscoped rule are in context at start.
2. yes. `api/**` rule marker appears after `Read api/src/handler.txt`, after Bash `cat api/src/handler.txt`, and after `Write api/src/new.txt` with no prior read. Not after `Read web/src/handler.txt`.
3. partial. `api/CLAUDE.md` (symlink) loads in full on the first read, write or `cat` under `api/`. With `web/CLAUDE.md` removed, reading under `web/` loads nothing: `web/AGENTS.md` alone is ignored while the root has a `CLAUDE.md` (matches the memory docs). A read inside the worktree also loads the worktree's own `CLAUDE.md`.
4. partial. `default` mode, no allow rules: `cd api && git status`, `git -C api status`, absolute `.seh/scripts/check-update`, `cd api && ../.seh/scripts/next-task` all need approval. With `--allowedTools 'Bash(git:*)' 'Bash(cd:*)' 'Bash(../.seh/scripts/*)'`: `git -C api status` ran, `cd api && ../.seh/scripts/next-task` ran (`OK`, `number: 001`), `cd api && git status` still refused: "This command changes directory before running a version-control command…". Control `single/`, `cd src && git status`: same refusal. Not caused by the layout, but a workspace needs a `cd` or a path for every project.
5. partial. `probe-agent`, `acceptEdits`: edit of `api/src/handler.txt` done; edit of `api/.git/seh-worktrees/probe/src/handler.txt` refused ("which is a sensitive file"). Control `single/` worktree: same refusal. An `Edit(...)` allow rule for that path did not help (docs: allow rules do not pre-approve protected paths). Existing single-project behaviour.
6. yes. `SessionStart:startup` hook response: `seh 2.9.0 is installed; 97.3.1 is available`.
7. yes. `rg NEEDLE .` from the root: found `api/src/needle.txt` only; git-ignored `api/build/` skipped, hidden `.seh/` skipped. This version exposed no Grep/Glob tool.

### Cursor Agent

1. yes. `probe-skill` in `agent_skills`, `probe-agent` in `available_subagent_types`; root `AGENTS.md` and the `alwaysApply` rule applied.
2. partial. `api-rule.mdc` is attached to a read-tool read of `api/src/handler.txt`, not to a read under `web/`. A shell `cat api/src/handler.txt` did not attach it.
3. no. Neither `api/AGENTS.md` nor `web/AGENTS.md` (nor the `CLAUDE.md` symlinks) appeared after reading files there. Docs not checked: `cursor.com/docs` redirected to another domain.
4. partial. `cd api && git status` and `git -C api status --short` ran. `cd api && ../.seh/scripts/next-task .` was rejected; the user's allowlist has no entry for that script path. A `--force` rerun was not done (blocked by the session's permission classifier), so no seh script was seen running from a subrepo on Cursor. Control `single/`: `cd src && git status`, `git -C src status` ran.
5. yes. `probe-agent` appended to `api/src/handler.txt` and to the worktree file; `git diff --stat` shows both. Control: same.
6. yes. `hooks_context` quotes `seh 2.9.0 is installed; 97.3.1 is available`; `.seh/update-check.json` written.
7. partial. Built-in grep/glob from the root: `api/.gitignore` respected, but the root `.gitignore` is not (`.seh/needle.txt` listed). Control `single/` with `.seh/` ignored: not listed.

### OpenCode

1. yes. `probe-skill` and `probe-agent` listed; root `AGENTS.md` loaded.
2. partial. Both rules are in context at session start, also with no access to `api/`: the `instructions` glob has no path scoping (docs agree). Same as single-project today.
3. yes. `api/AGENTS.md` appears after reading under `api/`, `web/AGENTS.md` after reading under `web/`; the worktree's `AGENTS.md` too. Docs: files between a read target and the workspace load on read, once.
4. yes. `cd api && git status` and `git -C api status --short` ran; `cd api && ../.seh/scripts/next-task .` ran the script (`BLOCKED: next-task takes no arguments`, from the stray `.` in the probe prompt).
5. yes. Subagent appended to both files; `git diff --stat` shows both.
6. partial. An instrumented plugin shows OpenCode loads root plugins (`setup dir=…/ws`), but no `session.created` event reached it and no notice appeared. Control `single/`: identical. So not caused by the layout; hook delivery in the TUI is unverified.
7. partial. `glob` / `grep`: `api/.gitignore` respected; `grep` lists `.seh/needle.txt` (root `.gitignore` not applied).

### Codex (docs only)

1. partial. Skills: `.agents/skills` from cwd up to the repo root; custom agents: `.codex/agents/`. Loading with no git repo is not stated; without a project root Codex checks only the current directory (stated for `AGENTS.md`). Project `.codex/` layers need a trusted project.
2. no. No path-scoped instruction files; `rules` are command rules. Same as single-project (scope is soft text).
3. no. `AGENTS.md` below cwd is not loaded; discovery stops at cwd. Size limit 32 KiB combined (`project_doc_max_bytes`).
4. partial. `workspace-write` writable root is cwd, so subrepos are inside. A non-version-controlled folder starts read-only until trusted.
5. partial. Subagents inherit the parent sandbox and approvals. `<writable_root>/.git` is read-only; whether a nested subrepo's `.git` (and so `api/.git/seh-worktrees/`) is protected is not stated.
6. partial. `.codex/hooks.json` loads only in a trusted project, after review in `/hooks`; a non-git directory is not mentioned.
7. partial. Not stated.

### OMP

1. yes. `probe-skill`, `probe-agent`, root `AGENTS.md`, unscoped rule loaded.
2. partial. `api-rule (api/**): Rules for api files` is listed in every session, body on demand; `globs` is advisory (known: OMP plan O6).
3. no. `api/AGENTS.md`, `web/AGENTS.md` never appear, after read or edit; only the root file is in `repo-rules`.
4. yes. Both git commands ran; the script ran from `api/` (`BLOCKED: next-task takes no arguments`, stray `.`).
5. yes. `probe-agent` appended to both files; `git diff --stat` shows both. Its self-report listed no root `AGENTS.md` marker.
6. yes. `.seh/update-check.json` written in each run (`latest: 97.3.1`); `ui.notify` output is not visible in print mode.
7. yes. `grep` / `glob`: only `api/src` and `web/src`; ignored `api/build/` and `.seh/` absent.

## Impact of every `no` / `partial`

| Result | Impact on the plan: PRD / setup must |
|--------|--------------------------------------|
| Claude Code 3 | Setup ensures `CLAUDE.md` → `AGENTS.md` in every subrepo when the Claude Code host files are generated (Q10). |
| Cursor 3, OMP 3, Codex 3 | Setup writes one pointer rule per project, globs `<project>/**`: read `<project>/AGENTS.md` before working there; on Codex a line in the seh section of the root `AGENTS.md` (Q11). Work skills still read the project's `AGENTS.md` explicitly: the pointer is advisory. |
| Cursor 2 | PRD: scoped rules attach on file-tool access, not on shell reads. Skills and agents must not rely on a rule after `cat`. |
| OpenCode 2 | PRD: all packs and lessons of all projects are always loaded; each generated rule must name its project in the body, not only in `paths:`. |
| OMP 2, Codex 2 | Same as above: scope is soft; the project name goes into the rule text. |
| Claude Code 4, Cursor 4 | PRD: git is run as `git -C <project>`, never `cd <project> && git`. Script calls from a project differ from `.seh/scripts/<x>` (relative `../` or absolute path), so existing allow rules do not match; stage 02 fixes one call form, stage 03 / 05 implement it, the guide shows the allow entries. |
| Claude Code 5 | Not workspace-specific: worktree edits under `.git/` prompt today too. PRD claims nothing new; unattended runs need a permission mode that allows protected paths. |
| Codex 4, 5 | PRD: the workspace root must be trusted and in `workspace-write`; writes under a subrepo's `.git/` are unverified on Codex. Do not promise worktree runs there until tried. |
| Codex 1, 6 | PRD marks Codex workspace support as documented-only: root must be trusted, hook reviewed. |
| OpenCode 6 | PRD promises no more than single-project. Stage 06 manual test checks the notice in the TUI. |
| Cursor 7, OpenCode 7 | The root `.gitignore` does not hide `.seh/` from search. PRD: skills must not treat `.seh/` matches as project code. A root ignore file is untested. |
| Codex 7 | Unknown; no behaviour may depend on it. |

## Limits

- Markers are self-reported by the model; one run per case.
- Not checked: interactive trust prompts for a non-git root; whether an `api/**` rule matches paths inside `api/.git/seh-worktrees/` on its own; large `AGENTS.md` files (probe files were a few lines).
- Claude Code protected-path details beyond the observed refusal come from a summarised doc fetch.

## Sources

- Claude Code: https://code.claude.com/docs/en/memory , https://code.claude.com/docs/en/permission-modes
- Codex: https://learn.chatgpt.com/docs/agent-configuration/agents-md , https://learn.chatgpt.com/docs/build-skills , https://learn.chatgpt.com/docs/hooks , https://learn.chatgpt.com/docs/agent-configuration/subagents , https://learn.chatgpt.com/docs/config-file/config-advanced , https://learn.chatgpt.com/docs/sandboxing , https://learn.chatgpt.com/docs/agent-approvals-security , https://learn.chatgpt.com/docs/agent-configuration/rules
- OpenCode: https://opencode.ai/docs/rules/ , https://opencode.ai/docs/plugins/
- OMP: observed; earlier findings in [omp-support](../archive/omp-support/README.md)
