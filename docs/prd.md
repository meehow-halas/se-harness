# Product: seh

A layer for software engineering work in an AI coding assistant, including documentation kept as code (Markdown in git, built by MkDocs or Docusaurus) as a supported project kind. Supported hosts in this version are **Claude Code**, **Cursor Agent**, **OpenCode**, **Codex**, and **OMP** (oh-my-pi, `omp`). A later host is a row in `references/hosts.json` plus a format adapter, not a second product. It ships **skills**, **agents**, **rule packs**, and a **small CLI** so a project can specify, implement (with a quality loop), and review work without each agent inventing its own process.

The product and CLI binary are **`seh`**. The npm package is **`se-harness`**.

This PRD wins whenever old agent files or chat history disagree.

## Package source layout

Published product sources live in this repo at the package root. Do not invent a wrapping `templates/` directory.

| Directory | Role |
|-----------|------|
| `agents/` | The six product agents: Architect, Designer, Critic, Implementer, Consultant, Reviewer. |
| `packs/` | Framework rule packs (JS/TS, React Native, Angular, Next.js, Python, Django, FastAPI, C#, ASP.NET Core, EF Core), the docs packs (`docs`, `mkdocs`, `docusaurus`) and the `ux-a11y` pack for UI files. |
| `skills/` | Skill templates, including `/<prefix>setit`. |
| `brainstorm/` | Round templates: member, persona output format, facilitator (collect only), report, app-context skeleton. Not product agents and not in `agents/`. |
| `references/` | Extra file templates (spec / prompt / log shapes, config skeleton, `BLOCKED` format, the consumer `AGENTS.md` template, `hosts.json`, and the like). `hosts.json` rows are data: besides the path fields they carry `modelSuggest` (per role, including `designer`, which equals the row's `implementer` value), and also `agentFormat` (agent file adapter, e.g. `codex-toml` or `omp-md`), `hooksShape` (e.g. `omp-extension`), optional `skillDedupe` (`omp-settings`: setup suppresses OMP aliases of seh skills read from other hosts’ directories, see **Runtime config and generated files**), and optional `hooksMatcher` (session-start matcher string, e.g. Codex `startup\|resume`), `invokePrefix` (`$` for Codex, `/` for the others) and `skillHide` (how a work skill is hidden from auto-invocation: `frontmatter` for Cursor, OpenCode and OMP, or `openai-yaml` for Codex), `rulesIndex` (`agents-md`: rules are not loaded from `rulesDir`, so setup keeps a seh-managed pointer section in `AGENTS.md`). Code reads these fields; it does not branch on a host `id`. `orchestration.md` is the orchestration contract of the session that runs a work skill (launch payload, mode and language passing, stop on `BLOCKED:` / `Q<n>`, store read after an agent, guard, fan-out child line); see **Modes**. |
| `scripts/` | POSIX `sh` helpers (git/`gh` allowlist, session update check, fan-out planner `fanout-plan`, sehd session start `session-spawn`). Copied into `.seh/scripts/`. Not the `seh` CLI. |
| `src/` | CLI (`install` / `uninstall` only). Not copied into `.seh/`. |

`docs/` is this product’s own documentation. It is not copied into a consuming project’s `.seh/`.

`seh install` copies `agents/`, `packs/`, `skills/`, `brainstorm/`, `references/`, and `scripts/` into the target project’s `.seh/` under the **same names**, writes `.seh/VERSION` (the package version), and writes the live `/<prefix>setit` skill from `skills/` into **every** `skillsDir` listed in `references/hosts.json`. Those directory names in this package **are** the payload: do not keep a second internal tree and remap on copy. When this repo is implemented, write product files in these directories so a consuming repo receives `.seh/agents/`, `.seh/packs/`, `.seh/skills/`, `.seh/brainstorm/`, `.seh/references/`, and `.seh/scripts/`.

## Binding user flow

This sequence is the product contract. Templates, CLI, and skills must implement it. There is no other supported way to adopt `seh`.

**Fresh clone.** `.seh/` is committed in the project repo (see decision 36). A clone that already has it runs `/<prefix>setit` directly, without `seh install`. The guard stops only when `.seh/VERSION` or the live agents are out of date.

The user is in **their** project directory. The assistant is open on that project. Nothing is installed on the machine.

**Second layout: workspace.** The same flow (steps 1–4) is also run in a **workspace**: a directory that is not a git repo and holds projects, each in a directory of its own, usually a git repo (**Projects without a repo**). `seh install` and `/<prefix>setit` run in that root. Everything that differs is in **Workspace**; without a workspace this document reads as written. A workspace can also keep every seh file in the root, which is then a git repo of its own (**Separate artifacts repo**, under **Workspace**).

### 1. Bootstrap

Exactly one of:

```text
# npm
npx se-harness install

# GitHub (the seh repo; #ref is an optional tag, branch, or commit)
npx github:meehow-halas/se-harness install
npx github:meehow-halas/se-harness#<ref> install
npx https://github.com/meehow-halas/se-harness install
```

**Skill-name prefix.** `seh install --prefix P` (default `_`; allowed characters letters, digits, `_`, `-`; `--prefix ""` for none) sets a prefix for every skill name. Source names in `skills/` have no prefix (`setit`, `planit`, `designit`, `doit`, `checkit`, `runit`, `shipit`, `scopeit`, `grillit`, `testit`, `startit`, `moveit`); the live directory and the frontmatter `name:` (the slash command) are `<prefix><name>`, so the default commands are `/_setit`, `/_planit`, `/_designit`, `/_doit`, `/_checkit`, `/_runit`, `/_shipit`, `/_scopeit`, `/_grillit`, `/_testit`, `/_startit`, `/_moveit`. Install writes the prefix to `.seh/PREFIX` and replaces the token `{{prefix}}` with it in every text file it copies into `.seh/`. `seh uninstall` reads `.seh/PREFIX` and takes no `--prefix`. Installing again without `--prefix` keeps the prefix in `.seh/PREFIX` (default `_` only when that file is missing or holds a disallowed value). Installing again with another prefix removes the old install-owned setup skill (and its host command). The setup skill was named `setit-se` before 4.0.0: `seh install` removes `<prefix>setit-se` (skill and host command, under the stored and the new prefix) and then prints `seh install: /<old prefix>setit-se is now /<prefix>setit`; `seh uninstall` removes both names; setup drops the OMP aliases of the old name. There is no alias command. `/<prefix>setit` generates the work skills as `<prefix><name>`, records `seh.generatedPrefix`, and removes live skills made with an earlier prefix (every work skill, `designit` included) or the pre-prefix `seh-*` names.

`meehow-halas/se-harness` is the GitHub repository that publishes the `se-harness` package (`seh` CLI). A git HTTPS URL is the same as `github:meehow-halas/se-harness`. npm and GitHub are first-class and equivalent.

**Required result:** `.seh/` and the project skill `/<prefix>setit` in every supported host `skillsDir` (today `.claude/skills/<prefix>setit`, `.cursor/skills/<prefix>setit`, `.opencode/skills/<prefix>setit`, `.omp/skills/<prefix>setit`, and `.agents/skills/<prefix>setit` for Codex), plus a host command `<commandsDir>/<prefix>setit.md` for every row that has `commandsDir` (today OpenCode, `.opencode/commands/`, and OMP, `.omp/commands/`, where a skill is not a slash command). On OMP a skill is also reachable as `/skill:<name>`. Codex has no `commandsDir` (its only custom-prompt location is machine-wide, which is out); a user invokes a skill there as `$<prefix>setit` (or picks it in `/skills`). Docs and skill text use the row's `invokePrefix` (`$` for Codex, `/` elsewhere) in front of the skill name; `/<prefix>…` in this PRD reads as that. Setup is **not** done. `/<prefix>runit`, `/<prefix>shipit`, `/<prefix>planit`, `/<prefix>designit`, `/<prefix>doit`, `/<prefix>checkit`, `/<prefix>scopeit`, `/<prefix>grillit`, `/<prefix>testit`, `/<prefix>startit`, and `/<prefix>moveit` do not exist yet and must not be offered. `/<prefix>setit` is the skill that finishes first-time setup and later changes the same config.

### 2. Finish setup

The user runs `/<prefix>setit` in the assistant. That is the only way to finish first-time setup. The CLI does not configure the project.

The skill reads the repo and `.seh/`. It looks for a project PRD and only detects it: an existing PRD is used as is (never overwritten) and registered in `agents.docs`. It states the inferences it makes so the user can object. If there is no PRD it asks no product questions at this point; the last step of the first run runs the `/<prefix>scopeit` create procedure (read from `.seh/skills/scopeit/SKILL.md`), which always leaves `docs/prd.md`, also with only `TBD` sections. It asks one question at a time only for what the repo (and that PRD) do not decide: role models per host (`agents.roles.<role>.model` keyed by `hosts.json` `id`), content language, the base git branch (`agents.baseBranch`; suggested default `dev`; not asked when the project has no git repo, and the user may answer “no git” — see **Git disabled**), which git operations seh runs (`agents.git`; only with a base branch), whether seh writes `CHANGELOG.md` (`agents.reportChange`), an optional project rule (explained in that question so the user knows what it is for), then Jira yes/no (for a connected tracker, also which tracker writes seh runs). It always handles project-root `AGENTS.md` and `CLAUDE.md` in every combination (neither, only one, or both): merge what exists, then merge with the seh agents-file template, show the proposed `AGENTS.md`, and write only after the user accepts. It does not commit.

**Required result:** a project PRD (`docs/prd.md` when it had to be created by the closing `/<prefix>scopeit` step, otherwise the one already in the repo), `harness.config.json`, agents, remaining skills, rule packs, and a project-root `AGENTS.md` (accepted on first run) — including when the project originally had only `CLAUDE.md`. `CLAUDE.md` exists after this step when the project originally had a `.claude/` directory **and/or** a `CLAUDE.md` (symlink to `AGENTS.md` when the host can create one; otherwise an independent file with the same accepted body). Until this step has produced `harness.config.json`, work skills must stop and tell the user to run `/<prefix>setit`. If `harness.config.json` exists but `.seh/VERSION` does not match `seh.generatedFrom`, work skills must stop the same way and tell the user to run `/<prefix>setit` so generated files match the installed templates. If step 1 was skipped, `/<prefix>setit` stops and tells the user to run `seh install` here, then `/<prefix>setit` again.

A later `/<prefix>setit` does not repeat first-run setup. If a role `model` is still a string or the map is missing a host `id`, it finishes that map first. If `.seh/VERSION` does not match `seh.generatedFrom` in `harness.config.json` (for an empty one see **What `/<prefix>setit` does**), it regenerates live agents, work skills, and rule packs from the current `.seh/` first (not the project PRD, not `AGENTS.md`), tells the user the package templates changed, then changes parameters (models, statuses, ignored packs, tracker, base branch, git operations, change record, …) one at a time.

### 3. Work

Only after step 2:

| Intent | Command |
|--------|---------|
| Full path | `/<prefix>runit` plus what to build |
| Many specced tasks, merged, in dependency order | `/<prefix>shipit` (keys, or all `todo`) |
| Spec only | `/<prefix>planit` |
| UX/UI design only: before the spec, or a UI change to an unfinished task | `/<prefix>designit` |
| Implementation only | `/<prefix>doit` (one task or a list) |
| One review | `/<prefix>checkit` (one task or a list) |
| Change parameters or Jira | `/<prefix>setit` |
| Personae | `/<prefix>grillit` |
| Manual testing of a task | `/<prefix>testit` |
| What can I do here, by team role | `/<prefix>startit` |

After an accepted review the Reviewer sets `done` and runs every enabled git operation: commit, push, PR (see **Git**; git disabled: change record and `done` only). That is the end of the feature. A switched-off operation is left to the user and named in the report. The user merges the GitHub PR; the merge does not change the task status. Exception: a run launched by `/<prefix>shipit` (fan-out child with `Auto-merge: yes`) ends with the Reviewer merging the PR via `merge-pr`.

### 4. Remove bootstrap (optional)

Same source as step 1:

```text
npx se-harness uninstall
npx github:meehow-halas/se-harness uninstall
```

Removes `.seh/` and the install-owned `/<prefix>setit` skill. Leaves `harness.config.json` and files `/<prefix>setit` generated.

## How it runs

`seh` is **never** installed globally (`npm install -g` is out). **Never** write skills, templates, or a CLI to `~/.claude/`, `~/.cursor/`, `~/.config/opencode/`, `~/.codex/`, `~/.omp/`, or any other machine-wide location.

The product and CLI binary are **`seh`**. The npm package is **`se-harness`**. Run the CLI only in the target project. Pick one source in step 1 and reuse it in step 4.

These two commands are the entire `seh` CLI in v1. They are idempotent.

### What `seh install` writes

Into **this project only**:

| Path | Role |
|------|------|
| `.seh/` | Working copy of `agents/`, `packs/`, `skills/`, `brainstorm/`, `references/`, and `scripts/` from the package, plus `.seh/VERSION` (package version). |
| Project skill `/<prefix>setit` | First-time configuration and later parameter changes (binding flow steps 2 and 3). Written into **every** `skillsDir` in `references/hosts.json`. |
| Host command `/<prefix>setit` | Only for rows with `commandsDir` (today OpenCode and OMP, `.omp/commands/`). `<commandsDir>/<prefix>setit.md` from `references/host-command.md`: a thin wrapper that tells the assistant to load the `<prefix>setit` skill, names the host row (`Host: <id>`), and passes `$ARGUMENTS`. No procedure of its own. |
| Host session-start hook | One install-owned command that runs `.seh/scripts/check-update`. Merged into each host’s `hooksFile` from `references/hosts.json` (today `.claude/settings.json` `SessionStart`, `.cursor/hooks.json` `sessionStart`, the OpenCode plugin `.opencode/plugins/seh-check-update.js`, the OMP extension `.omp/extensions/seh-check-update.js` (`session_start` runs `.seh/scripts/check-update --host omp`, non-empty output shown with `ctx.ui.notify`; OMP loads project extensions without a trust prompt), and Codex `.codex/hooks.json` `SessionStart` with matcher `startup\|resume`, same nested shape as Claude Code). Does not overwrite other hooks or other keys in that file. Codex loads project hooks only in a trusted project, and the user must review the hook in `/hooks` before it runs; `/<prefix>setit` tells the user this. |
| Run-gate hooks | Per host (see **Run gate**): `UserPromptSubmit` and `Stop` in `.claude/settings.json` and `.codex/hooks.json`, `beforeSubmitPrompt` and `stop` in `.cursor/hooks.json`, and the files `.opencode/plugins/seh-run-gate.js` and `.omp/extensions/seh-run-gate.js` (marked `seh-managed: run-gate`; a file at that path without the marker is the user's and is left alone). Foreign hooks on the same events are kept. |

That is the full install-owned set. After install, `/<prefix>setit` is invocable. Live agents, the other skills, rule packs, and `harness.config.json` do **not** exist yet. Install does not generate those live files. If this project already has `harness.config.json` (a later install, for example after a package update), install may print that the user should run `/<prefix>setit` to apply the new templates. It still does not generate them itself.

Install also ensures the project-root `.gitignore` contains `.seh/local/` (per-clone state), `harness.credentials.local.json`, `harness.config.local.json` and the six live agent files of every `hosts.json` row (`<agentsDir>/<role>.md`, `.toml` on `codex-toml`; they carry the user’s models, see **Local user settings**) (creates the file if missing). `.seh/` itself is committed, not ignored: install removes a `.seh/` line written in the forms `.seh`, `.seh/`, `/.seh`, `/.seh/` (and prints that `.seh/` belongs in the commit), keeps every other line unchanged, and warns about any other rule that still ignores `.seh/` files. This is not uninstall-owned: `seh uninstall` does not edit `.gitignore`.

`seh uninstall` removes that same set (`.seh/`, the install-owned `/<prefix>setit` skill in every `skillsDir`, its host command in every `commandsDir`, the install-owned hook command from each `hooksFile`, and the OMP extension `.omp/extensions/seh-check-update.js` only when it is seh’s file). It does not delete `harness.config.json`, files `/<prefix>setit` already generated, or a host hooks file that still has other keys. It does not delete the `skills.ignoredSkills` entries seh wrote to `.omp/settings.json` (setup-owned, like the OpenCode `instructions` glob). If the file has only empty hook lists left (and Cursor’s required `version` key), uninstall deletes that file. The run-gate hooks are removed with them.

On host session start, `.seh/scripts/check-update` compares `.seh/VERSION` to the highest semver git tag on `https://github.com/meehow-halas/se-harness.git`. That GitHub tag is the available version, whether bootstrap used npm or GitHub. It only injects context when the tag is strictly newer. It never runs `seh install`. Installing or updating a new version never happens without the user's explicit yes. The notice names the update as a team change: `seh install`, `/<prefix>setit`, and one PR with the diff of `.seh/` and the generated files. Network, timeout, missing `.seh/VERSION`, or a local version that is already higher: silence (fail-open). Cache under `.seh/local/` (TTL 24h, per clone; install removes the old `.seh/update-check.json`). A later `/<prefix>setit` after a manual install is still required when templates changed.

### What `/<prefix>setit` does

**First run** (no `harness.config.json`): binding flow step 2. Detects the project PRD and registers it in `agents.docs` (no product questions here). Detects a git repo; asks for `agents.baseBranch` (suggested default `dev`) only when there is one, otherwise leaves it empty (git disabled); with a base branch it asks which git operations seh runs (`agents.git`). Asks whether seh writes `CHANGELOG.md` (`agents.reportChange`). Asks first which harnesses are used (`agents.harnesses`, one multiselect; see the Decision 19 exception), then the role models for each selected host (six roles, including the Designer and the Critic; unselected hosts get `modelSuggest` without a question; written to `agents.roles.<role>.model`, so `agents.roles.designer.model`). Writes config (including `seh.generatedFrom` = `.seh/VERSION`) and generates agents, the remaining skills, and rule packs (including `ux-a11y` when a UI stack is detected) from `.seh/` into **every** host tree in `.seh/references/hosts.json`. Live agent files are **copies** into each `agentsDir`, not symlinks to `.seh/agents/`, so the host `model:` frontmatter can be project-specific without editing the install-owned templates. Agent markdown does not interpolate `agents.baseBranch`, `agents.git`, `agents.reportChange`, statuses, tracker write actions, tracker maps, `fetchFields`, content language, or the product line — those are read from `harness.config.json` at run time, and git allowlist operations go through `.seh/scripts/`. Builds project-root `AGENTS.md` from any existing `AGENTS.md` / `CLAUDE.md` plus the seh template (always writes `AGENTS.md`, even if only `CLAUDE.md` was there), writes it only after the user accepts the proposed body, then writes `CLAUDE.md` when `.claude/` was present and/or `CLAUDE.md` already existed (see `/<prefix>setit` detail). Last step, only when no PRD existed: runs the `/<prefix>scopeit` create procedure, then adds `docs/prd.md` to `agents.docs` and sets the one-line `product` (config is already written; only those two keys change).

**Later run** (config already there, also on a fresh clone): see **Local user settings** for the project-or-local question and tracked agent files. An empty `seh.generatedFrom` in an existing config means a project returned by `/<prefix>moveit` or an interrupted setup: setup generates everything, shows no rename message, and runs the first-run `AGENTS.md` / `CLAUDE.md` step only when `AGENTS.md` is missing; questions the config answers are not asked. Otherwise, if `.seh/VERSION` ≠ `seh.generatedFrom`, regenerate live agents, work skills, and rule packs from the current `.seh/` first, set `seh.generatedFrom` to `.seh/VERSION`, and tell the user the installed templates changed (including that `/seh-feature` was renamed to `/<prefix>runit` and leftover live `seh-feature` was removed; do not rewrite `AGENTS.md`). Then change one parameter at a time (including Jira). Do not overwrite keys the user did not confirm. After a confirmed change: rewrite that live agent’s frontmatter in **that host’s** `agentsDir` when one role `model` cell changes; regenerate rule packs when `packsIgnored` (or detected frameworks) change. A config from before the Designer (no `agents.roles.designer`) gets the Designer role map first; an old `agents.designer.enabled` key is ignored, not migrated. Do **not** regenerate agents because `agents.baseBranch`, `agents.git`, `agents.reportChange`, statuses, tracker write actions, tracker maps, `fetchFields`, content language, or the product line changed — those are runtime config.

What a task is checked with is named by the task itself: see **Gates**. The commands are the **project’s own** (test, lint, typecheck; for documentation a docs build, prose lint or link check, when the project has them). seh ships no checker of its own. A project with nothing to run: the gate is a `source` or `human` one, or `none` with a reason; the Consultant is then the only quality gate during implementation.

**Docs-as-code.** In a docs task (one that changes only documentation pages; in a mixed task the code keeps the code rules) the documentation pages are the product: what this PRD says about application or product code applies to them (read-only for the Architect and Designer), and what it says about tests applies to the project’s docs checks. A docs-only change needs no new automated test. Content and navigation-entry changes are `ui: false`; `ui: true` only when the task changes the site’s components, theme or interaction.

## Workspace

One seh install for several projects. Without `seh.workspace.json` nothing in this section applies.

### Layout

- The **workspace root** is not a git repo (except in **Separate artifacts repo**, below). It holds `.seh/`, the host files (skills, agents, rules, hooks, commands), `seh.workspace.json`, a root `AGENTS.md` / `CLAUDE.md`, and the projects as subdirectories. The root is never a project: no `harness.config.json`, task files, PRD, `CHANGELOG.md` or lessons there. In **Separate artifacts repo** the root holds a `harness.config.json`, but it is the team’s shared file (**Shared config**), not a project’s.
- Each **project** is a separate git repo with its own `origin`, base branch, worktrees and PRs, or a directory without git (**Projects without a repo**). Its `harness.config.json`, `harness.credentials.local.json`, `docs/features/`, `docs/prompt/`, `docs/feature-log/`, `docs/designs/`, `docs/tests/`, `docs/brainstorm/`, `docs/run-reports/`, PRD, `CHANGELOG.md` and `docs/lessons/` stay in that repo, as in a single project (except in **Separate artifacts repo**).
- The assistant is opened on the workspace root. A project works with seh only through the workspace: a subdirectory with its own `.seh/` is not a workspace project.
- `seh install` and `seh uninstall` are unchanged and run in the root; uninstall removes the root install-owned set and nothing inside projects.

#### Projects without a repo

A project may have no git repo, in both variants. Git is switched by its `agents.baseBranch`, as in a single project; `agents.git` does not decide whether a repo is needed, because the user can set it locally.

- **Recognised** by path: a project with a repo by its git common dir first, then by the longest registry directory that holds the current one, both before “this is the root”. A repo inside such a project that is not registered is a repo of its own. The project root of a subdirectory is the project directory.
- **Empty `baseBranch`:** as **Git disabled**. Tasks run one by one, also in `fanout-plan`.
- **`baseBranch` set and no repo:** only the git scripts of that project are `BLOCKED:` (`this directory is not a git repository`). `config`, `set-status` and the other projects work; `next-task` numbers from the task directories, `dep-state` reads the checkout, `fanout-plan` answers sequential.
- **Never the repo around it.** Every git operation of a project first checks that the project directory is the top level of its own repo, so that nothing acts on the seh repo, also with `--user-request`.
- Receipts and test output are in the root `.seh/local/`, under the project name. Mirrored rules are found without git; `node_modules` and build directories are left out.
- **Setup:** such a directory is a project only when the user names it; its `baseBranch` stays empty and it gets the ignore lines of any project. `/<prefix>moveit` gives no git command for it.
- **Return:** such a project returns by `/<prefix>moveit` only when it is the last one of the registry and no repo is around its directory; else `plan` and `copy` are `BLOCKED:` with nothing written, until the user runs `git init` there. Elsewhere it would be taken for a part of the repo around it, or for no project of the workspace.

#### Separate artifacts repo

A second variant of the workspace. It is on only when `seh.workspace.json` has the `artifacts` key; without the key the workspace and the single project work as described everywhere else. It applies to the whole workspace, not to single projects. Elsewhere in this document “in this mode” means with the key.

The **workspace root** is the **seh repo**. It holds all seh files; each project repo holds only code. The layout and git are separate decisions: the root must be a git repo only to commit there (`agents.artifactsGit`, **Git of the seh repo** below). Otherwise the seh files are local, without history. A repo around the root is not the seh repo. Whether a project has a repo of its own is independent of the root (**Projects without a repo**).

```text
shop-seh/                     seh repo (workspace root)
├── .seh/  .claude/  …        as in any workspace
├── seh.workspace.json
├── harness.config.json       shared team config
├── harness.config.local.json optional, ignored
├── .gitignore                /app/
├── .ignore                   !/app/
├── AGENTS.md  CLAUDE.md
├── projects/app/             artifacts dir of project app
│   ├── harness.config.project.json
│   ├── harness.config.project.local.json   optional, ignored
│   ├── AGENTS.md  CHANGELOG.md
│   └── docs/                 features, prompt, feature-log, designs, prd.md, lessons…
└── app/                      project repo: code only, its own origin
```

- **Project directory**: the directory the registry names, the project’s own git repo when it has one. Code, tests, checks, version files, worktrees, task branches and PRs are there.
- **Artifacts dir**: `<root>/<artifacts.dir>/<project name>`. It is a plain directory of the seh repo, not a repo, and it is never taken from a task worktree.

**Where each file is.** Every path this document gives relative to a project (`docs/…`, `harness.credentials.local.json`, `CHANGELOG.md`, the PRD) means a path in that project’s artifacts dir. A project’s config is split between files there and in the root: elsewhere in this document a value in a project’s `harness.config.json` means, in this mode, that value in the project’s composed config, and a write to it goes to the file that **Shared config** names.

| File | Place |
|------|-------|
| `harness.config.project.json`, `harness.config.project.local.json` (ignored), `harness.credentials.local.json` (ignored) | artifacts dir |
| `docs/features/`, `docs/prompt/`, `docs/feature-log/`, `docs/designs/` (with `ux-conventions.md`), `docs/archive/` | artifacts dir |
| `docs/tests/`, `docs/brainstorm/`, `docs/run-reports/`, `docs/lessons/` | artifacts dir |
| PRD (`docs/prd.md`), `CHANGELOG.md` written by seh, the project’s seh `AGENTS.md` | artifacts dir |
| `.seh/` (with receipts, run files and test output in `.seh/local/`), host files (skills, agents, rules, hooks, commands), brainstorm member files and app context, lesson rules | root |
| Mirrored project rules (`mirror-*`, see **Mirrored project rules**) | root |
| `harness.config.json` (shared), `seh.workspace.json`, root `AGENTS.md` / `CLAUDE.md`, `harness.config.local.json` (ignored), `.gitignore`, `.ignore` | root |
| Per-clone `next-task` counter, task worktrees | the project’s git common dir, as in any workspace |
| The project’s own `AGENTS.md`, `CLAUDE.md`, `CHANGELOG.md` | project directory, read only (except **Moving seh files**) |

**Paths.** An entry of `agents.docs` is resolved in the artifacts dir; when no file is there, in the project directory (the task worktree for a task), where seh only reads it. The PRD that seh writes is always in the artifacts dir.

**No leak.** seh creates, changes and links none of its files in a project repo, in the checkout or in a worktree: no `.seh` or config symlink, no task file copy, no `.gitignore`, `.ignore`, `CLAUDE.md` or `CHANGELOG.md` line. Task branches keep the task’s name. One exception: after a project’s files moved out, its `.gitignore` keeps `.seh/local/`, `harness.credentials.local.json` and `harness.config.local.json`, so a token in another clone stays ignored; seh does not add those lines there. A move by `/<prefix>moveit` is outside this rule: it edits the project’s `AGENTS.md` / `CLAUDE.md` and `.gitignore`, and on a return writes the project’s seh files there. Commit messages, PR titles and PR bodies describe the change and name the task key; they do not mention seh, its files or the review result, and unfinished blockers go to the report instead of the PR body.

#### Git of the seh repo

`agents.artifactsGit` in the shared file only; it has no `worktree`, task branches or PRs, because all sessions share one checkout and see each other's status at once. `agents.git` and `agents.baseBranch` are about project repos.

```json
{ "agents": { "artifactsGit": { "baseBranch": "main", "commit": true, "push": true } } }
```

| Key | Missing | Meaning |
|-----|---------|---------|
| `baseBranch` | `commit-artifacts` is `BLOCKED:` and names `/<prefix>setit` | the one branch seh commits on; `""` or `null`: git of the seh repo is off |
| `commit` | `true` | seh commits its files |
| `push` | `true` | seh pushes them; works only with `commit` on (`true` with `commit: false` is an off push, not an error) |

The root must be the top level of its own git repo only when `baseBranch` is set and a commit is to be made. A missing repo stops `commit-artifacts` alone; `/<prefix>setit` names it on every run. A wrong type is `BLOCKED:` naming the file and key.

#### Shared config

Only in **Separate artifacts repo**. Shared team values are written once; each project keeps only its own. This section is also the norm for other tools that read the files (such as se-harness-desktop): the files and their format are the only contract, and seh offers them no API or command. `test/config-cases.json` in the seh package repo lists cases “layers → result or error”; such a tool should pass the same ones. A change of the files’ names, places, keys or merging gets a `CHANGELOG.md` entry that starts with `File format:`.

**Detection.** First look for `seh.workspace.json` with `artifacts`, only then for `harness.config.json`. A root with that key is never a project, though it holds a `harness.config.json`: `.seh/scripts/config` itself refuses it, not only the scripts that select a project. Projects come from the registry.

**Layers**, a later one wins:

| # | File | Holds |
|---|------|-------|
| 1 | `<root>/harness.config.json` | shared team config, committed |
| 2 | `<artifacts dir>/harness.config.project.json` | the project’s own values, committed |
| 3 | `<root>/harness.config.local.json` | the user’s values for every project, ignored, optional |
| 4 | `<artifacts dir>/harness.config.project.local.json` | the user’s values for one project, ignored, optional |

**Rules for tools that read the files** (such as se-harness-desktop):

- Git of the seh repo is `agents.artifactsGit`; `artifacts.commit` / `push` in the registry are the old format and mean nothing.
- It is read from the shared file, with `commit` and `push` overridden by the root local file; never from a project file.
- No key or no `baseBranch`: not set up. `""` or `null`: off. Else a missing `commit` or `push` is `true`, and `push` counts only with `commit` on.
- Require a repo in the root only when `baseBranch` is set and `commit` is on; commit only on `baseBranch` and switch no branch.
- A project may have no repo of its own. It needs one only for git on it (`agents.baseBranch` set); run no git command in such a directory, because git there acts on the repo around it.

**Where a key belongs.** A key of the two team files is in one of three groups: shared file only (what the generated files, one set for all projects, depend on, and the tracker offer), project file only (what describes one project), or a shared default that the project may override or extend. The table of keys is in [`references/harness.config.md`](../references/harness.config.md) and nowhere else. A key in the wrong file is `BLOCKED:` naming the file, the key and the right file: in the shared file it stops every project, in a project file only that one. A key the table does not know is not an error, in either team file.

**Local files** have closed lists; any other key is `BLOCKED:`.

| Key | `harness.config.local.json` | `harness.config.project.local.json` |
|-----|-----------------------------|-------------------------------------|
| `agents.git`, `agents.lessons.enabled`, `agents.brainstorm.consult`, `agents.commitTrailer`, `agents.gates.timeLimit` | yes | yes |
| `agents.tracker.user` (skipped when the project has no tracker) | yes | yes |
| `agents.artifactsGit.commit`, `agents.artifactsGit.push` | yes | no: one seh repo for all |
| `agents.roles.<role>.model`, `agents.brainstorm.model` | yes | no: one value for the whole workspace |

**Merge.** The project file goes over the shared one, then the local file, then the project’s local file.

- Objects merge key by key; arrays and other values replace.
- A value that is not an object where a lower layer has an object is `BLOCKED:` naming the key and the file. The one exception is `agents.tracker: null` in the project file.
- `agents.gates.always`, `agents.roles.<role>.rules` and `checklist` are added, not replaced: when both team files have the key, the result is one list, shared entries first (a string counts as a list of one). One project cannot switch a shared rule off.
- `agents.tracker`: in the project file, another `kind` replaces the whole shared block; the same `kind`, or none, merges key by key. A shared block without `kind` but with `url` and `user` is `jira`.
- When a layer sets `agents.git` and none below it does, the missing operations are `true`; with no `agents.git` in any file all four are `true`. The operations form the chain of **Git operations**.

**Removing.** Only `agents.tracker: null` in a project file removes a value: that project has no tracker. In the shared file it is the same as no key. Elsewhere `null` is an ordinary value, and every other key has its own empty value (`commitTrailer` `""`, a switch `false`).

**Missing, old and misplaced files.** The messages name the file and, when setup is the fix, say to run `/<prefix>setit` in the root.

| Case | Stops |
|------|-------|
| Shared file missing or unreadable JSON | every project |
| A project’s `harness.config.project.json` missing or unreadable JSON | that project; the others work |
| A `harness.config.json` in an artifacts dir (the old full config; it is not read) | that project, until `/<prefix>setit` replaces it |
| Error in `harness.config.local.json` | every project |
| Error in `harness.config.project.local.json` | that project |
| `harness.config.local.json` in a project repo or an artifacts dir | that project |
| `harness.config.project.json` or `harness.config.project.local.json` in a project repo | that project |
| `harness.config.project.json` or `harness.config.project.local.json` in the root | every project |

A missing local file, one or both, is normal.

**Writing.** After the first run, a change of a key with a shared default, or of one a local file may set, goes to the file the user picks (**Local user settings**, **Setup**); any other key is written to its one place. The composed config is never written back to any file. Exceptions to the question:

- **Role rules** that `/<prefix>learnthelesson` records: a new rule goes to the project file, to the shared file only when the lesson applies to every project; the acceptance table names the file. A change or removal goes to the file that holds the rule (both when both do), after saying that a shared rule affects every project.
- **Tracker mapping** added during work (**Tracker write actions**) goes to the project file.

**Tracker entry of a project.** While the shared file has a tracker, a project file says what its project does with it: `"tracker": {}` (the same one), only the differences, another whole block, or `null` (none). No `agents.tracker` key means the project has not been asked: it inherits the shared tracker, and a later setup asks it. Setup keeps `{}` although it changes no value.

**Removing the tracker.** For one project: `"tracker": null` in its project file. For all projects: the shared block and every project file’s `agents.tracker` entry are dropped.

### Registry (`seh.workspace.json`)

Written in the root by `/<prefix>setit` after the user accepts the list; changed only by a later `/<prefix>setit`, and by `/<prefix>moveit` when it returns a project (**Moving seh files**).

```json
{ "projects": { "api": "api", "web": "apps/web" } }
```

- Key = **project name**: letters, digits, `.`, `_`, `-`, starting with a letter or digit; unique. Default: the directory name.
- Value = **project directory**: relative to the root, without `..`; unique; an existing directory below the root, with no `.seh/` of its own, that is the top level of its own git repo or is in no repo but the root’s. A directory inside any other repo is an error. Setup lists first-level repos; a deeper one, or one without a repo, only when the user names it.
- `.seh/scripts/workspace.cjs projects <root>` prints one line per project, tab-separated: name, directory, git common dir (empty for a project without a repo), artifacts dir.
- Unreadable JSON, an empty `projects` map or an entry that breaks a rule: `BLOCKED:` naming the file and the entry — run `/<prefix>setit`.

**`artifacts`** (optional, turns on **Separate artifacts repo**):

```json
{ "artifacts": { "dir": "projects" }, "projects": { "app": "app" } }
```

| Key | Default | Meaning |
|-----|---------|---------|
| `dir` | `projects` | Parent of the artifacts dirs, relative to the root, without `..`. It overlaps no project directory: not equal to one, not inside one, not containing one; the same holds for each artifacts dir. |

`commit` and `push` in it are the old place of `agents.artifactsGit`: scripts accept any value and ignore it until `/<prefix>setit` moves them. The registry does not require the root to be a git repo.

Each wrong entry is `BLOCKED: <reason> — run /<prefix>setit in the workspace root`:

| Wrong | `<reason>` |
|-------|------------|
| `artifacts` is not an object | `seh.workspace.json artifacts: must be an object` |
| Any other key in it | `seh.workspace.json artifacts.<key>: unknown key` |
| `dir` not a non-empty relative string without `..` | `seh.workspace.json artifacts.dir: must be relative to the root, without ..` |
| `dir` or an artifacts dir overlaps a project directory | `seh.workspace.json artifacts.dir: overlaps project <name>` |


### Setup

- **Projects with their own seh.** Without `seh.workspace.json`, a first-level subdirectory that is the top level of its own git repository (not a submodule) and has `.seh/` and `harness.config.json` is such a project. `seh install` names them and says not to set the directory up as a new project. `/<prefix>setit` asks about them before any other question, also when the root has a `harness.config.json`, and writes no config before the answer. A yes moves a root `harness.config.json` aside to `.seh/local/replaced-config.json` and goes on with **Detection**.
- **Detection.** A root without `harness.config.json` that is not a git repo and has first-level subdirectories that are git repos: `/<prefix>setit` lists them and offers the workspace. A subdirectory with its own `.seh/` and a `harness.config.json` is listed with a note that its seh files must move first (**Moving seh files**); without that file setup advises `seh uninstall`; with files in the projects it is left out with a warning. Declined: the single-project flow runs unchanged. A workspace of projects without a repo only is made when the user asks for it and names the directories; a named one with its own `.seh/` is treated like a git repository with one.
- **Projects, one by one**, in list order: the single-project first-run questions for that repo (project PRD, content language, base branch, git operations, change record, project rule, tracker, and the closing `/<prefix>scopeit` step when it has no PRD), with the previous project’s answers offered as defaults (with `artifacts` the questions are split, see **Separate artifacts repo** below). Without `artifacts`, each project gets its own `harness.config.json` with `seh.generatedFrom` = the root `.seh/VERSION`, and its `.gitignore` ensures `harness.credentials.local.json`. There is then no shared or inherited team config (the user’s root local file is not one, see **Local user settings**).
- **Role models** are asked once, because the live agent files are shared. With `artifacts`, **Shared config** says where each key lives. Without it they are written with the same values (`agents.roles.<role>.model`) into every project’s config, and so is `agents.brainstorm.model`; configs that disagree: a later setup asks which value holds and writes it to all; other `agents.roles.<role>` keys (`rules`, `checklist`) stay per project and are read at run time.
- **Generation, once, into the root host trees**: agents, work skills, hooks and host commands (all rows, as in **Runtime config and generated files**). Rule packs are detected per project: one file per pack, scoped to `<project dir>/**` (plus the pack’s own narrowing) of the projects that use it, each project’s `packsIgnored` removing only that project. Every generated rule names its projects in its body, because scope is advisory or absent on some hosts.
- **Lessons** of every project render into the root rule dirs as `lesson-<project>-<group>-<topic><rulesExt>`, scoped inside that project’s directory; a `general` lesson is scoped to `<project dir>/**`, not always loaded. In a workspace `lessons-render` runs in the root and renders all projects; run inside a project: `BLOCKED:` run it in the workspace root. OpenCode and Codex settings it keeps are the root ones.
- **Agents files.** The root `AGENTS.md` (the seh template plus the list of projects) and each project’s `AGENTS.md` follow the first-run merge and accept-before-write rule; the root gets `CLAUDE.md` by the same rule as a single project. Every project also gets `CLAUDE.md` → `AGENTS.md` (symlink, else an independent file with the same body), whether or not it had `.claude/`, because the Claude Code host files are generated.
- **Pointer rules.** For hosts that do not load a project’s `AGENTS.md` by themselves (Cursor, OMP, Codex; a `hosts.json` row field, not an `id` branch), setup writes one rule per project, `seh-project-<name><rulesExt>`, scoped `<project dir>/**`: read `<project dir>/AGENTS.md` before working there. On Codex it is an entry in the seh-managed section of the root `AGENTS.md`. The content stays in the project.
- **Later run.** Adding a project runs its questions; removing one drops it from the registry and the generated rules and leaves its repo files. Setup never removes the last project; only `/<prefix>moveit`, returning that project, does, together with `seh.workspace.json`. In a separate seh repo, before it checks the registry: a registered project that holds `.seh/` or `harness.config.local.json` gets the offer of `/<prefix>moveit` instead of the registry `BLOCKED:`. A parameter change first asks which project (without `artifacts`). When any project’s `seh.generatedFrom` ≠ the root `.seh/VERSION`, the root files are regenerated and every project’s `seh.generatedFrom` is updated (with `artifacts`: the one value in the shared file). Setup commits nothing in any repo.

**Separate artifacts repo.** What differs from the list above:

- **When it is offered.** A root with no `harness.config.json`, no registry and git repos in subdirectories. The root is a git repo: setup offers the separate seh repo. It is not: setup asks once which variant, files in the projects or a separate seh repo; the second asks one question, whether to run `git init` in the root, and runs it only after a yes; a no keeps the seh files local (`baseBranch: ""`, no question about `commit` and `push`). Declined: the flow above, or the single-project flow, unchanged.
- **One start screen.** While the root has no registry and a listed project has seh files to move, one question replaces the separate questions for `git init`, for the git of the seh repo and the consent to move: it shows `git init` (only when the root is not a git repo), `baseBranch` and `commit` / `push` (neither after `git init: no`) and the projects whose files move, and reminds that the team has closed and pushed its tasks and that other seh sessions in those projects are closed. It needs an explicit yes, or changes to its lines in the same reply; an empty reply is not a yes, and `git init` runs only after one.
- **Questions.** The project list; then, apart from the layout, the git of the seh repo (**Git of the seh repo**), once and only with a root that is a git repo: `baseBranch` (suggested: the branch checked out in the root; written only as confirmed), then one question for `commit` and `push` (both default on). The registry gets `artifacts.dir` alone; `agents.artifactsGit` goes to the shared file just before it; a root `harness.config.json` with only that key and no registry is a stopped setup, not a project’s config. A seh repo without `origin`: setup says that pushing starts once one is added.
- **Migration of the old keys.** On a later run, when the registry has `artifacts.commit` or `push`, or the shared file has no `agents.artifactsGit.baseBranch`: keys the shared file already has stay; a missing `commit` is `artifacts.commit`, else `true`; a missing `push` is `artifacts.push`, else the value of `commit`; a missing `baseBranch` is the branch of the root as the user confirms it (detached HEAD: asked), or `""` when the root is not a git repo. Setup shows the diff of both files, asks once, writes the config first and then removes the two keys from the registry, so a stopped migration is finished by the next run.
- **Missing repo.** Every later run with `commit` on, a `baseBranch` and no git repo in the root says that `commit-artifacts` is `BLOCKED:` and offers `git init` (only after a yes) or turning `commit` off. The rest of the run goes on.
- **Shared values are asked once**, before the projects, and written to the shared file: harnesses, role models, content language, git operations (when at least one project has git with `origin`), change record and, optionally, a shared role rule. The shared file also gets the skeleton’s `agents.statuses` and `agents.brainstorm.consult`.
- **Each project** is asked its own values: base branch, rule packs and PRD. Then one question with a table of the shared values a project may override or extend: what differs in this project (`skip` = nothing). Only the differences go to its `harness.config.project.json`.
- **Tracker** is asked after the configs, the generation and the `AGENTS.md` files, because `meta` needs a token and the token is in a project’s artifacts dir. Once for the team, only while the shared file has no tracker and `jiraOffer` is not `declined`: Jira, Azure DevOps or files (files writes `jiraOffer: declined` there, and no project is asked; a later setup still connects a tracker the user asks for). Setup asks which projects with no tracker entry use it (default: all). The connection, write actions and mappings go to the shared file, checked with the token of the first of them. Then one question for every other project of the registry with no tracker entry (a project that still has an old full config is skipped): the same tracker (own token and `meta`; the project file gets `"tracker": {}`, or only what differs), another one (the whole block in the project file) or none (`"tracker": null`). The first project’s file gets `{}` too. `{}` is written after that project’s `meta` is `OK`; differences that `meta` needs are written before it. A run stopped before `meta` is `OK` leaves `write: null` in the shared file, and a later run resumes there once.
- **`seh.generatedFrom` and `seh.generatedPrefix`** go to the shared file only, after the generation succeeded, so an interrupted setup stays visible.
- **An old full config** (`harness.config.json` in an artifacts dir) gives the suggested answers to the usual questions; for the shared questions the first old config in registry order suggests, and the differences of the others are shown. In a project’s table of shared values its differences are filled in: `skip` keeps them, and the shared value is picked explicitly. No value is lost, because the old file is gone before the tracker step. Every key that setup does not ask about goes to the project file, also one the table does not know; only a shared-only key goes to the shared file, and when that already has another value, setup shows which one holds (role models too). So one project’s old value never becomes another’s default. A value equal to the shared one is not written to the project (`statuses` compared key by key; a missing `lessons.enabled` counts as `true`), and of `rules` and `checklist` only entries the shared file lacks go there. `seh.*` is dropped. An old tracker without `kind` gets `kind: "jira"` before it is compared. The tracker, with complete mappings or not, goes to the shared file when that has none (the project file gets `{}`), else to the project file (`{}` or the differences, or the whole other block); an old config without a tracker always gives `"tracker": null`. The tracker step offers that project no choice and only completes missing mappings. Setup shows one table key → file, says when the old file is not in git, and, after one yes, writes the new files, removes the old one and checks the result with `config`. Without the yes nothing changes and the project stays `BLOCKED:`. When every old config answers all the questions and their shared values do not differ, one table (key → value → file) for all of them and one question (accept, or name the keys to change) replace the interview; only missing keys and values that differ between projects are asked, and complete model maps are in the table with no per-host confirm. Accepting that table is the yes that writes the new files and removes the old ones.
- **Root files.** `.gitignore` gets one line `/<project dir>/` per project and `.ignore` one line `!/<project dir>/`, so search from the root sees the code. `.gitignore` also ignores `harness.config.project.local.json`, next to the credentials line. No other line changes. The ignore lines are written before the registry. A project directory the seh repo already tracks (as a gitlink too): stop and explain; no `git rm`.
- **Project files** (`harness.config.project.json`, ignored credentials, PRD, `AGENTS.md`) are written to the artifacts dir. The project’s own instruction files are read, not copied and not changed. No `CLAUDE.md` is made in the artifacts dir or the project.
- **Pointer rules** are written for every project on every host, Claude Code included: before working in `<project dir>/**` read `<artifacts dir>/AGENTS.md`, and `<project dir>/AGENTS.md` or `CLAUDE.md` when one exists. The rule does not guarantee the read, so skills and agents read the artifacts `AGENTS.md` themselves.
- **Mirrored project rules.** An assistant opened on the root does not pick up a project’s own host rules, so `.seh/scripts/rules-mirror` writes into the root one small rule per project rule. It does not replace the pointer rule or the lesson rules.
  - **Sources:** the files of every `rulesDir` of `.seh/references/hosts.json` inside each registered project directory, its subdirectories too (a nested package’s rule dir included). From a rule dir only the files with the `rulesExt` of its hosts are read, at any depth. Skipped: `seh-*` files, symlinks that lead outside the project, and a git-ignored file in a rule dir that is not ignored itself (someone’s own rule; a wholly ignored rule dir is read). A project’s own `lesson-*` files are sources: they are the team’s rules there.
  - **Targets:** every source, whatever host it was written for, gives a file in every root `rulesDir`: `mirror-<project>-<path-slug><rulesExt>`, the slug made from the source’s path in the project without the rule dir and the extension. Sources with identical content (description, scope and text) give one mirror. Sources with one slug and different content get distinct names.
  - **Scope:** the source’s `globs` or `paths`, each prefixed with `<project dir>/` and, for a nested rule dir, with the directory that holds it. A glob without a `/` matches at any depth, so it becomes `…/**/<glob>`; a leading `/` or `./` anchors it. Quoted, comma-separated, multi-line and block-scalar lists are read item by item, YAML comments are dropped. Globs that cannot be read give a `warning:` and the scope of a rule without globs. A source with no glob (`alwaysApply`, a description only, unreadable frontmatter) is scoped to `<project dir>/**`, or to `**` under the directory that holds its nested rule dir. The frontmatter has the target host’s shape, as for rule packs.
  - **Body:** names the project, gives the source’s description and says to read `<project dir>/<source path>` and follow it. No rule text is copied.
  - **Refresh:** setup runs the script on every run; after a pull in a project the user runs it by hand. There is no session hook and no config key to turn it off. A changed source rewrites its mirror, a vanished source removes it. A registered project whose directory is missing (a fresh clone of the seh repo) keeps its mirrors unchanged. The script creates, changes and removes only `mirror-*` files, apart from the seh-managed `AGENTS.md` section: on a `rulesIndex: "agents-md"` host that section lists the mirrors. OpenCode loads them through the `instructions` glob of **Runtime config and generated files**.
  - Removing a project, the last one included, removes its mirrors. Project repos are only read (**No leak**). The script does not commit. When a rule dir or `AGENTS.md` of the root leads into a project through a link, it is `BLOCKED:`. An `AGENTS.md` over 32 KiB, what Codex reads by default, gives a `warning:`. Without the `artifacts` key nothing is mirrored.
- **seh files in a project** (`harness.config.json`, `.seh/`, `docs/features/`, a PRD, lessons and the like). A project with `harness.config.json`: after the ignore lines and before the registry, setup offers `/<prefix>moveit`, also when a project is added later. Declined: a project with `.seh/` stays out of the registry and its ignore lines are removed; one without `.seh/` is registered, and its files are only listed with the place each belongs in the artifacts dir. seh files without `harness.config.json` are only listed that way (with `.seh/`, setup also advises `seh uninstall`), before the PRD step, so the user can move a PRD first. Setup itself moves and deletes nothing.
- **Switching an existing workspace.** Asked to move a workspace with files in the projects to a separate seh repo, setup runs `/<prefix>moveit` for all projects at once (**Moving seh files**), asks before `git init` and the git of the seh repo, adds the `artifacts` key and writes `agents.artifactsGit` only after the files have left the projects, and then does the first run with the old configs. A switch that stopped is resumed. The opposite switch of a whole workspace is refused: projects return one by one.
- **A started move.** When a move is recorded in the root, every setup run, with a registry or without one, first offers to finish it with `/<prefix>moveit <name>`, before the registry check and before any question about that project. A project left out of a move on purpose does not stop setup; one line mentions it. An `artifacts.dir` other than `projects`, chosen because of an overlap, is kept in `.seh/local/move/artifacts-dir` until the registry holds it.
- **Later run, config.** A missing shared file asks the shared questions, a missing project file that project’s. An old full config in an artifacts dir resumes its migration, also when the new files are already there. No tracker in the shared file and `jiraOffer: null` asks the team tracker question. Version, prefix and role models are compared once, in the shared file; there is no per-project update and no disagreement between projects to settle. Migrations and missing keys run once for shared values and per project for its own. A parameter change does not first ask for a project: **Writing** decides the file, and a project is asked only when the answer needs one. Adding a project asks its own values and its tracker; removing one leaves the shared file unchanged.
- **Later run, repo.** `baseBranch` can be changed for the team only; `commit` and `push` for everyone or only the user (root local file). Turning git on also asks `commit` and `push` when the shared file lacks them. Setup switches no branch. Also: adding or removing a project adds or removes its two ignore lines and its mirrored rules; a missing `harness.config.project.local.json` ignore line is added; a registered project directory that is missing (a fresh clone of the seh repo) is named with the request to clone it. seh clones nothing.
- Rule packs and lesson rules are scoped to the project directory; lessons are read from the artifacts dir. Setup commits nothing, in this mode too.

### Moving seh files (`/<prefix>moveit`)

A separate skill moves a project’s seh files between the project and a separate seh repo, in both directions. Setup offers it; it can also be called directly. It runs in the root of the existing or future seh repo, where seh is installed; without a registry and not called from setup it points to `/<prefix>setit` (except to resume the return of the last project, or to join a return of it that someone else made). Run inside a project, it prints the commands to use, with real paths, and runs none of them. It needs no task and launches no agents, and the work-skill guard does not apply to it. It covers only projects with a `harness.config.json`. `move-artifacts` (see **Git**) finds, copies and removes the files.

| Move | Result |
|------|--------|
| Project → separate seh repo | The project’s seh files are in its artifacts dir; the project keeps code. |
| Workspace with files in the projects → separate seh repo | The same for all projects at once, because `artifacts` covers the whole registry. |
| Project of a separate seh repo → standalone project | The project has its own `.seh/`, config and files and is no longer in the registry; the other projects keep working. |
| A clone that pulled a move already made, in either direction | Only its ignored local files are moved and the leftovers removed, after one consent (**Clones** below). |

**Direction.** The skill does not ask it; it follows from the state and is named in the start question. A recorded, unfinished move is resumed; a clone of a finished move is joined; a registered project of a separate seh repo returns, unless its directory still holds `.seh/`, which finishes its move to the seh repo; a project that is not registered and has `harness.config.json` moves to the seh repo. Without a project name, the one started move is resumed; with several or none the skill asks which project. A copy or plan in the opposite direction of a started move is `BLOCKED:`. To abandon a started move, the skill lists its copies and its record under `.seh/local/move/` for the user to delete; it does not delete them.

**Conditions**, checked for every project of the run before the first file is copied; all obstacles are shown together, each with what to do:

- No open task. A spec outside the archive (in the checkout, a worktree or a branch) with a status other than `todo` and `done` is open; so is a worktree with uncommitted changes that is on a task branch or holds uncommitted seh files. A task branch with commits not on the base is closed only when its PR was merged and, for a local branch, holds that work (`pr-state --delivered`); a PR merged into a branch other than `agents.baseBranch` counts only once that branch reached the base. No PR: open, except with status `done`, where the skill asks. A spec without `status:`, a failing `gh` or a lost target branch: the skill checks the tracker or asks. A `todo` task with no branch or worktree passes. Projects without git are judged by status only.
- The project checkout is on `agents.baseBranch`.
- Neither the project nor the seh repo is behind its upstream.
- Credentials are ignored at the destination.
- On a return, a project without its own repo is the last one of the registry and has no repo around it (**Projects without a repo**).
- No symlink among the moved files points outside the source.

With an existing workspace one project’s obstacle stops all of them. When new projects are added and only some have obstacles, one question offers to move the others now.

**Order and consents.** Consent to move (a yes on the setup start screen counts) → `plan` → `copy`, which compares what it wrote and removes nothing → one screen and consent to remove → `clean`. A later `/<prefix>moveit` resumes from where `plan` says (`next:`); in a new session the consent to remove is asked again. A move to a separate seh repo asks at most three questions (start, removal, config table), a return two (start, removal), a join one; more only when something cannot be determined, values differ, or a project must be chosen or left out. A new workspace with one project that has a full config, a tracker and a PRD takes at most six questions from `/<prefix>setit` to the end.

**The screen before removal** shows per project: what was copied and checked; the PRD on its own line (it may be left in the project); what will be removed; files of an earlier seh version (removed unless the user keeps them); what stays; files whose only copy is now in the seh repo; credentials, which a commit does not save; relative links to code that will stop working (file contents are not changed); and the diff of `AGENTS.md`; on a return also the files that mention the project’s path under `artifacts.dir` (`mentions:`, contents not changed). It advises committing the seh repo first and gives the command. Adding new projects, the reply may also leave some out: nothing in them is removed or registered, and a later `/<prefix>moveit <name>` adds them. A source file changed after `copy` is copied again; a copy changed in the seh repo is a conflict and is not overwritten; a source file that disappeared after `copy` is listed and its copy removed only on an explicit answer.

**What moves.** Only files recognised by path and name: `harness.config.json`, `harness.credentials.local.json`; `*.feature.md`, `*.prompt.md`, `*.log.md` in `docs/features/`, `docs/prompt/`, `docs/feature-log/`; `*.design.md` and `ux-conventions.md` in `docs/designs/`; the same in `docs/archive/`; `*.test.md` with `id:` in `docs/tests/`; lessons and `LESSONS.md` in `docs/lessons/`; run reports, brainstorm records, `docs/prd.md`; and files of those directories that a moved file links to. Anything else there is listed as unsure and stays, as is anything the skill cannot tell to be seh’s. `CHANGELOG.md` does not move; on a return the seh repo’s file goes to the project only when the project has none, else it stays and the skill says so.

**Generated files** of the project (agents, skills, commands, rules, persona files, seh entries in shared host files) are removed when seh recognises them; a file that may be the user’s stays. A `lesson-*` rule is recognised only when a lesson in `docs/lessons/` renders its name; any other is listed as unsure and stays. `AGENTS.md` and `CLAUDE.md` are not deleted: the skill shows the diff that takes the seh part out and writes it after consent; a `CLAUDE.md` symlink to `AGENTS.md` counts as the same file, and when nothing would remain it proposes to delete both. `clean` is `BLOCKED:` while the project still has `harness.config.local.json`, so the skill places its keys first. `.seh/` and its hooks are removed by `seh uninstall` at the end, after the same consent; when that command fails, the skill shows its output and the command to run by hand, and stops; the screen shows the command with the project’s seh version (`npx github:meehow-halas/se-harness#v<version> uninstall`), and the user may give another source. The three ignore lines of **No leak** stay.

**Config.** To the seh repo, setup splits the moved `harness.config.json` as an old full config (**Setup** above); keys of the project’s `harness.config.local.json` go to the root local file or the project’s local file. On a return, `harness.config.json` is composed from the two team layers (shared, project), with empty `seh.generatedFrom` and `seh.generatedPrefix`; `harness.config.local.json` is composed from the two user layers and written only after the project left the registry, so it never blocks the project’s scripts in the workspace.

**Return to a standalone project.** The project’s files in the seh repo must be committed (there is no other way back after the removal). The consent to remove includes leaving the registry: the registry entry, the `.ignore` line, the `## Workspace` row and the project’s root rules go; the project’s line in the seh repo’s `.gitignore` stays. The project’s `AGENTS.md` is its own file merged with the artifacts one, without the `## seh workspace project` section. The artifacts dir’s `AGENTS.md` is removed once the merged file is written. The removal screen shows the `seh install --prefix` command with the root’s seh version, and the user may give another source. Returning the last project removes `seh.workspace.json`; the seh repo stays as history. Then `seh install` runs in the project with the same prefix, and the user runs `/<prefix>setit` there.

**Clones** of a move another person made: the skill asks for a pull first while the seh repo or the project does not yet show the move; then it moves the ignored credentials and local settings and removes the leftovers. It checks no tasks (joining a return also checks neither the branch nor the seh repo’s commits) and changes no tracked file or the registry.

**Commits.** `/<prefix>moveit` commits nothing in either repo and moves no git history. A root that is not a git repo has no git steps: `moveit` gives no command for it, asks for no pull or commit there, and says that its files are the only copies, without history. What follows about the seh repo holds for a root that is one. The summary names the source commit, the unsure and remaining files and gives the commit commands for both repos, for the project in two variants: a branch and PR, or a commit on the base. With a branch: until the PR is merged, do not switch the project checkout back to the base or an older branch, or `.seh/` returns and blocks the whole workspace (on a return the base only lacks the seh files). It also gives a message for the team.

**Against setup.** Setup alone adds to the registry and writes the split config, the pointer rules and the other generated files; `moveit` calls it for that. `moveit` copies and removes the project’s files, edits its `AGENTS.md` / `CLAUDE.md`, and on a return removes the project from the registry and the root.

### Work

- **Guard.** For each project a run touches: listed in the registry, `harness.config.json` present, `seh.generatedFrom` = root `.seh/VERSION`; otherwise the usual stop (run `/<prefix>setit` in the root). A work skill reads all project values from that project’s config.
- **Project selection.** A work skill takes the project from the request (its name or content) and the registry. Ambiguous: one question; `autonomous`: `BLOCKED:`. An existing task is named `<project>/<basename>` (or `<project>/<issue key>`). Branch, worktree and file names use the basename only; numbers are per project, so equal basenames in two projects are two tasks.
- **Launch.** Agents get `Project: <name>` and `Project dir: <abs>`. Task files are read and written in that repo (or its task worktree), checks are that project’s own and run there, and git is addressed as `git -C <dir>` (only a project with its own repo), never `cd <dir> && git`. Search hits under `.seh/` are not project code.
- **Cross-project work.** The Architect splits it into one task per project; it writes into no project the user did not name or accept. `depends` accepts `<project>/<key>`; an unqualified key means the same project. The gate for a qualified key reads the dependency from **its** project’s store and config (`dep-state`); an unknown project is `BLOCKED:`.
- **Target branch.** The same name is used in every repo of the run (`start-target` once per project). A dependency in a project outside the run is judged without a target.
- **Many tasks.** Keys may span projects. `fanout-plan` orders them by `depends`, across projects too, and decides parallel or sequential per project from that project’s config: keys of a project with git or `worktree` off run one after another in the parent. A fan-out child starts in the root with the qualified key (`/<prefix>runit api/<KEY>`).
- **`/<prefix>shipit`** needs git with all four operations in every project that has a key in the run. Without keys it takes every `todo` task of all projects; a project that needs keys (tracker `status` ON) makes it `BLOCKED:` naming that project. `pr-state` and merges happen in each task’s repo. The run report is written to `docs/run-reports/` of each project with a key, covering its tasks and naming the cross-project edges.
- **Brainstorm.** `/<prefix>grillit` works on one project’s members and records; generated member files are kept apart per project (`<brainstormDir>/members/<project>/<id>.md`).

In **Separate artifacts repo** mode, in addition:

- **Guard.** Instead of the project’s own config file, the shared file and the project’s `harness.config.project.json` must be there, with no old `harness.config.json` in the artifacts dir. `seh.generatedFrom` is read once, from the shared file: a mismatch stops every project, a missing project file only that one. The values are those of the composed config (**Shared config**).
- **Launch.** Agents also get `Artifacts dir: <abs>` next to `Project:` and `Project dir:`. seh files are read and written there; code and tests are in the project directory or the task worktree. An agent launched without that line stops with `BLOCKED:`.
- **Run report** of `/<prefix>shipit` goes to the artifacts dir of each project with a key. Search hits under an artifacts dir are not project code.
- **Writes.** The sentences elsewhere that a skill does not commit or does not use git (`/<prefix>scopeit`, `/<prefix>learnthelesson`, `/<prefix>testit`, the run report) are about project code; seh files are saved by `commit-artifacts` (see **Git**, **Separate artifacts repo**). `/<prefix>learnthelesson` may also change the shared `harness.config.json` (role rules), the root lesson rules and the settings `lessons-render` keeps.
- **Version.** The Reviewer bumps in the project repo when the project’s rules ask for it. A changelog line those rules ask for in the project’s own `CHANGELOG.md` is not written; the report names it as left to the user.

### Scripts

- A project is still the git top level of the directory a script acts in. From the workspace root a project-scoped script takes `--project <name>`: `.seh/scripts/start-task --project api <task>`. It then behaves as if run in that project’s primary checkout. Where the single-project procedure runs a script from a task worktree, `--worktree <abs>` accompanies it and the script acts there; a path that is not a worktree of that project is `BLOCKED:`. Relative path arguments resolve against the directory acted in. The script path is the same as in a single project.
- Inside a project or its worktree `--project` is not needed; when given, it must name that project, else `BLOCKED:`. `--project` or `--worktree` without a workspace: `BLOCKED:`.
- Run in the workspace root without `--project`, a project-scoped script is `BLOCKED:` with the project names. No script guesses a project. Unknown name: `BLOCKED:`.
- A task argument may be `<project>/<key>`; a project that differs from the acting one is `BLOCKED:`. In the root it selects the project like `--project`.
- `config` is project-scoped like the git scripts.
- Not project-scoped: `check-update` (root), `fanout-plan` (takes qualified keys across projects), `lessons-render` (all projects) and `move-artifacts` (takes its two directories).
- `dep-state <project>/<key> [--target <branch>]` (workspace only, read-only): `OK` with `status:` and `satisfied: yes|no` by the **`depends` gate** (with `--target`, by **Target branch**), read in that project: in its primary checkout and, when that does not pass or holds no spec, on its base branch as fetched from `origin` (a merge does not move the checkout; refs are updated, the checkout is not). Unknown project or unreadable store: `BLOCKED:`.

**Separate artifacts repo.** A project’s artifacts dir is not a project repo, but a project-scoped script run in it (or below it) selects that project without `--project`, and acts in the project directory as with `--project`; another `--project` there is `BLOCKED:`. Elsewhere under `artifacts.dir` a script behaves as in the root. A root that is a git repo is a workspace only when its registry has `artifacts`. `--project`, `--worktree` and qualified keys work as above; from a project or its worktree a script finds the artifacts dir by itself. What each script acts on:

| Script | seh files (artifacts dir unless said) | Project repo |
|--------|----------------------------------------|--------------|
| `config` | the four layers of **Shared config** (shared and local file in the root, the other two in the artifacts dir) | finds the project |
| `start-task` | config only; copies and links nothing | branch and worktree |
| `start-target` | config | branch, push |
| `next-task` | numbers in the task directories | numbers in branches; counter |
| `set-status`, `close-task` | status, log, archive, `CHANGELOG.md`, designs; receipts in root `.seh/local/` | version check in the worktree |
| `gate` | the spec, seh files of the task; receipts and outputs in root `.seh/local/` | runs the task’s command in the worktree |
| `record-change` | `CHANGELOG.md` | none |
| `archive-design` | design files; moved in place, a task counts as finished by the archive there or `--done` | none |
| `commit-task` | config; a path in the artifacts dir or outside the project repo is `BLOCKED:` and nothing is staged; no `CHANGELOG.md` is added | commit of the listed paths |
| `push-task`, `open-pr`, `open-target-pr`, `merge-pr`, `update-from-base`, `pr-state` | config | git and `gh` |
| `return-to-base` | config; no links to remove | removes the worktree |
| `commit-artifacts` | commits and pushes the seh repo | none |
| `dep-state` | spec, status, config | PR state |
| `fanout-plan` | specs, status, config | task branches and PRs |
| `lessons-render` | `docs/lessons/` of every project; writes rules and settings in the root | none |
| `jira`, `ado` | config, credentials, local task files | none |
| `run-gate` | run files and receipts in root `.seh/local/` | none |
| `check-update` | root `.seh/` | none |
| `session-spawn` | none | none |
| `move-artifacts` | copies and removes the project’s seh files | reads tasks; `clean` removes seh files; on a return `copy` and `finish` write them |

`dep-state` also answers for a dependency in the same project in this mode, and the gate uses it (see **`depends` gate**). It reads the seh repo’s checkout and fetches no seh branch.

### Hosts in a workspace root

Observed 2026-12-04 with Claude Code 2.1.335, Cursor Agent 2026.12.02-5c6ebdc, OpenCode 2.3.0 and OMP 19.4.0, headless runs only; Codex from its documentation, not run. Details: `docs/archive/workspace/spike.md`. seh promises no more than this.

| Topic | Claude Code | Cursor Agent | OpenCode | OMP | Codex (documented) |
|-------|-------------|--------------|----------|-----|--------------------|
| Root skills, agents, `AGENTS.md` | load | load | load | load | project layers need a trusted root; loading without git is not stated |
| Rules scoped to a project | on file read / write and `cat` | on file-tool reads, not shell reads | always loaded | listed, advisory | no path scoping |
| Project `AGENTS.md` | through the project’s `CLAUDE.md`, on access | not loaded | on access | not loaded | not loaded below the start directory |
| Shell in a project | `cd <dir> && git` needs approval even with allow rules | commands outside the user’s allowlist are rejected in print mode; no seh script was seen running from a project | works | works | writable inside the root once trusted |
| Edits in a task worktree under `.git/` | prompt, as in a single project | allowed | allowed | allowed | not stated for a project’s `.git` |
| Session-start hook | runs | runs | not observed under `opencode run` (also not in a single project); TUI unchecked | runs | trusted project and `/hooks` review |
| Search from the root | `.seh/` not matched | `.seh/` matched | `.seh/` matched | `.seh/` not matched | not stated |


**Separate artifacts repo.** Observed 2026-12-23 with Claude Code 2.1.356, Cursor Agent 2026.12.15-99da7c2, OpenCode 2.3.0 and OMP 19.8.9, headless (details: `docs/archive/separate-artifacts/spike.md`): with `.ignore`, search from the root finds project files, and without it none of the four does; the project’s own ignored files stay hidden from content search. Only a one-level project directory was tried. Worktrees are not in root search results (except Claude Code’s file glob), so skills pass the worktree path. A pointer rule does not guarantee that the file is read. Codex: not run; search and writes under a project’s `.git/` are not promised.

---

## Goals

- One path: request → spec → implementation with quality feedback → review against the spec.
- Files as the default tracker; Jira or Azure DevOps Boards optional.
- Architect does not write a file-by-file recipe. Implementer plans phases. Consultant guards quality. Reviewer guards the spec.
- Coding standards as generated **rules**, not always-on essay markdown.

## Non-goals (v1)

- Any `seh` CLI beyond `install` and `uninstall`. No `seh agent`, `seh git`, `seh check`, or `seh` status/Jira command. Git allowlist helpers, the session update check and the fan-out planner are files under `.seh/scripts/`, not CLI subcommands.
- Auto-install or auto `/<prefix>setit` when a newer GitHub tag exists. The session hook only notifies.
- Log helpers for the **files** tracker as `.seh/scripts/` in v1. Agents write the log themselves; status changes after `todo` go through `set-status` (see **Task status and close**). Jira I/O is `.seh/scripts/jira`; Azure DevOps I/O is `.seh/scripts/ado` (not `seh` CLI subcommands).
- A second skill for first-time setup or later config changes. `/<prefix>setit` does both.
- Global install (`npm install -g`, machine-wide skills, `~/.claude/`, `~/.cursor/`, `~/.config/opencode/`, `~/.omp/`).
- Finishing setup by any path other than `/<prefix>setit` after `seh install`.
- Extra product agents. The set is Architect, Designer, Implementer, Consultant, Reviewer. The brainstorm facilitator is a collector runner, not a sixth role.
- Merging pull requests.
- Trackers other than files, Jira, and Azure DevOps Boards (`agents.tracker.kind`: `ado`).
- Architect writing line-level implementation instructions.

---

## Feature tracking

**One active tracker connection:** files-only when `agents.tracker` is absent, or exactly one connected external tracker (`agents.tracker.kind`: **`jira`** or **`ado`**; legacy configs without `kind` are Jira when `url` and `user` are present). Never Jira and Azure DevOps together. Reading a connected tracker is always on; what seh may write there is chosen per action (see **Tracker write actions**). Each artifact and the status of a task live in exactly one store, the tracker or repo files; agents do not mirror the same content onto two stores.

The first `/<prefix>setit` asks once whether to connect an external tracker (Jira or Azure DevOps). Decline is remembered (`jiraOffer: declined`) so it does not ask again. **Later `/<prefix>setit` owns the tracker:** connect, change, or remove, including after a decline.

Switching does **not** migrate. Connect an external tracker → new work follows the write actions; leftover files of unbound tasks stay as they are. Remove the tracker → new work is files only; existing issues/work items are not copied into files. Changing a write action in `/<prefix>setit` copies nothing by itself: after an action is turned ON, a bound task’s local content moves at the next seh step that touches it (**Move on binding**). Nothing is ever copied from the tracker to files.

The change record and code stay in git on both modes. `docs/brainstorm/` settled records stay files (not a task tracker).

### Files tracker (default)

One task = three files, same basename (`001-feature-example-name`):

| Path | Role |
|------|------|
| `docs/features/<basename>.feature.md` | Spec |
| `docs/prompt/<basename>.prompt.md` | Implementation prompt |
| `docs/feature-log/<basename>.log.md` | Append-only log |

Task key = basename. Branch name = basename, or `<basename>-N` when the old branch has a closed or merged PR. Status strings = `agents.statuses`.

The number of a new basename comes from `next-task` (see the script table): the highest number in the three task directories, in task branch names (local and remote-tracking, as of the last fetch) and in a per-clone counter, plus 1. Numbers are not reused, gaps are not filled, and a task is never renumbered. Clones that have not fetched each other’s branches can still pick the same number; the slug keeps the basenames distinct.

### Tracker write actions

`agents.tracker.write` holds five booleans: `create`, `spec`, `prompt`, `log`, `status`. They apply the same way to Jira and Azure DevOps. An action that is ON writes to the tracker. An action that is OFF is not done automatically: the tracker script refuses its verbs (`BLOCKED:` naming the action, no HTTP request, checked before credentials are read) and the artifact goes to the files-tracker location. On the user’s explicit request seh still does it (see **Explicit user request**).

| Action | ON | Script verbs refused when OFF | When OFF |
|--------|----|-------------------------------|----------|
| `create` | seh creates the issue / work item and its links | `create`, `link` | No item and no links from seh; the task keeps a files basename and `tracker:` stays empty. The user may bind it by hand. |
| `spec` | Spec in the mapped field | `set spec` | `docs/features/<basename>.feature.md` |
| `prompt` | Prompt in the mapped field | `set prompt` | `docs/prompt/<basename>.prompt.md` |
| `log` | Log rows and comments on the item | `set log`, `comment` (`Q<n>`, Reviewer reports, link failures) | `docs/feature-log/<basename>.log.md` |
| `status` | Transitions to `agents.tracker.statuses` | `transition` | `status:` in the local spec frontmatter (`agents.statuses`). With `spec` ON that file is a frontmatter-only stub. |

`get` assembles each body (spec, prompt, log) from the tracker field when its action is ON, else from the repo file (empty when missing; no tracker-field fallback). The status comes from the tracker when `status` is ON, else from local frontmatter (empty when missing); `get <key>` of a key that no local spec holds (neither as basename nor in `tracker:`) always prints the tracker status. Scalars and `fetchFields` always come from the tracker. `get <key>` reads the repo files named by the key; `get <basename>` of a task whose local spec has `tracker:` reads the tracker parts from that key and the local parts from the basename files.

A tracker config with no `write` key predates 2.0: `get` and every write verb are `BLOCKED: tracker config predates 2.0 — run /<prefix>setit` (with `write: null`: `BLOCKED: tracker write actions are not set — run /<prefix>setit`); `meta` still works. Scripts read only `write`.

**Explicit user request.** OFF means seh does not do the action automatically where it normally would; when the user explicitly asks for it, seh does it.

- Write verbs and `get` take `--user-request "<the user's words>"`, which lifts the `agents.tracker.write` guard for that call only. An empty value is `BLOCKED:`.
- The words come from the user in this session, or from a launch line that carries them verbatim. seh never adds the flag for its own steps, in any mode.
- A requested write is a one-off copy: repo files stay the source for an OFF action, nothing is synced, local status is unchanged. A non-empty target field: ask before overwriting. `get <key> --user-request` reads every part from the tracker.
- Missing mapping for the requested action: list the values from `meta`, ask, write the mapping to config with the user’s consent, run the action. The action stays OFF.
- A requested `create` binds the task (`tracker:`); content of OFF actions stays local. A later switch to ON follows **Move on binding**, including **Conflict**.

### Binding

A task is **bound** when `tracker:` in its local spec frontmatter holds a key, or its basename is the key. The write actions above place the artifacts of a bound task. An unbound task has no item: all its artifacts and its status are repo files, whatever the flags say.

- **Naming.** A task that exists on the tracker uses its key as basename and branch name. A new task with no existing item and `create` ON: the item is created first; basename and branch = key. `create` OFF: files basename (`001-feature-x`, number by `next-task`, see **Files tracker**), `tracker:` empty.
- **Binding later.** A locally started task may be bound afterwards, by seh (`create` ON) or by hand (set `tracker:`). Its basename and branch never change.
- **Stub.** With `spec` ON, a bound task has a local spec file only when basename ≠ key or `status` is OFF. That file is frontmatter only: `id`, `title`, `status` (only with `status` OFF), `type`, `depends`, `relates`, `ui`, `tracker`.
- **Move on binding.** At the first seh step that touches a bound task which still has local content for an ON action (spec body, prompt file, log file, or with `status` ON a `status:` line in the local spec) — whether the task was just bound or the action was turned ON afterwards — that content is written to the tracker once (`set spec` / `set prompt`; `set log` once per log row, see **Log**; the status by one transition). The `status:` line is removed after the transition, and kept when it fails or the step is mapped to `null`; while it is there it is the task’s status (compared with `agents.statuses`, also for the **`depends` gate**). Then, with `spec` ON, the local spec becomes the stub (removed when the stub rule needs no file, after its `depends`, `relates` and `ui` are in the tracker spec); the moved prompt / log files are removed. Content of OFF actions stays local. A stub without `status:` is not local content. After `status` is turned OFF again nothing is copied back: a local spec with no `status:` line is `BLOCKED:` until the user sets it.
- **Conflict.** Tracker and local both non-empty for the same artifact → `BLOCKED:` naming both; nothing is overwritten. Exception: an artifact (spec, prompt or log) mapped to `comment` or `history` cannot be told apart from other entries and only grows, so the local content is added as a new entry.
- **Failure.** A failed write leaves the local content in place.

**`depends` gate.** The status of a dependency is read from where status lives for that task: the tracker when `status` is ON and the task is bound (it must equal `agents.tracker.statuses.blocker`), else local frontmatter (it must be `agents.statuses.done`). A tracker key that no local spec holds (neither as basename nor in `tracker:`) is read with `get`, which takes its status from the tracker whatever the `status` flag says; it must equal `agents.tracker.statuses.blocker`. With a target branch (see **Target branch**) this status check is replaced: a dependency passes only when it is finished for that target.

In **Separate artifacts repo** mode a `done` status is visible before the PR merge, so without a target a dependency passes only when it is `done` by the check above **and** its PR into `agents.baseBranch` is merged (`pr-state`). With git or the `pr` operation off in the dependency’s project, `done` alone passes. A tracker key that no local spec holds has no seh task and is judged by its tracker status alone, as above. The rule covers dependencies of the same project too.

### Jira tracker

Via Jira Cloud REST v3 through `.seh/scripts/jira` (not MCP, not a `seh` Jira CLI). Task key = issue key (`PROJ-123`), or a files basename with the issue key in `tracker:` (see **Binding**). Branch name = the basename.

Where spec, prompt, log, and status live follows **Tracker write actions**. For an ON action on a bound task, agents do not create or edit the matching file in `docs/features/`, `docs/prompt/`, or `docs/feature-log/` (except the stub).

Agents call that script; they do not compose `curl` or REST themselves.

The five seh steps are the same as on files. **Which Jira status each step uses is not guessed.** With `status` ON, `/<prefix>setit` writes `agents.tracker.statuses` from that project’s workflow (names taken from Jira, shown as a numbered list). Agents transition only to those exact strings.

| Key | When the agent moves the issue | Config |
|-----|-------------------------------|--------|
| `todo` | Architect has created spec + prompt | Jira status or `null` |
| `inProgress` | Implementer starts | Jira status or `null` |
| `codeReview` | Implementer finishes (`implemented`) | Jira status or `null` |
| `inReview` | Reviewer starts a review round (`in review`) | Jira status or `null` |
| `done` | Clean review accepted and every enabled git operation finished (feature finished) | Jira status or `null` |
| `blocker` (optional extra) | Status a **depends** issue must already have before this one may start | Jira status; required if `depends` is used |

`null` = this step does not call a Jira transition. With `status` ON there is no file fallback and no invented name. If the mapped status does not exist on that issue type’s workflow, stop and tell the user to fix the mapping in `/<prefix>setit`.

With `status` ON, `agents.statuses` is not written for a bound task (except the frozen `status:` of a stub, which is not read). With `status` OFF, and for unbound tasks, `agents.statuses` applies to spec frontmatter in repo files. After Remove, file-tracker strings from `agents.statuses` apply again.

Each row applies when its action is ON; otherwise the content goes where **Tracker write actions** says.

| When | Ticket |
|------|--------|
| Architect creates the task | Create issue (`feature` / `bug` type from mapping). Title. Spec and prompt where mapping says (two custom fields, description, or comments). Transition to mapped `todo` when not `null`. |
| Architect updates spec or prompt | Overwrite the mapped spec/prompt location. |
| Implementer starts | Transition to mapped `inProgress` when not `null`. |
| Consultant pass | Nowhere on the ticket (noise). |
| User decision `Q<n>` | Comment. |
| Implementer finishes | Transition to mapped `codeReview` when not `null`. |
| Reviewer starts a round | Transition to mapped `inReview` when not `null`. |
| Reviewer sends the task back (❌) | Transition to mapped `inProgress` when not `null`. |
| Reviewer report (✅/❌/⚠️) | Comment. |
| Acceptance (clean review) | Transition to mapped `done` when not `null`. |
| Other log rows (Architect summary, debt `C<id>: accepted`, …) | Comment, or the mapped log field if one exists. |

`depends` / `relates`: issue links (`create` ON) when the project allows them. If linking fails, record that fact in the log (comment, or the log file when `log` is OFF) and do not block the task.

Unmapped Jira fields are ignored. Credentials stay out of git and out of chat (`harness.credentials.local.json`, `jiraToken`). Project key and field mapping live in `harness.config.json`.

### Azure DevOps tracker

Via Azure DevOps WIT REST (`api-version=7.1` on Services; pinned in `.seh/scripts/ado`) — not MCP, not `az boards`, not a `seh ado` CLI. Task key = numeric work item id (string of digits), or a files basename with the id in `tracker:` (see **Binding**). Branch name and worktree directory name = the basename.

Where spec, prompt, log, and status live follows **Tracker write actions**. For an ON action on a bound task, agents do not create or edit the matching file in `docs/features/`, `docs/prompt/`, or `docs/feature-log/` (except the stub). With `status` ON, workflow moves use `agents.tracker.statuses` and `ado transition` (PATCH `System.State` to the mapped exact state name).

Agents call that script; they do not compose `curl` or REST themselves.

The five seh steps are the same as on files. **Which ADO state each step uses is not guessed.** With `status` ON, `/<prefix>setit` writes `agents.tracker.statuses` from that project’s process (names taken from Azure DevOps, shown as a numbered list). Agents transition only to those exact strings.

| Key | When the agent moves the work item | Config |
|-----|-----------------------------------|--------|
| `todo` | Architect has created spec + prompt | State string or `null` |
| `inProgress` | Implementer starts | State string or `null` |
| `codeReview` | Implementer finishes (`implemented`) | State string or `null` |
| `inReview` | Reviewer starts a review round (`in review`) | State string or `null` |
| `done` | Clean review accepted and every enabled git operation finished (feature finished) | State string or `null` |
| `blocker` (optional extra) | State a **depends** work item must already have before this one may start | State string; required if `depends` is used |

`null` = this step does not PATCH state. With `status` ON there is no file fallback and no invented name. If the mapped state does not exist on that work item type, stop and tell the user to fix the mapping in `/<prefix>setit`. Current state already matches → `UNCHANGED`.

With `status` ON, `agents.statuses` is not written for a bound task (except the frozen `status:` of a stub, which is not read). With `status` OFF, and for unbound tasks, `agents.statuses` applies to spec frontmatter in repo files. After Remove, file-tracker strings from `agents.statuses` apply again.

Each row applies when its action is ON; otherwise the content goes where **Tracker write actions** says.

| When | Work item |
|------|-----------|
| Architect creates the task | Create work item (`feature` / `bug` type from mapping). Title. Spec and prompt where mapping says (`System.Description`, custom `referenceName`, `comment`, or `history`). Set state to mapped `todo` when not `null`. |
| Architect updates spec or prompt | Overwrite the mapped spec/prompt location. |
| Implementer starts | PATCH state to mapped `inProgress` when not `null`. |
| Consultant pass | Nowhere on the work item (noise). |
| User decision `Q<n>` | Comment via `ado comment`. |
| Implementer finishes (`implemented`) | PATCH state to mapped `codeReview` when not `null`. |
| Reviewer starts a review round | PATCH state to mapped `inReview` when not `null`. |
| Reviewer report (✅/❌/⚠️) | Comment. |
| Fix round (❌ sends the task back) | PATCH state to mapped `inProgress` when not `null`. |
| Acceptance (clean review) | PATCH state to mapped `done` when not `null`. |
| Other log rows (Architect summary, debt `C<id>: accepted`, …) | Comment, or append when `fields.log` maps to a field. |

`depends` / `relates`: work item links (`System.LinkTypes.Dependency-*` / `Related`; `create` ON) when the project allows them. If linking fails, record that fact in the log (comment, or the log file when `log` is OFF) and do not block the task.

Unmapped ADO fields are ignored. Credentials stay out of git and out of chat (`harness.credentials.local.json`, `adoPat`; Basic with empty user and PAT as password; never in argv). Organization URL, project, and field mapping live in `harness.config.json`. Skeleton: `references/harness.tracker.ado.json`. Azure DevOps Server URL shape may be documented; Cloud paths ship first.

---

## Artifact contract

Same shape on all trackers; each artifact is in one store (see **Tracker write actions**). On files it is markdown. On Jira it is the mapped fields / description / comments. On Azure DevOps it is mapped fields / description / comments / history. Agents read and write markdown everywhere; a tracker never shows raw markdown written by seh, except as below.

### Tracker formatting

- **Spec and prompt**, wherever mapped (custom field, description, comment): `set` converts markdown to ADF (Jira) or HTML (ADO), `get` converts it back. Converted: headings, ordered / unordered / nested lists, checkboxes (shown as ☐ / ☑), code blocks, inline code, bold, italic, tables, links with an `http`, `https` or `mailto` target. The spec’s frontmatter travels as a leading code block and reads back as written. Anything else stays readable text: no text is dropped (an image or attachment without alternative text is not carried back by `get`). A round trip may normalise layout (blank lines between blocks, list markers, table spacing and alignment). Jira cannot combine inline code with bold or italic, and headings or tables written inside a list item are not nested in it.
- **Older content** stored as raw markdown in plain paragraphs reads back unchanged.
- **Azure DevOps `history`**: sent as plain text, markdown included (whether the field renders HTML is not confirmed).
- **Log entries and other comments** (reports, link failures) are plain text; see **Log**.
- **Table guard.** `comment` and `set <key> log` whose body has a markdown table (a separator line outside code fences) are `BLOCKED:` with no HTTP request, also with `--user-request`. Pipes in ordinary text or in code do not block.
- No new dependency and no config key. The files tracker is unaffected.

### Spec (`*.feature.md`)

Frontmatter: `id`, `title`, `status`, `type` (`feature` \| `bug`; a docs task is `feature` for new or changed content and `bug` for wrong or broken content, there is no docs type), `depends`, `relates`, `ui` (`true` \| `false`; absent = `false`), `tracker` (issue key / work item id of a bound task; empty or absent when unbound or when the basename is the key). The Architect sets `ui: true` when the task changes something a user sees (screen, interaction, UI text, navigation).

Body:

1. **Abstract** — what, why, for whom (2–5 sentences).
2. **Requirements**
3. **Acceptance criteria**
4. **Gates** — what has to be shown before the task passes (see **Gates**).
5. **Architectural decisions** — choices and why, not a tutorial.
6. **UX/UI decisions** — only when `ui: true`, written by the Designer (see Designer). Layout, states (loading / empty / error), interaction, copy, accessibility, and existing components or design system to reuse. The Designer also appends its acceptance criteria to **Acceptance criteria**, each marked with the prefix `UX:`. When the spec is built from a design file (see Design), the Architect writes this section and the `UX:` criteria from that file instead.

Keep it short. If the request is several products, the Architect splits it and records `depends` / `relates`. Every name in `depends` must pass the **`depends` gate** before implementation starts. An open `depends` is not a stop for the Architect: it writes the spec (so dependent tasks can be specced ahead for `/<prefix>shipit`); Implementer and Reviewer gate on it, and `/<prefix>runit` stops at a dependency gate after its Architect stage, before `start-task`.

Paths may appear as constraints (“do not change X”), never as a step list.

**Bug tasks** (`type: bug`): under **Requirements** the spec states the steps to reproduce, the expected behaviour, the actual behaviour and the environment. A fact nobody gave is written as `unknown`, never invented. No extra section heading.

### Design (`*.design.md`)

Written by `/<prefix>designit` (see Designer). Path: `docs/designs/<slug>.design.md`, always in the repo, whatever `agents.tracker` is (also with Jira or Azure DevOps connected). Template: `references/design.design.md`. No config key. The same directory holds the project's UX conventions file, `docs/designs/ux-conventions.md` (not a design; see Designer, third entry).

Frontmatter: `id`, `title`, `status` (`draft` \| `ready`), `tasks` (basenames of the tasks built from the file; the Architect adds them).

Body, UX/UI only (no business requirements, no architecture decisions):

1. **Context** — for whom, which problem.
2. **User flows**
3. **Screens / layout**
4. **States** — loading / empty / error.
5. **Interactions**
6. **UI copy**
7. **Accessibility**
8. **Components / design system to use**
9. **Decisions** — `D<n>: …`, in this file, not in a log.
10. **Criteria** — each marked with the prefix `UX:`.
11. **Open questions**

One design file can feed several specs (the Architect splits); each spec logs the same path.

**A design belongs to its tasks.** After acceptance the Reviewer archives a design file named in the task's log to `docs/archive/designs/` (`archive-design`), with the last unfinished task in `tasks`. Until then it stays in `docs/designs/`. A UI change to an unfinished task makes no design file: it goes into the spec (see Designer, **UX change**). `ux-conventions.md` is never archived. Files nobody built from are not touched.

Figma or images are linked, not copied; the link of an accepted design becomes a `source` gate of the task built from it (see **Gates**, **Design sources**). Nothing searches `docs/designs/` on its own.

### Test (`*.test.md`)

Written by `/<prefix>testit`. Path: `docs/tests/<KEY>.test.md` (the task basename; the key when no local spec holds it), always in the repo, whatever `agents.tracker` is. Template: `references/test.test.md`. No config key.

Frontmatter: `id`, `title`, `environment` (`unknown` until stated).

One section per scenario, `## T<n>: <name>`, with **Criterion** (the source, quoted), **Steps**, **Expected**, **Result** (`pass` \| `fail` \| `blocked` \| empty) and **Note**. Content is in `agents.contentLanguage`; field names and result words stay in English. The tester may also edit the file by hand.

### Prompt (`*.prompt.md`)

Goal, phase-grain order, new dependencies, existing code to reuse, **what not to change**. Reference files by path. The Implementer still writes their own plan.

### Log (`*.log.md`)

In a log file, a table `date | agent | action | note`. Cadence, in either store: checkpoint rows are one write each, immediately, never batched: the `start` row (the Implementer’s start row, the Reviewer’s review-started row), `target:`, `phases:` (the Implementer’s phase plan, see **Implementer**), each user decision `Q<n>:` and each `repro:` row. Every other row (`C<id>:` accepted or stale, a skipped `should-fix`, the per-phase Consultant verdict `C<phase>: <verdict> (pass <p>) — <fate of each id>`, each `open:` item, `design:`, `D<n>:`, the run summary, any other) goes into one consolidated entry written at the end of the agent’s run, also when the run stops early (Reviewer: an accepted run writes it before the git steps, and a later failure may add one more; a run waiting for acceptance writes its held rows without the final review); each item starts its own line with its prefix (in a log file, one table row with lines joined by `<br>`). A record required before an overwrite or before asking the user (original text, `Proposed spec`, `Proposed UX section`) is written when that rule says. A checkpoint note, and each item of the consolidated entry, is at most 3 short lines: no headings, no markdown tables, facts as `path:line`, no restated spec or reasoning; the review report, those proposed blocks and quoted original text are exempt from the length.

On a tracker each entry is one write (`comment` or `set <key> log`), in plain text without a date:

```text
<agent> · <entry kind>
<note>
```

`<entry kind>` is the row’s action; `Q<n>:`, `D<n>:`, `C<id>:`, `open:`, `design:`, `target:`, `phases:` and `repro:` start the note (in the consolidated entry, their item’s line), and a “log row” on a tracker is that entry or item (entries written before 2.7.0 may hold it as a table row and are still read). A log mapped to a field appends entries separated by a blank line. A log file moved on binding is written row by row (dates dropped) and deleted after the last write succeeds. Quoted text with a table goes inside a code fence. User decisions: `Q<n>: …`. Designer decisions: `D<n>: …` (for a design file they live in that file, not in a log). A spec built from a design file has a row `design: <path>`. A task that works against a target branch (see **Target branch**) has a row `target: <branch>` (agent `implementer`, action `target`), written once by the Implementer, in the store where the log lives. Later runs (Reviewer, `/<prefix>checkit`, a `/<prefix>runit` resume) read it. A launch target that differs from the logged one is `BLOCKED: <task> targets <logged> — rerun with that branch or without a branch`. A launch target for a task with no such row whose status is past `todo` is `BLOCKED: <task> has work started without a target — rerun without a branch` (its branch may come from the base); at `todo` the row is written and the run continues. The Implementer therefore writes the row on any start with a target and no row, before it sets `in progress`. Consultant items: `C<phase>.<n>: …`. Each Consultant pass leaves one item `C<phase>: <verdict> (pass <p>) — <fate of each id>` in the Implementer’s consolidated entry (`— no findings` when there are none; see **Implementer**). A skipped `should-fix` is `C<phase>.<n>: skipped — <reason>: <evidence>` (see **Consultant**). The phase plan is a checkpoint `phases: 1 <name>; 2 <name>; …` (agent `implementer`, action `phase plan`), written once right after the phases are planned, never in the consolidated entry. Open items of the Implementer’s close-out: `open: <item> — <category>: <evidence>` (see **Implementer**, **Close-out**). A `type: bug` task has `repro:` rows (agent `implementer`, action `reproduction`; see **Reproduction before the fix**). No second approvals file.

---

## Statuses

English keys. Stored strings come from `agents.statuses` (defaults below). Do not translate them from the conversation language.

```text
todo → in progress → implemented → in review → done
```

| Status | Meaning | Who may run |
|--------|---------|-------------|
| `todo` | Spec and prompt exist or are being written. Architect does not advance past this. | Architect; then Implementer |
| `in progress` | Implementation + Consultant loop. | Implementer (inline in the invoking session; Consultant launched by that session) |
| `implemented` | Implementation finished; the Reviewer may start. An open change moves it back to `in progress`. | Implementer at the end of its run; Reviewer gate |
| `in review` | A review round is running, or waiting for user acceptance. ❌ or an open change moves it back to `in progress`. | Reviewer |
| `done` | Clean review accepted and every enabled git operation finished (all enabled: commit, push, PR opened). The feature is finished; the PR merge does not change it. | Reviewer, at acceptance only |

Earlier names: `backlog` → `todo`; `reviewReady` is not a status (stay on `in progress` until the Implementer finishes); `reviewDone` → `in review`; `code review` → `implemented` (the Reviewer no longer sets it).

Agents update status **only** where status lives for the task, and after `todo` only through `set-status` (**Task status and close**). Files (files tracker, `status` OFF, or an unbound task): write the strings from `agents.statuses` (read from `harness.config.json` at run time) into the feature file; no transition runs. Jira with `status` ON: `.seh/scripts/jira transition` to `agents.tracker.statuses.<key>` from that same file. Azure DevOps with `status` ON: `.seh/scripts/ado transition` to the mapped state name. There is no `seh` CLI for status.

---

## Task status and close

After the Architect's `todo`, a status changes only through `.seh/scripts/set-status <task> <step> [--run <id>]`. `<step>` is `"in progress"`, `implemented`, `"in review"` or `done`; the script maps it to `agents.statuses`, or to the tracker step (`inProgress`, `codeReview`, `inReview`, `done`) through `jira` / `ado` `transition`. A `null` map stays `UNCHANGED` and still counts as a successful step. Agents do not edit a `status:` line or call `transition` for these steps (**Move on binding** only moves an existing status).

| To | From | Required |
|----|------|----------|
| `in progress` | `todo`, `in review` (open ❌ or open change), `implemented` (open change), `in progress` (resume, `UNCHANGED`) | spec and prompt exist |
| `implemented` | `in progress` | a `phases:` entry; a `C<phase>: <verdict>` item for every phase of the newest one; an `implementer` / `implemented` entry later than the last review and the last change row; project versions unchanged; every `command` and `source` gate settled (**Gates**) |
| `in review` | `implemented`, `in review` (later round, `UNCHANGED`) | nothing else |
| `done` | `in review` | a `review: accepted` entry with no open ❌, later than the newest `implemented` entry and change row; the task closed by `close-task`; every gate settled, `human` ones included (**Gates**) |

Evidence is read from the store where the log lives. Every other transition, and missing evidence, is `BLOCKED:` and changes nothing.

**Change round.** A **change row** is a log item `spec change:` (Architect) or `ux change:` (Designer). A change is **open** when the newest change row is later than the newest `implementer` / `implemented` entry and than the newest Reviewer report. An open change lets an `implemented` or `in review` task go back to `in progress`; the round keeps the versions stored at the start. `done` is never reopened.

**Gate checks.** `set-status` reads the gates of the spec and their results in the receipt. It runs no command itself, except the base run of `--pre-existing`. A gate is **settled** when it is `met`, `waived`, `pre-existing` or `unmet`; without an open PR to end on, `unmet` does not settle it for `done` (**Gates**, **Unmet gate**). Any other gate the step needs is `BLOCKED:` naming the gate, its state and the call to run.

**Failure on the base.** `set-status <task> implemented|done --pre-existing "<failing test>"` (repeatable, one per failing test), for a `red` command gate. Without the option it is `BLOCKED:` as above. With it:

| Result | Effect |
|--------|--------|
| No `red` command gate | The option is noted as unused. |
| One or more `red` command gates | The command of each runs on a clean base, under the same time limit and lock (**Red checks**): a temporary worktree next to the task worktrees, removed afterwards. No stash in the launch checkout. The rows below decide. |
| Base green for one of the `red` gates | `BLOCKED:` |
| A `red` gate with no given name in both its task and its base output, or a name that no `red` gate has in both | `BLOCKED:` (also refuses a base that is red only because it could not run, for example missing dependencies) |
| Git off, the base cannot be checked out, or the base run passes the time limit | `BLOCKED:` |
| Base red for every `red` gate, and each has a given name in both outputs | The gates become `pre-existing`; the output paths and the names go into the receipt. |

An exit code does not show a new failure next to an old one, so the Reviewer compares the two outputs.

**Receipt.** `OK` and `UNCHANGED` write `.seh/local/receipts/<task>.json` in the launch checkout (workspace: `.seh/local/receipts/<project>/<task>.json` in the root): task, step, store, time, run id, hash of the log checked, the versions at the start, the `closed` entry, and the result of each gate (**Gates**). A failure on the base (the output paths, the names) stays in the receipt across later steps; only a later green run of that gate removes it.

**Close.** `close-task` runs `record-change`, moves the spec, prompt and log to `docs/archive/` (same names, unchanged content) and runs `archive-design` for each `design:` row, passing `--done` on. It works in the task worktree, or the launch checkout when git or `worktree` is off. It can be run again: done parts are skipped, the changelog gets no second entry for the task. A missing file, `agents.reportChange: false` and a kept design are not errors.

**Who closes.** The session that runs the pipeline launches the Reviewer with the launch lines only. It does not narrow the job, write a Reviewer row, run `close-task` or set `in review` / `done`. A Reviewer that returns without its log row or status is launched again for that part.

**Version.** During a seh task only the Reviewer changes the project version, after acceptance, choosing the level itself; no role asks the user about a bump or its level, also when a project rule asks for one with every change or for approval. The rule is in the consuming project's `AGENTS.md`. It covers seh tasks, not a release the user asks for. Specs, prompts and their decisions hold no bump, level or target version; incompatible changes are stated as facts; a planned bump in an older spec is ignored. The Reviewer bumps only when the project's rules ask for it, takes shipped paths, version files and the one-bump-per-unreleased-set rule from those rules, and reports version, level and reason. In a monorepo it bumps what the task changed (own versions: each changed app; shared version: once; shared library: its own, dependants only when the rules say so; unclear: the narrowest option, said in the report).

**Version check.** The first `in progress` stores the project's own version from every known version file of the task's checkout (git-tracked files; with git off, the tree without dependency and build output directories): `package.json`, `composer.json`, `pyproject.toml` (`project`, `tool.poetry`), `*.csproj`, `*.fsproj`, `*.vbproj`, `Directory.Build.props` (`Version`, `VersionPrefix`, `AssemblyVersion`, `FileVersion`), `Cargo.toml` (`package`, `workspace.package`), `pom.xml`, `build.gradle`, `build.gradle.kts`, `gradle.properties`, `pubspec.yaml`, `VERSION`. A resume or fix round keeps them. `implemented` is `BLOCKED:` when a stored value differs, naming each file. It passes for dependency versions, a version file added, moved or deleted, and a value equal to the one on the base (or target) branch. A file that cannot be parsed, or no known file, is noted and never blocks.

---

## Gates

A gate is one thing that has to be shown before a task passes. Gates belong to the task, not to a language, a framework or a kind of project: the spec names them, a script keeps their state, `set-status` refuses a step while one is open. This section is the only place for these rules.

**In the spec.** Section **Gates**, after **Acceptance criteria**:

```markdown
## Gates

- G1 command: the tests of the Active Events tile pass
- G2 source: tile layout, https://www.figma.com/design/…?node-id=536-7707
- G3 human: legal accepts the consent text
```

| Kind | Met when | Recorded by |
|------|----------|-------------|
| `command` | the task’s command exits 0 within the time limit, on the current state of the files | `gate run` |
| `source` | the Implementer read every linked item before building from it and recorded what it took | `gate read` |
| `human` | a person accepted it, in their own words | `gate accept` |

Other examples: a docs build (`command`), an API contract or a style guide (`source`), the wording of a contract (`human`).

- The Architect proposes the gates and the user approves them with the spec. At most three, standing ones included; more needs a reason in the spec. A requirement of the form “match X” always has a gate.
- The spec says what a `command` gate proves. The Implementer picks the command, because it writes the test: the narrowest one that covers the change, with typecheck and lint of the changed scope when the project has them and they fit the limit.
- Ids are stable and never reused. A changed gate line makes its result `stale`.
- Nothing to check: `- none — <reason>`. The Reviewer judges the reason; an empty one is `BLOCKED:`. A spec without the section (written before 5.0.0) counts as one `command` gate `G1`.
- **Standing gates** of a project are `agents.gates.always` in the config: `{ kind, text, command?, when? }`, `when` `ui` or `bug` (absent: every task), a `command` gate with its command. They get the ids `P1`, `P2`, …. `gate run` takes a standing gate’s command from the config; `--command` with it is `BLOCKED:`. Default: none.

**No whole suites.** During a phase an agent runs only the narrowest check of what it just changed, and none when the tool cannot narrow it; the gate at the end covers it. No agent runs the project’s whole test suite in a task: that is the job of CI, or of an explicit request of the user. (A project may still choose such a command as a standing gate; the time limit holds for it too.) An unstable test is repeated alone, never by looping a suite; when it cannot be run alone, it is an open item of category `environment`, with the outputs of a red and a green run.

**Every mode alike.** Limits and rules do not depend on the mode; it only decides who is asked about an unmet gate. `autonomous` does not mean that the user has time to wait.

**Script.** `.seh/scripts/gate`:

| Call | Effect |
|------|--------|
| `gate list <task>` | Read-only: each gate with its state: `open`, `met`, `stale`, `red`, `timed-out`, `pre-existing`, `waived`, `unmet`. |
| `gate run <task> <G> --command "<cmd>"` | Runs the command (`sh -c`) in the task worktree (the launch checkout when git or `worktree` is off) and saves its output. `UNCHANGED`, without a run, when the same command is already `met` on this state of the files. Exit other than 0: `BLOCKED:`, state `red`. Over the limit: `BLOCKED:`, state `timed-out`. |
| `gate read <task> <G> --source <link or path> --took "<values>"` | Records one item of the source. The gate is `met` when every item the spec links is recorded. An item the spec does not link: `BLOCKED:`. |
| `gate accept <task> <G> --words "<verbatim>"` | Records a person’s acceptance of a `human` gate. |
| `gate waive <task> <G> --words "<verbatim>"` | Records that a person gave the gate up. Any kind, any state. |
| `gate unmet <task> <G> --reason "<text>"` | Records a gate that could not be checked and that nobody waived. |

Also `BLOCKED:`: an unknown gate, a call of the wrong kind, a missing or empty value, a malformed or repeated gate line in the spec, `gate unmet` for a `red` command (a red check is fixed or proven: **Red checks**), a lock that did not become free in time.

- **Time limit.** `agents.gates.timeLimit`, seconds, default 180. At the limit the command and its process group are killed. Processes that left the group (containers, a build daemon) are not. After a `timed-out` the Implementer narrows the command once; then the gate is unmet. A standing gate cannot be narrowed: it is unmet at once.
- **One at a time.** Gate commands of all projects on a machine run one after another, under a lock in the system temp directory, with a lower CPU priority. Waiting for the lock does not count against the limit; the wait is limited too, and the lock of a dead process is taken over.
- **One run per state of the files.** The state is a hash of the project’s files without seh files, `CHANGELOG.md` and the version value itself, so committing, logging and the Reviewer’s bump do not make a result `stale`. Tasks that share a checkout see each other’s edits.
- Results are in the task’s receipt (**Task status and close**). The commands and the read items also go into the Implementer’s log entry.

**Before coding.** After `in progress` and before phase 1 the Implementer checks that every gate can be checked: the tool is there, the source opens, a person can be asked. One that cannot is handled now, as an unmet gate, not at the end.

**Unmet gate.** Only a person can give a gate up, and `environment` (**Close-out**) does not close one.

- `interactive`, `critical`: one `Q<n>`: help to meet it, waive it, or go on with it unmet.
- `autonomous`: no question; `gate unmet`, and the run goes on.
- An open `human` gate is asked about after the review: in `interactive` with the acceptance question, in `critical` as a `Q<n>` of its own.
- `implemented` accepts an `unmet` gate. The PR body and the report name it, `merge-pr` refuses the task, and the task ends with an open PR for a person to review. Without a PR (git disabled, or `worktree`, `commit`, `push` or `pr` off) `done` is refused: the Reviewer logs its report and stops before `close-task`, the bump and any git operation, and the task stays `in review` until a person meets or waives the gate; a guarded run registers the stop with `--kind other`.

**Design sources.** A design the user gives (a Figma link, an image, a design file) is the original; the spec is not a copy of it.

- The Architect links the exact nodes or files in a `source` gate. A spec built from a design file takes over its links.
- The source wins over the text of the spec, unless the log holds a decision of the user. The Designer refers to the node and adds only what it lacks: states, accessibility, behaviour with unusual data. It writes no value from memory that the source holds. An agent with no tool to open the source says so and leaves the values to it.
- The Implementer opens the node right before it builds that view, takes sizes, spacing, type and colours from it, and records them with `gate read`.
- To check a design nobody starts the app, takes screenshots or compares pictures, unless the spec asks for it. That it was not done is neither an open item nor a ⚠️, and the attempt that **Close-out** point 4 asks for is not needed. Reproducing a bug may start the app (**Reproduction before the fix**).

**Limits.** A regression outside the change is found by CI or by a full run the user asks for. A script proves that a command ran and that a source was recorded, not that the source was read carefully.

---

## Run gate

A `/<prefix>runit`, `/<prefix>doit` or `/<prefix>checkit` run cannot end its turn before the expected status unless a script registered an allowed reason. The host and `.seh/scripts/run-gate` enforce this, not the agent's reading of the rules. `run-gate` never writes a status.

**Hosts.** Probed 2026-12-16 and 2026-12-17 (`docs/archive/run-gate/host-probe.md`); a guard is installed only where a probe showed that it arms and blocks. The adapter is a thin translation to `run-gate prompt` / `run-gate check` and holds no rules.

| Host | Probed version | Class | Where the guard works | Limits |
|------|----------------|-------|------------------------|--------|
| Claude Code | 2.1.347 | full | CLI (interactive and `-p`), sessions started with `start_session` | Claude's own limit: 8 blocks in a row. Desktop app typed prompt and `session-spawn` through sehd not probed |
| Codex | 0.178.0-alpha.5 | full | TUI and `codex exec` | The user reviews the hooks in `/hooks` first. No host limit; no background-work field, so a turn that ends while a background job runs is blocked up to the run-gate limit of 3 |
| OpenCode | 2.3.0 | full | `opencode run`; plugin hooks `prompt` and `experimental.idle` | The idle hook is experimental. The TUI was not driven. No host limit |
| OMP | 19.4.9 | partial | Interactive TUI (`before_agent_start`, `agent_end`) | `omp -p` arms but cannot continue (the host drops the message). An interrupt is not blocked. No host limit |
| Cursor | 2026.12.15-99da7c2 | partial | Interactive `cursor-agent` (`beforeSubmitPrompt`, `stop`) | No hook fires in print mode. The host stops after 5 blocks. An interrupt (`status: aborted`) is not blocked. The Cursor IDE not probed. A `.claude/settings.json` hook also runs there; the Claude Code hook ignores Cursor's input |

Nothing is simulated in prompt text. A host that is not in the table has no guard. A session started with `start_session` gets its brief wrapped (`Background (from the session that started this one): …`, then `Task:` and the command on the next line); the gate reads the command from there (captured 2026-12-17).

**Arming.** The prompt hook arms a run when the first line of the raw prompt (in a wrapped brief, the line after `Task:`) is a guarded skill with the installed prefix. A skill the model loads by itself is not armed. A host notice (`<task-notification>`) is not a prompt. A new guarded prompt in the same session replaces the run. Run files live in `.seh/local/runs/` of the launch checkout (workspace root) and are removed after 14 days. The agent gets the run id, the expected status, the rule files and the stop commands. The mode is read from a `Mode:` line, else the agent registers it; `autonomous` is never loosened.

**Complete** means every task of the run has a receipt with this run's id (`set-status --run`) at: `doit` `implemented` or later; `runit` `done`; `checkit` `done`, or `in progress` reached from `in review`. A status edited by hand, or a receipt of another run, does not count.

| Call | Effect |
|------|--------|
| `run-gate tasks <run> <key>... [--mode <mode>]` | names the run's tasks |
| `run-gate stop <run> --blocked <text> --evidence <text> --kind tests\|other` | registers a blocked end. Refused: `--kind` missing or another value; `tests` with neither three different `--attempt <text>` nor `--base-output <file>`; a `--base-output` file that does not exist. A stop because no proof on the base is possible (**Red checks**) is `other`. The declared kind is checked, not the text |
| `run-gate stop <run> --question <Q<n>> --kind <kind> --text <text>` | registers a user decision; kinds `requirement`, `design`, `technical`, `consent`; refused in `autonomous`; `version` is refused in every mode. The declared kind is checked, not the text |
| `run-gate stop <run> --handed-off <session>...` | keys run in other sessions |
| `run-gate resume <run>` | continues a paused run |

**End of turn**, in this order: no armed run for the session → allow; complete → allow and close the run; registered stop → allowed, the run is paused (the next ordinary prompt gets one line about it); background work or a scheduled wake-up → allow, stay armed; after 3 blocks in a row with no new receipt, registration or task list → allow, record `gave-up`, warn the user; otherwise block, naming the run id, the status, the next stage and its rule file, and the stop commands. A user interrupt fires no stop hook. A hook that cannot work (no Node, broken JSON, unknown input) allows the end and shows a warning. Claude Code itself ends a turn after 8 consecutive blocks.

## Modes

From **intent**, not a required slash flag. A launch may name the mode so every agent in `/<prefix>runit` shares it. Default: `interactive`.

| Mode | Ask the user |
|------|----------------|
| `interactive` (was “default”) | One question at a time, when it is reached. Not a list at the end unless the user asked for a list. |
| `critical` (was “semi-standalone”) | One question only for a **critical** decision, then stop. Otherwise decide, record one sentence, continue. |
| `autonomous` (was “standalone”) | Ask nothing. Contradictions follow the existing spec, or the latest explicit sentence of the request. Preserve user data. Record each choice. Never leave a choice open for the user. |

The Designer uses the same three modes as the Architect (the launching skill passes the same mode).

The session that runs a work skill follows the orchestration contract, `references/orchestration.md`: reply and `Conversation language:` (R1), mode from intent and the same `Mode:` for every agent (R2), the launch payload per agent (R3), the live agent file (R4), stopping on `BLOCKED:` / `Q<n>` (R5), reading state from the store after an agent finishes (R6), explicit user request (R7), guard (R8), and the fan-out child line (R9). The contract holds the wording; this PRD holds the norm.

A clear misspelling in a name the request gives (function, file, key, field) that nothing existing uses is not critical: in critical/autonomous the Architect uses the correct spelling and records `Q<n>: <original> → <corrected>`. Interactive asks it with the correction as the recommendation.

A decision is **critical** when the request contradicts itself or an existing spec and the two readings ship different behaviour; the work needs a new dependency or external service; it would delete or overwrite user data or be hard to undo in production; or a missing fact would ship two different behaviours.

A UX decision is **critical** when it contradicts the project's existing design system or an existing screen's pattern and the two readings ship different behaviour; it changes navigation or information architecture in a way that is hard to undo for users; or a missing fact would ship two different behaviours. Other UX choices the Designer decides, records as `D<n>`, and continues.

A defect that cannot be reproduced in a `type: bug` task is handled per mode by the table in **Reproduction before the fix** (see Implementer): in `critical` it is a critical decision.

Questions use stable ids `Q<n>` and one recommended answer.

Consultant never talks to the user; the Implementer does, if the debt protocol requires it.

---

## Agents

Exactly six agents. No others.

| Agent | Model (default) | Job |
|-------|-----------------|-----|
| Architect | opus | Spec + prompt. May split tasks. May consult brainstorm members. Read-only on application code. No git writes. |
| Designer | same as Implementer on every host | Only for specs with `ui: true`: UX/UI decisions section and UX acceptance criteria in the spec; or, through `/<prefix>designit`, a UX design file. Read-only on application code. No git writes. Status unchanged. |
| Implementer | sonnet | Implements the task (feature or bug). Own phase plan. After each phase, runs Consultant. Tests with the code. |
| Consultant | haiku | Code **quality** on the phase diff. Does not edit product code. Does not judge spec compliance. |
| Reviewer | sonnet | Spec compliance (requirements + AC) only, plus the reproduction evidence in a `type: bug` task. Not style. Runs the enabled git operations (commit, push, PR, return to base), sets `done`. |
| Critic | sonnet | Fresh-eyes critique of a UX design file or a spec's UX section, positive and negative, with no Designer context. Read-only. Writes nothing; the Designer revises once. |

Brainstorm members are not agents and are not `@`-addressable.

### Architect

- Input: a sentence, or existing files / the active external tracker. Optionally `Design: <path>` (a design file the user named in `/<prefix>planit` or `/<prefix>runit`; the Architect never looks in `docs/designs/` on its own).
- Output: spec + prompt + first log row, each in one store: the active tracker, or repo files for an action that is OFF (see **Tracker write actions**). Names and binds the task (see **Binding**). Links items only with `create` ON. Status stays `todo`.
- With `Design: <path>`: the spec gets `ui: true`; the Architect copies the design's decisions into **UX/UI decisions** and its `UX:` criteria into **Acceptance criteria**. A conflict with the requirements is a `Q<n>` for the user. The log has a row `design: <path>`. A missing file is `BLOCKED`. A file with `status: draft`: interactive asks (recommendation: finish it in `/<prefix>designit`); critical ends with `BLOCKED: design <path> is draft — finish it in /<prefix>designit or rerun interactive`; autonomous records a `Q<n>` and continues. The Architect never edits the design file, except to add the task to its `tasks` line. When it overwrites such a spec, it takes the UX again from the path in the log and keeps every later `ux change:` of the log, which wins over the file; the Designer is not run.
- A change to a task past `todo` (`in progress`, `implemented`, `in review`): changes only what the user asked, in the task worktree when the launch names `Worktree:`; each change has an acceptance criterion, and a wrong one is replaced. The status stays. After the spec is written, never before, it logs `spec change: <what changed>, AC <ids>`. A `done` task is `BLOCKED`.
- Writes the **Gates** section and shows it with the spec.
- `type: bug`: writes the bug facts under **Requirements** (see **Spec**). Whether an `unknown` fact becomes a `Q<n>` follows the mode rules. The Architect does not reproduce the defect (read-only on application code, no worktree).
- Does not create or switch branches. Calls no git script except `next-task` (new files basename; no git writes). Does not use worktrees.
- Interactive: confirm title, then spec+prompt, before write. Critical/autonomous: write once Questions is satisfied. Approval for an overwrite of an existing spec counts when the user says it in this session or the launch passes `User approval: <the user's own words>` verbatim; the same rule as the Reviewer acceptance.

### Designer

Conditional: runs only when the spec has `ui: true`. Tasks without UI never see it.

- Input: the Architect's spec (and prompt) for the task, the project's existing UI code and design system (read-only), and the mode.
- A `source` gate for the design: **Gates**, **Design sources**.
- Output: the spec's **UX/UI decisions** section, UX acceptance criteria (`UX:`) appended to **Acceptance criteria**, one log row per decision `D<n>: …`, and, in the prompt, only a pointer to components or design-system parts to reuse. Each is written in one store by its write action, like the Architect. Status stays `todo`.
- Does not create or switch branches, call git scripts, or create worktrees. Works in the launch checkout (a **UX change**: in the task worktree when there is one). Read-only on application code.
- Does not change requirements or Architect decisions (a conflict is a `Q<n>` for the user), does not edit the prompt beyond the component pointers, and does not launch brainstorm personae.
- Modes: same as the Architect. Interactive: one question at a time with a recommendation, and the UX section is shown before write. Critical: asks only for a critical UX decision (see Modes), records the rest as `D<n>`. Autonomous: asks nothing, records every decision.
- The launching skill runs the Designer (the Architect is a subagent and cannot). A later Architect change to a spec that already has a UX section re-runs the Designer under the same rules as an overwrite of a spec: interactive proposes the change, autonomous overwrites. Exception: a spec built from a design file (see Architect).

**UX change (`/<prefix>designit` on an existing task).** `/<prefix>designit` first decides what the request belongs to: the task the user names, or the one this conversation planned, built or reviewed when the request is about its UI. If that task is not finished, the Designer gets its key and `UX change: <the user's words>` and changes the **UX/UI decisions** section and `UX:` criteria of the spec in its store (task worktree when there is one), under the rules for an existing spec; it may set `ui: true`. Status stays. Log item `ux change: …`: a review started before it no longer counts, and the Reviewer round limit counts from it. The Critic runs as after `/<prefix>planit`. Next step offered: `/<prefix>doit` (builds the task, or only the change on an implemented or in review task) or `/<prefix>runit` (also reviews). `ux change:` is a change row (**Task status and close**). A finished task (`done`, or its PR is open or merged) takes no change: a design file, offered as a new task that names the old one in `relates`. When the PR cannot be checked (`pr-state` is `BLOCKED:`, for example no `gh`), the status decides and the report says so. Not clear: one question; autonomous: a design file, said in the report. The task is recognised from the conversation only; nothing searches for one.

**Second entry: `/<prefix>designit` without such a task.** Input `Design file: <path>` (the skill passes it) and the mode. The Designer designs UX/UI only, from a sentence or from an existing design file (iteration), and writes only that file (see Design). It has no task key, reads and writes no tracker, creates no spec, prompt or log, and uses no git. Decisions are `D<n>` in the file. The Designer writes `status: draft` in every mode; the file becomes `ready` only after the Critic ran: in critical and autonomous the skill sets `ready` (the `status` line only) on `VERDICT: ready`, or the Designer's revision sets it; in interactive the Designer sets it after the user accepted the file and the critique. An open `must` keeps the file `draft`. Same agent, same six-agent set; modes as above. After the draft the skill runs the Critic, and the Designer revises once (see **Critic**).

### Critic

Conditional: runs only after a Designer run on a spec with `ui: true` (`/<prefix>planit`, or a UX change in `/<prefix>designit`) or on a design file (`/<prefix>designit`).

- Input: `Design file: <path>`, or `Spec key:` with a `Spec UX section:` block quoted by the skill (the spec may live in a tracker). Plus `Conversation language`.
- Output: a report with positives, `must` / `should` / `nit` negatives with evidence, a cold-read line, and `VERDICT: ready | revise`. Writes no file; no git, no tracker.
- Independence: the Critic reads no Designer log, decision or conversation. It is a separate agent, not a subagent of the Designer, so its review is not framed by the Designer's choices.
- Launched by the skill, never by the Designer, in every mode, once per draft (only after the Designer wrote the file or UX section). `revise` triggers one Designer revision (`Critique:` in the launch); `must` items left open keep a design file in `draft`. A design file is never `ready` before its critique.
- Interactive: the skill shows the Critic's report with the draft. In `/<prefix>designit` the next Designer launch carries `Critique:` and the user's reply; the skill does not revise on its own.

**Third entry: UX conventions.** `/<prefix>designit` with the intent "learn conventions" launches the Designer with `Conventions file: docs/designs/ux-conventions.md` (no task key, no tracker, no git). It scans the UI code, tokens, component library, `agents.docs` and the `ux-a11y` pack, and writes that one file (template `references/ux-conventions.md`): `status` `draft` \| `ready`, about 50 lines of one-line, observable rules with `path:line` evidence, and a section **Deviations from ux-a11y** (pack rule quoted verbatim, practice, reason, evidence). Deviations are written only after the user accepts them (interactive); in critical / autonomous they are proposals in the report. In the spec and design-file entries the Designer reads the file when it exists: it wins over the generic WCAG / HIG baseline in what it describes, a decision based on it is `D<n> … (ux-conventions)`, and `draft` is a hint, not a deviation. No file: no change. No config key. This mode does not offer `/<prefix>planit` / `/<prefix>runit`.

### Implementer

- Implements whatever the Architect specified, including tasks with `type: bug`. There is no separate bug agent. A bug task is reproduced first (below).
- Git disabled (empty `agents.baseBranch`): skip `start-task`; work in the launch checkout; no branch or worktree.
- `worktree` operation disabled: `start-task` answers `UNCHANGED` with the launch checkout; work there, as with git disabled.
- Before work: run `.seh/scripts/start-task` with the task basename (see Git). That script reads `agents.baseBranch` from `harness.config.json`, creates the branch named as the basename from that base (with a target branch, `--target <branch>`: from the target) in a git worktree, and does not commit, push, or switch the caller’s checkout. A launch may name `Worktree: <abs>`; all file edits, project tests, and `.seh/scripts/` calls happen there. Do not guess `main`, `master`, or the current checkout. Do not compose that git yourself.
- Set status `in progress` with `set-status`, then check that every gate can be checked (**Gates**, **Before coding**).
- `type: bug`: **Reproduction before the fix** (below), before phase 1.
- Plan 2–6 phases. A phase is a coherent slice (e.g. model + tests, then API), not one file.
- **Phase plan.** Right after planning, before the first phase (in a `type: bug` task after the reproduction step), write the checkpoint `phases: 1 <name>; 2 <name>; …` (action `phase plan`; one write, never in the consolidated entry; at most 3 short lines). A change of plan is a new `phases:` entry with the full current list and the reason; the newest entry rules. Phase numbers do not change and are not reused; a phase whose work has started is never dropped from the list. A resumed run, a Reviewer fix round and a change round use the existing list; a new entry only when the plan changes or the entry is missing (a task started before this rule).
- After **each** phase: launch Consultant (see below), also for a small or docs-only phase. Do not start the next phase until the Consultant protocol says `continue`. Each pass leaves a `C<phase>: <verdict> (pass <p>) — <fate of each id>` item in the log (see **Log**). The item names every id of that pass and its fate: `C2: continue (pass 1) — C2.1 fixed, C2.2 applied, C2.3 skipped`; with no findings `C2: continue (pass 1) — no findings`. Fate of a `must-fix`: `fixed`, `stale` or `accepted`; of a `should-fix`: `applied` or `skipped`. An id stands in the verdict of the pass that reported it, with its final fate at the end of the run. The lines `C<id>: accepted — …`, `C<id>: stale` and `C<id>: skipped — <reason>: <evidence>` stay as separate items with the reason. From pass 2 and in a fix round the launch gives the highest id used in the phase; new findings are numbered after it.
- **No stop between phases.** The run does not end or report between phases unless there is a `BLOCKED:` line or a `Q<n>` question. “Better not in one go” or “needs reading more files” is not a stop.
- Do not edit `CHANGELOG.md`, even when project rules ask for a changelog line with every change; the Reviewer records the change after acceptance.
- Unclear spec: follow Questions; do not invent architecture beyond that.
- Checks in a phase, sources and the gate commands: **Gates**. A check that fails follows **Red checks** (below). Do not label a failure unrelated and continue.
- When all phases have `continue`, run the **Close-out** (below), append the run's log entry (agent `implementer`, action `implemented`), then `set-status <task> implemented`. The Reviewer moves it to `in review` when it starts.

#### Red checks

What an agent does with a red check: a `red` command gate, or a narrow check of a phase. Every mode unless named.

| Case | Behaviour |
|------|-----------|
| Own code or own test | Fix it. Stop only after three different failed attempts, listed in the report. |
| Untouched code, green on the base | A regression from this task. Fix it, same limit. |
| Untouched code, red on the base | Proof first: the same check on the base with its output. Do not repair it. `interactive`: one question, go on or stop. `critical`, `autonomous`: record `open: <item> — pre-existing: <evidence>` and go on. |

- **Different attempt:** another cause or another change, not the same command again.
- **Base:** the commit the task branch started from (merge-base with `agents.baseBranch`, or with the target).
- **Proof:** a run of the same check on a copy of the base; the `open:` item cites that run. The failing tests of both runs are compared: one that does not fail on the base is not proven. For a command gate the step also needs `set-status --pre-existing`, which runs the gate’s command on a clean base (see **Task status and close**).
- **No proof possible** (git off, the base cannot be checked out, the base run passes the time limit): stop with `BLOCKED:`, at once; in a guarded run it is registered with `--kind other` (see **Run gate**).
- `interactive`, answer go on: record the same `open:` item; only then is `set-status --pre-existing` called. Answer stop: end with `BLOCKED:`; the status does not move.
- A task with a proven failure on the base is never auto-merged (see **Reviewer**).
- The expected failure of a reproducing test is not a red check (see **Reproduction before the fix**).

#### Close-out

Mandatory before `implemented`, in every mode and after every Reviewer fix round and change round. `set-status` checks only that the log has its entries and the gates are settled (see **Task status and close**); the content is checked by the Reviewer (see **Reviewer**, close-out check).

1. **Requirements and AC.** Every requirement and acceptance criterion of the spec is `met` with evidence produced after the last change (test name, command with output, or measurement), or it is an open item.
2. **Consultant.** Every phase of the newest `phases:` entry has a Consultant verdict in the log, and every reported id has a fate in it. Every `should-fix` is applied, or skipped with an allowed reason and its evidence (see **Consultant**).
3. **Open items**, closed list of categories:
   - `decision Q<n>`: asked of the user (`interactive`, or a critical decision in `critical`) and recorded; in `autonomous` the recorded decision.
   - `environment`: the attempt (command or steps with real output) and which verification lesson was read, or that none exists. Never for a gate (**Gates**, **Unmet gate**).
   - `deferred`: cites the spec line or the PRD **Deferred** entry that puts it out of scope.
   - `pre-existing`: a project check fails on code this task did not touch and also on the base; the evidence is the same check on the base with its output. What happens then: **Red checks**. It is not repeated as “probably pre-existing” in later reports.
   Anything else is done before `implemented`. Not reasons: “v1 limit”, “cosmetic”, “cheap”, “out of scope” without a citation, “in a later phase”, “needs reading more files”.
4. **Claims of impossibility or absence** (“cannot run”, “not installed”, “no tsconfig”, “no access”, “needs a manual session”): before writing one, the Implementer reads the verification lessons (`docs/lessons/`, group `general`), the project’s scripts (`package.json` or equivalent) and `command -v <tool>`, then tries at least one way. A tool that must be installed is a `decision` (ask; in `autonomous` the choice is recorded), not `environment`.
5. **“Fixed” / “works”** only with evidence produced after the change. Otherwise the item is open (unverified) and goes through point 3.
6. **New verification method.** A way to verify that no lesson describes (for example starting the app with CDP, a live CLI run): the report offers `/<prefix>learnthelesson`. With `agents.lessons.enabled: false` the method is only recorded in the log.
7. **Log and report.** Each open item is one item of the consolidated entry: `open: <item> — <category>: <evidence>`. The report lists open items with the same categories. Handed-off work (the change record, done by the Reviewer) is not an open item: it is reported under “handed off”.

**Change round** (open change, see **Task status and close**): the Implementer sets `in progress` and builds only what the open change rows name (with open ❌ items, those too). New work gets a new phase; Consultant runs only for touched phases; a new defect of a `type: bug` task is reproduced first; then **Close-out**, the `implemented` entry and status.

#### Reproduction before the fix

`type: bug` only; `feature` tasks are unchanged. No new agent, skill, script, CLI command or config key. The step runs after status `in progress` and before phase 1. It is not a phase: it does not count in the 2–6 and launches no Consultant. No production code changes before the defect is reproduced, or before one of the paths under **Not reproduced** allows the fix.

- **The project has a test command** (`package.json` or equivalent): write a test that **fails with the reported symptom**. A failure from setup, import or syntax is not a reproduction.
- **No test command, or the defect cannot sensibly be tested** (visual, environment, timing): substitute evidence (a script or command with its output, a log excerpt, or manual steps with the observed result) plus the reason there is no test. Do not add a test framework the project does not have.
- **Docs bug:** the evidence is the contradiction between the page (`path:line`) and the source of truth; no test.
- **Log** (note starts `repro:`, plain text, no markdown table): the command or steps, the observed failure, and the root cause as `path:line` with why it produces the symptom.
- **After the fix** the same test or evidence passes: log `repro: fixed — <command or steps>, <result>`. The assertions of the reproducing test are not weakened to get there.
- **Expected failure.** The reproducing test is expected to fail until the phase that fixes the defect. Until then it is not a test broken by a phase (Consultant, debt protocol) and not a red check under **Red checks**. After that phase it is an ordinary test.
- A root cause that contradicts the spec’s **Architectural decisions** follows Questions.
- Temporary reproduction scripts are not part of the change.

**Not reproduced**

| Mode | Behaviour |
|------|-----------|
| `interactive` | One question: provide the missing data, or consent to a fix based on a stated hypothesis. Record `Q<n>`. With consent, log `repro: not reproduced — <attempts>; hypothesis: <path:line, why>`. Without data or consent, no production change. |
| `critical` | The same question, once, then stop. A later run with the recorded answer follows it as in `interactive`. |
| `autonomous` | Fix only when the cause can be shown from the code: log `repro: not reproduced — <attempts>; cause: <path:line, why>`. Otherwise `BLOCKED: <task> could not be reproduced — add steps or data to the spec`. |

On a stop the status stays `in progress`. On an allowed not-reproduced fix there is no `repro: fixed` row; the gates still apply.

### Consultant (quality loop)

Consultant exists so cheap, frequent quality feedback happens **during** implementation, while Reviewer stays spec-only (plus the reproduction evidence of a bug task). It is not optional in v1.

In a `type: bug` task the Consultant launch names the reproducing test, when there is one, and whether it is expected to fail in this phase. An expected failure is not a `must-fix`.

**Not a user skill.** The Implementer runs inline in the session that runs `/<prefix>doit` or `/<prefix>runit`, not as a subagent, because subagents cannot launch subagents. That session launches Consultant after each phase (`references/orchestration.md`, R4).

**May:** read the phase diff, the touched files, the generated rules, tests for those files, in a docs task the source of truth named in its launch, and `docs/designs/ux-conventions.md` (only its **Deviations from ux-a11y** section matters; see Pack `ux-a11y`). Return a structured report.

**Must not:** edit product code, run git writes, change the spec or prompt, talk to the user, re-open architectural decisions already in the spec, review files outside the phase (except tests of touched code).

#### Report (required shape)

```text
CONSULT: phase=<name> pass=<1|2> of 2
must-fix:
- C<phase>.<n>: <file> — <problem> — <why it violates a rule or breaks behaviour>
should-fix:
- C<phase>.<n>: <file> — <problem>
notes:
- …
VERDICT: rework | continue
```

- `must-fix`: correctness (a wrong result on valid input, even a rare one, is `must-fix`, not `should-fix`), tests broken **by this phase**, generated-rule violations that are objective (e.g. forbidden API, missing test for new behaviour). In a docs task also: a docs build or link check broken by this phase, a statement that contradicts the source of truth, a code sample or command that does not match the source of truth (judged by reading; the Consultant does not execute it). These can block the phase.
- `should-fix`: naming, duplication, structure. Never block. The Implementer applies them by default. A skip needs one reason from a closed list, each with its evidence: it contradicts the spec (quote or `path:line` of the spec line); it concerns a file this task does not change (the file’s path; a note on a file changed in another phase of this task is fixed); it reopens an Architect decision (quote or `path:line` of that decision in the spec). A skipped item gets one line in the consolidated entry (`C<phase>.<n>: skipped — <reason>: <evidence>`). “Cosmetic”, “cheap”, “acceptable for v1” or “later” is not a reason.
- `notes`: observations. Never block.
- `VERDICT: rework` only when at least one `must-fix` is open. Otherwise `continue`.
- No “acceptable for v1”, “acceptable if noted” or equivalent without citing the spec or PRD **Deferred**.
- Project checks come from the project’s scripts (`package.json` or equivalent); “no tsconfig” without reading the scripts is not a finding.

Ids are stable for the phase (`C2.1` stays `C2.1` on pass 2). Numbering is shared by `must-fix` and `should-fix`, continuous from 1 within the phase; a later pass or fix round continues after the highest id the launch names.

#### Loop (this is what stops infinity)

```text
phase work → Consultant pass 1
  no must-fix → continue to next phase
  must-fix    → Implementer fixes only those ids
             → Consultant pass 2 (recheck)
                  all must-fix closed → continue
                  still open          → debt protocol, then continue
```

**Hard caps**

| Cap | Value | Effect |
|-----|-------|--------|
| Passes per phase | 2 (first look + one recheck) | No third pass unless the user, in interactive, explicitly grants **one** extra pass for that phase |
| Phases per task | 6 | More than 6: Implementer merges remaining work into the last phase |
| Consultant launches per task | 8 | Hit the cap → debt-log every open must-fix, stop calling Consultant, finish remaining work, go to Reviewer |
| New findings on pass 2 | only leftover must-fix ids **or** must-fix **introduced by the fix** | Pass 2 cannot add `should-fix` or a new theme |

**Anti-thrash**

- Same `must-fix` (same file + same problem) and **no** diff change since last pass → mark `C<id>: stale`, drop it, do not spend another pass.
- Empty phase diff → `continue` + note `empty phase`. Still counts as one launch (so splitting into empty phases burns the cap).
- Consultant must not say “I would have designed it differently” when the spec already decided it.
- Implementer must not “fix” by reverting the phase to dodge feedback; that is still the same phase.

**Debt protocol** (must-fix still open after pass 2, or after the task launch cap)

- Log `C<id>: accepted — <reason>`.
- `interactive`: one question, list the remaining must-fix. Options: grant one extra pass for this phase, or accept debt and continue. No lists of other topics.
- `critical`: if tests **this phase changed or added** still fail after the three attempts of **Red checks** → stop (not taste; the phase is broken). The reproducing test of a bug task does not count while it is expected to fail (see **Reproduction before the fix**). Otherwise accept debt, record, continue.
- `autonomous`: same as critical.

Reviewer turns a `should-fix` skipped without an allowed reason, or with false evidence, into ❌; one skipped with an allowed reason and true evidence is not ❌. Reviewer **may** ❌ leftover `must-fix` when it actually misses an acceptance criterion. Quality leftovers that are not AC stay in the log.

### Reviewer

Checks the finished implementation against the spec, and in a `type: bug` task also the reproduction evidence, and the Implementer’s close-out. Not formatting; it does not judge the content of a `should-fix`, only whether it was applied or skipped with an allowed reason and true evidence.

The Reviewer runs no tests, typecheck or lint of its own. It reads the gate results (`gate list`, the receipt, the log) and judges them:

- A command that does not cover the acceptance criteria it stands for is ❌, and so is `none` without a good reason.
- A `source` gate whose record misses a linked item, or names no values taken, is ❌.
- A `stale` command gate is run again with `gate run`, also after resolving a merge conflict. A red result follows **Red checks**.
- `human` gates are listed in the acceptance question, so one answer can settle them.
- A failure proven on the base is not an ❌ and does not stop the review. In `interactive`, a failure with no recorded answer gets the one question first. The Reviewer compares the failing tests of the task output and the base output; one that does not fail on the base is ❌.
- With no proof possible the Reviewer stops with `BLOCKED:`.
- The Reviewer passes `--pre-existing` to `set-status <task> done` for the proven failing tests.
- With a proven failure on the base or an `unmet` gate the PR body names it, the Reviewer does not run `merge-pr`, also with `Auto-merge: yes`, and the task ends with an open PR; the report names the reason.

**Close-out check** (every task; the Reviewer is the challenger). ❌, each starting a fix round:

- An `open:` item with no allowed category, or missing any part of the evidence its category requires (for `environment` both the attempt with real output and the verification lesson read or that none exists). The Reviewer first probes the claim cheaply and read-only (`command -v`, the project’s scripts, the verification lessons, file existence); a disproved claim is ❌ with that evidence (“says X is impossible: `<command>` shows it is available”).
- A requirement or AC that is neither `met` with evidence nor an open item in an allowed category, including an AC marked “unverified” with no attempt. A requirement listed under open items is not accepted with status `done`.
- No `phases:` entry, or a phase of the newest `phases:` entry with no Consultant verdict in the log; a phase of an earlier entry that vanished from the newest one without a reason is ❌ too.
- A verdict with neither a list of fates nor `no findings`, an id with no fate, or a gap in the phase’s numbering.
- A `should-fix` skipped without a `C<id>: skipped — <reason>: <evidence>` line, with a reason outside the list, or with false evidence: the cited spec line does not exist or does not say what is quoted, or the cited file is in the task’s changes (diff of the branch against its base or target; without git, the files listed in the run summary).
- Limit: a skipped last id of a phase leaves no trace in the log, so the Reviewer cannot see it.

**Reproduction evidence** (`type: bug`):

- ❌ when: there is no `repro:` log entry; it names no root cause with `path:line`; there is no `repro: fixed` result; the reproducing test does not match the reported symptom; its assertion no longer checks what the logged failure showed; or the test fails on the task branch.
- The reproducing test, when there is one, is part of a `command` gate. The Reviewer reads its result and does not run it against the base.
- Substitute evidence with its stated reason is acceptable; the test criteria then apply to that evidence.
- An allowed not-reproduced fix (consent in `interactive` or `critical`, cause shown from the code in `autonomous`) is ⚠️, not ❌; it needs no `repro: fixed` row, and a stated hypothesis stands in for the proven root cause.
- Fix round for missing evidence: the Implementer may undo the fix by editing files to observe the failure, restore it, and log both. No git operations. A new `repro:` entry counts as a change for the “same ❌ with no code change” rule.

**Gate and rounds** (every task):

- Gate: status `implemented` (first round, or after a fix) or `in review` (later round with no fix between). Set `in review` before the review. ❌ → set `in progress`.
- ❌ → back to Implementer with only those items (Consultant runs again only on phases those fixes belong to, still under the same caps). ⚠️ do not start a round.
- Max **three** Reviewer rounds, counted from the last change row (`spec change:` or `ux change:`) when there is one. The same ❌ with no code change ends the loop. A change row newer than the started review means a new review round before acceptance.
- An ❌ that contradicts the spec goes to the user; changing the spec is Architect work.

**Acceptance** — only with no open ❌:

- `interactive`: wait for explicit user acceptance. It counts when the user says it in this session, or when the launch passes it as `User acceptance: <the user's own words>` (the launching skill copies the words exactly). Until then: no changelog, no commit, no push, no PR, status stays `in review`.
- `critical` / `autonomous`: this Reviewer run is acceptance, but not of a `human` gate (**Gates**). Then the git steps. Merge only with the launch line `Auto-merge: yes`, no proven failure on the base and no `unmet` gate (see below).

**Verdict line.** The final review is a log entry of agent `reviewer`, action `review`, whose first item is `review: accepted` or `review: rejected`; each open ❌ is its own item starting `❌`. `set-status` reads it. A rejected entry is logged before the status goes back to `in progress`.

After acceptance, in order: final review in the log → every gate settled for `done` (**Gates**), else stop here → `close-task` → version bump → `set-status <task> done` → the enabled git operations, so the commit carries all of it (in **Separate artifacts repo** mode the order differs, see below). With tracker `status` ON, `set-status done` comes after the last enabled git operation. Git disabled or `worktree` disabled: the order ends at `set-status done`. The git operations: `.seh/scripts/commit-task` (includes `docs/prompt/<task>.prompt.md` when it exists in the worktree; adds a changed `CHANGELOG.md` by itself when `agents.reportChange` is `true` or missing; listed paths, `CHANGELOG.md` included, are always committed) → `.seh/scripts/push-task` → `.seh/scripts/open-pr` (base is `agents.baseBranch` from config, or the target branch) → [only with launch line `Auto-merge: yes`, no proven failure on the base and no `unmet` gate: `.seh/scripts/merge-pr`; on a conflict `BLOCKED:` one attempt is `update-from-base`, resolve, `gate run` for each `stale` command gate, `commit-task`, `push-task`, `merge-pr`; at most 3 attempts; a check red after resolving follows **Red checks**, with the merged base as the base: proven on it, no `merge-pr` and the task ends with an open PR, not `BLOCKED:`; a check still red after the three attempts, a conflict after the third attempt, or any other failure is `BLOCKED:` for the task] → `.seh/scripts/return-to-base` (removes the worktree only when clean; with `commit` disabled a dirty one stays and the script answers `UNCHANGED`). A disabled git operation (`agents.git`) is skipped: its script answers `UNCHANGED` + `git: <op> disabled`, the sequence continues, and the final report names what is left to the user (uncommitted worktree path and branch, local commit, or pushed branch without PR). Without `Auto-merge: yes`: do not merge. The Reviewer never composes `gh pr merge` itself. PR body notes unfinished blockers, every proven failure on the base and every `unmet` gate.

With a target branch the Reviewer passes `--target <branch>` to `start-task`, `open-pr`, `merge-pr`, `update-from-base` and `return-to-base`, and its final report names the target.

**Update from base** is the Reviewer's tool for a merge conflict with `Auto-merge: yes` (see above), not a skill function or variant. Run `.seh/scripts/update-from-base`. Resolve if possible, stop on conflicts. Without auto-merge seh ends at the open PR: a conflict in that PR is the user's to resolve, as the merge is. A user request to update a task branch from base alone is `BLOCKED: updating a branch from base is not a seh step — merge the base into <branch> yourself, or resolve the conflict in the PR`.

**Feature end:** accepted and every enabled git operation finished is the finished state (all enabled: the opened PR; with `Auto-merge: yes`, the merged PR, or the open PR when a failure on the base is proven or a gate is `unmet`). The Reviewer does not wait for the merge, does not ask for a confirmation, and runs no later round for it.

---

## Git

**Git disabled.** `agents.baseBranch` empty or `null` means the project does not use git for the harness. That is the only switch for turning git off as a whole; single operations are `agents.git` (below). Git is enabled only for a project with a repo and an `origin` remote. A missing key (or unreadable config) is not “disabled”: scripts stay `BLOCKED:` until setup has answered. `/<prefix>setit` leaves it empty when there is no repo, or when the user answers “no git”; changing it later is the same key. Effects: agents and skills skip every git step (no `start-task`, no `Worktree:`, no commit/push/PR/return); the launch checkout is the working tree; multi-key runs are sequential only and session fan-out is off. The scripts also refuse safely: with empty `agents.baseBranch` each git script prints `UNCHANGED` and `git: disabled`, exits 0, and touches nothing (`start-task` prints `worktree: <launch checkout>`; `fanout-plan` plans sequentially). A repo without remote or `gh` is not a separate mode: with `agents.baseBranch` set the enabled operations run and `push-task` / `open-pr` report their usual `BLOCKED:`. `next-task` is the exception: the Architect calls it also here, and it answers `OK` with `git: disabled` (task directories only). `check-update` is unaffected (reads GitHub tags). `agents.git` is ignored. Without git, “done” means accepted and written to the task’s stores.

**Git operations.** `agents.git` holds four booleans: `worktree`, `commit`, `push`, `pr`. With `agents.baseBranch` set and no `agents.git`, all four are `true`. They form a chain, `pr` ⇒ `push` ⇒ `commit` ⇒ `worktree`: an operation is enabled only when it and every operation before it are `true`. The script of a disabled operation prints `UNCHANGED` and `git: <op> disabled`, exits 0, and makes no git or `gh` write. Agents continue and do not do that step another way on their own; on the user’s explicit request the operation still runs (below).

| Disabled | Script answer | What is left |
|----------|---------------|--------------|
| `worktree` | `start-task`: `git: worktree disabled`, `worktree: <launch checkout>` | Work in the launch checkout, sequential, no fan-out (as git disabled); no `return-to-base`. `pr-state` still works (read). |
| `commit` | `commit-task`: `git: commit disabled` | Accepted changes stay uncommitted in the worktree; `return-to-base` keeps a dirty worktree (`UNCHANGED`, `worktree:`, `branch:`); the Reviewer prints its path and branch. `record-change` still writes `CHANGELOG.md` when `agents.reportChange` is `true` or missing. |
| `push` | `push-task`: `git: push disabled` | The commit stays local. |
| `pr` | `open-pr`, `merge-pr`: `git: pr disabled` | The branch is pushed; no PR. |

“Done” means accepted and every enabled operation finished. `/<prefix>shipit` needs all four.

**Explicit user request (git operations).** OFF means seh does not run the operation automatically where it normally would; when the user explicitly asks for it, seh does it.

- `start-task`, `commit-task`, `push-task` and `open-pr` take `--user-request "<the user's words>"`, which lifts the `agents.git` guard for that call only. An empty value is `BLOCKED:`.
- The words come from the user in this session, or from a launch line that carries them verbatim. seh never adds the flag for its own steps, in any mode.
- The flag runs that one operation even when an earlier one in the chain is OFF. The script’s other checks stay (for example `commit-task` is `BLOCKED:` on a detached HEAD). Config is unchanged. Exceptions, with `worktree` off and no seh worktree for the task:
- On the base branch (`agents.baseBranch`), a requested `commit-task` creates the task branch from `HEAD` in that checkout (`<task>-N` when `<task>` has a closed or merged PR; an existing `<task>` that is not such a branch is `BLOCKED:`), switches to it with the uncommitted changes, and commits; with nothing to commit it changes nothing. `push-task` and `open-pr` then use the checked-out `<task>-N`.
- On any other branch, `commit-task`, `push-task` and `open-pr` use the checked-out branch, whatever its name, and do not check the name. A local `<task>` branch is not used or moved then. `commit-task` commits only the listed paths on that branch and does not change the checkout.
- The head of a PR is never `agents.baseBranch` and never the `--target` branch; on either, `push-task` and `open-pr` use `<task>`.
- It does not override git disabled (empty `agents.baseBranch`), does not change who may merge (`merge-pr` takes no flag and runs only on a `/<prefix>shipit` run), and does not satisfy the `/<prefix>shipit` requirement of all four operations.

Allowlisted git/`gh` operations run through POSIX `sh` scripts in `.seh/scripts/` (package `scripts/`, copied by `seh install`). Agents call those scripts. They do not compose the matching git/`gh` themselves and do not guess `main`, `master`, or the current checkout. There is no `seh` git wrapper and no `seh agent` CLI. Scripts read `harness.config.json` (including `agents.baseBranch`). No rebase, reset, or force. No merge of the PR except `merge-pr` on a `/<prefix>shipit` run (`Auto-merge: yes`). Windows is out of v1: if the host cannot run `sh`, stop and tell the user.

The scripts are the **how**. Agent markdown is the **when**. A script name is stable across package versions so a later `seh install` can replace the script body without renaming the call.

In a workspace, project-scoped scripts also take `--project <name>` (and `--worktree <abs>`), and `dep-state` exists only there (see **Workspace**, **Scripts**). This applies to every row of the script tables below, `next-task` included.

**Contract.** Success prints `OK` or `UNCHANGED` and `key: value` lines. Refusal ends with a `BLOCKED:` line (see Stops). The agent copies that line into its report, stops that path, and does not work around it with raw git, `gh`, or `curl`.

The base git branch is `agents.baseBranch` (set on first `/<prefix>setit`, changeable later). Scripts cut task branches from it, open PRs against it, and merge it into a task branch on an auto-merge conflict. Changing that key in config does not require regenerating agents. A run with a target branch uses that branch in its place for these operations.

**Target branch.** A run may collect its whole scope on one dedicated branch instead of `agents.baseBranch`: task branches start from it, task PRs go into it, and with `Auto-merge: yes` are merged there. There is no config key.

- **On request only.** Without a mention the run works as described everywhere else in this document, with `agents.baseBranch`. A request for a dedicated branch without a name: the skill generates `feature/<slug>`, a short kebab-case slug from the run goal or the task titles (for example `feature/payment-refunds`); a taken name (`start-target <name> --check` prints `exists: yes`) gets `-2`, `-3` …. A name the user gives is used as is, existing or not. The name is shown before `start-target` runs (`/<prefix>shipit`: at the go-ahead). It differs from `agents.baseBranch`.
- **Who.** `/<prefix>runit`, `/<prefix>doit` and `/<prefix>shipit` accept a target. `/<prefix>checkit` starts no new target: it works against the logged one (see **Log**). `/<prefix>planit` takes none; it only meets task PRs into any base through `pr-state`. Without a launch target, `/<prefix>runit`, `/<prefix>doit` and `/<prefix>checkit` use the target logged for the task.
- **Create.** The parent runs `start-target <branch>` once, before the first `start-task` or the first child session; a fan-out child never runs it. With the `push` operation off the branch is created locally only and the script says so.
- **Pass on.** A skill gives the target to an agent, and to a fan-out child, as the launch line `Target branch: <branch>`, only when a target is in effect. Agents pass it to the scripts as `--target <branch>`; they do not compose git or `gh` for it.
- **Task files** (spec, prompt, log, status kept in repo files) stay with the code on the task branch and reach the target with the task PR, as they reach the base without a target (in **Separate artifacts repo** mode they stay in the seh repo).
- **Finished.** With a target, a task is finished (for `depends`, and for `/<prefix>shipit` skip and waves) when `pr-state <task> --target <branch>` prints `state: merged` and either `base:` equals the target, or `base:` is `agents.baseBranch` and `in_target: yes` (merged there before the target was created, so the target holds it). Without a target it is finished only when `state: merged` has `base:` equal to `agents.baseBranch`.
- **PR into another branch.** A task PR into a branch the run does not work against is existing work: it is not overwritten, re-specced or counted as finished. A run that would otherwise start such a task stops it: `BLOCKED: <task> has a PR into <other>, not into <branch> — rerun naming <other>, or bring the code into <branch> yourself` (without a target, `<branch>` is `agents.baseBranch`).
- **Base stays untouched.** The target is not refreshed from `agents.baseBranch` during the run, and seh never merges it into the base. A PR target → base is opened (`open-target-pr`) only when the user asked for it at launch of `/<prefix>shipit`; merging it is the user's. Branch protection on the target is the user's concern.

With git and the `worktree` operation enabled, Implementer and Reviewer always use a **git worktree** for the task. The path is `$(git rev-parse --git-common-dir)/seh-worktrees/<task>` (for `~/projects/my-app` that is `~/projects/my-app/.git/seh-worktrees/<task>`). `start-task` does not switch the caller’s checkout. Architect and Consultant do not create worktrees. Of these scripts the Architect calls only `next-task`; the Consultant calls none.

| Script | Who | Reads from config | Does |
|--------|-----|-------------------|------|
| `config [get\|where <key>]` | Skills, agents, the user | merged config | Read-only. See **Local user settings**. |
| `start-task` | Implementer at start; Reviewer (and the `checkit` parent) if the worktree is missing, with `--existing` | `agents.baseBranch`, `agents.git` | Create or reuse a worktree on `<task>` from that base (or attach an existing local/remote branch). `--target <branch>`: a new task branch starts from the target (the fetched `origin` ref when there is one, as for the base); target missing locally: `BLOCKED: target branch <branch> does not exist — run start-target <branch>`. Do not switch the caller. Print `worktree: <abs>`. Copy this task’s file-tracker files from the launch working tree into the worktree when they exist; a worktree copy that git does not track (ignored included) or that is dirty is never overwritten, and its launch copy stays. Then, for those three paths only: delete them on launch if they are untracked; `git restore` them on launch if they are tracked and dirty; leave them if they are tracked and clean. Do not touch other dirty files. If `.seh/` or `harness.config.json` is missing in the worktree but present in the launch tree, symlink them. No commit, no push, no uncommit. `--existing` (every review call: `checkit`, Reviewer, `runit` entering at review): only reuse or attach; where a new branch would be created, `BLOCKED:` with no branch, worktree or file change. Disabled: `UNCHANGED` unless `--user-request`. |
| `start-target <branch> [--check]` | The parent of `/<prefix>runit`, `/<prefix>doit`, `/<prefix>shipit`, once, before the first `start-task` or child | `agents.baseBranch`, `agents.git` | Reuse the local branch; a branch only on `origin` gets a local tracking branch; a missing one is created from `agents.baseBranch` (the base ref `start-task` uses). With `push` on, a branch not on `origin` is pushed with upstream; off: local only, `git: push disabled`. No force, does not switch the caller. `OK` with `branch:`, `created: yes\|no`; nothing to do: `UNCHANGED`, `branch:`, `created: no`. `--check`: read-only, `OK` with `branch:`, `exists: yes\|no` (local or `origin`) and, when it exists, `commit:` (its tip on `origin`, else local; the `/<prefix>shipit` run report takes the target’s commits from it). Equal to the base or an invalid name: `BLOCKED:`. |
| `set-status <task> <step> [--run <id>] [--pre-existing <failing test>]...` | Implementer, Reviewer | `agents.statuses`, `agents.gates`, `agents.git`, `agents.baseBranch`, tracker write actions and maps | Changes a status after checking the step (see **Task status and close**) |
| `gate list\|run\|read\|accept\|waive\|unmet <task> …` | Implementer, Reviewer | `agents.gates` | Shows, checks and records the gates of a task (see **Gates**) |
| `close-task <task> --text <line> [--done <other-task>]` | Reviewer, after Acceptance | `agents.reportChange`, tracker | `record-change`, spec / prompt / log to `docs/archive/`, `archive-design` per `design:` row; writes the `closed` receipt entry |
| `archive-design <task> <path> [--done <other-task>]` | `close-task` | — | Moves `docs/designs/<slug>.design.md` to `docs/archive/designs/` in the task worktree, taking an uncommitted copy from the launch checkout (the main one, or a linked worktree of the user whose copy names the task) and removing it there (a committed copy there stays until the merge). Prints `archived:` and, when the old path was tracked, `removed:`. Another task in the file's `tasks` line that is not finished (no files of it in `docs/archive/` of its worktree, branch or the project, and no `--done`): `UNCHANGED`, `design: kept`, `used_by:`. A used name gets `-2`, `-3`. No stage, no commit. Works with git disabled. |
| `commit-task` | Reviewer, after Acceptance, or after resolving an auto-merge conflict | `agents.git`, `agents.reportChange` | `git add` of the listed paths and `git commit` on the task branch (run from the worktree). With `worktree` off and no task worktree: on the checked-out branch, any name, unless it is the base (then see **Explicit user request**). Disabled: `UNCHANGED` unless `--user-request`. |
| `push-task` | Reviewer | `agents.git` | Push **only** the task branch: the worktree's branch, else with `worktree` off the checked-out branch (not the base or target), else `<task>`. Disabled: `UNCHANGED` unless `--user-request`. |
| `open-pr` | Reviewer, after Acceptance | `agents.baseBranch`, `agents.git` | `gh pr create --base <base> --head <branch>`, where `<branch>` is chosen as for `push-task`; `--target <branch>`: `--base <branch>`. Disabled: `UNCHANGED` unless `--user-request`. |
| `open-target-pr <branch> [--title <text>] [--body <text>]` | `/<prefix>shipit` parent when the fan-out ends, only when asked at launch | `agents.baseBranch`, `agents.git` | `gh pr create --base <agents.baseBranch> --head <branch>`. `OK` with `url:`; an open PR already: `UNCHANGED`, `url:`; `pr` off: `UNCHANGED`, `git: pr disabled`. Equal to the base, an invalid name or a `gh` failure: `BLOCKED:`. Never merges. |
| `update-from-base` | Reviewer, only on an auto-merge conflict | `agents.baseBranch` | Merge that base into the task branch; `--target <branch>`: merge the target instead (the fetched `origin/<branch>` when `origin` has it, else the local branch). Stop on conflicts. |
| `return-to-base` | Reviewer, after the last enabled git operation | `agents.baseBranch`, `agents.git` | From a seh worktree: drop launch-only symlinks (`.seh`, `harness.config.json`, `harness.config.local.json`) then `git worktree remove` when clean (does not switch the primary checkout). Dirty with `commit` disabled: `UNCHANGED`, `worktree:`, `branch:`, nothing removed. From the primary checkout: `git checkout` that base (legacy). `--target <branch>`: the target takes the base’s place. |
| `merge-pr` | Reviewer, after `open-pr`, only with launch line `Auto-merge: yes` | `agents.baseBranch`, `agents.git` | `gh pr merge <number> --squash` for the open PR of the task branch into that base (`--target <branch>`: only a PR into the target). No `--auto`, `--admin`, `--delete-branch`, rebase, or force. Conflict → `BLOCKED:` naming `update-from-base`. Already merged → `UNCHANGED`, `state: merged`. A task whose receipt has a failure on the base (**Task status and close**) or an `unmet` gate (**Gates**) → `BLOCKED:` naming it; nothing is merged. |
| `pr-state` | `/<prefix>shipit` (parent); `planit`, `doit`, `checkit`, `runit` (**Local task branch**, `depends` with a target); `designit` (is the task finished) | `agents.baseBranch`, `agents.git` | Read-only. Prints `state: merged\|open\|none` for the PR of `<task>` or `<task>-N` (N ≥ 2), looked up by head into **any** base (open beats merged, also across bases; closed-only is `none`), `base:` (the branch that PR goes into), `url:`, and for `merged` also `merged_at:` and `merge_commit:`. With `none`, `local_branch:` names a local `<task>` / `<task>-N` (highest N) holding commits not on the base (`--target <branch>`: not on the target). With `--target`, a `merged` PR whose `base:` is not the target also prints `in_target: yes\|no` (the target contains the merge commit). In **Separate artifacts repo** mode a `merged` answer also prints `delivered: yes\|no`: the newest local task branch is in the PR head and its worktree is clean. `--delivered` prints that line for a merged PR outside this mode too, fetches the PR list once, is `BLOCKED:` on a missing or failing `gh` also with `pr` off (so a move reads the task as unknown), and accepts several tasks: one `OK`, then one block per task starting with `task:`; a task merged into a branch other than `agents.baseBranch` also gets `base_merged: yes\|no` (that work reached the base). Without the option: one task, output as before. With `pr` off, a missing or failing `gh` is `state: none`, not `BLOCKED:`. |
| `move-artifacts plan\|copy\|clean\|finish <source> <destination> [--to seh-repo\|project]` | `/<prefix>moveit` | `agents.baseBranch`, `agents.statuses` of the project being moved | `OK` / `UNCHANGED` / `BLOCKED: <what> — <what to do>`. `plan` is read-only: counts, open and unknown tasks, files to move, unsure and remaining files, generated files, conflicts, changed and vanished sources, uncommitted files, credentials, links that will break, on a return `mentions:`, the source commit and `next:`; it prints every obstacle before it fails. `copy` writes only the destination (and, on a return, the project’s ignore lines) and records the move under the root’s `.seh/local/`; `--closed <task>` confirms an unknown task as closed. `clean` removes from the source the copied files and the recognised generated files and seh lines, and is `BLOCKED:` with nothing removed when a copy differs from its source; `--keep-prd` leaves the PRD in the project (and removes its copy), `--with-old` also removes files of an earlier seh version. `finish` (return only) writes the project’s `harness.config.local.json` and removes the project’s local file from the artifacts dir and the record of the move; `BLOCKED:` while the project is registered. It never commits and never prints a credential. See **Moving seh files**. |
| `session-spawn detect\|start\|list\|get` | The fan-out parent (`planit`, `doit`, `checkit`, `runit`, `/<prefix>shipit`) — the only place a skill talks to `sehd` | env `SEHD_SOCKET`, `SEHD_TOKEN`, `sehd` on `PATH` | `detect`: `OK` with `spawn: sehd` only when both variables are set and `sehd` is on `PATH`, else `UNCHANGED` with `spawn: host` (the skill uses `sessionSpawn`). `start --name <KEY> --prompt <text> [--model <m>]` runs `sehd session start` (prompt as one argument, no `--harness`) and prints `id:` and `name:`; a `sehd` refusal is `BLOCKED:` with its first stderr line. `list [--name <KEY>]` prints one `session: <name> id=<id> phase=<phase> status=<status> state=<state>` line per session; `get <id>` prints `name:`, `id:`, `phase:`, `status:`, `state:`, `last_turn_end:` and `last_reply:`. `phase` is `finished` (idle with `last_turn_end`), `failed` (`exited`, `killed`, `lost`, `error`), `waiting` (`needs_input`) or `running`. Without detection every subcommand but `detect` is `UNCHANGED` with `spawn: host` and runs no `sehd`. |
| `next-task` | Architect (new files basename) | `agents.baseBranch` | No arguments. Prints `number: <NNN>` (at least three digits): `max + 1` over the `NNN-` names in the three task directories, the local and remote-tracking branches named like a files basename (`NNN-` plus a slug with a letter, optional `-N`; `1234-2` does not count), and the counter `seh-next-task` in the git common dir (one per clone, shared by its worktrees). No fetch. Reads refs; each successful call allocates by writing the counter, under the lock `seh-next-task.lock`. `BLOCKED:` when the lock stays held for about 5 s, or the counter is not a positive integer. Git disabled or no git repo: directories only, no counter, `OK` with `git: disabled`. `agents.git` does not affect it. |
| `commit-artifacts` | Main session, Implementer, Reviewer | `artifacts` in `seh.workspace.json` | Commit and push of seh files in the seh repo; **Separate artifacts repo** only |
| `rules-mirror [--root <dir>]` | `/<prefix>setit`; the user by hand | `artifacts` in `seh.workspace.json`, `.seh/references/hosts.json` | Writes **Mirrored project rules** into the root; no git writes. `OK` with `written:` / `removed:` paths, `UNCHANGED` (also without the `artifacts` key), or `BLOCKED:`, and then it changes nothing. |
| Merge the PR | Human (GitHub), or `merge-pr` on a `/<prefix>shipit` run | — | Otherwise not a script. |

Architect and Consultant: no git writes. The Architect calls only `next-task` (no git writes); the Consultant calls none of these scripts.

`--target <branch>` and the argument of `start-target` / `open-target-pr` must be a valid branch name (`BLOCKED: <branch> is not a valid branch name — name another branch`) other than `agents.baseBranch` (`BLOCKED: target branch <branch> equals agents.baseBranch — name another branch or rerun without a branch`); with git disabled the scripts give their usual `git: disabled` answer. Without `--target` each script reads only `agents.baseBranch`.

**`gh` account.** A machine may be logged into several `gh` accounts. Every `gh` call of these scripts runs as the account that owns the SSH key of `origin` (else of the only remote): the host, an `~/.ssh/config` alias included, is resolved with `ssh -G`, the owner read from `ssh -T`, and its token (`gh auth token --user`) passed as `GH_TOKEN` to that `gh` process only. ssh is the one git uses (`GIT_SSH_COMMAND`, `core.sshCommand`, `GIT_SSH`). `gh` keeps its own account when `GH_TOKEN` or `GITHUB_TOKEN` is set, the remote is not SSH on `github.com`, the owner cannot be read (offline, deploy key), or `gh` has no `--user` flag. Owner known and no token for it: `open-pr`, `open-target-pr`, `merge-pr` and `pr-state` give `BLOCKED:` naming that user (`pr-state` with `pr` off: `state: none`), and the old-PR check of `start-task` and `commit-task` counts as no answer. The token is never printed or stored. No config key. Commit author and HTTPS credentials are left to git config.

These scripts do not cover LLM procedure (phases, Consultant, review checklist, Questions). They do not write logs. Jira Cloud REST v3 goes through `.seh/scripts/jira`; Azure DevOps WIT REST goes through `.seh/scripts/ado` (same `OK` / `UNCHANGED` / `BLOCKED:` contract). Agents do not compose `curl`. Jira auth is Basic `user:jiraToken` from `harness.credentials.local.json`. ADO auth is PAT as `adoPat` (Basic with empty user). Tokens never in argv, stdout, chat, or git. Jira Server/DC is out of v1.

A refused write verb (action OFF, see **Tracker write actions**) is decided before credentials are read. `--user-request "<words>"` on a write verb or `get` lifts that refusal for the call (see **Explicit user request**). `meta` needs no `write` block.

| Script | Who | Reads | Does |
|--------|-----|-------|------|
| `jira meta` | `/<prefix>setit` Add/Change | `agents.tracker` url, user, projectKey + credentials | List that project’s statuses, issue types, and custom fields (numbered `key: value` lines) for mapping. Fields come from the project’s create metadata per issue type (fields on that project’s create screens), never the site-wide field list; needs *Create issues* in the project. |
| `jira get <key>` | Architect, Implementer, Reviewer | tracker maps, `fetchFields`, `write` | GET the issue. Print scalars then `BEGIN spec` / `prompt` / `log`. `status:` and each body come from the tracker when that action (`status`, `spec`, `prompt`, `log`) is ON, else from local frontmatter / `docs/features/`, `docs/prompt/`, `docs/feature-log/` (empty if missing; no field fallback). A key that no local spec holds: `status:` always from the tracker. `<basename>` with `tracker:` in the local spec: tracker parts from that key, local parts from the basename files. `--user-request`: every part from the tracker. No `write` block: `BLOCKED:` run `/<prefix>setit`. |
| `jira create --type feature` or `bug --title <text>` | Architect | `issueTypes`, projectKey, `write.create` | POST issue. Print `key:`. `create` OFF: `BLOCKED:` with no HTTP request, unless `--user-request`. |
| `jira set <key> spec\|prompt\|log [--file <path>]` | Architect (spec/prompt/log); Implementer/Reviewer (log) | `fields`, `write.spec` / `prompt` / `log` | Action of the named part OFF: `BLOCKED:` with no HTTP request — write the repo file (unless `--user-request`). Else PUT the mapped field or description; POST comment when the map is `comment`. Body from `--file` or stdin. Log mapped to a field or description is appended. Spec and prompt are converted (**Tracker formatting**); a log with a markdown table is `BLOCKED:` with no HTTP request. |
| `jira comment <key> [--file <path>]` | Architect, Implementer, Reviewer | `write.log` | POST a comment. Body from `--file` or stdin, plain text; a markdown table is `BLOCKED:` with no HTTP request. `log` OFF: `BLOCKED:` with no HTTP request, unless `--user-request`. |
| `jira transition <key> <todo\|inProgress\|codeReview\|inReview\|done>` | the role that owns that step | `statuses`, `write.status` | `status` OFF: `BLOCKED:` with no HTTP request, checked first (unless `--user-request`). `null` → `UNCHANGED` and no HTTP. Else transition only to that exact workflow name. Missing on this issue type → `BLOCKED:` fix mapping in `/<prefix>setit`. Already there → `UNCHANGED`. |
| `jira link <key> depends\|relates <other>` | Architect | `write.create` | Create the issue link. If Jira refuses, `BLOCKED:` with that fact (the agent records it in the log and does not stop the task). `create` OFF: `BLOCKED:` with no HTTP request, unless `--user-request`. |

| Script | Who | Reads | Does |
|--------|-----|-------|------|
| `ado meta` | `/<prefix>setit` Add/Change | `agents.tracker` organizationUrl, project + credentials | List states (per configured work item types), types, and fields (numbered `key: value` lines) for mapping. Fields come from the project’s work item types, never the organization-wide field list. |
| `ado get <id>` | Architect, Implementer, Reviewer | tracker maps, `fetchFields`, `write` | GET the work item. Print scalars then `BEGIN spec` / `prompt` / `log`. `status:` and each body come from the tracker when that action (`status`, `spec`, `prompt`, `log`) is ON, else from local frontmatter / `docs/features/`, `docs/prompt/`, `docs/feature-log/` (empty if missing; no field fallback). A key that no local spec holds: `status:` always from the tracker. `<basename>` with `tracker:` in the local spec: tracker parts from that key, local parts from the basename files. `--user-request`: every part from the tracker. No `write` block: `BLOCKED:` run `/<prefix>setit`. |
| `ado create --type feature\|bug --title <text>` | Architect | `workItemTypes`, `project`, `write.create` | POST work item. Print `id:`. `create` OFF: `BLOCKED:` with no HTTP request, unless `--user-request`. |
| `ado set <id> spec\|prompt\|log [--file <path>]` | Architect (spec/prompt/log); Implementer/Reviewer (log) | `fields`, `write.spec` / `prompt` / `log` | Action of the named part OFF: `BLOCKED:` with no HTTP request — write the repo file (unless `--user-request`). Else PATCH the mapped field or description; POST comment when the map is `comment`. Body from `--file` or stdin. Log mapped to a field or description is appended. Spec and prompt are converted (**Tracker formatting**); a log with a markdown table is `BLOCKED:` with no HTTP request. |
| `ado comment <id> [--file <path>]` | Architect, Implementer, Reviewer | `write.log` | POST a comment. Body from `--file` or stdin, plain text; a markdown table is `BLOCKED:` with no HTTP request. `log` OFF: `BLOCKED:` with no HTTP request, unless `--user-request`. |
| `ado transition <id> <todo\|inProgress\|codeReview\|inReview\|done>` | the role that owns that step | `statuses`, `write.status` | `status` OFF: `BLOCKED:` with no HTTP request, checked first (unless `--user-request`). `null` → `UNCHANGED` and no HTTP. Else PATCH `System.State` to that exact name. Missing on this work item type → `BLOCKED:` fix mapping in `/<prefix>setit`. Already there → `UNCHANGED`. |
| `ado link <id> depends\|relates <other>` | Architect | `write.create` | Create the work item link. If Azure DevOps refuses, `BLOCKED:` with that fact (the agent records it in the log and does not stop the task). `create` OFF: `BLOCKED:` with no HTTP request, unless `--user-request`. |

### Separate artifacts repo

Two repos, two commits: code goes through the scripts above in the project repo; seh files are committed on `agents.artifactsGit.baseBranch` in the one checkout of the seh repo, with no task branch and no PR there. `agents.git` and `agents.baseBranch` do not affect the seh repo; `agents.artifactsGit` does (**Git of the seh repo**).

**Order after acceptance:**

final review in the log → every gate settled for `done`, else stop here → `close-task` → version bump → `commit-task` (code and version files only) → `push-task` → `open-pr` → `merge-pr` (only with `Auto-merge: yes`, no proven failure on the base and no `unmet` gate) → `set-status <task> done` → `commit-artifacts` → `return-to-base`

- `done` comes after the last enabled project git operation, with or without a tracker.
- A disabled project operation is skipped as above and the order goes on. With git or `worktree` disabled: … → version bump → `set-status done` → `commit-artifacts`.
- A failed project operation (PR or merge included) ends the sequence: no `done`, the task stays `in review`, and nothing is committed to the seh repo in that step. Running the Reviewer again continues.
- On such a run the closed task files go back to their active places first, and a version bump already made is not repeated. A PR the user merged by hand skips the project git operations only when `pr-state` prints `delivered: yes`. Before such a task goes back to `in progress`, after a ❌ or a recorded change, the role that does it undoes the bump and the changelog line.
- A `BLOCKED:` from `commit-artifacts` undoes nothing and does not end the sequence; the report gives the reason and how to retry.

**Who calls `commit-artifacts`.** Each write has one caller:

| When | Caller |
|------|--------|
| After `/<prefix>planit`, `/<prefix>designit` (conventions too), `/<prefix>scopeit`, `/<prefix>grillit`, `/<prefix>testit`, `/<prefix>learnthelesson`, and after the Architect or Designer stage inside `/<prefix>runit` | the main session |
| After the `/<prefix>shipit` run report | the main session, once per project with a key |
| After `implemented` | the Implementer |
| After a report with ❌ (log written, status back to `in progress`) | the Reviewer |
| After `done` | the Reviewer |

The caller passes every path it and the scripts changed for that task, removed paths included. Files left uncommitted by a run that stopped earlier (an open question, a wait for acceptance) are committed by the next call for that task.

**`commit-artifacts --project <name> [<task>] [--message <text>] [--user-request <words> [--push]] -- <path> …`** Relative paths resolve against the root. It reads the composed config of `--project`.

- Only with the `artifacts` key, else `BLOCKED:`. Then, in this order:

| State | Result |
|-------|--------|
| no `agents.artifactsGit` or no `baseBranch` in it | `BLOCKED:` naming `/<prefix>setit` |
| `baseBranch` `""` or `null` | `UNCHANGED`, `git: disabled` |
| `commit: false`, no `--user-request` | `UNCHANGED`, `git: commit disabled` |
| the root is not the top level of its own repo | `BLOCKED:` (a repo around it does not count) |
| another branch than `baseBranch`, or detached HEAD | `BLOCKED:` naming both; nothing is committed, no branch is switched |

- The commit gets `agents.commitTrailer` of `--project` as its own paragraph; missing or empty: none.
- `--user-request "<the user's words>"` commits once with `commit: false`, config unchanged; the push follows `push`, and with `push: false` happens only with `--push` too, when the user asked for a push. It overrides neither an empty `baseBranch`, a missing repo nor a wrong branch. `--push` without it, or an empty value: `BLOCKED:`.
- Paths lie in that project’s artifacts dir; also allowed are the root `harness.config.json` (the shared file, with any `--project`) and the root files `lessons-render` writes: `lesson-<name>-*` rules, `.opencode/opencode.json` and the root `AGENTS.md`; and the `mirror-*` rules of any project. Other paths, ignored files, credentials and both local config files: `BLOCKED:`.
- Commits only the listed paths (`git commit --only`): other sessions’ changes and index entries stay. With the root `AGENTS.md` listed, every change of the `mirror-*` files is committed too (new, changed and removed, of every host, ignored ones left out), so a clone gets what the pointers name. No change is not an error.
- One call at a time per seh repo: a lock in its git common dir; after a limited wait `BLOCKED:` naming the lock.
- Push (`push: false`: commit only, `git: push disabled`) goes to the current branch’s upstream, else `origin/<branch>`; without `origin` the commit is kept and `push: no origin`. A detached HEAD or a merge or rebase in progress: `BLOCKED:` before the commit.
- Remote ahead: fetch; rebase the local commits in a temporary worktree; dry run `git read-tree -n -m -u`; push; then update the checkout with `git read-tree -m -u` and `git update-ref` with the old value. A collision with an uncommitted file is `BLOCKED:` before the push. A rebase conflict is `BLOCKED:` with the files; the local commit stays and the checkout is unchanged. At most 3 attempts; the temporary worktree is always removed.
- Never force, `--autostash`, `git add -A` or `reset --hard`.
- Running it again after a failed push pushes the waiting commits, also with no new change.
- Output: `OK` / `UNCHANGED` / `BLOCKED:` with `commit:`, `push:`, `branch:`.

`/<prefix>shipit` needs the four project operations, not the seh repo’s git; its report names an empty `baseBranch`, or `commit` or `push` that is off, and gives the command to run again after a `BLOCKED:` from `commit-artifacts`.

---

## Local user settings

A user’s own settings never need a change in a project repo. `harness.config.local.json`, next to `harness.config.json` and ignored by git, is a partial config that may set only:

`agents.git`, `agents.roles.<role>.model`, `agents.lessons.enabled`, `agents.brainstorm.consult`, `agents.brainstorm.model`, `agents.commitTrailer`, `agents.tracker.user` (only when the project has `agents.tracker`), `agents.gates.timeLimit`. In the root of a **Separate artifacts repo** also `agents.artifactsGit.commit` and `agents.artifactsGit.push`.

Every other key belongs to the team: in the local file it is `BLOCKED:` by name, as is unreadable JSON or a value of the wrong shape; git scripts stop before they act. Merge: objects deeply, arrays and other values replace, no removal. A partial `agents.git` over a config without that block keeps the other operations on. Team values, role models included, stay in `harness.config.json` as defaults. In **Separate artifacts repo** there is also a second local file per project, with the four layers, lists and merge of **Shared config**.

- **One merge place.** `.seh/scripts/config` (read-only) prints the merged config; `config get <key>` one value (strings raw, else JSON); `config where <key>` the file that supplies it (the highest layer that sets it); an unset key (absent from the merged config, a removed tracker included): `get` and `where` print nothing and exit 3. Skills, agents and scripts take these settings from it, not from the JSON files.
- **Worktrees.** `start-task` links the local file into the task worktree like `harness.config.json`; a worktree without one reads the primary checkout’s file. In **Separate artifacts repo** mode nothing is linked.
- **Workspace.** Without `artifacts` the only local file is the root `harness.config.local.json`; it applies to every project. With it, a project may also have `harness.config.project.local.json` in its artifacts dir, for example another Jira login or push switched off there. A `harness.config.local.json` in a project is `BLOCKED:`.
- **Setup.** The first `/<prefix>setit` run creates and changes no local file. On a later run (a fresh clone with a committed config included) every write of one of these keys asks: project or local. The local file appears with the first local choice. Without `artifacts`, in a workspace “local” is the root file. Without `artifacts`, whether projects agree on a shared model is judged on the merged values. For models and `agents.git` the recommended answer is local. In **Separate artifacts repo** a later write of a key with a shared default, or of one a local file may set, asks instead: all projects, this project, only me, or only me in this project (only the answers the key allows; a key with one possible place does not ask; exceptions: **Shared config**, **Writing**; removing a tracker asks one project or all: **Removing the tracker**). The recommended answer is this project when the user named it, else all projects; for models and `agents.git` only me. `harness.config.project.local.json` appears with the first “only me in this project” choice. When a higher layer still overrides the written value, setup says so and asks whether to remove it; a project value equal to the shared one is dropped (a tracker entry stays as `{}`).
- **Agent files.** Live agents carry the effective models, so they are not committed: install ignores them and each developer generates them with `/<prefix>setit`. When some are already tracked, setup asks once to remove them from the index (`git rm --cached`); the user commits.
- Skills, rule packs, lessons and hooks hold no user settings and stay as before. Credentials stay in `harness.credentials.local.json`.

## Runtime config and generated files

`harness.config.json` is the source of truth for project parameters, with the user’s overrides above (in **Separate artifacts repo**: the files of **Shared config**). Generated agent markdown must not contain a literal `agents.baseBranch`, `agents.git` or tracker `write` value, status string, external tracker map, `fetchFields` list, content language, or product line. Those files say to **read** the config through `.seh/scripts/config` (and, for git and the active tracker script, to **call** `.seh/scripts/`).

`/<prefix>setit` still generates live files from `.seh/`:

| Live file | What setup writes |
|-----------|-------------------|
| Host agent files | Copy of `.seh/agents/` plus `model:` from the effective (**Local user settings**) `agents.roles.<role>.model[<host.id>]` into **each** `agentsDir` in `.seh/references/hosts.json`. Not a symlink. Do not copy another host’s model. Cursor `consultant` and `critic` copies also get `readonly: true`. OpenCode copies drop `name` and `tools` (OpenCode V2 names agents by file and skips a file with a string `tools:`) and get `mode: subagent`; OpenCode `consultant` and `critic` copies also get `permissions` deny `edit`. Codex copies are TOML (`.codex/agents/<name>.toml`: `name`, `description`, `developer_instructions` from the agent body; `model` only when a model is set, absent = the session model is inherited; no `model_reasoning_effort`). A Codex subagent inherits the parent sandbox, so the agent file cannot enforce read-only: Consultant, Critic (and Architect) read-only is instruction text only, and the PRD does not promise more. OMP copies (`agentFormat: "omp-md"`, `.omp/agents/<name>.md`) are markdown with `name`, `description`, `model` (from `agents.roles.<role>.model[omp]`), and `tools` mapped to OMP tool names (lowercase). OMP has no read-only field: Consultant and Critic read-only is the absence of `edit` and `write` plus instruction text. The seh `reviewer` overrides OMP’s bundled `reviewer` agent in that repo (accepted). |
| Agent commands | Only for rows with `agentCommands: true` (today OMP, which has no syntax of its own for calling an agent). `<commandsDir>/<role>.md` for each of the six roles, no prefix, from `.seh/references/omp-adapters.cjs agent-command`: the template’s `description`, and a prompt that launches that agent once with the `task` tool, passes it `$ARGUMENTS` unchanged and relays its report. OMP splits command arguments before substituting them: quotes around a word or a quoted phrase are dropped and repeated spaces become one. With no text it asks for the task and launches nothing. A file of that name seh did not write is left as it is and setup says so. Missing files are restored by repair, and regeneration rewrites them. `seh uninstall` leaves them. A direct call skips the skill pipeline and its gates. |
| Work skills (`/<prefix>planit`, `/<prefix>designit`, `/<prefix>doit`, `/<prefix>checkit`, `/<prefix>runit`, `/<prefix>shipit`, `/<prefix>scopeit`, `/<prefix>grillit`, `/<prefix>learnthelesson`, `/<prefix>testit`, `/<prefix>startit`) and `/<prefix>moveit` | From `.seh/skills/` into every `skillsDir`. Do not overwrite install-owned `/<prefix>setit`. Copies on rows with `skillHide: "frontmatter"` (Cursor, OpenCode, OMP) also get `disable-model-invocation: true`, field-driven (OpenCode: not advertised to the model, still loadable by id, so the host command still works). On the OMP row (`skillDedupe: "omp-settings"`), setup merges `skills.ignoredSkills` in `.omp/settings.json` with `claude/<prefix><name>` and `agents/<prefix><name>` for every seh skill name; other keys and user entries are untouched; uninstall does not remove them. Why: OMP also reads `.claude/skills` and `.agents/skills`, and differing copies appear as aliases visible to the model. Codex has no such frontmatter: where the row has `skillHide: "openai-yaml"`, each work skill gets `<skill>/agents/openai.yaml` with `policy.allow_implicit_invocation: false`. Exception: `/<prefix>learnthelesson` stays model-invocable on every host (no `disable-model-invocation`, no `openai.yaml`), because it triggers on intent. For every row with `commandsDir`, also write `<commandsDir>/<prefix><name>.md` from `.seh/references/host-command.md` (same wrapper as the install-owned setup command). On generate, delete leftover `seh-feature` from each `skillsDir` if it exists, and remove host commands made with an earlier prefix. |
| Designer config | `agents.roles.designer.model` (map by host `id`, same as other roles; the Designer agent file is generated like the others) in `harness.config.json`. The `ux-a11y` pack is generated only when a UI stack is detected. |
| Rule packs | From `.seh/packs/`, filtered by detection and `packsIgnored`, into every `rulesDir` using that host’s `rulesExt` (`.md` + `paths:` vs `.mdc` + `description` / `globs` / `alwaysApply: false`). OMP uses `.mdc` in `.omp/rules/` with `description`, `globs`, `alwaysApply`; `globs` is advisory there (listed with the description, body read on demand), like Codex scope. For OpenCode, also merge the glob `.opencode/rules/*.md` into `.opencode/opencode.json` `instructions` (create the file if missing; do not edit project-root `opencode.json`). Codex reads only `AGENTS.md` for instructions, so its packs go to `.codex/rules/*.md` (with `paths:`; scope is soft, instruction only) and `/<prefix>setit` maintains one seh-managed section in project-root `AGENTS.md` that points at that directory (in **Separate artifacts repo** it also lists the `mirror-*` files there); content outside that section is never touched. |
| Lesson rules | `lesson-<group>-<topic><rulesExt>` in every `rulesDir`, rendered from `docs/lessons/` by `.seh/scripts/lessons-render` (see Coding standards). Regenerating packs never deletes them. |
| Mirrored project rules | Only in **Separate artifacts repo**: `mirror-<project>-<path-slug><rulesExt>` in every `rulesDir`, written by `.seh/scripts/rules-mirror`. Regenerating packs never deletes them. |
| `seh.generatedFrom` in `harness.config.json` | Equal to `.seh/VERSION` after a generation that used that tree. |

`agents.lessons.enabled` (boolean, runtime key) switches lesson recording. Missing = `true`. The first `/<prefix>setit` neither asks about it nor writes it; a later run changes it only when the user asks; changing it regenerates nothing. `false`: agents make no proactive offer, recording is `BLOCKED: lessons are disabled — enable them in /<prefix>setit`, existing lessons stay loaded, listing and removal still work.

`agents.gates` (runtime key) is described under **Gates**: `timeLimit` (a positive number, team or user; missing = 180) and `always` (team only; missing = none).

`.seh/scripts/` are install-owned. A later `seh install` replaces them immediately. Live agents, work skills, and rules stay until `/<prefix>setit` regenerates them.

In a workspace the live files above are written once into the root host trees, rules are scoped per project, and `harness.config.json` and `docs/lessons/` are per project (with `artifacts` the config is a shared file plus a project file; see **Workspace**).

---

## Skills

`/<prefix>setit` lands **in this project** via `seh install`, in every `skillsDir` from `references/hosts.json`. The other skills are generated **into the same project** (every `skillsDir`) by the first `/<prefix>setit` from `.seh/`. None of them are installed on the machine.

Single-stage skills do not chain. Only `/<prefix>runit` runs the full path.

Work skills (`/<prefix>planit`, `/<prefix>designit`, `/<prefix>doit`, `/<prefix>checkit`, `/<prefix>runit`, `/<prefix>shipit`, `/<prefix>scopeit`, `/<prefix>grillit`, `/<prefix>learnthelesson`, `/<prefix>testit`, `/<prefix>startit`) stop before doing work when `harness.config.json` is missing **or** `.seh/VERSION` does not match `seh.generatedFrom`. The message is to run `/<prefix>setit` (and `seh install` first if `.seh/` or `.seh/VERSION` is missing). `/<prefix>moveit` is generated, listed and hidden from the model like them, but has no such guard (**Moving seh files**).

| Skill | Does |
|-------|------|
| `/<prefix>setit` | Project-local, written by `seh install`. **First run** (no `harness.config.json`): finish setup. Infers what it can from the repo; one question at a time otherwise. Detects the project PRD (no product questions); when none exists, the last step creates `docs/prd.md` through the `/<prefix>scopeit` procedure. Detects a git repo; asks for `agents.baseBranch` (suggested default `dev`) only when there is one, otherwise leaves it empty (git disabled); asks the git operations (`agents.git`) and whether to write `CHANGELOG.md` (`agents.reportChange`). Writes config (including `seh.generatedFrom` = `.seh/VERSION`), generates agents/skills/rules from `.seh/` without baking runtime config into agent bodies. Merges existing `AGENTS.md` and/or `CLAUDE.md` with the seh template, shows the proposed body, writes `AGENTS.md` only after acceptance (even if the project had only `CLAUDE.md`). Writes `CLAUDE.md` when `.claude/` was present and/or `CLAUDE.md` already existed (symlink, or independent file if the link cannot be created). Offers Jira once. Does not commit. **Later run** (config already there): if `.seh/VERSION` ≠ `seh.generatedFrom`, regenerate live agents, work skills, and rules first. Then change one parameter at a time, including the base branch, git operations, change record, and add/change/remove the tracker with its write actions. Does not create or rewrite the project PRD (`/<prefix>scopeit` does) or remake `AGENTS.md`. Rewrites that live agent’s `model:` in **that host’s** `agentsDir` when one role `model` cell changes; regenerates rules when packs change. Ensures `CLAUDE.md` if `.claude/` is present and the file is still missing (symlink first, independent file if the link fails). |
| `/<prefix>planit` | Architect once; then the Designer when the spec has `ui: true`. Offer next step; do not start it. A correction to an existing task (the one the user names, or the one this conversation planned, built or reviewed when the request is about its scope; unclear: one question, autonomous: a new task with `relates`) goes into its spec, with `Worktree:` when the task has one; a finished task (`done`, PR open or merged, spec only archived) takes no change and a new task is offered; after a change to an `implemented` or `in review` task the status stays and `doit` or `runit` is offered. Optional input: a design file (path or slug the user names; see Design), passed to the Architect as `Design: <path>`. With a design file the Designer stage is skipped (the UX section already exists). A design file goes with one key: several keys plus a design file is `BLOCKED` (also in `/<prefix>runit`). |
| `/<prefix>designit` | Designer once, UX/UI only. A UI change to an unfinished task goes into its spec (see Designer, **UX change**); the rest of this row is the design file, before the spec. Input: a sentence, or an existing `docs/designs/<slug>.design.md` (iteration). Output: that design file (see Design). One call = one design file; no fan-out, no brainstorm, no `ux-a11y`. Does not read or write the tracker, create a spec, prompt or log, or use git. Mode from intent. Ends by offering `/<prefix>planit … <path>` (written with the host's `invokePrefix`); does not start it. Intent "learn conventions": the Designer writes `docs/designs/ux-conventions.md` instead (reads the `ux-a11y` pack to spot deviations) and nothing is offered after it (see Designer, third entry). |
| `/<prefix>doit` | Implementer, including the Consultant loop. Feature or bug: same agent. One task or a list. Parent runs `start-task` and applies the Implementer procedure inline per task with `Worktree:`. Optional target branch (see **Target branch**). An `implemented` or `in review` task with an open change is a **change round** (only that change is built); without one, and for `done`, doit refuses and names `planit` for a correction. Several tasks in one session run sequentially, in dependency order from `fanout-plan` (never the order given); parallel only via session fan-out (git and `worktree` enabled only) (`references/session-fanout.md`). |
| `/<prefix>checkit` | One Reviewer round per named task (review against the spec), against the task’s logged target when it has one. Same worktree / parallel rules as `/<prefix>doit`. |
| `/<prefix>runit` | Architect → (Designer) → Implementer (Consultant inside) → Reviewer → fix rounds. Optional design file as for `/<prefix>planit` (Designer stage skipped). One task per session. Starts at the first missing stage; an open change on an `implemented` or `in review` task starts a change round at the Implementer. Stops if already `done`; with no local spec, git enabled, and spec or status kept in repo files (files tracker, or `spec` or `status` OFF) it checks `pr-state` first, so an open or merged PR into any base, or work on a local branch (**Local task branch**), is not overwritten by a new Architect run. Several keys: session fan-out (below); a key without a spec is not blocked, its child starts at Architect. Optional target branch (see **Target branch**). Implementer and Reviewer still use a worktree. Does not merge the PR (unless it is a `/<prefix>shipit` child). |
| `/<prefix>shipit` | Many specced tasks (named keys; without keys, only with the files tracker or `status` OFF: every `todo` task with spec and prompt). One session per task running `/<prefix>runit <KEY>` with `Auto-merge: yes`; a task with `depends` starts after its dependency is merged into `agents.baseBranch` (or the target branch, when the user asks for one). Needs git with all four operations. Never specs (missing spec: `/<prefix>planit`). Parent plans, starts sessions, writes one run report to `docs/run-reports/`; never merges or does child work. Detail: `### /<prefix>shipit` below. |
| `/<prefix>scopeit` | Creates or updates the project PRD (see `/<prefix>scopeit` below). |
| `/<prefix>grillit` | Project-local. Members CRUD, app context, run a consult: personae → facilitator (collect only) → Architect (PART A). |
| `/<prefix>learnthelesson` | Turns what the conversation taught into project lessons in `docs/lessons/` or in the place that serves their purpose. Triggers on intent; on its own initiative it only proposes. Writes nothing without acceptance (see `/<prefix>learnthelesson` below). |
| `/<prefix>startit` | Guide by team role: shows what the role can do and offers one skill (see `/<prefix>startit` below). |
| `/<prefix>testit` | Manual tests for one task, for a tester: writes scenarios to `docs/tests/<KEY>.test.md`, records results, offers `/<prefix>runit` for a failed one (see `/<prefix>testit` below). |
| `/<prefix>moveit` | Moves a project’s seh files to a separate seh repo or back to a standalone project (**Moving seh files**). No task, no agents. |

**Local task branch** (`planit`, `doit`, `checkit`, `runit`). With `push` or `pr` off, a task’s files may exist only on its local branch. Before a spec that is in no worktree and not in the launch checkout counts as missing (git enabled; spec or status in repo files), the skill runs `pr-state`; a PR into any base counts. `local_branch:` → with `worktree` on, `start-task` attaches that branch and the task is read from its worktree; with `worktree` off, or when `start-task` prints another branch, `BLOCKED:` naming the branch to check out.

There is no user-facing Consultant skill.

**Plain language** (skills for roles other than developer: `/<prefix>scopeit`, `/<prefix>planit`, `/<prefix>designit`, `/<prefix>grillit`, `/<prefix>testit`, `/<prefix>startit`). Messages, questions, reports and next-step offers to the user use everyday words. Developer jargon (worktree, branch, commit, push, pull request (PR), merge, frontmatter, fan-out, session, host, tracker, basename, spec, PRD, config and the like) is left out; a technical term the user needs gets a short explanation in the same sentence. Unchanged: the `OK` / `UNCHANGED` / `BLOCKED:` contract and its lines, file paths, commands, status and field values, `Q<n>` / `D<n>` ids, and text written into specs, prompts and logs. No config key. In the installed templates the rule is X5 of `references/orchestration.md`.

### `/<prefix>setit` (detail)

**Entry.** If `seh install` has not been run in this project (`.seh/` is missing, or `/<prefix>setit` is absent from **every** `skillsDir` in `.seh/references/hosts.json`), stop and tell the user to run `seh install` here from npm (`npx se-harness install`) or from GitHub (`npx github:meehow-halas/se-harness install`), then `/<prefix>setit` again. Present in **any** listed `skillsDir` is enough.

If `harness.config.json` is missing: first-run path below. If it is present: later-run path below. A workspace is recognised first (**Workspace**); what differs for its questions and files is described there. Do not overwrite keys the user did not confirm. Do not regenerate generated files as a silent first-run repeat. A later-run template mismatch (`.seh/VERSION` ≠ `seh.generatedFrom`) is not a first-run repeat: regenerate live agents, work skills, and rules, then continue the later-run path.

**First run** (file missing):

- Read the repo first; state inferred choices so the user can object.
- **Project PRD.** Look for an existing product requirements document (typical `docs/prd.md`, or a path the repo already treats as the PRD). If one exists, use it and do not rewrite it. If none exists, ask nothing yet: the last step of the first run (**Project PRD (create)**) reads `.seh/skills/scopeit/SKILL.md`, runs its create procedure, then puts `docs/prd.md` in `agents.docs` and sets `product`. Do not put the PRD body into `harness.config.json`. One-line product + paths to docs are enough in config.
- Detect frameworks; generate rule packs from `.seh/` (JS/TS, React Native, Angular, Next.js, Python, Django, FastAPI, C#, ASP.NET Core, EF Core, MkDocs from `mkdocs.yml` / `mkdocs.yaml`, Docusaurus from `docusaurus.config.*` or `@docusaurus/core` in the manifest). Monorepo: pack only on trees that use it. Ignore list: `packsIgnored`.
- A matched docs generator also gets the generator-neutral `docs` pack. Docs packs are scoped to that generator’s docs directory only (plus the Docusaurus blog directory when present), never `**/*.md`; no generator detected means no docs pack. Name the detected docs check commands so the user can object. When a docs directory also holds seh’s own files (typically `docs/`), setup shows the generator config change that excludes them from the site (`exclude_docs`, or the Docusaurus docs `exclude`) and applies it only after a yes.
- Detect a UI stack (`react-native`, `angular`, or `nextjs` matched; React, Vue, or Svelte in the manifest; Django templates, or Razor / Blazor in an ASP.NET Core tree): then generate the `ux-a11y` pack; otherwise no pack. A docs generator alone is not a UI stack (Docusaurus matches through React in the manifest). State the result so the user can object.
- Generate live agents and work skills from `.seh/` as copies into every host tree (see Runtime config and generated files). Write `seh.generatedFrom` from `.seh/VERSION`. If `.seh/VERSION` is missing, stop and tell the user to run `seh install` here, then `/<prefix>setit` again.
- Harnesses: first, one multiselect (`agents.harnesses`, exact selected ids; default: rows whose `skillsDir`, `agentsDir` or `hooksFile` exists, plus `claude-code`). Later runs ask it only on request.
- Roles: architect, designer, critic, implementer, consultant, reviewer. For each **selected** host (`agents.harnesses`) in `.seh/references/hosts.json`, one question per host: prefill all six roles from that row’s `modelSuggest`, show the table, ask whether to change any (optional overrides in one reply). The question must be framed as **change**, not “keep these models” — **no** / skip = accept the table, **yes** = overrides. `agents.roles.<role>.model` is a map keyed by that host’s `id`. Do not translate a Claude alias into a Cursor id. No other roles. No brainstorm-facilitator model question.
- `agents.contentLanguage`: language of files and tracker text; ask once, suggest the conversation language.
- `agents.baseBranch`: the git branch `.seh/scripts/` cut task branches from, open PRs against, merge into a task branch on an auto-merge conflict, and return to after the PR is opened (a run with a target branch uses the target for these; see **Target branch**). Ask once. Suggested default is `dev` (for example `dev` vs `main`). If the repo already names a default branch, state that inference so the user can object; do not silently take `main`, `master`, or the current checkout. Git counts as connected only when the project is a git repo **and** has a remote named `origin`; `/<prefix>setit` neither asks for nor accepts a branch otherwise (it says what is missing). On the first run the user may decline to name a branch, and on a later run may disconnect (set it empty) at any time, even when git is no longer detected; connecting later needs the repo and `origin`. Without this key (empty), git is disabled (see **Git**); the scripts do not guess a base. Do not write this value into generated agent markdown.
- **Git operations** (`agents.git`). Only when git is connected and `agents.baseBranch` is set; asked right after the base branch. One question: a table of `worktree`, `commit`, `push`, `pr` with the chain explained, answered in one reply (for example “all”, or “worktree, commit”). A reply that breaks the chain: state the corrected set and confirm it in the same turn.
- **Change record** (`agents.reportChange`). Always asked: one yes/no, whether seh writes `CHANGELOG.md`. Proposal `yes` when project-root `CHANGELOG.md` exists, else `no`; say why. The user answers.
- **Project rule (optional).** One question, after models, content language, base branch, git operations, and change record. Say what it is: a standing instruction for the agents on this project, beyond the generated framework packs — for example “never edit the legacy billing module”, “PRs always target `develop`”, “tests only through pytest”. It is stored on the roles (`rules`; reviewer `checklist` when it is a review constraint). Skip is the default: empty is fine, and the skill must not ask for a list or a second rule. If the user already stated such a rule earlier in this conversation, record it and do not ask again.
- **Project agents file (`AGENTS.md` / `CLAUDE.md`).** After writing config and generating files, first run **always** inspects project-root `AGENTS.md` and `CLAUDE.md`. Every combination is in scope: neither, only `AGENTS.md`, only `CLAUDE.md`, or both. Do not skip a file that exists. The seh source is the template `.seh/references/AGENTS.md` (package `references/AGENTS.md`).

  Treat a symlink as the target’s body, read once. If `CLAUDE.md` already links to `AGENTS.md` (or the reverse), that is one existing document, not two. If a named path exists but the symlink is broken, treat that path as missing and use the other file if it exists.

  Build the **proposed** `AGENTS.md` in this order; do not write yet:

  | What exists at project root | Merge input (then always merge with the seh template) |
  |-----------------------------|--------------------------------------------------------|
  | Neither | seh template only |
  | Only `AGENTS.md` | that file, then the seh template |
  | Only `CLAUDE.md` | that file, then the seh template |
  | Both (two regular files) | merge `AGENTS.md` with `CLAUDE.md` first (keep project-specific instructions, drop duplicated paragraphs), then merge that with the seh template |
  | Both, already the same via symlink | the single target body, then the seh template |

  Do not replace an existing project file with a raw copy of the template. Show the user the full proposed markdown and wait for acceptance. This confirmation is required on first run in every row above, including “neither”. If they reject it, take their edits (one question) and show the body again until they accept.

  After acceptance, the **result is always** a regular project-root `AGENTS.md` with the accepted body. That is true even when the project originally had only `CLAUDE.md` — do not leave `CLAUDE.md` as the only agents file.

  Then `CLAUDE.md` when the project **originally** had a `.claude/` directory **and/or** a `CLAUDE.md`. If neither was there, do not create `CLAUDE.md`.

  | Originally | After the write |
  |------------|-----------------|
  | No `.claude/`, no `CLAUDE.md` | `AGENTS.md` only |
  | No `.claude/`, `CLAUDE.md` existed | `AGENTS.md` plus `CLAUDE.md` |
  | `.claude/` present, no `CLAUDE.md` | `AGENTS.md` plus `CLAUDE.md` |
  | `.claude/` present, `CLAUDE.md` existed | `AGENTS.md` plus `CLAUDE.md` |

  When `CLAUDE.md` is required: prefer a relative file symlink `CLAUDE.md` → `AGENTS.md`. If it is already that symlink, leave it. If it was a regular file, replace it with the symlink (content is already in `AGENTS.md`). Detect the host OS and create the link the way that OS expects (Unix: `ln -s AGENTS.md CLAUDE.md`; Windows: a file symlink such as `mklink CLAUDE.md AGENTS.md` — not a directory junction). **Having `CLAUDE.md` when it is required matters more than the link.** If the symlink cannot be created for any reason (OS, permissions, filesystem, tooling), write `CLAUDE.md` as an **independent regular file** with the same accepted body as `AGENTS.md`. Tell the user they are two files because the link failed. Do not stop setup. Do not omit `CLAUDE.md` when `.claude/` was present or when `CLAUDE.md` already existed.
- After writing config and generating files, offer Jira once. Decline is stored; connect/change/remove later is the same skill (later run).

**Later run** (config already there):

If `.seh/VERSION` is missing, stop and tell the user to run `seh install` here, then `/<prefix>setit` again. If a role `model` is still a string, the map is missing a `hosts.json` `id`, or `agents.roles.designer` / `agents.roles.critic` is missing (config from before the Designer / before 3.1.0), finish that map first (a missing `designer` or `critic` role is filled like a missing host: prefill from `modelSuggest.designer` / `modelSuggest.critic`, show the table, one confirm-or-change question) (prefill, then per host show the six-role table and one confirm-or-change question framed as **change** — not “keep these models”; **no** / skip = accept, **yes** = overrides; do not stamp one host’s model onto another). Then if `.seh/VERSION` does not equal `seh.generatedFrom`, regenerate live agents, work skills, and rule packs from `.seh/` into every host tree (same copy rules as first run: agent files are copies with `model:` from `agents.roles.<role>.model[<host.id>]`; bodies still do not interpolate runtime keys; leftover `seh-feature` is deleted from each `skillsDir`), set `seh.generatedFrom` to `.seh/VERSION`, and tell the user the installed package templates changed, including that `/seh-feature` was renamed to `/<prefix>runit`. Do not rewrite `AGENTS.md`; mention it may still contain the old name. An empty `seh.generatedFrom` is handled as in **What `/<prefix>setit` does** (no rename message). If VERSION matches but a live agent (or one not in its host's frontmatter shape), work skill, or host command (`commandsDir`) is missing from any host tree, regenerate agents, work skills, and host commands for every host the same way (repair), say which paths were missing, and skip the rename message. Then one change at a time. Show current and new value, wait for confirmation, then write. The base branch (`agents.baseBranch`) is one of those parameters; writing it updates `harness.config.json` only. A role `model` change is one cell `(role, host)`: rewrite that live agent’s frontmatter in **that** `agentsDir` only. A `packsIgnored` (or framework) change regenerates rule packs. Do not touch `agents.brainstorm` (that is `/<prefix>grillit`). Do not create or rewrite the project PRD. Do not remake or re-merge `AGENTS.md`. Do not commit. If `.claude/` is present and `CLAUDE.md` is still missing, create the symlink the same way as on first run; if the link fails, write `CLAUDE.md` as an independent file with the current `AGENTS.md` body. If `CLAUDE.md` already exists as a regular file on a later run, do not overwrite it and do not re-run the first-run merge.

**Status migration** (later run, once): if `agents.statuses` has the key `code review` and no `implemented` key, the status flow changed (`code review` is now `implemented`, set by the Implementer). Rename that key and value to `implemented` in config and tell the user. Do not edit spec files. List every spec whose `status:` is `code review` and tell the user to set it to `implemented`, or to `in review` when a review is running. `in review` stays valid.

**Missing keys** (later run, once each): `agents.reportChange` missing → ask the change-record question above (until answered it counts as `true`). `agents.baseBranch` set and `agents.git` missing → ask the git operations question (until answered all four are `true`). Both stay changeable parameters on every later run.

**Test command migration** (later run, once per project): a config with the old `agents.testCommand` loses the key. `false` or empty: removed without a question. A command: one question, remove it (recommended) or keep it as a standing `command` gate; the question says that a standing gate runs in every task and is stopped at the time limit. Until then scripts ignore the key. `agents.gates` is a changeable parameter on every later run; the first run does not ask about it.

**Unanswered write actions** (later run): `agents.tracker.write` is `null` when an **Add** stopped before the actions question (the skeletons start with `null`). Setup does not migrate or fill it in; it finishes the **Add** with the actions question and mappings. Scripts refuse `get` and write verbs: `BLOCKED: tracker write actions are not set`.

**Tracker write migration** (later run, once): a tracker config with `readOnly` and no `write` key predates 2.0. `readOnly: true` → all five actions `false`; `readOnly: false` → all `true`. A config without `readOnly` and without a `write` key migrates as `readOnly: false` (all `true`). Show the resulting table, write `agents.tracker.write`, delete `readOnly`. Actions turned on here that still lack a mapping ask for it as in **Change**.

**Tracker (Jira or Azure DevOps)** — first-run offer and every later run. Do not offer Jira and ADO in one project; the user picks one external tracker kind per connect.

| Intent | What happens |
|--------|----------------|
| **Add — Jira** (no tracker yet, user asks or accepts the offer and chooses Jira) | The connection first: URL, user, project key (one question at a time). Write those keys and `kind`: `jira` into `agents.tracker`. Create `harness.credentials.local.json` with an empty `jiraToken` when missing; otherwise point at the existing file. User puts the token in that file (never in chat). Confirm when done, then run `.seh/scripts/jira meta` and retry after fixes until `OK` or they stop. Then **one** question with the five write actions (see **Tracker write actions**): none preselected, reading shown as always on, answered in one reply; write `agents.tracker.write`. Then mappings for enabled actions only, grouped: `status` ON → all five status keys `todo`…`done` in one numbered-list question; `spec` / `prompt` / `log` ON → their field mapping in one question; `create` ON → issue types for `feature` and `bug` in one question; always `blocker` (`null` allowed) and `fetchFields` in one question. Agents must not pick a Jira status that is not in this map. |
| **Add — Azure DevOps** (no tracker yet, user chooses ADO) | Same order as Jira: `organizationUrl`, `project` (one question at a time; no PAT in chat). Write those keys and `kind`: `ado` into `agents.tracker`. Create or use `harness.credentials.local.json` with an empty `adoPat` when missing. User puts the PAT locally. Confirm when done, then run `.seh/scripts/ado meta` and retry until `OK` or they stop. Then the same write-actions question and grouped mappings, using ADO states and `workItemTypes` / `fields` (`referenceName`, `description`, `comment`, or `history`). Skeleton: `references/harness.tracker.ado.json`. |
| **Change** (tracker already there) | One question: change integration or remove it. Change = same mapping questions for the fields they named, or toggle write actions in one reply; a newly enabled action asks only for its maps that are still at skeleton values. Disabling an action leaves its maps in config unused. The toggle itself copies nothing; after an action is turned ON, a bound task’s local content moves at the next step that touches it (see **Binding**). Disabling copies nothing back to repo files. Token rotation or fresh metadata: same credentials confirm loop and `jira meta` or `ado meta` once, not on every small mapping edit. |
| **Remove** | Confirm, drop tracker from config, delete or clear the relevant credential key in the local credentials file. Project is files-only again (the write actions go with `agents.tracker`). `jiraOffer` does not block a later **Add**. |

Do not invent a `seh` CLI for Jira or ADO. The skill calls `.seh/scripts/jira meta` or `.seh/scripts/ado meta` and writes config. After a tracker change, write the mapping into `harness.config.json`. Do not regenerate agent markdown for `fetchFields` or the task key pattern: agents read those keys at run time.

If the user names another config key (model, base branch, …), do that key first, then the tracker offer only when there is still no tracker and the offer was not declined — unless they explicitly asked to add/change/remove the external tracker, in which case do the tracker path even after a decline.

### `/<prefix>runit` pipeline

One task. A list of keys is a stop: spec with `/<prefix>planit`, then `/<prefix>doit` with the list.

Target branch (see **Target branch**): the launch target, else the logged one. The skill runs `start-target` before `start-task` (not as a fan-out child) and passes `Target branch: <branch>` to the Implementer and the Reviewer.

1. No spec or prompt → Architect (launch checkout; no git, no worktree). With a design file the user named, the Architect gets `Design: <path>` (see Architect). A design file named for a task that already has a spec is `BLOCKED` (rebuild the spec with `/<prefix>planit <KEY> <path>` first), unless the spec log already has `design: <that path>`; it is never ignored silently.
1b. Spec has `ui: true`, and the spec has no **UX/UI decisions** section → Designer (launch checkout; no git, no worktree), before step 2. Interactive: stop on its questions like the Architect's. A spec built from a design file already has that section, so the step is skipped.
2. Spec+prompt (and the UX section when step 1b applies), no implementation → Implementer in the task worktree, Consultant inside each phase.
3. Implementation exists → Reviewer in that worktree.
4. Open ❌ → Implementer with those items only, then Reviewer again (max 3).
5. Interactive: stop on agent questions. Critical/autonomous: clean review = PR URL (or, with a git operation disabled, what is left to the user); do not merge unless launched as a fan-out child with `Auto-merge: yes`. Autonomous: the final report lists decisions and asks nothing.

Do not pause between stages when there is no question and no stop. Report once at the end or at the first stop. The session runs the Implementer inline and does not end or report between its phases either (see **Implementer**, no stop between phases).

The final report (also at a stop) lists the Implementer's open items with their close-out category and evidence, and the Reviewer's verdict on each (❌ with its evidence when a close-out ❌ names it, otherwise accepted); a "handed off" list (the change record to the Reviewer); each ❌ of the Reviewer's close-out check with its evidence; and the Implementer's `/<prefix>learnthelesson` offer for a new verification method, when there is one.

### `/<prefix>doit` and `/<prefix>checkit` (one or many)

The user may name one basename/issue key or several. For each task the parent: resolves the spec, enforces `depends` (unmet `depends` stops **that** task; siblings continue), runs `start-task` from the launch checkout, and launches the role with `Worktree: <abs>` from the script output. With a target branch (see **Target branch**) the parent runs `start-task … --target <branch>` and adds `Target branch: <branch>`. For both skills, a task with `ui: true` and no **UX/UI decisions** section in its spec stops with `BLOCKED: <KEY> needs the Designer stage — run /<prefix>planit <KEY>` (that task only; siblings continue). N>1: in parallel when the runtime allows; otherwise sequential, still one worktree per task. Git disabled: always sequential, no `start-task`, no `Worktree:`. `worktree` disabled: always sequential, in the launch checkout. A `Q<n>` or interactive acceptance on one task does not stop siblings; the parent asks the user and resumes that child. Interactive acceptance is per task. Overlapping product files across parallel tasks are not a stop.

Reports. `/<prefix>doit` does not end or report between the Implementer's phases (it runs the Implementer inline; only `BLOCKED:` or `Q<n>` ends a task early). Its report per task: status, each gate with its state, Consultant verdict per phase, **open items** with their close-out category (`decision Q<n>`, `environment`, `deferred`, `pre-existing`) and evidence (an item without them is shown marked so), a **handed off** list (the change record to the Reviewer), and the `/<prefix>learnthelesson` offer for a new verification method, when there is one. `/<prefix>checkit` lists each ❌ of the Reviewer's close-out check on its own, with the challenged item and the Reviewer's evidence.

### `/<prefix>scopeit`

Creates or updates the project PRD. It is a work skill: the guard is the same as in the others (`.seh/`, `harness.config.json`, `.seh/VERSION` = `seh.generatedFrom`). The PRD path is the PRD entry of `agents.docs`. The file exists → **update**. The entry exists but the file does not → `BLOCKED: PRD from agents.docs not found (<path>) — run /<prefix>setit`; with no entry outside the `/<prefix>setit` call, the same `BLOCKED`. It never writes `harness.config.json`, never commits, and creates no file other than the PRD. Shape: `.seh/references/prd-template.md` (core: Purpose, Users, Scope, Non-goals; deepening: Success metrics, Constraints, Key flows, Glossary, Open questions). Content is written in `agents.contentLanguage`.

**Create** (first run of `/<prefix>setit` with no PRD; `/<prefix>setit` reads the skill from `.seh/skills/scopeit/SKILL.md` and runs it in its own session). One question per message: purpose, users, scope, each with a proposal from the repo labelled as such (Enter / ok accepts, otherwise a correction; no sensible inference → no proposal); only accepted or typed text becomes a fact. Non-goals are asked directly and never proposed; no answer → `None stated`. `skip` / `enough` at any point → stop the interview and write what exists (no deepening and no `/<prefix>planit` question after it; one line that `/<prefix>scopeit` fills it in); unanswered sections are `TBD — not stated by the user`, and the `TBD` / `None stated` markers stay in English; the title name comes from the README heading, the manifest, or the directory name. The file is always written, also with only `TBD`. Then one question: deepen now (one question per section, skip leaves `TBD`, write after each answer) or later (one line that `/<prefix>scopeit` fills it in). Only when the file did not exist: one question whether to start `/<prefix>planit` for the first spec (yes → `/<prefix>planit`; no → one line that it can be run later).

**Update.** The user says what changed (or fills a `TBD`). The skill shows the section before and after, one change per message, and writes only after acceptance; it never rewrites the whole file or untouched sections. A PRD without the template headings keeps its structure. A changed purpose ends with one line that `product` in config may be stale and is changed in `/<prefix>setit`.

**`TBD` rule.** A `TBD — not stated by the user` section is no constraint: agents do not report a conflict with it. A conflict is reported only against a stated non-goal or scope line. The Architect adds one line to its reply (not to the spec) when a decision in the spec depended on a `TBD` section of Purpose, Users, Scope or Non-goals, naming the section and `/<prefix>scopeit`; it does not ask or block. The Designer has no such line.

### `/<prefix>learnthelesson`

Turns what the conversation taught into project lessons, so agents do not repeat the same mistakes in this project. It is a work skill (same guard as the others), with one exception: it stays model-invocable.

**Trigger.** Intent, in any language, not commands: a user correction, finished review fixes, a resolved conflict or CI failure with a clear cause, a mistake repeated in the session, an explicit “remember this”, an Implementer that verified in a way no lesson describes (close-out, new verification method). On its own initiative it only proposes. Nothing is written without acceptance. The acceptance table talks to the user in their language; the skill, templates and lesson bodies are in English.

**Storage.** A lesson is stored where it works best for its purpose:

| Purpose | Stored in |
|---------|-----------|
| Code (language, framework, tests) | Path-scoped lesson in the framework group |
| Domain or module knowledge | **In this project** section of the lesson for that area (group `domain-<area>`) |
| Project convention (naming, characters, commit language), agent behaviour, commands | Group `general`, always loaded (in a workspace: loaded for that project's files only) |
| Verification recipe (how to run the app, live CLIs, check scripts) | Group `general`, topic such as `verification`; the project's commands go in **In this project** |
| One seh role only | `agents.roles.<role>.rules` (reviewer: `checklist`) in `harness.config.json` |
| UX | `docs/designs/ux-conventions.md` |
| One-off decision of a single PR | Not a lesson: nothing is written |

**Files.** `docs/lessons/` is the source of truth. One topic per file: `docs/lessons/<group>/<topic>.md`. Groups are named like seh packs (`csharp`, `angular`, `typescript`, …), plus `general` and `domain-<area>`; test lessons live in the framework group. Frontmatter: `group`, `topic`, optional `paths:` list (never in `general`). Sections: `## Rule` (project-agnostic, no project paths), `## Why`, `## In this project` (optional: paths, legacy, examples), `## Evidence`. Shape: `.seh/references/lesson.md`.

**Index.** `docs/lessons/LESSONS.md` has one line per lesson (group, topic, one-line rule, link), grouped by group and sorted by topic. Shape: `.seh/references/lessons-index.md`. The `AGENTS.md` template carries only two lines: a link to the index, and the instruction to offer `/<prefix>learnthelesson` after a correction or review fixes unless `agents.lessons.enabled` is `false`. No lesson content goes into `AGENTS.md`.

**Write.** After acceptance the skill writes the lessons, updates the index and runs `.seh/scripts/lessons-render` (see Coding standards). On a `rulesIndex: "agents-md"` host the seh-managed `AGENTS.md` section is derived from the accepted lessons: the script writes it without a second acceptance, and the acceptance table names that file. A pack regenerate in `/<prefix>setit` keeps its own acceptance step. The skill does not commit and writes nothing outside the project (in **Separate artifacts repo**: see **Work**, **Writes**).

**Disabled** (`agents.lessons.enabled: false`): no proactive offers; recording is `BLOCKED: lessons are disabled — enable them in /<prefix>setit`; existing lessons stay loaded; listing and removal still work.

### `/<prefix>startit`

A guide for any team role. It is a work skill (same guard as the others). It writes nothing, uses no git or tracker, launches no agent, adds no config key and does not remember the role.

- **Role.** From intent; unclear → one question: product owner / analyst, designer / UX, tech writer, tester (QA), developer.
- **Map.** Product owner / analyst: `/<prefix>scopeit` (PRD), `/<prefix>grillit` (persona consult), `/<prefix>planit` (spec). Designer: `/<prefix>designit` (design, UX conventions), then `/<prefix>planit` with the design file. Tech writer: `/<prefix>runit` with a docs task (new or changed content, or wrong content; see **Spec**). Tester: `/<prefix>testit`, and `/<prefix>runit` to report a bug. Developer: one line pointing to `/<prefix>runit` and `/<prefix>doit`.
- **Output.** 2–4 tasks for the role, each with one sentence on the result and a ready command (written with the host's `invokePrefix`).
- **Design.** `/<prefix>designit` is always available; a UI question in any conversation offers it (not started).
- **End.** Offers one next step; does **not** start it.
- **Language.** **Plain language** (see **Skills**).

### `/<prefix>testit`

Manual testing of one task, for a tester (QA). It is a work skill (same guard as the others). It launches no agent and adds no role. It does not use git, change the task's status, or write to the tracker, spec, prompt or log; the only file it writes is `docs/tests/<KEY>.test.md` (see **Test**).

- **Input.** One task: basename, Jira key or ADO work item id (workspace: `<project>/<basename>`). Several → the first, and the user runs the skill again.
- **Spec.** Read from its store (tracker for a bound task with `spec` ON, else the file; in the task worktree when one exists). Missing → `BLOCKED:` offering `/<prefix>planit <KEY>`. No acceptance criteria and, for a bug, no steps to reproduce → `BLOCKED:` the same way.
- **Mode from intent.** **Create** (no file): scenarios for every acceptance criterion, `UX:` ones included; `type: bug` adds a scenario from the steps to reproduce. Unknown facts are `unknown`. **Record results**: the results the user gives are written to the named scenarios; nothing is guessed. **Update** (spec changed): new criteria are appended, changed ones updated and marked to test again, removed ones marked; no scenario, id, result or note is deleted. The test file is always in the project folder, never in a task worktree.
- **Failed scenario.** The skill offers `/<prefix>runit` with a ready request for a **new** bug task (steps, expected, actual, environment; the tested task only as context) and says that `/<prefix>runit` also builds and reviews the fix. It does **not** start it.
- **Language.** **Plain language** (see **Skills**), in the test file too.

### `/<prefix>shipit`

Runs many **specced** tasks to merged, in dependency order. Opt-in is the invocation; there is no config key. Needs git (`agents.baseBranch` set), else `BLOCKED: /<prefix>shipit needs git — set agents.baseBranch with /<prefix>setit`. Needs all four git operations, else `BLOCKED: /<prefix>shipit needs worktree, commit, push and pr enabled — change them in /<prefix>setit`.

- **Keys.** `/<prefix>shipit K1 K2 …`, or no keys = every task with spec and prompt and status `todo`, found in local spec frontmatter: the files tracker, or Jira/ADO with `status` OFF. Jira/ADO with `status` ON and no keys: `BLOCKED: /<prefix>shipit needs keys with a Jira/ADO tracker — name the keys` (the tracker scripts have no search verb).
- **Target** (see **Target branch**): only when the user asks, with a given or generated name; with it, whether they also asked for a final PR target → base. The run takes its target from the launch only: a key whose log has another `target:` is stopped with the **Log** line, and with no launch target a key that has a `target:` row is `BLOCKED: <KEY> targets <logged> — rerun /<prefix>shipit naming that branch`.
- **Mode** from intent as for `/<prefix>runit` (default `interactive`; `autonomous` when the user asks, in any language, for work without questions; `critical` when the user names it or asks to be asked only about critical decisions), passed to every child. The merge happens after acceptance in any mode.
- **Resolve.** `pr-state` first: finished (see **Target branch**) → skipped, no spec check (the spec may exist only on the base or target branch). A PR into another branch → the **PR into another branch** stop. No spec or prompt: `BLOCKED: run /<prefix>planit <KEY> first`. Status `in progress` / `implemented` / `in review` with no live session (desktop): interrupted, planned again; the new child resumes at the first missing stage. `done` and PR open: `BLOCKED: <KEY> is done but its PR is not merged — merge it, then rerun /<prefix>shipit` (dependents wait). `depends` outside the invocation is satisfied when `pr-state` shows it finished, or, without a target, for a dependency whose status lives on the tracker (bound with `status` ON, or a tracker key no local spec holds), when that status equals `agents.tracker.statuses.blocker`. A local `done` without a merged PR does not satisfy it (the base or target branch does not have that code yet); the key is `blocked`.
- **Go-ahead.** Before starting, the parent shows keys, `depends` edges, the first wave and the rest, and asks once (merge into base is irreversible). With a target it shows the target name and whether a final PR target → base will be opened; the merges go into the target. After the go-ahead it runs `start-target` once and records the target’s commit (`start-target <branch> --check`).
- **Children.** One session per `ready` key (`fanout-plan --skill shipit`, default `--max 4`; started through `session-spawn` when it detects `sehd`, else by `sessionSpawn`), prompt exactly: `/<prefix>runit <KEY>`, `Mode: <mode>`, `Conversation language: <lang>`, `Fan-out child: yes`, `Auto-merge: yes`, and, only with a target, a sixth line `Target branch: <branch>`. The Reviewer merges through `merge-pr` after the PR is opened. Children never spawn children. A specced task with `ui: true`, the Designer enabled, and no UX section is not blocked by the parent: its `/<prefix>runit` child starts at the Designer stage (the first missing stage).
- **Waves.** A key counts as finished for dependents only when `pr-state <KEY>` shows it finished (see **Target branch**). A child waiting on the user (open `Q<n>`, interactive acceptance) still counts as running; its dependents keep waiting. A child that ended without a merged PR (final `BLOCKED:`) is dropped from `--keys` on the next planner call (the planner is stateless), so its dependents are `blocked`; the key is reported with its `BLOCKED:`. A key whose PR stays open because of a proven failure on the base or an `unmet` gate is likewise not finished: it is dropped, its dependents are `blocked`, and the run report names the reason.
- **Manual hosts** (`sessionSpawn: manual`, or a `sehd` refusal on the first start of a wave, with its reason): one command block per `ready` key, then stop (with a target the blocks carry the `Target branch:` line and the parent says to name that branch on the rerun); a rerun recomputes from `pr-state` and task status (`in progress` / `implemented` / `in review` count as running) and prints the next wave.
- **Run report.** When the fan-out ends (nothing ready, nothing running or waiting on the user, including after blocks; on `manual` hosts the final rerun), the parent writes `docs/run-reports/<YYYY-MM-DD-HHMM>-shipit.md` in the launch checkout in `agents.contentLanguage`, regardless of tracker, never to Jira/ADO, not committed. Sections: header (with a target also: the target, its commit before and after, and the final PR URL when one was asked for), summary counts, per-task table, done, agent runs (counts from the task log, no copied rows), not done and why, decisions taken by agents, open warnings, dependency graph and actual order, what is left, next actions. Unknown values (for example `manual` host session times) are `n/a`, never estimated. The chat end report is a short table (key, session link, state) plus the report path.
- When the fan-out ends and the user asked at launch for a PR target → base, the parent runs `open-target-pr` before writing the run report.
- The parent never merges and never does a child's work. `/<prefix>runit` itself stays one task with no merge.

### Session fan-out (multi-key runs)

Sessions start when `.seh/scripts/session-spawn detect` prints `spawn: sehd` (seh-desktop with orchestration on: `SEHD_SOCKET` and `SEHD_TOKEN` set, `sehd` on `PATH`), or the host’s `sessionSpawn` in `references/hosts.json` is `start_session` (Claude Code desktop app). The order is sehd first, whatever `sessionSpawn` says, then `sessionSpawn`; without `SEHD_SOCKET` nothing changes. With sehd the parent calls `session-spawn start --name <KEY> --prompt <lines>` per `ready` key (same prompt lines and **Prompt check**; no `background`, no `wake_when_done`), then ends its turn; the app wakes it with a `[sehd] <name> (<id>) is idle` message, and it reads `session-spawn list` / `get` (`phase`) between waves. A `sehd` refusal on the first start of a wave makes the whole wave `manual` (commands printed with the reason, nothing started); after at least one child started, the rest are not started, are reported with the reason and are planned again on the next wake. With git and the `worktree` operation enabled, a multi-key run of `/<prefix>planit`, `/<prefix>doit`, `/<prefix>checkit` or `/<prefix>runit`, and every `/<prefix>shipit` run, may start one **dedicated session per key** instead of running them in the parent. Procedure: `references/session-fanout.md`. Planner: `.seh/scripts/fanout-plan` (stateless: ready / waiting / blocked / queued; default `--max 4`). Each child runs the skill for one key (`/<prefix>doit MT-01`), gets `Target branch: <branch>` when a target is in effect (`doit`, `runit`, `shipit`), keeps its own `Q<n>` / `BLOCKED:` dialogue with the user, and does not spawn children. Hosts with `manual` print one command per key (git enabled), carrying the user's mode words (for example `samodzielnie`). Git or `worktree` disabled: `sequential` on every host, keys run one after another in the parent session in dependency order from `fanout-plan`, never in the order given. Single key: unchanged. For `/<prefix>planit` and `/<prefix>runit` a key without a spec is not `BLOCKED`: its child starts at Architect (`doit`, `checkit` and `shipit` keep the missing-spec `BLOCKED`); With git or `worktree` disabled, several `/<prefix>runit` keys run one after another in this session in dependency order (`fanout-plan`, `mode: sequential`; a sibling `depends` found by Architect sends the key back to `waiting`), never in the order given. With git and `worktree` enabled, `/<prefix>runit` does no dependency ordering: a `depends` on a sibling key (already in the spec: key not started; found by that Architect: the child stops after the Architect stage) is `BLOCKED` and the user reruns the key after the dependency is merged. Full automation with dependencies is `/<prefix>shipit` with specs written beforehand. `/<prefix>shipit` additionally allows `Auto-merge: yes` in its child prompt (no other skill does) and decides "finished" for dependents by `pr-state` (see **Target branch**), not by session end.

---

## Brainstorm

Optional extra viewpoints while specifying. Members are markdown personae, not `@`-targets and not seh roles.

The six product agents stay Architect, Designer, Critic, Implementer, Consultant, Reviewer. Brainstorm still has a **facilitator**, but it is not a seventh product role (no model in `agents.roles`, no `/<prefix>setit` question for it). It is an isolated runner: collect opinions, do not judge them, hand the pack to the Architect.

That split is the point:

```text
material (spec or question)
    → each persona, alone, without Architect context
    → facilitator collates, without scoring or picking a winner
    → Architect receives PART A and decides
```

Personae must not see the Architect’s notes, recommendations, `Q<n>` leanings, or “we will probably do X”. They see only: their member file, the output format, app context, and the **material**. The facilitator must not see Architect context either, and must not re-read the spec to “correct” a persona. It only reads the persona replies (and the report template). The Architect must not prompt the personae itself — that would leak its thinking into the round.

### Who does what

| Piece | What it is |
|-------|------------|
| `/<prefix>grillit` | Skill. CRUD members, app context, start a consult. Orchestrates the round; does not role-play. |
| Member files | `<brainstormDir>/members/<id>.md` for **every** `brainstormDir` in `.seh/references/hosts.json` (OMP: `.omp/brainstorm/`), from config (`id`, `description`, `identity`, `cares`, `dislikes`). |
| App context | `<brainstormDir>/app-context.md` in every `brainstormDir`. Built by the skill from the repo (product line, `agents.docs`, README). Gaps: one question at a time, then user confirms the file. |
| Persona turn | Isolated one-shot: one member, structured opinion (`[BLOCKER]` / `[IMPORTANT]` / `[NICE]`). Read-only. No git, no spec edits. Personae do not see each other. |
| Facilitator | Isolated one-shot that **only collects**. Fills PART A (shared points, conflicts, blockers, lone voices, review quality). Does not decide who is right, does not drop a lone blocker, does not average. Used when two or more members were asked; one member → that reply is PART A. |
| Architect | Receives PART A. Decides on every blocker, conflict and gap. Does not run persona or facilitator turns. A persona opinion is not user approval. |

`/<prefix>setit` does not edit members. Implementer, Consultant and Reviewer never run a round.

### Two entries

**Direct consult** (`/<prefix>grillit` + a question or a spec). Needs a ready app context and at least one member. Threshold does not apply. If the user names members, ask those; otherwise ask every member. The skill runs personae → facilitator → then launches the Architect with **PART A only** (plus the material). The skill shows the Architect’s decisions; the user resolves leftover conflicts. Do not hide a blocker the Architect rejected.

**During specification** (`/<prefix>planit` or Architect inside `/<prefix>runit`). If the Architect needs a round, it **stops and asks the skill** (or the launching skill runs the round first). It does not interview personae in-process. Consult on its own when there are at least two members **and** the work passes `agents.brainstorm.consult`:

- `any` — every user-visible change
- `significant` (default if unset) — hard to reverse, or changes how the product is used
- `broad` — new module, onboarding, pricing, navigation rebuild

`/<prefix>runit` does not start a round by itself.

### Round

1. Ready app context (or stop and finish it via the skill).
2. Persona turns in parallel when the runtime allows. Launch prompt = member + format + app context + material. Nothing from the Architect session.
3. Facilitator → PART A (or the single persona reply).
4. Architect gets PART A and decides. Agreement among personae is not required and is not proof.
5. Interactive: write `docs/brainstorm/<slug>-<YYYY-MM-DD>.md` only after the user confirms the round. Critical/autonomous: Architect consumes PART A and does **not** write that file.
6. One round unless the user asks for another, and then only for what changed.

Do not paste persona transcripts back into the chat or into the Architect launch. If every persona says almost the same thing, that is a weak set of personae, not confirmation. The facilitator must flag that under review quality.

### First member

Host resolution: a `Host: <id>` line from a host command wins; otherwise the row whose `skillsDir` holds the loaded skill (OpenCode also loads `.claude/skills`, so the command line is the reliable signal there). Persona and facilitator launches pass `agents.brainstorm.model[<host.id>]` as the launch’s model. On create, ask once for the consult threshold, then for each host in `.seh/references/hosts.json` one question: show `modelSuggest.brainstorm` as the default for persona and facilitator turns, ask whether to change (one reply with a new id if yes). `agents.brainstorm.model` is a map keyed by host `id`. Members have no per-persona model. A legacy string is migrated the same way as role models (prefill, then confirm per host). After create/edit/remove, regenerate that member file; do not hand-edit generated member markdown.

---

## Coding standards

`/<prefix>setit` generates rule files from packs in `.seh/` into every host `rulesDir`. Agents follow rules that load on Read/Write/Edit (or the host’s equivalent glob-scoped rules).

**Lesson rules.** `.seh/scripts/lessons-render` renders every `docs/lessons/<group>/<topic>.md` into every host `rulesDir` as `lesson-<group>-<topic><rulesExt>`, with the lesson’s `paths` in that host’s frontmatter shape; `general` lessons render without globs (always loaded). It removes `lesson-*` files that no longer have a source and touches no other rule file; pack regeneration (`seh-*`) never touches `lesson-*` files. On a `rulesIndex: "agents-md"` host the seh-managed `AGENTS.md` section lists `lesson-*` files next to `seh-*` ones (and `mirror-*` ones, see **Mirrored project rules**), and a pack regenerate or a `lessons-render` run keeps those pointers. The script takes `[--root <dir>]`, answers `OK` with `written:` / `removed:` paths, `UNCHANGED`, or `BLOCKED:` (invalid frontmatter, `paths` in `general`, bad or colliding names, invalid `.opencode/opencode.json`, unbalanced marker); on `BLOCKED:` it changes nothing. It also keeps the OpenCode `instructions` glob when lessons exist, and does not read `agents.lessons.enabled`. Always-on loading without globs is what the host docs describe (checked 2026-11-27): Claude Code loads rules without `paths` at launch, Cursor always includes `alwaysApply: true` rules, OMP injects `alwaysApply: true` rules into the prompt (checked 2026-12-01, omp 19.4.0), OpenCode loads the `instructions` matches with `AGENTS.md`. Codex scope stays advisory.

Quality during implementation is **Consultant + the gates of the task** (see **Gates**). Reviewer does not replace Consultant.

**Pack `ux-a11y`.** Generated by `/<prefix>setit` only when a UI stack is detected (otherwise absent; `packsIgnored` applies). It holds only measurable rules, scoped by globs to UI files: WCAG 2.2 AA basics (form labels, image `alt`, visible focus, keyboard operability, contrast through design tokens, not raw colours), loading / empty / error states, minimum touch targets, and UI text through the project's i18n. No taste rules. Consultant treats a violation in the phase diff as **must-fix**, like any other rule violation, except a rule listed under **Deviations from ux-a11y** in `docs/designs/ux-conventions.md` with `status: ready` (user-approved; not a finding at all). Other rules and `draft` files change nothing. The Designer sets the UX goal in the spec; the pack checks the code.

---

## CLI (v1)

| Command | Purpose |
|---------|---------|
| `seh install` | This project: `.seh/` (including `scripts/` and `.seh/VERSION`) plus the `/<prefix>setit` skill in every `skillsDir` from `references/hosts.json`. From npm (`npx se-harness install`) or GitHub (`npx github:meehow-halas/se-harness install`). Does not generate live agents, work skills, or rule packs. |
| `seh uninstall` | Reverse of install in this project. Same source as install. |

Everything else is a skill, a `.seh/scripts/` helper, or a normal project command (including the project’s own test/lint). Git/`gh` on the allowlist is invoked by those scripts, not by a `seh` subcommand.

---

## Stops

Not questions and not Consultant `must-fix`. Report in one line:

`BLOCKED: <what stopped> — <what the user or another skill must do>`

Examples: `seh install` missing, `/<prefix>setit` not run yet, `.seh/VERSION` does not match `seh.generatedFrom`, user approval missing, open blocker task, dirty **task worktree** when `return-to-base` must remove it, PR failed, a check still red after three attempts, or with no proof on the base possible (**Red checks**), a `.seh/scripts/` helper refused. A dirty **primary** checkout does not block `start-task`; after the file-tracker copy, `start-task` removes only this task’s uncommitted tracker copies from the launch tree (it does not uncommit files the user already committed).

---

## Decisions

1. **The product and CLI binary are `seh`.** The npm package and GitHub repo are `se-harness`.
2. **No extra wrappers.** There is no agent-wrapper CLI. Isolation for Implementer and Reviewer is git worktrees via `.seh/scripts/start-task`, not a `seh` subcommand. Ship only what this PRD names.
3. **The binding user flow is the only adoption path:** `seh install` (npm or GitHub) → `/<prefix>setit` → work skills. Reverse of install is `seh uninstall` with the same source. No extra CLI for setup or config, no global install, no skip of `/<prefix>setit`.
4. **CLI is only install/uninstall, always in the current project.** Install writes `.seh/` (including `scripts/` and `.seh/VERSION`), `/<prefix>setit` into every supported host `skillsDir`, and the session-start hook command into every host `hooksFile`. It does not generate live agents, work skills, or rule packs. Generation of those is `/<prefix>setit`. Verify is the project’s script. Git/`gh` on the allowlist and the session update check are invoked by `.seh/scripts/`.
5. **Consultant is in the default pipeline** — haiku, per phase, structured verdict, 2-pass cap, debt protocol. That is the finite loop (see the table under Consultant).
6. **Reviewer stays spec-only** — split of duties: Consultant = how the code is written; Reviewer = whether it matches the spec (for a bug task also whether the reproduction evidence holds, Decision 33).
7. **Mode names** — `interactive` / `critical` / `autonomous` (same meaning as default / semi-standalone / standalone).
8. **Five statuses** — drop `backlog` / `reviewReady` / `reviewDone` as duplicate labels.
9. **Git allowlist via `.seh/scripts/`, not a `seh` wrapper CLI** (when git is enabled; empty `agents.baseBranch` disables it, `agents.git` switches single operations) — Implementer calls `start-task` only. Reviewer calls `commit-task` / `push-task` / `open-pr` / `update-from-base` / `return-to-base`. Scripts read `agents.baseBranch` from `harness.config.json`. Agents do not compose those git/`gh` commands. Merge of the PR is human unless the run was launched by `/<prefix>shipit` (`Auto-merge: yes` on a fan-out child); then the Reviewer merges through `merge-pr`. `start-task` always uses a worktree and does not switch the caller.
10. **Only five product agents** — Architect, Designer, Implementer, Consultant, Reviewer. Brainstorm facilitator is an isolated collector, not a sixth role in `agents.roles`.
11. **`/<prefix>setit` is the only skill install writes** (into every `skillsDir`). It is first-time setup when `harness.config.json` is missing, and later parameter changes when the file already exists. Other skills are generated by `/<prefix>setit` into every `skillsDir`. Work skills must not run before `harness.config.json` exists, and must not run when `.seh/VERSION` does not match `seh.generatedFrom`.
12. **First `/<prefix>setit` leaves the project with a PRD.** It uses an existing one and does not rewrite it. If none exists, its last step runs the `/<prefix>scopeit` create procedure, which always writes `docs/prd.md` (sections the user did not state are `TBD`). Config stores a one-line product plus doc paths, not the PRD body. Later `/<prefix>setit` does not rewrite that file; `/<prefix>scopeit` does.
13. **Result is always `AGENTS.md`.** First `/<prefix>setit` always handles neither, only `AGENTS.md`, only `CLAUDE.md`, or both. It merges whatever exists with the seh template (`.seh/references/AGENTS.md`), shows the proposed body, and does not write until the user accepts. The written file is always `AGENTS.md`, even if the project had only `CLAUDE.md`. `CLAUDE.md` exists afterwards when `.claude/` was present and/or `CLAUDE.md` already existed (symlink preferred; independent file with the same body if the link fails). Later `/<prefix>setit` does not remake `AGENTS.md`.
14. **One tracker.** Files, Jira, or Azure DevOps — exactly one external tracker when connected (`agents.tracker.kind`: `jira` or `ado`). `/<prefix>setit` can add, change, or remove the external tracker; a switch does not migrate old tasks. Reading it is always on; writes are chosen per action (decision 27). Jira Cloud REST v3 goes through `.seh/scripts/jira`; Azure DevOps WIT REST through `.seh/scripts/ado` (not MCP, not `seh` tracker CLIs). Agents do not compose `curl`. File-tracker status and log remain agent writes.
15. **Package source layout** — product files live in `agents/`, `packs/`, `skills/`, `brainstorm/`, `references/`, `scripts/`, and `src/` (CLI). Install copies the first six into `.seh/` under the same names. Do not remap. Facilitator templates stay in `brainstorm/`, not `agents/`. Git helpers stay in `scripts/`, not in the `seh` binary.
16. **Base branch is configured, never guessed; empty disables git.** First `/<prefix>setit` asks for `agents.baseBranch` (suggested default `dev`). Later `/<prefix>setit` can change it. `.seh/scripts/` use only that value to cut, return, update-from-base, and target PRs, unless the call carries the target branch the user asked for (decision 30). Agent markdown does not interpolate it.
17. **Runtime config, not baked agent bodies.** Generated agents read `harness.config.json` for `agents.baseBranch`, `agents.git`, `agents.reportChange`, statuses, tracker write actions and maps, `fetchFields`, content language, and product line. `agents.lessons.enabled` is read at run time the same way. They call `.seh/scripts/` for the git allowlist and for the active external tracker (`jira` or `ado`). Changing those config keys does not require regenerating agents. Role `model` is written into live agent frontmatter because the host loads it from the file. Live agents are copies into **every** `agentsDir` in `.seh/references/hosts.json`, not symlinks to `.seh/agents/`. `agents.roles.<role>.model` is a map keyed by host `id`; each live copy gets `model:` from that host’s entry only. `agents.brainstorm.model` uses the same map shape.
18. **Template version is stamped.** `seh install` writes `.seh/VERSION`. `/<prefix>setit` writes `seh.generatedFrom` in `harness.config.json`. A later `/<prefix>setit` regenerates live agents, work skills, and rules when those two differ. Install never generates live files. Work skills stop on that mismatch the same way they stop when config is missing.
19. **Always write every supported host.** `references/hosts.json` is the host table. Install and `/<prefix>setit` write all rows; install never asks which hosts to use. Exception (2.11.0): `/<prefix>setit` asks one harness multiselect first (`agents.harnesses`) and asks model questions only for the selected ids; an unselected row gets its role map from `modelSuggest` with no question, and its files are kept. Later runs change the selection only on the user's request. Adding a host is a new row plus a path/frontmatter adapter (rules extension, agent format, `modelSuggest`, hook shape, and `commandsDir` when the host's slash commands are not skills). Each row may carry `modelSuggest` (per role and `brainstorm`) as interview defaults; seh does not translate one host’s model id into another’s. Do not maintain a second template tree per host.
20. **Worktree always when git and the `worktree` operation are enabled (none otherwise, then sequential only); parallel on `/<prefix>doit` and `/<prefix>checkit`.** Implementer and Reviewer work in `$(git rev-parse --git-common-dir)/seh-worktrees/<task>` even for one task. Architect and Designer stay on the launch checkout. No extra agent and no extra skill for lists: `/<prefix>doit` and `/<prefix>checkit` accept a list; `/<prefix>runit` stays one sequential task with no merge. The one extra skill is `/<prefix>shipit` (many `runit` sessions with merge ordering). Parallel children when the runtime allows.
21. **Session update check is GitHub tags, notify only.** Available version is the highest semver tag on `meehow-halas/se-harness`, not npm. Host session-start hooks run `.seh/scripts/check-update`. Fail-open. No `seh check` CLI and no silent install. Install or update of a new version only with the user's explicit yes, never without it. Do not treat default-branch `package.json` or untagged commits as a new version.
22. **Codex is the fourth host: a row plus adapters.** (a) Skills go to `.agents/skills` (`.codex/skills` is not a documented scan path). Uninstall removes only seh-owned entries there, since other tools read that directory. (b) Skills are invoked as `$<prefix><name>` or via `/skills`; no `commandsDir`, nothing under `~/.codex/`. (c) Agents use `agentFormat: "codex-toml"` into `.codex/agents`. (d) The update check is a `.codex/hooks.json` `SessionStart` hook (matcher `startup|resume`), active only in a trusted project after review in `/hooks`. (e) `modelSuggest`: architect `gpt-6-sol`; implementer, reviewer and brainstorm `gpt-6.1-sol`; consultant `gpt-6-luna` (tier match to Claude Code opus / sonnet / haiku). Availability per account is unverified; the user may change a suggestion or choose "no change", which omits `model` so the session model is inherited. Reasoning effort is not configured. (f) Rule packs go to `.codex/rules/*.md` plus a seh-managed section in `AGENTS.md`; path scoping is soft.
23. **Designer is conditional and splits UX duty three ways.** The Architect marks `ui: true` in the spec; the launching skill runs the Designer only for `ui: true` (tasks without UI keep the old flow). Designer = UX goal in the spec (decisions + `UX:` criteria, log `D<n>`); Consultant = measurable `ux-a11y` rules in the code (must-fix); Reviewer = spec compliance, including `UX:` criteria, unchanged. Default model equals the Implementer's on every host (`modelSuggest.designer`). No config switch: `agents.designer.enabled` was removed in 3.0.0 (an old key is ignored); `/<prefix>setit` fills only `agents.roles.designer.model`.
24. **`/<prefix>designit` = UX design before the spec; the file lives in the repo and the Architect carries it over.** The Designer (same agent, no sixth role) writes `docs/designs/<slug>.design.md` and touches no tracker. The user names that file in `/<prefix>planit` / `/<prefix>runit`; the Architect writes the spec with the UX section and `UX:` criteria from it and logs `design: <path>`, so the Designer stage is skipped. One writer per file; `status: draft` signals work in progress. Re-running the Architect on such a spec takes the UX again from the same file, plus the later `ux change:` rows of its log.
25. **UX conventions are learned on demand, in one repo file.** `/<prefix>designit` ("learn conventions") makes the Designer write `docs/designs/ux-conventions.md` (about 50 lines, evidence per rule); the Designer reads it on every run and it beats the generic baseline in what it describes. Approved deviations from `ux-a11y` live in the same file and only those are skipped by the Consultant (`status: ready`); without them the Implementer would build to the spec and the Consultant would block it. Deviations are never written without a human. No new skill, config key, or CLI change.
26. **The user decides what seh writes on their behalf.** `/<prefix>setit` asks whether seh writes `CHANGELOG.md` (proposal from the file’s presence, no silent default on setup), which git operations it runs (one answer; chain `pr` ⇒ `push` ⇒ `commit` ⇒ `worktree`), and which tracker writes it runs (one answer, none preselected). A disabled git operation is left to the user and reported; a disabled tracker action falls back to the files-tracker location of that artifact. `/<prefix>shipit` needs all four git operations.
27. **Tracker writes are per action.** `agents.tracker.write` (`create`, `spec`, `prompt`, `log`, `status`) replaces the former single read-only switch (2.0.0). Migration happens once, in a later `/<prefix>setit`; scripts read only `write`. `create` is its own action and includes links; with it OFF binding is by hand.
28. **A task’s name is fixed.** A tracker-origin task (and a new one with `create` ON) uses the key as basename; a locally started task keeps its files basename and gets `tracker:` when bound. Basename and branch never change. Local content of a bound task for ON actions moves to the tracker once, after binding or after an action is turned ON; content on both sides is `BLOCKED`.
29. **Lessons live in the repo and load as rules.** `/<prefix>learnthelesson` stores a lesson by purpose; `docs/lessons/` is the source of truth with the index `LESSONS.md`, and a script (not prose in the skill) renders it as `lesson-` rule files for every host. It triggers on intent, so it is the one work skill that stays model-invocable; on its own initiative it only proposes. `agents.lessons.enabled` is on unless set to `false`, is a runtime key, and is never asked on first run.
30. **A target branch is opt-in and never reaches the base by itself.** It serves projects that do not allow automatic merges into the main branch (see **Target branch**). The task log remembers it, not the config or the spec.
31. **OMP is the fifth host: a row plus adapters.** Verified 2026-12-01 against omp 19.4.0 (spike and docs; see `docs/archive/omp-support/README.md`). (a) Skills go to `.omp/skills`. OMP also reads `.claude/skills`, `.opencode/skills`, `.codex/skills` and `.agents/skills`; setup suppresses the resulting aliases (`claude/<name>`, `agents/<name>`) with `skills.ignoredSkills` in `.omp/settings.json` (`skillDedupe: "omp-settings"`, Q1). Uninstall leaves those entries. (b) Commands go to `.omp/commands/`, which beats `.opencode/commands` and `.claude/commands`; `invokePrefix` is `/`. Work skills are hidden with `skillHide: "frontmatter"` (Q2). (c) Agents use `agentFormat: "omp-md"` into `.omp/agents`; `tools` are the template list mapped to lowercase OMP names; Consultant read-only is instruction text, not a field (Q3). The seh `reviewer` overrides OMP’s bundled `reviewer` in a seh repo (Q5). (d) Rules go to `.omp/rules/*.mdc` (`rulesExt: ".mdc"`); `alwaysApply: true` is injected, `globs` is advisory. (e) The update check is the extension `.omp/extensions/seh-check-update.js` (`hooksShape: "omp-extension"`): `session_start`, `ctx.ui.notify`, no trust prompt; no build step. (f) `modelSuggest` equals OpenCode’s: architect `anthropic/claude-opus-5-5`, consultant `anthropic/claude-haiku-5-5`, implementer, designer, reviewer and brainstorm `anthropic/claude-sonnet-5-5` (Q4). (g) OMP’s bundled `reviewer` clash is accepted and stated here, in the guide and in the setit notice (Q5). (h) An agent is called with `/<role> <task>`: a command file per role in `.omp/commands/` (`agentCommands: true` on the row; see **Agent commands**). Checked with omp 19.8.6 on 2026-12-21.
32. **Docs-as-code is a project kind, not a second product.** Same flow and agents; no new agent, skill, CLI command or config key. (a) Support is rule packs plus detection: `docs`, `mkdocs`, `docusaurus`. (b) Docs packs apply only inside the generator’s docs directories, so markdown elsewhere in the repo is not hit; where seh’s own files sit inside a docs directory, the packs exempt them and setup offers to exclude them from the site build. (c) A project with no check command is allowed: its gate is not a `command` or is `none` with a reason (**Gates**), Consultant is the only quality gate during implementation. (d) Docs tasks are `type` `feature` or `bug`. (e) Out: other generators, non-file outputs (Google Docs, Confluence, Notion), seh-shipped linters or link checkers, translation workflows.
33. **A bug is reproduced before it is fixed.** For `type: bug` the Implementer reproduces the defect and logs its root cause before changing production code: a failing test first when the project has tests, otherwise substitute evidence; what happens when it cannot be reproduced depends on the mode. The Reviewer checks that evidence; the test runs in a gate on the task branch only, so no new git script is needed. Rejected: full test-first for features; always `BLOCKED` without a reproduction; fixing with only a note; a red run against the base.
34. **A workspace is many projects under one seh install.** (a) A non-git root holding separate git repos; each keeps its own seh artifacts, the root holds `.seh/`, host files and `seh.workspace.json`. (b) Setup runs in the root, lists the repos, writes the registry after acceptance, configures project by project with the previous answers as defaults, and generates once with `<project dir>/**` scoping. (c) A project with its own `.seh/` is left out with a warning. (d) Work skills pick the project from the request and the registry; tasks are `<project>/<key>`; cross-project work is one task per project with cross-repo `depends`, and `/<prefix>shipit` runs them across repos. (e) Scripts take `--project <name>` from the root, so the script path is the single-project one; a project is still a git top level and no script guesses it. (f) Every project gets `CLAUDE.md` → `AGENTS.md`. (g) Hosts that do not load a project’s `AGENTS.md` get a pointer rule per project; content is not copied. (h) Host limits are stated as observed on 2026-12-04, Codex as documented only. Rejected: one monorepo; all artifacts or a shared config in the root; auto-detecting projects on each run; a project argument on every skill; selecting scripts’ project by `cd`; a project used both standalone and through the workspace. Decision 40 adds a second variant, and decision 41 gives that variant a shared config.
35. **User settings stay out of the repo.** A git-ignored `harness.config.local.json` overrides a closed list of keys, merged in one script. Live agent files carry models, so they are ignored rather than committed. Team model defaults stay in `harness.config.json`: no migration.
36. **`.seh/` is committed, pinned per repo.** Install writes it; the repo carries it, so a fresh clone runs `/<prefix>setit` without `seh install`. Only per-user and per-clone files are ignored: `harness.config.local.json`, `harness.credentials.local.json`, the live agent files, and `.seh/local/` (this clone's state: update-check cache, `agents-version`). An update is a team change: `seh install`, `/<prefix>setit`, and one PR with the `.seh/` diff and the generated files, so every developer gets the same version. `.seh/PREFIX` is the team prefix; a different `--prefix` is a team change too. Live agents that do not match `.seh/VERSION` after a pull are caught by the guard (`.seh/local/agents-version`).
37. **Status changes and the close are scripted.** A run skipped the written rules, so the evidence for a step is checked by `set-status` and the file work after acceptance is one script (`close-task`). See **Task status and close**. The log is still written by the agents; the script cannot prove who wrote a row.
38. **A run cannot end silently.** The guard is armed by the host from the user's prompt, so it works when the agent skips its rule files; it trusts receipts, not status text; an early end needs a reason registered by a script. It never traps the user: a limit of 3 blocks without progress, and a failing hook lets the turn end. Plan: `docs/archive/run-gate/`.
39. **A correction after `implemented` is a change round, not a new status.** The Architect (or the Designer) writes the spec and then a change row; `set-status` reads it and allows `in progress` again, so `doit` / `runit` build only that change. The status never returns to `todo`, the log is only appended, and `done` stays final (a new task). Without a row, `doit` still refuses to re-implement. Plan: `docs/archive/change-round/`.
40. **A workspace may keep every seh file in its own repo.** It extends decision 34 for teams whose project repos must hold only code. (a) Stays: registry, one install, project selection, qualified keys, `--project`, worktrees, PRs, `/<prefix>shipit`, and everything without the `artifacts` key. (b) Changes, only with the key: the root is the seh repo, a git repo only when seh commits there; config, specs, logs, PRD, lessons, changelog and agents files are in `<artifacts.dir>/<name>/`; (c) those files are committed on the seh repo’s own `baseBranch` in the one seh checkout (another branch is `BLOCKED:`), per task and under a lock, with their own `commit` / `push` switches in `agents.artifactsGit`, rebasing in a temporary worktree and never forcing; the PR is only in the project repo. (d) `done` is written after the project’s git operations and `depends` also asks for the merged PR, because a `done` in the seh repo does not arrive with the merge. (e) seh only reads the project’s `AGENTS.md`, `CLAUDE.md` and `CHANGELOG.md` (except **Moving seh files**, decision 42). Rejected: branches and PRs in the seh repo; no commits; a single-project mode with the files in the root; a changelog in the project repo; `commit` / `push` shared with `agents.git`. Plan: `docs/archive/separate-artifacts/`. Decision 41 splits the config of this variant into a shared and a project file.
41. **A separate seh repo has one shared team config.** It extends decision 40. The root holds every seh file there, so a shared file is versioned with everything else when the root is a git repo; repeating the same values in every project’s config made them drift. (a) Four layers: shared, project, the user’s local, the user’s local for one project; only `artifacts` turns this on. (b) Each team key has its place; the tracker merges by `kind` and `null` removes it; role `rules` and `checklist` are added. (c) The files are the whole contract for other tools: no API. Rejected: no shared file; an optional shared or project file; a tracker replaced as a whole or set only per project; replacing role rules; `null` removing any key; per-project versions; a `projects.<name>` section in the root local file; a command for other tools. Plan: `docs/archive/shared-config/`.
42. **Moving seh files is its own skill.** Setup only offers `/<prefix>moveit`. A move removes files from a project, needs its own consents and must resume after an interruption; inside setup it would add one more scope to it. Plan: `docs/archive/mode-migration/`.
43. **A red check is fixed or proven, not an immediate stop.** A run stopped after minutes on a wrong assertion in a test file it had just written. An agent stops only after three different attempts; a failure that already exists on the base is proven by a script, does not end an `autonomous` or `critical` run, and blocks auto-merge, because a merge is hard to undo and a red suite hides new regressions. Rejected: proof supplied by the agent; an unchanged run gate; auto-merge with a failure on the base; a config key.
44. **A task names its own gates; there is no project-wide test command.** It replaces `agents.testCommand`. One static command does not know what the task is about: in a monorepo it ran for up to an hour, “affected” projects were still too slow, and the way out was `false`, which checks nothing. A design link, on the other hand, was a requirement nobody had to prove. Gates cover both, for any kind of project, and only a person can give one up. Rejected: a faster static command; full suites only at night (every mode is used live); comparing screenshots by default (slow and costly, and not needed when the source is read); no gate at all. Plan: `docs/archive/spec-gates/`.

## Deferred

These are **out of v1 on purpose**. The list is a scope boundary, not a backlog: do not treat it as leftover work or open tickets from it until a later version is explicitly in scope.

- Auto-install when a newer GitHub tag exists.
- User-facing Consultant skill (it would skip the Implementer).
- Changing `agents.contentLanguage` mid-task.
- Log helpers for the files tracker in `.seh/scripts/`.
- Jira Server/Data Center (Cloud REST v3 only).
- Local git without remote/`gh` as its own mode (connecting git still needs `origin`; `agents.git` switches operations off but adds no such mode).
- Running `.seh/scripts/` on Windows (`sh` hosts only in v1).
- Symlinking live agents to `.seh/agents/` instead of copying them.
- A workspace project that also has its own seh install, usable standalone and through the workspace.
- A monorepo as a workspace (projects as subtrees of one repo) beyond pack scoping.
- Shared or inherited config defaults across projects of a workspace without `artifacts`: its root is not a git repo, so a shared file there would have no history and would not reach the team.
- Nested workspaces.
- Separate artifacts repo: branches and PRs in the seh repo.
- Both workspace variants in one workspace.
- Returning a whole workspace to files in its projects at once (projects return one by one, standalone).
- Moving git history when seh files move between repos.
- Cloning project repos after a clone of the seh repo.
- Git submodules.
