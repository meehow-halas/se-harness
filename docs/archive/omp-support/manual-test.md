# OMP support: manual test

Scenario for OMP (oh-my-pi, `omp`) as a seh host. Pattern: `docs/archive/designer-agent/manual-test.md`.

Verified environment: `omp/19.4.0` (`/opt/homebrew/bin/omp`), seh 2.7.0 (untagged, see CHANGELOG), 2026-12-01.

## Agent part (recorded)

### 1. Version

`package.json` `version` is `2.7.0`. `git tag -l 'v2.7*'` is empty (latest tag `v2.6.0`), so the OMP lines went under the untagged `## [2.7.0]` entry in `CHANGELOG.md`, with no bump (Q8).

### 2. Install in a fresh temp repo

Repo: `scratchpad/omp-repo` (git, branch `dev`, empty commit), `node src/cli.js install --prefix _`:

```text
seh install: OK 2.7.0 in .../scratchpad/omp-repo
Next: run /_setit-se in the project. In codex type $_setit-se instead.
install exit=0
```

Files present after install: `.omp/skills/_setit-se/SKILL.md`, `.omp/commands/_setit-se.md`, `.omp/extensions/seh-check-update.js`, plus the install copies in `.claude/skills`, `.agents/skills`, `.cursor/skills`, `.opencode/skills` and `.opencode/commands`.

### 3. Scripted check: `omp --mode rpc` command list, before setup

Command: `printf '{"type":"get_commands"}\n' | omp --mode rpc --no-session` (the `get_commands` request is not an RPC command, so the list arrives as the `available_commands_update` event; the reply `Unknown command: get_commands` is a harmless side effect of the probe).

Relevant entries from the 66 commands returned:

```text
_setit-se            file   First-time seh setup and later parameter changes ...
skill:_setit-se      skill  First-time seh setup ...
skill:agents/_setit-se  skill  First-time seh setup ...
```

Reading:
- `/_setit-se` is listed as a `file` source (the `.omp/commands/_setit-se.md` host command) and wins over the OpenCode command, as O3 requires.
- Two skill entries exist for `_setit-se`: `skill:_setit-se` (from `.omp/skills`) and the alias `skill:agents/_setit-se` (from `.agents/skills`). This is the expected pre-setup state. Q1 says the `claude/…` and `agents/…` aliases are hidden by the `skills.ignoredSkills` entries that setup writes. The `agents/` alias is visible here because `.omp/settings.json` does not exist yet, so the check is **not yet passing**; it re-runs after step 5.
- The machine's own skills (`_add`, `_commit`, `_pr`, …) also appear. They come from this user's machine-level skill directories, not from seh.

No extension error appears in the RPC output. The extension is only executed on `session_start`, which the RPC probe does not start, so the clean start is checked in step 6.

### 4. Scripted checks after user setup (step 5 and 7 run by the user)

Repo: `scratchpad/omp-repo`. The user ran `/_setit-se` (defaults), planned one task with `/_planit`, then ran `/_runit` autonomously.

**`omp --mode rpc` command list, post-setup:** each work skill appears once as `skill:<name>` and once as a `file` source. No `claude/…` or `agents/…` aliases:

```text
skill:_checkit  skill:_designit  skill:_doit  skill:_grillit  skill:_learnthelesson
skill:_planit   skill:_runit     skill:_scopeit  skill:_setit-se  skill:_shipit
_checkit  _designit  _doit  _grillit  _learnthelesson  _planit  _runit  _scopeit  _setit-se  _shipit   (all `file`)
```

Pre-setup `agents/_setit-se` alias from section 3 is gone.

**`.omp/settings.json`:** `skills.ignoredSkills` has 20 entries, `claude/_<name>` and `agents/_<name>` for the ten seh skills (`_setit-se` … `_learnthelesson`). No other keys.

**`.omp/agents/*.md`:** five files (architect, consultant, designer, implementer, reviewer). Frontmatter has `name`, a quoted `description`, `model` per role (`anthropic/claude-opus-5-5` for architect, `anthropic/claude-haiku-5-5` for consultant, `anthropic/claude-sonnet-5-5` for designer, implementer, reviewer), and OMP tool names. Consultant: `read, glob, grep, bash`, no `edit`/`write`.

**`omp -p` skill and agent list:** prompt: "names only; section 1 skills, section 2 agents". Output:

```text
skills: _learnit _learnthelesson _mapit _parkit _setit-se
agents: architect consultant designer implementer reviewer scout security-reviewer task sonic
```

- No work skill (`_planit`, `_doit`, `_runit`, …) is listed. Expected, since `disable-model-invocation` hides them.
- `_learnthelesson` is listed by design (it stays model-invocable). `_setit-se` is listed because the setup skill is not a work skill and is not hidden on any host.
- `_learnit`, `_mapit`, `_parkit` come from this machine's own skills, not from seh.
- All five seh agents load. `scout`, `security-reviewer`, `task`, `sonic` are OMP built-ins.

**`.omp/rules/`:** absent in all hosts (`.claude/rules`, `.cursor/rules`, `.opencode/rules`, `.codex/rules`, `.omp/rules`). No pack matched, because the repo had no sources at setup time, and there are no `docs/lessons/` files. Not an OMP failure. To check `.mdc` rule output on OMP, use a repo with a detected pack.

**Work run (user step 7):** `docs/feature-log/001-javascript-add-x-y-function.log.md` (14 lines) shows Architect (spec, 4 user decisions, approval), Implementer (2 phases, `npm test` 4 pass), Consultant (no must-fix), and Reviewer (accepted, status `done`). Feature file status: `done`. Git is disabled in this repo (`baseBranch` empty), so no worktree or PR path was exercised. Whether the roles ran as OMP `task` subagents is not visible in that log; the user's run confirms it completed.

The `docs/feature-log` run is the work skill with its own review. Hence step 7 is marked done, with the caveat above.

## User part (in `omp`, interactive)

Run in the temp repo `scratchpad/omp-repo` (or a copy of it).

5. **Setup on OMP.** Run `/_setit-se` (first run). Accept the defaults.
   Expected: the skill reports host `omp`; `.omp/agents/{architect,designer,implementer,consultant,reviewer}.md` exist with `model:` set and `tools:` in OMP names; `.omp/skills/_<name>/` exists for the work skills; `.omp/commands/_<name>.md` exists; `.omp/rules/` has the `.mdc` rule files; `.omp/settings.json` has the 20 `claude/_…` and `agents/_…` aliases in `skills.ignoredSkills`; the OMP notice appears.
   After it, re-run the RPC probe from section 3: `skill:agents/_setit-se` and the `claude/…` aliases must be gone.
6. **Clean extension start.** Restart `omp` in the repo. Expected: no error from `seh-check-update.js`. An update notice appears only if a newer tag exists.
7. **Work skill with subagents.** Run `/_doit` (or `/_runit`) on a tiny local task with the files tracker. Expected: Architect, Implementer and Consultant launch as OMP subagents; the run completes, or stops with a valid `BLOCKED:` line.

## Result

| Step | Status | Evidence |
|------|--------|----------|
| CHANGELOG / version | done (agent) | `CHANGELOG.md` `## [2.7.0]`, `package.json` `2.7.0` |
| Install in temp repo | done (agent) | section 2 |
| RPC command list, pre-setup | recorded (agent) | section 3 |
| RPC command list, post-setup | done (agent) | section 4 |
| `omp -p` skill list / `.omp/agents` load | done (agent) | section 4 |
| User step 5 (setup on OMP) | reported done by user; files checked (agent) | `.omp/settings.json`, `.omp/agents`, `.omp/commands`, `.omp/skills` |
| OMP notice after setup | not verified | user did not report it |
| User step 6 (clean restart, no extension error) | confirmed by user | — |
| User step 7 (work skill with subagents) | reported done by user; log shows completed run (agent) | `docs/feature-log/…log.md`, feature status `done` |
