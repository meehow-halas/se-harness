# SE Harness

**SE Harness** is a software engineering (SE) layer for an AI coding assistant. Supported hosts in this version are **Claude Code**, **Cursor Agent**, **OpenCode**, **Codex**, and **OMP** (oh-my-pi, `omp`). It ships **skills**, **agents**, **rule packs**, and a **small CLI** so a project can specify, implement (with a quality loop), and review work without each agent inventing its own process.

One path: request → spec → implementation with quality feedback → review against the spec and of what the implementation left open.

The same path covers **docs-as-code**: documentation kept in the repo and built by MkDocs or Docusaurus, alone or next to application code. Setup adds docs rule packs, and a documentation task is checked with the project’s own docs checks. Details: [Docs-as-code projects](docs/guide/setup.md#docs-as-code-projects).

It is not only for developers: a product owner or analyst, designer, tech writer or tester can work in a project that a developer has set up. Ask **`/_startit`** what your role can do. Details: [seh for your role](docs/guide/workflow.md#seh-for-your-role).

The CLI binary is **`seh`**. The npm package is **`se-harness`**. Contracts in full: [`docs/prd.md`](docs/prd.md).

## Requirements

- Node.js 18 or later
- Run commands in **this project’s directory**, with the assistant open on that project
- Do **not** `npm install -g`
- Do **not** install skills, templates, or a CLI into `~/.claude/`, `~/.cursor/`, `~/.config/opencode/`, `~/.codex/`, or any other machine-wide path
- Git helpers need `sh` (Windows is out of v1)
- Git is optional: an empty `agents.baseBranch` turns it off (see [Git and language](docs/guide/setup.md#git-and-language))

## Quick start

### 1. Install

From the project directory:

```bash
npx se-harness install
```

Or straight from GitHub (same result; `#<ref>` is an optional tag, branch, or commit):

```bash
npx github:meehow-halas/se-harness install
```

```bash
npx github:meehow-halas/se-harness#<ref> install
```

This writes `.seh/` and the `/_setit` skill. A custom skill prefix (`--prefix`) and more sources: [Install and setup](docs/guide/setup.md#install).

### 2. Setup

In the assistant, ask for setup (**`/_setit`**). It asks one question at a time (role models per host, content language, base git branch, optional project rule, Jira or Azure DevOps), then writes `harness.config.json`, a project PRD, live agents, work skills, and rule packs in every host tree, plus `AGENTS.md`. It does not commit. The CLI does not configure the project.

Your own settings, such as role models or which git operations run, can stay out of the repo in `harness.config.local.json`; live agent files are not committed, so each developer runs setup once. Details: [Local user settings](docs/guide/setup.md#local-user-settings).

Several projects, each its own git repo, can share one install in a parent directory: [Workspace](docs/guide/setup.md#workspace-several-projects).

Work skills stop and ask you to set up first (`/_setit`) until setup is done, and again after a package update. Details: [`/_setit`](docs/guide/setup.md#_setit).

### 3. Work

Say what you want in ordinary language. The assistant matches **intent** to a skill; slash names label the skill in the host, they are not a command line to assemble.

| Intent | Skill |
|--------|---------|
| Full path for one task (several keys: one session each) | `/_runit` |
| Many specced tasks to merged, in dependency order, unattended | `/_shipit` |
| Spec only | `/_planit` |
| UX/UI design only, before the spec | `/_designit` |
| Implementation only | `/_doit` (one task or a list) |
| One review | `/_checkit` (one task or a list) |
| Change parameters or tracker (Jira / Azure DevOps) | `/_setit` |
| Project PRD (create or update) | `/_scopeit` |
| Personae | `/_grillit` |
| Manual tests of a task (QA) | `/_testit` |
| What can I do here, by team role | `/_startit` |
| Move seh files between a project and a separate seh repo | `/_moveit` |

A bug is reproduced before it is fixed.

After you accept a clean review, the Reviewer commits, opens the PR and sets `done`. That ends the feature. You merge the PR on GitHub; nothing else is needed from SE Harness. The one exception is `/_shipit`: its sessions merge their own PRs.

```mermaid
flowchart LR
  planit["/_planit"] --> architect[Architect]
  planit -->|"ui: true"| designer[Designer]
  designit["/_designit"] --> designer
  designer -.->|design file| architect
  doit["/_doit"] --> implementer[Implementer]
  implementer --> consultant[Consultant]
  checkit["/_checkit"] --> reviewer[Reviewer]
  runit["/_runit"] --> architect
  runit --> implementer
  runit --> reviewer
  reviewer --> prDone["PR opened, status done"]
  prDone --> humanMerge[You merge on GitHub]
  testit["/_testit"] -.->|bug offer| runit
  shipit["/_shipit"] -->|one session per task| runit
  reviewer -->|"/_shipit only"| autoMerge[Reviewer merges the PR]
```

Corrections and review fixes can be kept as project lessons that agents load later: ask the assistant to remember them (**`/_learnthelesson`**).

Whole runs step by step, from a single `/_doit` to an overnight `/_shipit`: [Example runs](docs/guide/examples.md).

## Guide

- **[Example runs](docs/guide/examples.md).** What you can ask SE Harness to do and what happens then, simple runs first.
- **[Install and setup](docs/guide/setup.md).** Install sources and `--prefix`, everything `/_setit` asks and changes, local user settings, workspaces, package updates, uninstall, rule packs, git worktrees and language.
- **[Git worktrees](docs/guide/worktrees.md).** Where each task's worktree lives, when it is created and removed, when it stays, and manual cleanup.
- **[Skills, agents, and modes](docs/guide/workflow.md).** What each skill does, where each team role starts, the six agents (Architect, Designer, Critic, Implementer, Consultant, Reviewer), and the `interactive` / `critical` / `autonomous` modes.
- **[Project lessons](docs/guide/lessons.md).** How `/_learnthelesson` turns corrections and review fixes into rules, where they are stored, and how to turn it off.
- **[Trackers and statuses](docs/guide/trackers.md).** One active tracker: repo files (default), Jira, or Azure DevOps, with a switch per tracker write. Credentials, field mapping, and the `todo → in progress → implemented → in review → done` statuses.
- **[Brainstorm](docs/guide/brainstorm.md).** Optional personae that comment on a spec in isolation through `/_grillit`; the Architect decides.
- **[Hosts](docs/guide/hosts.md).** How Claude Code, Cursor, OpenCode, Codex, and OMP differ, and the role model map per host.

## Update and uninstall

After a package update, run install again from the same source, then ask for setup (`/_setit`):

```bash
npx se-harness@latest install
```

Uninstall (same source as install) removes `.seh/` and the `/_setit` skill, and leaves config and generated files:

```bash
npx se-harness uninstall
```

Pinning, forced regeneration, and what uninstall leaves behind: [Install and setup](docs/guide/setup.md#after-a-package-update).

## CLI

v1 CLI is only `seh install [--prefix P]` and `seh uninstall`. Everything else is a skill. Install and uninstall loop every host in the **package** `hosts.json` (uninstall still works after `.seh/` is gone).

No extra product agents. No Linear or GitHub Issues as a tracker (files, Jira, Azure DevOps only). No merging pull requests outside `/_shipit`.
