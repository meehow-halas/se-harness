# Workspace of several projects

Goal: seh installed once in a workspace directory that holds only seh and subdirectories, each a separate project. One assistant session opened in the workspace can specify, implement and review work in any of those projects.

Planning: complete

Source: conversation 2026-12-03 (after the docs-as-code plan; `docs/archive/docs-as-code/` goes first)

## Findings

| # | Area | Today | Impact |
|---|------|-------|--------|
| F1 | Project root | `project_root` = `git rev-parse --show-toplevel`, else `pwd` (`scripts/lib.sh:42`) | In the workspace root (no repo) git is disabled; in a subproject the config is not found |
| F2 | Config | One `harness.config.json` at the project root (`scripts/lib.sh:270`): `baseBranch`, `git`, tracker, statuses, `agents.docs`, `packsIgnored`, `reportChange` | Per-project values needed |
| F3 | Task files | `docs/features/`, `docs/prompt/`, `docs/feature-log/` at the project root (`docs/prd.md:164`) | Need a per-project location |
| F4 | Task numbering | Counter `seh-next-task` in the git common dir (`scripts/next-task:95`) | Per repo already; numbers may collide across projects |
| F5 | Worktrees | `<git-common-dir>/seh-worktrees/<basename>` (`scripts/lib.sh:57`) | Per repo already |
| F6 | Packs | Monorepo: pack scoped to the trees that use it (`docs/prd.md:700`) | Same mechanism can scope per subproject |
| F7 | Hosts | Skills, agents, rules, `AGENTS.md` written at the directory where the assistant is opened | Nested `AGENTS.md` / rules loading per host not verified |

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Host spike](01-host-spike.md) | mixed | planned | `git status`; user reviews `spike.md` (host × checks with evidence) |
| 02 | [PRD](02-prd.md) | agent | planned | PRD diff review; only `docs/prd.md` changed |
| 03 | [Scripts](03-scripts.md) | agent | planned | `node --test scripts/<changed>.test.js`; `npm test` |
| 04 | [Workspace setup](04-setup.md) | agent | planned | `npm test`; `setit-se` diff review |
| 05 | [Work skills and agents](05-skills-agents.md) | agent | planned | `npm test`; fresh-context review (single-project unchanged) |
| 06 | [Release, guide, manual test](06-release-manual-test.md) | mixed | planned | `npm test`; user confirms a two-repo workspace run and a single-project regression |

Order: after `docs/archive/docs-as-code/` is released. Stage 05 also waits for `docs/orchestration-contract/` (same skill files).

## Decisions

- Q1: subprojects are separate git repos (polyrepo); the workspace directory is not a git repo. Each subproject has its own `origin`, base branch, worktrees and PRs. (rejected: one monorepo; supporting both)
- Q2: each project's seh artifacts stay in its own repo, as today: `harness.config.json`, `docs/features/`, `docs/prompt/`, `docs/feature-log/`, PRD, `CHANGELOG.md`, lessons. The workspace root holds only `.seh/` and host files (skills, agents, rules). Scripts keep resolving the project as the git toplevel. (rejected: all artifacts in the workspace root; shared root config with per-project tasks)
- Q3: the workspace knows its projects from one file in the workspace root (working name `seh.workspace.json`: project name → subdirectory), written by `/<prefix>setit-se` run in the root after the user accepts the detected list. (rejected: auto-detection of first-level git repos; auto-detection with an ignore list)
- Q4: a work skill run in the workspace root picks the project from the request (project name or content) and `seh.workspace.json`; when ambiguous it asks one question (`autonomous`: `BLOCKED:`). An existing task is named `<project>/<basename>`. (rejected: an explicit project argument on every skill; the session's current directory)
- Q5: work spanning projects is split by the Architect into one task per project; `depends` accepts `<project>/<basename>` and the depends gate reads that task's status in its own project's store; `/<prefix>shipit` runs tasks of different repos in parallel, ordered by `depends`. (rejected: separate tasks with no cross-repo `depends`; cross-project work out of scope)
- Q6: `seh install` once in the workspace root; `/<prefix>setit-se` in the root detects the subrepos, the user accepts the list (→ `seh.workspace.json`), then it asks the per-project questions project by project, offering the previous project's answers as defaults, and writes each `harness.config.json` in its repo. Live agents, skills and rules are generated once in the root host dirs; packs and lessons are scoped to `<project>/**` (monorepo mechanism). (rejected: root setup only registers, each project set up by a separate run; shared defaults with per-project overrides)
- Q7: a subrepo works with seh only through the workspace; seh itself (`.seh/`, skills, agents) lives only in the root. A subrepo with its own seh install is not a workspace project: root setup leaves it out of the list and warns. (rejected: both modes side by side)
- Q8: minor version (next minor after docs-as-code, or join an untagged entry per `AGENTS.md` Versioning). Single-project installs behave as before. (rejected: major)
- Q9: six stages: host spike → PRD → scripts → setup → work skills and agents → release + manual test. The spike goes first because rule scoping and `AGENTS.md` handling in the PRD depend on what hosts load. (rejected: five stages without a spike; fewer, larger stages)

## Assumptions

- Hosts opened in the workspace root load root skills, agents and rules; a rule with `<project>/**` globs applies to that subrepo's files. Unverified until stage 01.
- Worktrees stay under each subrepo's git common dir (`scripts/lib.sh:57`), i.e. inside the workspace tree, so agents can reach them.
- `seh install` already works in a non-git directory (it writes `.gitignore` in cwd); stage 01 confirms.
- Task numbers are per project; `<project>/<basename>` keeps them unique in the workspace.

## Out of scope

- Monorepo workspaces (projects as subtrees of one repo) beyond today's pack scoping.
- A subrepo using its own seh install and the workspace at the same time (Q7).
- Shared config defaults inherited by projects (Q6 rejected option).
- Nested workspaces; projects deeper than the first level unless the user lists them.
- Machine-wide installs or config.
