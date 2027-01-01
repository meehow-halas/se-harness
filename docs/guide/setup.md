# Install and setup

[← README](../../README.md)

## Install

From the project directory, pick one source and reuse it later for uninstall:

```bash
npx se-harness install
```

```bash
npx github:meehow-halas/se-harness install
```

```bash
npx github:meehow-halas/se-harness#<ref> install
```

```bash
npx https://github.com/meehow-halas/se-harness install
```

npm and GitHub are equivalent. `#<ref>` is an optional tag, branch, or commit.

Commit `.seh/` with the repo: it is pinned to this version, so a fresh clone runs `/_setit` without `seh install`. Only per-clone state (`.seh/local/`) and per-user files stay out of git.

**Result:** `.seh/` and the project skill `/_setit` in every host `skillsDir` (today `.claude/skills/_setit`, `.cursor/skills/_setit`, `.opencode/skills/_setit`, `.omp/skills/_setit` for OMP, and `.agents/skills/_setit` for Codex), plus the command files `.opencode/commands/_setit.md` (OpenCode) and `.omp/commands/_setit.md` (OMP). Setup is **not** done. Work skills (`/_planit`, `/_designit`, `/_doit`, `/_checkit`, `/_runit`, `/_shipit`, `/_scopeit`, `/_grillit`, `/_learnthelesson`, `/_testit`, `/_startit`, `/_moveit`) do not exist yet.

## Skill names and `--prefix`

Skills are installed with a name prefix. `seh install --prefix P` sets it; the default is `_`, so the skills are `/_setit`, `/_planit`, `/_designit`, `/_doit`, `/_checkit`, `/_runit`, `/_shipit`, `/_scopeit`, `/_grillit`, `/_learnthelesson`, `/_testit`, `/_startit` and `/_moveit`. `--prefix my-` gives `/my-doit`, `--prefix ""` gives `/doit`. Allowed characters: letters, digits, `_`, `-`. These docs show the default `_` names.

```text
npx se-harness install --prefix my-
```

Install stores the prefix in `.seh/PREFIX`, so `seh uninstall` needs no flag, and a later `seh install` without `--prefix` keeps it. Installing again with another prefix removes the old `/_setit` skill; the next `/_setit` run regenerates the work skills under the new prefix and removes the old ones.

## /_setit

The only way to configure this project. The CLI does not write config. Questions are **one at a time**. The skill does not commit.

If `harness.config.json` is missing, that is a **first run**. If the file is already there, that is a **later run** — the same skill, not a second skill.

```text
"change the architect model" · "change the architect model on Cursor" · "connect Jira" · "connect Azure DevOps" · "change the base branch"
```

### First run

1. Reads the repo and states inferred choices so you can object.
2. **Project PRD.** Detects only. Uses an existing one and does not rewrite it. If none exists, it asks nothing here: the last step (7) creates it through `/_scopeit`. Config stores a one-line product plus `agents.docs`, not the PRD body.
3. **Questions** (before it writes config): first, one multiselect of the [harnesses](hosts.md#harnesses-in-use) you use (`agents.harnesses`; preselected: hosts whose skills, agents or hook files already exist, plus Claude Code). Then, for each **selected** host, one question with the six roles, one model each (prefilled from that host’s `modelSuggest`; see [Models per host](hosts.md#models-per-host)). Unselected hosts get no question; `agents.contentLanguage`; `agents.baseBranch` (suggest `dev` — it does not silently take `main`, `master`, or the current checkout); with a base branch, [which git operations](#git-operations) SE Harness runs; whether it [writes `CHANGELOG.md`](#change-record); one optional **project rule** (a standing instruction beyond generated packs; skip is the default); which packs to generate (`packsIgnored` if you name packs to skip).
4. Writes `harness.config.json` (`seh.generatedFrom` = `.seh/VERSION`) and generates live agents, work skills, and rule packs from `.seh/` into **every** host tree. Each live agent’s `model:` is `agents.roles.<role>.model[<host.id>]` only.
5. Merges project-root `AGENTS.md` and/or `CLAUDE.md` with the SE Harness template, shows the full proposed markdown, and waits for acceptance. The result is always `AGENTS.md`. It writes `CLAUDE.md` only when `.claude/` was present and/or `CLAUDE.md` already existed (prefer a symlink to `AGENTS.md`; if the link fails, an independent file with the same body). The mechanical parts (the SE Harness section of `AGENTS.md`, rule files from packs, project pointers) are built by `.seh/scripts/assemble`, not by hand.
6. Offers an external tracker (Jira or Azure DevOps) **once**. If you connect one, it asks [which writes](trackers.md#write-actions) SE Harness does there. A decline is stored; add, change, or remove later is this same skill.
7. **Project PRD (create)**, only when there was no PRD. Runs the `/_scopeit` create procedure (read from `.seh/skills/scopeit/SKILL.md`): purpose, users, scope and non-goals, one question at a time, each with a proposal from the repo you accept or correct (non-goals are never proposed). `skip` writes what exists; the rest is `TBD — not stated by the user`. `docs/prd.md` is always written. Then it adds `docs/prd.md` to `agents.docs` and sets the one-line `product`.

### Later run

Config already exists. Say what to change in ordinary language.

If a role `model` is still a string, or the map is missing a host `id`, it finishes that map first (prefill a legacy string on every host, then confirm per host). If `.seh/VERSION` does not match `seh.generatedFrom`, it first regenerates live agents, work skills, and rule packs into every host tree, sets `seh.generatedFrom` to `.seh/VERSION`, and tells you the installed package templates changed — then continues. That is the same mechanism as [After a package update](#after-a-package-update).

A later run also asks, once each, a question your config has no answer for: `agents.reportChange`, and `agents.git` when a base branch is set. A tracker config from before 2.0 is [migrated](trackers.md#upgrading-from-1x) once.

Then **one change at a time**: show current and new value, wait for confirmation, then write. It does not overwrite keys you did not confirm. A role `model` change is one cell `(role, host)` and rewrites `model:` in **that** host’s `agentsDir` only.

It does **not** touch `agents.brainstorm` (that is `/_grillit`), create or rewrite the project PRD (that is `/_scopeit`), remake or re-merge `AGENTS.md`, or commit. If `.claude/` is present and `CLAUDE.md` is still missing, it creates the symlink the same way as on first run.

### What you can set or change

| Setting | First run | Later run | Side effect |
|---------|-----------|-----------|-------------|
| Harnesses (`agents.harnesses`) | ask once, one multiselect, before models | yes, only when you ask to change the selection | config only; unselected hosts keep their files |
| Role models | ask per selected host | yes — one cell `(role, host)` | rewrite `model:` in that host’s `agentsDir` |
| `agents.designer.enabled` | ask once (recommend yes when a UI stack is detected) | yes | config only; off = no Designer stage and `/_designit` stops `BLOCKED` |
| `agents.contentLanguage` | ask | yes | config only |
| `agents.baseBranch` | ask (empty = git disabled) | yes | config only |
| [Git operations](#git-operations) (`agents.git`) | ask when a base branch is set | yes; asked once when missing | config only |
| [Change record](#change-record) (`agents.reportChange`) | ask | yes; asked once when missing | config only |
| Optional project rule | one; skip is default | if you ask — stored on the roles (`rules`; reviewer `checklist` when it is a review constraint) | stored on roles |
| Packs / `packsIgnored` | detect; honour ignore | yes | regenerate rule packs |
| Status strings | skeleton unless you confirm other strings | yes | config only |
| Product line / `agents.docs` | from the PRD step | yes | config only |
| Jira / Azure DevOps tracker | offer once: add or decline | add / change mapping or [write actions](trackers.md#write-actions) / remove | config + local credentials file; no agent-body regen |
| Project PRD | create only if missing | no rewrite | — |
| `AGENTS.md` | merge + accept | no remake | later: only create missing `CLAUDE.md` if `.claude/` exists |
| [Project lessons](lessons.md#turning-lessons-off) (`agents.lessons.enabled`) | not asked, not written (on) | only when you ask; a missing key means on | config only; nothing is regenerated |
| Brainstorm members / model / consult | no | no | `/_grillit` |

**Jira / Azure DevOps.** First run offers a tracker once. Later: add, change the mapping or the write actions, or remove. Details: [Jira tracker](trackers.md#jira-tracker), [Azure DevOps tracker](trackers.md#azure-devops-tracker).

## Local user settings

Your own settings never need a change in the project repo. `harness.config.local.json`, next to `harness.config.json` and ignored by git, overrides only these keys:

| Key | What it is |
|-----|------------|
| `agents.roles.<role>.model` | your model for a role, per host |
| `agents.git` | which [git operations](#git-operations) run for you |
| `agents.lessons.enabled` | lesson recording on or off |
| `agents.brainstorm.consult`, `agents.brainstorm.model` | when to ask the personae, and their model |
| `agents.commitTrailer` | your commit trailer |
| `agents.tracker.user` | your tracker login (only when the project has a tracker) |

Every other key belongs to the team and stays in `harness.config.json`; in the local file it is `BLOCKED:` by name, and so is unreadable JSON or a wrongly shaped value. Objects merge key by key, so you may set only part of `agents.git` or one host's model.

- **How to set it.** The first `/_setit` run creates no local file. On a later run (a fresh clone with a committed config included) every change of one of these keys asks: project or local.
- **See what applies.** `.seh/scripts/config get <key>` prints the effective value, `.seh/scripts/config where <key>` the file it comes from.
- **Agent files.** Live agent files carry your models, so they are not committed: `seh install` adds them and `harness.config.local.json` to `.gitignore`, and each developer generates them with `/_setit`. When some are already tracked, setup asks once to remove them from the git index; you commit that.
- **Worktrees and workspaces.** Task worktrees use your file from the main checkout. In a [workspace](#workspace-several-projects) the only local file is in the root and applies to every project; one inside a project is `BLOCKED:`.

In a [separate seh repo](#config-files) the team config is two files and there is a second local file per project, so the question above differs: all projects, this project, only me, or only me in this project ([Later runs](#later-runs)).

Credentials do not go here; they stay in `harness.credentials.local.json` ([trackers](trackers.md)).

## After a package update

Run install again from the same source, then ask for setup (`/_setit`), so generated files match the installed templates (`.seh/VERSION` vs `seh.generatedFrom`). That regeneration copies the work skills and deletes leftover live `seh-feature` and the old `seh-*` skills. It does not rewrite project `AGENTS.md`.

```text
npx se-harness@latest install
```

Then ask the assistant, in the project, to set it up (`/_setit`). This one skill has to be named explicitly, because the other skills do not exist until setup has run.

- **Pin the version you want.** `npx` may reuse a cached copy of an unpinned package. Use `se-harness@latest` or `se-harness@<version>` for npm, and `github:meehow-halas/se-harness#<tag>` for GitHub. Check the printed `seh install: OK <version>` line.
- **No need to repeat `--prefix`.** A reinstall without the flag keeps the prefix from `.seh/PREFIX`. Pass `--prefix` only to change it.
- `.seh/` (including `.seh/scripts/`) is replaced right away. Live agents, work skills, and rules change only when `/_setit` regenerates them.

### Force a reinstall when the version did not change

`seh install` always overwrites `.seh/` and the `/_setit` skill. It does not compare versions. `/_setit` regenerates live files only when `.seh/VERSION` differs from `seh.generatedFrom` (or the prefix changed). To regenerate everything anyway, for example after a hand edit to a live agent or when installing from a branch whose version was not bumped:

1. Run `seh install` as above.
2. In `harness.config.json`, set `seh.generatedFrom` to `""` (in a [separate seh repo](#separate-seh-repo): the shared file in the root).
3. Ask for setup again (`/_setit`). It sees the mismatch and regenerates live agents, work skills, and rule packs in every host tree. Your config values, including role models, are kept.

## Workspace: several projects

One install for several projects. Each project below the **workspace root** is its own git repo with its own `origin`, base branch, worktrees and PRs. A project may also have no git repo: setup adds it only when you name it, and its tasks run without git. There are two variants, one per workspace:

| Variant | Root | SE Harness files of a project | Choose it when |
|---------|------|-------------------------------|----------------|
| Files in the projects | not a git repo | in that project's repo | specs, logs and config belong next to the code and may be committed there |
| [Separate seh repo](#separate-seh-repo) | its own git repo, needed only when SE Harness [commits there](#git-of-the-seh-repo) | in the root, under `projects/<name>/` | project repos must hold only code |

This section describes files in the projects; [Separate seh repo](#separate-seh-repo) lists what differs.

```text
shop/                      workspace root: .seh/, host files, seh.workspace.json, AGENTS.md
├── api/                   git repo: harness.config.json, docs/, CHANGELOG.md
└── apps/web/              git repo: harness.config.json, docs/, CHANGELOG.md
```

Run `seh install` in the root, open the assistant on the root, and run `/_setit`:

1. It lists the first-level git repos and offers the workspace. You accept, drop entries, rename a project or add a deeper repo. A subdirectory with its own `.seh/` is left out: seh is installed only in the root. With a `harness.config.json` it can join a [separate seh repo](#separate-seh-repo), after its files have [moved](#move-seh-files-_moveit). If you decline, the normal single-project setup runs.
2. It writes the registry:

   ```json
   { "projects": { "api": "api", "web": "apps/web" } }
   ```

3. Role models are asked once. The other questions are asked per project, with the previous project's answer offered. Each project gets its own `harness.config.json`, tracker connection and credentials file. Nothing is inherited.
4. Agents, skills, rule packs and lessons are generated once, in the root. Rules are scoped to the projects that use them (`.seh/scripts/assemble` writes the rules and prints the proposed `## Workspace` section). Each `AGENTS.md` (root and projects) is shown before it is written. Nothing is committed in any repo.

Later runs of `/_setit` in the root: a change asks which project; add a project when you want it; removing one drops it from the registry and the generated rules and leaves its files. After a package update, one run regenerates the root files for all projects.

How to work in it: [Workspace](workflow.md#workspace). `seh uninstall` runs in the root and removes nothing inside projects.

### Limits per host

Files in the projects, checked 2026-12-04 with headless runs; Codex from its documentation only, never run.

| Host | What to expect |
|------|----------------|
| Claude Code | A project's instructions load through its `CLAUDE.md`. `cd <dir> && git` asks for approval even with allow rules; seh uses `git -C <dir>`. Edits in task worktrees prompt, as in a single project. |
| Cursor Agent | Project `AGENTS.md` is reached through the pointer rule only. Rules attach on file reads, not shell reads. Commands outside your allowlist are rejected in print mode; no seh script was seen running from inside a project. `.seh/` shows up in search. |
| OpenCode | All project rules are always loaded. `.seh/` shows up in search. The session-start update notice was not observed under `opencode run` (also in a single project). |
| OMP | Project `AGENTS.md` is reached through the pointer rule only; rule scope is advisory. |
| Codex | Trust the root and review the hook in `/hooks`. No path-scoped rules. Writes to a project's `.git` (task worktrees) are unverified. |

On Claude Code, allow rules that keep a workspace run from stopping on every script and git call (adjust to your policy; not verified as a complete set):

```json
{ "permissions": { "allow": ["Bash(.seh/scripts/*)", "Bash(git -C:*)"] } }
```

`Bash(git -C:*)` allows every git command in any directory. Leave it out if you want to approve git yourself.

## Separate seh repo

The workspace root is the **seh repo**: it holds every SE Harness file, and project repos hold only code. It is a git repo of its own when SE Harness [commits there](#git-of-the-seh-repo); without git the files are only on your machine and have no history. It is on only when `seh.workspace.json` has the `artifacts` key, and it applies to the whole workspace. A single project uses it as a workspace with one project.

> Before this release, this mode was not run end to end on any host: no setup, spec, implementation or review inside an assistant. The scripts have automated tests. On the hosts, only search, edits in a task worktree, rule and `AGENTS.md` loading, the run-gate hook and `git -C` were probed, on a mock repo ([Limits](#limits-in-this-mode)). Moving files with [`/_moveit`](#move-seh-files-_moveit) was not run on a host either.

```text
shop-seh/                     seh repo (workspace root)
├── .seh/  .claude/  …        as in any workspace
├── seh.workspace.json
├── harness.config.json       shared team config
├── harness.config.local.json optional, ignored
├── .gitignore                /app/
├── .ignore                   !/app/
├── AGENTS.md  CLAUDE.md
├── projects/app/             SE Harness files of project app
│   ├── harness.config.project.json
│   ├── harness.config.project.local.json   optional, ignored
│   ├── AGENTS.md  CHANGELOG.md
│   └── docs/                 features, prompt, feature-log, designs, prd.md, lessons…
└── app/                      project repo: code only, its own origin
```

In this mode every SE Harness path of a project in these docs (`harness.credentials.local.json`, `docs/…`, the PRD, `CHANGELOG.md`) means a path in `projects/<name>/`; for `harness.config.json` see [Config files](#config-files). The project's own `AGENTS.md`, `CLAUDE.md` and `CHANGELOG.md` are only read.

### Config files

Shared values are written once; each project keeps only its own. A project's config is composed from four files, a later one wins:

| # | File | Holds |
|---|------|-------|
| 1 | `harness.config.json` (root) | the team's values, committed |
| 2 | `projects/<name>/harness.config.project.json` | the project's own values and exceptions, committed |
| 3 | `harness.config.local.json` (root) | your values for every project, ignored, optional |
| 4 | `projects/<name>/harness.config.project.local.json` | your values for one project, ignored, optional |

For example, the shared file:

```json
{ "agents": { "contentLanguage": "en", "commitTrailer": "Assisted-by: seh", "tracker": { "kind": "jira", "url": "https://example.atlassian.net", "projectKey": "SHOP" } } }
```

and `projects/docs-site/harness.config.project.json`:

```json
{ "product": "Docs site", "agents": { "baseBranch": "main", "contentLanguage": "pl", "tracker": null } }
```

(both shortened). `docs-site` writes in Polish, keeps the trailer and has no tracker.

- Objects merge key by key; arrays and other values replace. Role `rules` and `checklist` are added, shared entries first; one project cannot switch a shared rule off.
- `"tracker": null` in a project file: that project has no tracker. `"tracker": {}`: the shared one, and setup has asked. Only the differences, or a whole block of another `kind`, override it.
- Some keys belong to one file only (for example `baseBranch` to the project file, models to the shared file). A key in the wrong file, a missing shared or project file, or an old full `harness.config.json` in `projects/<name>/` is `BLOCKED:`. A project's error stops only that project, a shared file's error stops all.
- `.seh/scripts/config --project <name> get <key>` prints the value that applies, `where <key>` the file it comes from. The full key table: `.seh/references/harness.config.md`, **Shared config**.
- The two local files take only the keys of [Local user settings](#local-user-settings); the per-project one takes no models.

### Git of the seh repo

Where the files are and whether git keeps them are two settings. The registry says where; `agents.artifactsGit` in the shared `harness.config.json` says what git does:

```json
{ "agents": { "artifactsGit": { "baseBranch": "main", "commit": true, "push": true } } }
```

| Setting | SE Harness does | Root has to be a git repo |
|---------|-----------------|---------------------------|
| `"baseBranch": ""` | nothing with git | no |
| `baseBranch` set, `"commit": false` | does not commit or push | no |
| `baseBranch` set, `"push": false` | commits, does not push | yes |
| `baseBranch` set, `commit` and `push` on (the default) | commits and pushes | yes |

- SE Harness commits only on `baseBranch`. With another branch checked out in the root it is `BLOCKED:`; it never switches the branch, because all sessions share that checkout.
- There are no task branches, worktrees or PRs in the seh repo. `agents.git` and `agents.baseBranch` are about project repos.
- Without `origin`, commits stay local; add one yourself to start pushing.
- `baseBranch` is the team's. `commit` and `push` you can also set only for yourself, in the root `harness.config.local.json`. Ask `/_setit` to change any of them.
- With `commit` on and no git repo in the root, only the saving of SE Harness files is `BLOCKED:`. `/_setit` says so on every run and offers `git init` or to turn `commit` off.
- A workspace set up with `artifacts.commit` / `artifacts.push` in `seh.workspace.json` (an unreleased build): `/_setit` moves them here, after showing you the diff. Until then SE Harness does not commit there.

### Set up

Create the root, put the project repos in subdirectories, run `seh install` there and `/_setit`. If the root is already a git repo, setup offers the seh repo. If it is not, setup asks which variant. For a separate seh repo it then asks one thing, whether to run `git init`, and runs it only after your yes. On a no the SE Harness files stay on your machine, and nothing about commits or pushes is asked.

What differs from the steps above:

- For the whole seh repo, when the root is a git repo: its base branch (setup suggests the branch checked out there), then one question for `commit` and `push` of SE Harness files, both on by default. See [Git of the seh repo](#git-of-the-seh-repo).
- Shared values (harnesses, role models, content language, git operations, change record, an optional project rule) are asked once. Each project is asked its base branch, packs and PRD, then one question: what differs in it.
- The tracker is asked after the files are generated: once for the team, then each other project uses the same one, another or none.
- The registry gets `artifacts` (`dir` defaults to `projects`; setup does not ask about it):

  ```json
  { "artifacts": { "dir": "projects" }, "projects": { "app": "app" } }
  ```

- For each project, `/app/` goes into the root `.gitignore` and `!/app/` into `.ignore`, so the seh repo does not track the code and search from the root still sees it.
- Every host gets a pointer rule per project: read `projects/<name>/AGENTS.md` before working there.
- A project that already has a `harness.config.json` is offered [`/_moveit`](#move-seh-files-_moveit). With no registry yet, one start screen covers `git init`, the base branch, `commit` / `push` and the move.
- A project directory the seh repo already tracks stops setup. Remove it from the index yourself (`git rm -r --cached <dir>` keeps the files), commit, and run setup again.
- Apart from a move you agree to, setup writes nothing in a project repo, makes no `CLAUDE.md` in `projects/<name>/` and commits nothing. Make the first commit of the seh repo yourself, when it is a git repo.

### Move seh files (`/_moveit`)

`/_moveit` moves the seh files of a project (config, specs, prompts, logs, designs, PRD, lessons, credentials) into a separate seh repo, or back into the project. A project without a git repo goes back only when it is the last one and no repo is around it; otherwise run `git init` in it first. It takes the direction from what it finds; you are not asked for it. Setup offers it when a project has files to move. It moves files only, without their git history, and it never commits. When the root is not a git repo, the commit and pull steps below do not apply to it: its files are the only copies, without history.

**Before you start**

- Finish every open task. A task is open when its status is neither `todo` nor `done`, when its branch has work that has not reached the base branch, or when its worktree has uncommitted changes on a task branch or in seh files. Any of those stops the move with the list. A closed task whose branch or clean worktree is still there, and a `todo` task without a branch or worktree, do not.
- Have every project checkout on its base branch (`agents.baseBranch`), and neither a project nor the seh repo behind its upstream: pull first.
- Agree with the team: they push their work and close their tasks. SE Harness cannot see other people's unpushed branches or worktrees. Close your other seh sessions in those projects.
- Only a project with a `harness.config.json` can be moved. Seh files without it are listed by setup with their new place, for you to move by hand.

**Into a separate seh repo**

The project directory has to be inside the seh repo directory. Run `/_moveit` in the project: it prints, and does not run, a block that makes the new directory, moves the project there with its ignored files and linked worktrees, and runs `seh install`. Close the session, paste the block into a terminal, open the assistant in the new directory and run `/_setit`. Do not clone the project instead: a fresh clone lacks the ignored files. To move several projects at once, put them all under the new directory before `/_setit`.

A workspace with files in the projects switches as a whole: ask `/_setit` in the root to move to a separate seh repo, or run `/_moveit` there. An obstacle in any project stops everything. When you add new projects and only some have obstacles, you can move the others now.

**Back into a project**

Run `/_moveit <name>` in the root of the seh repo. The project gets its own `.seh/`, a full `harness.config.json` composed from the shared and the project file, and its files; it leaves `seh.workspace.json`, and the other projects keep working. After the last project the registry is removed and the old seh repo stays as history. Commit the seh files of the project first: after the removal git is the only way back (without git in the root there is none).

**What happens**

1. **Plan.** A read-only check of every project: open tasks, conflicts, files it does not recognise. A task whose state it cannot read is asked about.
2. **Copy.** Files are copied and compared. Nothing is removed yet, and you can commit the copies.
3. **Removal.** One screen with what is copied, what is removed, what stays and the diff of `AGENTS.md`. Nothing is removed before your yes. Then `seh uninstall` runs in a project that had its own `.seh/`; on the way back `seh install` runs.

**What stays**

- Files SE Harness does not recognise: listed, never removed.
- The project's `CHANGELOG.md`. On the way back the seh repo's one is copied only when the project has none.
- The part of `AGENTS.md` / `CLAUDE.md` that is not SE Harness's.
- Three lines in the project's `.gitignore` (`.seh/local/`, `harness.credentials.local.json`, `harness.config.local.json`), so that nobody's token becomes trackable. Remove them once everyone has moved over.
- The PRD, if you choose to keep it in the project. SE Harness then only reads it.

**What you commit**

The summary at the end gives the commands. Into the seh repo: the seh repo first, it holds the only copies, then each project. Back: the seh repo and the project, with `git add -A` in the project because the files are new.

With a protected base branch, commit the project change on a branch and open a PR. After a move into a seh repo, **do not switch the project checkout back to the base or an older branch until that PR is merged**: `.seh/` would return and block the whole workspace.

**The rest of the team**

- After a move into a seh repo: clone the seh repo (later: pull it), pull the project, put it in the directory the registry names, and run `/_moveit <name>` in the root, then `/_setit`. `/_moveit` finishes their clone: after one yes the ignored files (credentials, local settings) move and leftovers are removed. Agent files it does not recognise, for example from an earlier seh version, are listed and stay. If `/_moveit` asks about moving the project back instead, there is nothing to finish in that clone: answer no. A branch from before the move brings `.seh/` back; merge the base branch into it first.
- After a move back: pull the seh repo **first**, then the project (the other order leaves `.seh/` in a registered project, which blocks the workspace). Then run `/_moveit <name>` in the root of the seh repo and `/_setit` in the project.

**Stopped half way.** Run `/_moveit` again, in the same place. It resumes at the next step, keeps the copies and refreshes one whose source changed. A new session asks again before removing anything.

A project with its own `.seh/` needs no `seh uninstall` first: the move runs it at the end. It does not remove files of an earlier setup that it does not recognise as generated; they are listed.

### Project rules

An assistant opened on the root does not load the rules a project keeps for its host, such as `app/.cursor/rules/`. `.seh/scripts/rules-mirror` adds one small rule in the root per project rule, `mirror-<project>-…`, scoped to the files of that project. A mirror holds no rule text: it only asks the agent to read the original and follow it, so whether it is followed depends on the agent, and on Codex the scope is advisory.

`/_setit` runs the script on every run. After a pull in a project, run it yourself in the root:

```sh
.seh/scripts/rules-mirror
```

It picks up the rule directories of every host, in subdirectories of the project too, and from each only the files its hosts load (`.md` or `.mdc`). The rules of a nested package apply to that package only. It skips `seh-*` files, links that lead outside the project, `node_modules`, directories git ignores, nested repos, submodules included, and your own git-ignored files in a shared rule directory. It writes nothing in a project and commits nothing: commit the mirrors in the seh repo (`commit-artifacts` takes all their changes, removals too, when the root `AGENTS.md` is among its paths). A project whose directory is missing keeps its mirrors.

### Fresh clone

The clone of the seh repo holds no project code, no credentials and no live agent files. SE Harness clones nothing.

1. Clone the seh repo.
2. Clone each project into the directory `seh.workspace.json` names.
3. Recreate `harness.credentials.local.json` in `projects/<name>/` for projects with a tracker.
4. Run `/_setit` in the root. A missing project directory stops it: `BLOCKED: project directory missing: …`.

### Later runs

A change of a value that has a shared default, or that a local file may set, asks where: all projects, this project, only me, or only me in this project (only the answers the key allows). Other keys go to their one file without asking.

Change `commit` or `push` only by asking. Adding a project also adds its two ignore lines; removing one deletes them and keeps `projects/<name>/` and the repo; to take the files back into the project use [`/_moveit`](#move-seh-files-_moveit) instead, which keeps the `.gitignore` line. After a removal the directory is no longer ignored, so move it out or add the `.gitignore` line back.

### Limits in this mode

- Not included: branches or PRs in the seh repo, both variants in one workspace, cloning project repos, git submodules.
- [Moving](#move-seh-files-_moveit): no git history, no commits; only projects with a `harness.config.json`; no open tasks. A workspace with files in the projects switches all at once, and there is no switch of a whole workspace back: projects return one by one.
- Probed 2026-12-23 with Claude Code 2.1.356, Cursor Agent 2026.12.15, OpenCode 2.3.0 and OMP 19.8.9, mostly headless and one run per case, one-level project directory: with `.ignore`, content search from the root finds project files; without it, none of the four does (Claude Code's file glob finds them either way). Task worktrees are not in root search results (except Claude Code's file glob). A pointer rule does not guarantee that the file is read; skills and agents read `projects/<name>/AGENTS.md` themselves.
- Codex was not run: search and writes under a project's `.git/` are not promised.

How the work goes: [Separate seh repo in a workspace](workflow.md#separate-seh-repo).

## Gates

Each task names its own checks ([gates](workflow.md#gates)), so setup asks for none. A project may add **standing gates** that apply to every task, or only to `ui` or `bug` tasks; the default is none. Ask `/_setit`, or edit `harness.config.json`:

```json
"agents": {
  "gates": {
    "timeLimit": 180,
    "always": [{ "kind": "command", "text": "the types check", "command": "npm run typecheck", "when": "ui" }]
  }
}
```

The command above is only an example: use your project's own. `timeLimit` is in seconds; it depends on the machine, so you may also set it in `harness.config.local.json`. A standing gate counts toward the three gates of a task.

## Uninstall

Same source as install:

```text
npx se-harness uninstall
npx github:meehow-halas/se-harness uninstall
```

Removes `.seh/` and the install-owned `/_setit` skill from every `skillsDir`. Leaves `harness.config.json` and files `/_setit` already generated (live agents, work skills, rules).

## Rule packs

`/_setit` generates short, path-scoped coding rules from detected frameworks. They are not always-on essay markdown. Ignore packs with `packsIgnored`. First setup may also record **one** optional project rule (a standing instruction beyond packs).

| Pack | Typical detection |
|------|-------------------|
| `javascript` | JS without TypeScript as primary |
| `typescript` | `tsconfig` / TypeScript sources |
| `react-native` | React Native / Expo |
| `angular` | Angular |
| `nextjs` | Next.js |
| `python` | Python project files |
| `django` | Django |
| `fastapi` | FastAPI |
| `csharp` | `.csproj` / `.sln` / `.slnx`, `global.json`, `Directory.Build.props`, or `.cs` sources |
| `aspnetcore` | ASP.NET Core (Web / Razor / Blazor SDK, `Microsoft.AspNetCore.*` reference) |
| `efcore` | `Microsoft.EntityFrameworkCore*` package reference |
| `mkdocs` | `mkdocs.yml` / `mkdocs.yaml` |
| `docusaurus` | `docusaurus.config.*` or `@docusaurus/core` |
| `docs` | together with `mkdocs` or `docusaurus` |
| `ux-a11y` | UI stack (React Native, Angular, Next.js; React, Vue or Svelte; Django templates; Razor or Blazor). Accessibility, UI states, touch and i18n; scoped to UI files. A rule listed under **Deviations from ux-a11y** in a `ready` `docs/designs/ux-conventions.md` is not a Consultant finding |

### Docs-as-code projects

Documentation kept as code and built by MkDocs or Docusaurus, alone or inside an application repo, uses the same flow. The docs packs apply only to the detected docs directories (plus the generator’s config files), and setup names the docs check commands it found. The generator’s default directory is `docs/`, where SE Harness also keeps specs, logs and lessons: setup then shows the config change that keeps them out of the site (`exclude_docs`, or the Docusaurus docs `exclude`) and applies it only if you say yes. Not in a [separate seh repo](#separate-seh-repo): those files are not in the project's `docs/`.

A task that changes only documentation pages is `type: feature` (new or changed content) or `bug` (wrong or broken content). In a task that changes both code and pages, the code keeps the usual code rules. A docs-only task needs no new automated test. Changes to content or navigation entries are `ui: false`; `ui: true` only when the task changes the site’s components, theme or interaction. Its spec names the audience, the document type and the source of truth. The checks are your own (for example `mkdocs build --strict`, `docusaurus build`, `vale`, `markdownlint`); SE Harness ships none. A project with no check command at all gets `no project checks` in the log, and the Consultant review is then the only quality gate during implementation.

## Git and language

Base branch is `agents.baseBranch` (first setup; suggested default `dev`). Scripts do not guess `main`, `master`, or the current checkout.

With git enabled, Implementer and Reviewer always work in a git worktree: `$(git rev-parse --git-common-dir)/seh-worktrees/<task>` (for `~/projects/my-app` that is `~/projects/my-app/.git/seh-worktrees/001-login`). `start-task` does not switch the caller’s checkout. `return-to-base` from an SE Harness worktree removes it. Lifecycle, when a worktree stays, and manual cleanup: [Git worktrees](worktrees.md).

Allowlisted git/`gh` goes through `.seh/scripts/` only: `start-task`, `commit-task`, `push-task`, `open-pr`, `update-from-base`, `return-to-base`, plus `pr-state` (read-only), `next-task` (new task number; changes no refs, writes only a counter in `.git/`) and `merge-pr` (used only by `/_shipit` sessions). Jira Cloud REST goes through `.seh/scripts/jira`; Azure DevOps REST through `.seh/scripts/ado`. No rebase, reset, or force in project repos. In a [separate seh repo](#separate-seh-repo), `commit-artifacts` also commits and pushes; when the remote is ahead it rebases its waiting commits in a temporary worktree, and it never forces. SE Harness merges a PR only in `/_shipit`.

**Git disabled.** Set `agents.baseBranch` to an empty value (in `/_setit`) for a project without git. Agents then skip branch, worktree, commit, push, PR, and merge steps and work in your checkout. Statuses run the same way, and the Reviewer sets `done` after acceptance. Several keys run one after another in the current session, in dependency order. `/_shipit` needs git and stops. To switch off only some git steps, use [git operations](#git-operations).

## What SE Harness may do

Three setup questions decide what SE Harness does on your behalf: [the change record](#change-record), [git operations](#git-operations), and, with Jira or Azure DevOps, [tracker write actions](trackers.md#write-actions). Off means **not automatically**: you can still [ask for it](#on-your-request).

### Change record

`agents.reportChange`: whether SE Harness writes a line to the project-root `CHANGELOG.md` (in a [separate seh repo](#separate-seh-repo): the one in `projects/<name>/`) after acceptance. Yes / no. Setup proposes yes when that file exists, otherwise no, and waits for your answer. A config without the key behaves as yes until a later `/_setit` asks.

### Git operations

`agents.git`: asked in one question, only when git is connected and `agents.baseBranch` is set. Nothing is preselected. Reply for example `all`, `none`, or `worktree, commit`.

Each operation needs every one above it in the table. If your reply breaks that chain, setup shows the corrected set and asks you to confirm. A config with a base branch and no `agents.git` has all four on until a later `/_setit` asks.

| Operation | On: SE Harness | Off |
|-----------|----------------|-----|
| `worktree` | creates the task branch and [worktree](worktrees.md) | Work happens in your checkout. Several keys run one after another in the current session, with no session per task. |
| `commit` | commits accepted changes | Changes stay uncommitted. A worktree with such changes is kept, and the Reviewer prints its path and branch. The change record is still written when it is on. |
| `push` | pushes the task branch | The commit stays local. |
| `pr` | opens the pull request, and merges it in `/_shipit` | The branch is pushed; there is no PR. |

The Reviewer runs the operations that are on and tells you what is left to you. SE Harness does not do a skipped step some other way. `done` means accepted and every operation that is on has finished. `/_shipit` needs all four, otherwise: `BLOCKED: /_shipit needs worktree, commit, push and pr enabled — change them in /_setit`.

### On your request

When you explicitly ask for something that is off, SE Harness does it, for that one call. Say it in the session, or in the request that starts a run:

```text
implement MT-01, and create a worktree for it
write a spec for password reset and also copy the spec to PROJ-12
```

- Your words are passed on verbatim (`--user-request "<your words>"` on the script). SE Harness never adds this for its own steps, in any mode. Your config does not change.
- **Git:** works for creating the worktree, commit, push and opening the PR. It runs the operation you asked for even when an earlier one is off. With `worktree` off, a commit you ask for while on the base branch creates the task branch in your checkout, switches to it and commits there. On another checked-out branch it commits there, whatever its name, and `push-task` and `open-pr` use that branch. It does not work with git disabled, does not let anything merge outside `/_shipit`, and does not satisfy the `/_shipit` requirement.
- **Tracker:** the write is a one-off copy. Repo files stay the source for that action, nothing is synced, and the local status does not change. If the target field already has content, you are asked before it is overwritten. If the needed mapping is missing, SE Harness lists the values, asks, saves the mapping with your consent and runs the write; the action stays off. A requested read takes every part from the tracker.
- An item created on your request is [bound](trackers.md#binding) to the task.

## Language

Replies follow the language of your latest message. Spec, prompt, log, changelog, and PR text follow `agents.contentLanguage` from config. Status strings stay as configured; do not translate them from the conversation.
