# Changelog

All notable changes to `se-harness` (`seh`). Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions: [Semantic Versioning](https://semver.org/).

## [6.0.1] - 2027-01-02

### Fixed

- Reviewer: when `AGENTS.md` / `CLAUDE.md` give no bump rule, it searches the project's other documents for version rules, and its report always names the source or the places searched.
- Role rules: every role (Architect, Designer, Critic, Implementer, Consultant, Reviewer) reads its own `agents.roles.<role>.rules` through `.seh/scripts/config` at the start of each run and applies them; before, no role read them. Consultant and Critic may run that read only.

## [6.0.0] - 2027-01-01

### Removed

- File format: `agents.artifactsGit` (config) and `artifacts.commit` / `artifacts.push` (`seh.workspace.json`) are gone. Any value is ignored and is not in the composed config; `/<prefix>setit` removes them. Tools that read these files must drop them too.
- `.seh/scripts/commit-artifacts`: seh files are saved when they are written to disk. Committing and pushing the workspace root is the developer's matter, so the automatic commits of seh files stop.

### Changed

- `merge-pr` (`/<prefix>shipit`) merges only after the checks of the newest pushed commit ended with none red, and merges exactly that commit. While they run it answers `WAITING` and the Reviewer calls it again. Red, unfinished at the time limit or unreadable checks leave the PR open with `BLOCKED:`. Without CI a merge takes about a minute longer.
- Git of a workspace root: no script, skill or role changes it, asks about it or gives commands for it, and its state stops no step. Setup and `/<prefix>moveit` drop their root git steps and checks; `move-artifacts` no longer stops on an uncommitted or outdated root.
- A workspace with files in the projects also works when its root is a git repository.
- File format: a new task of Jira or Azure DevOps is named `<KEY>-<title slug>` (ADO: `AB-<id>-<slug>`), files and branch alike, instead of the key, and its local spec holds the key in `tracker:`. Older tasks keep their names.

### Added

- File format: team key `agents.checks.timeLimit`, seconds `merge-pr` waits for checks (default 1800; `0` merges without looking).
- `.seh/scripts/task-name <key>` prints the name of a tracker task. `set-status`, `gate`, `close-task`, `run-gate` and `jira` / `ado get` find such a task by its key; `start-task` is `BLOCKED:` for a key whose task has another name.
- `.seh/scripts/assemble` builds the proposed `AGENTS.md` and the pack rules and project pointers for `/<prefix>setit` and `/<prefix>moveit`; it reads no stdin and writes no live `AGENTS.md` or `CLAUDE.md`.

### Fixed

- Setup no longer hangs: agents never give Node its program on stdin (a named pipe keeps `node` waiting); they use a shipped script, a script file outside the repo, or `node -e`. Pack rule paths carry each project's directory, so they match files.
- A gate run or `set-status --pre-existing` called from inside another gate command is refused at once with `BLOCKED:` instead of waiting for the gate lock until the time limit.

## [5.1.0] - 2026-12-28

### Changed

- Separate seh repo, setup: the layout and git are separate questions. `/<prefix>setit` asks whether to run `git init` (no: `baseBranch: ""`, nothing about commits), then the base branch and `commit` / `push`, and writes only `artifacts.dir` to the registry. It moves the old `artifacts.commit` / `artifacts.push` to `agents.artifactsGit` after showing the diff, keeping their values, and takes the base branch from the root (`""` without a repo). Every later run names a missing repo while `commit` is on. A later change sets `baseBranch` for the team, `commit` / `push` for everyone or only you.
- `/<prefix>moveit` gives git steps for the root only when it is a git repo; `/<prefix>shipit` names a disabled git of the seh repo by `agents.artifactsGit` and gives the command to run again after a `BLOCKED:`.

### Added

- A workspace project may have no git repo: its `agents.baseBranch` switches git, as in a single project. Empty: the task runs as with git disabled. Set without a repo: only its git scripts are `BLOCKED:`. No script acts on a repo around the project, such as the seh repo. `rules-mirror` finds its rules without git, leaving `node_modules` and build directories out. `/<prefix>setit` adds such a directory only when you name it, also when a workspace holds no other kind; `/<prefix>moveit` returns such a project only when it is the last one and no repo is around it; else it is `BLOCKED:` until `git init` there.
- File format: a directory of `seh.workspace.json` `projects` may be in no repo, or only in the root's; the root itself is refused. `workspace.cjs projects` prints an empty git common dir for it.
- `seh install` names the subdirectories that are git repositories with their own `.seh/` and `harness.config.json`, so that their settings are not missed.
- `node .seh/scripts/workspace.cjs own-seh <root>` lists those directories.

### Fixed

- `/<prefix>setit` checks for such projects with that script before any other question, also when the directory already has a `harness.config.json`, instead of setting it up as a new project.
- File format: the git of a separate seh repo is `agents.artifactsGit` (`baseBranch`, `commit`, `push`) in the shared `harness.config.json`, with `commit` / `push` overridable in the root `harness.config.local.json`. It replaces `artifacts.commit` / `artifacts.push` of `seh.workspace.json`, which are now ignored. The root must be a git repo only when a commit is to be made; a missing repo stops only `commit-artifacts`. `commit-artifacts` is `BLOCKED:` without the key and on another branch than `baseBranch`, adds `agents.commitTrailer`, and takes `--user-request` with `--push`. `move-artifacts … --to project` leaves the key out of the project’s config files.

## [5.0.0] - 2026-12-28

### Added

- Specs name their own checks: the Architect writes at most three gates (`command`, `source`, `human`) and you approve them with the spec. A design link becomes a `source` gate that the Implementer reads before coding that view; the Designer writes no value the design holds. A design file keeps its source links.
- File format: a spec may have a `## Gates` section: `- G<n> command|source|human: <text>` lines, or `- none — <reason>`. A spec without it counts as one `command` gate `G1`. A project's standing gates are `agents.gates.always` (`kind`, `text`, `command`, `when`), with the ids `P1`, `P2`, …; `agents.gates.timeLimit` is in seconds (default 180).
- File format: `agents.testCommand` is removed (an old one is ignored until `/<prefix>setit` removes it) and `agents.gates.always` / `agents.gates.timeLimit` are new. With a separate seh repo the `always` lists of the shared and the project file are added, shared first; `timeLimit` overrides, also from the local files; a local `always` is `BLOCKED:`. A wrong shape of either key is `BLOCKED:` naming the key.
- File format: the task receipt holds `gates`, keyed by id: `kind`, `hash` of the gate, `state`, `time`, and by kind `command`, `tree` (state of the code), `exit`, `log`, `items`, `words`, `reason`; `proof` holds a failure on the base. It replaces `testExit` and `preExisting`.
- `.seh/scripts/gate list|run|read|accept|waive|unmet <task>`: shows, checks and records the gates. `run` runs the command once per state of the code, ends its process group at the time limit, and holds a lock so that one gate command runs at a time on a machine.
- File format: separate artifacts repo, `.seh/scripts/rules-mirror [--root <dir>]` writes `mirror-<project>-<path-slug><rulesExt>` into every `rulesDir` of the workspace root, one per rule file of a registered project: globs prefixed with the project directory, or the package that holds a nested rule directory (none: all of it), a body that points at the source, no copied text. It removes mirrors without a source, keeps those of a project whose directory is missing, lists them in the seh-managed `AGENTS.md` section and writes nothing in a project. `lessons-render` and `rules-section` keep those entries. `/<prefix>setit` runs it in a separate seh repo on every run, `/<prefix>moveit` deletes the mirrors with the last project, and the setup guide describes it. `commit-artifacts` accepts `mirror-*` rules and takes, with the root `AGENTS.md`, every change of them.
- `.seh/scripts/move-artifacts plan|copy|clean <project dir> <artifacts dir>`: finds, copies and removes the seh files of a project that moves to a separate seh repo. `plan` is read-only and lists the files, open and unknown tasks, unsure and remaining files, generated files, warnings and the next step. `copy` writes only the destination and a record under `.seh/local/move/`; `clean` removes nothing while a copy differs from its source, takes out recognised generated files and seh lines, leaves the user's files, and can be run again after it stopped (`--keep-prd`, `--with-old`, `--closed <task>`). A clone that pulled a move moves only its ignored credentials, and removes `.seh/local/` and the untracked agents that match the agent templates of the root's `.seh/`, also once the pulled `.gitignore` no longer lists them; other agent files stay and are listed. Credentials are never printed.
- `move-artifacts … <artifacts dir> <project dir> --to project` (`plan`, `copy`, `clean`, `finish`): moves a project back out of the seh repo. `copy` writes the team's two config files composed as the project's `harness.config.json`, the documents, the credentials and, only into a gap, `CHANGELOG.md`, and adds the local file names to the project's `.gitignore`; `finish` writes the user's `harness.config.local.json` once the project has left the registry. Uncommitted files of the project in the seh repo, an outdated seh repo, open tasks and conflicts are `BLOCKED:`. `plan` also lists `mentions:` of the artifacts path. A clone of a returned project gets only its ignored files.
- `/<prefix>moveit`: a skill that moves a project's seh files into a separate seh repo, or back into the project. It takes the direction from the state, asks one consent to move and one, on a single screen, before anything is removed, resumes after an interruption, and lets a clone of a finished move clean up. Run inside a project it prints the commands to use. It commits nothing. On a move back it merges `AGENTS.md`, takes the project out of the workspace (the last one with `seh.workspace.json`), keeps its line in the root `.gitignore` and runs `seh install` in the project. `/<prefix>setit` finishes a stopped move back before any question about that project, and on an empty `seh.generatedFrom` generates without a rename message and without repeating answered questions.
- `pr-state <task>... --delivered`: prints `delivered:` in any mode, takes several tasks with one PR list, is `BLOCKED:` on a missing or failing `gh` also with `pr` off, and adds `base_merged: yes|no` for a task merged into another branch than the base. Without the option the output is as before.
- Separate artifacts repo (scripts): with `artifacts` in `seh.workspace.json` the workspace root may be a git repo, and task files, status, changelog, designs, lessons, tracker credentials and `next-task` numbers are read and written in `<artifacts.dir>/<project>/` (for the config files see **Shared team config**). Project repos get no seh file or link: `start-task` copies nothing, `commit-task` refuses a path outside the project repo and adds no `CHANGELOG.md`, and `dep-state` passes a `done` task only once its PR into the base is merged (unless git or the `pr` operation is off). A wrong `artifacts` entry is `BLOCKED:` with its field name. `workspace.cjs projects` prints the artifacts dir as a fourth column.
- `.seh/scripts/commit-artifacts --project <name> [<task>] [--message <text>] -- <path> ...`: commits only the listed seh files of one project on `agents.artifactsGit.baseBranch` of the separate seh repo and pushes it. Calls run one at a time; when the remote is ahead, local commits are rebased in a temporary worktree and other sessions' uncommitted files stay. A rebase conflict, a collision with an uncommitted file (one deleted without a commit included), a path outside the project's artifacts dir, an ignored file and credentials (by file name, such as `.env`, `.npmrc`, `credentials.json`, `*.pem`) are `BLOCKED:`. Never forces. A repeated call pushes commits left by a failed push.
- Separate artifacts repo (setup): `/<prefix>setit` offers a separate seh repo when the root has git repos in subdirectories and is itself a git repo, or, after a yes to `git init`, is not one yet. It writes the registry with `artifacts`, one line per project in the root `.gitignore` and `.ignore`, and each project's config files and `AGENTS.md` in its artifacts dir, and nothing in a project repo. Every host gets a pointer rule per project. A project the seh repo already tracks, or one missing after a fresh clone, is `BLOCKED:`; a project with a `harness.config.json` is offered `/<prefix>moveit`, other seh files are listed with their new place. A later run changes the git of the seh repo and adds or removes projects with their ignore lines. Git submodules of the root are not offered as projects.
- Separate artifacts repo (work skills and agents): agents get `Artifacts dir:` and stop with `BLOCKED:` without it; seh files are read and written there, never in a task worktree, and saved with `commit-artifacts` (skills after their write, the Implementer after `implemented`, the Reviewer after ❌ or `done`). The Reviewer commits only code and version files to the project, writes PR texts without seh or review details, and sets `done` after the last project git operation. `depends` uses `dep-state`, also within a project. `/<prefix>shipit` saves its run report and names a disabled `commit` / `push` of the seh repo.
- Shared team config (separate seh repo, scripts): the root `harness.config.json` holds the values of the whole team and `<artifacts.dir>/<project>/harness.config.project.json` only the project's own; `harness.config.local.json` and `harness.config.project.local.json` are the user's. Every script reads the four composed, `config where` names the file that holds a value, and `commit-artifacts` accepts the shared file. A key in the wrong file, a missing shared or project file, an old full `harness.config.json` in an artifacts dir or a file in the wrong place is `BLOCKED:`; the root is never a project. A project-scoped script run in a project's artifacts dir selects that project. Local config files are never committed.
- Shared team config (separate seh repo, setup): `/<prefix>setit` asks the shared values once and writes them to the root `harness.config.json`, asks each project its own values and one question for its exceptions, and asks the tracker after generation (one for the team; each other project uses the same, another or none). `seh.generatedFrom` goes to the shared file after a successful generation. A later change asks: all projects, this project, only me, or only me in this project. An old full config in an artifacts dir suggests the answers and, after one yes, is replaced by the new files. The root `.gitignore` also gets `harness.config.project.local.json`.
- Shared team config (separate seh repo, work skills): the guard compares the version once, in the shared file, and a missing project file stops only that project. A later write asks for one of the places; `/<prefix>grillit` and `/<prefix>learnthelesson` name the file they write and save a changed shared file once. A tracker mapping added during work goes to the project file.
- Separate artifacts repo: the `BLOCKED:` for a missing `agents.baseBranch` names `harness.config.project.json`, the file the key belongs to.
- File format: with `artifacts`, a project's config is `harness.config.project.json` (formerly a full `harness.config.json` in its artifacts dir, now not read) over the shared root `harness.config.json`, then `harness.config.local.json`, then `harness.config.project.local.json`. Keys, places and merging: `references/harness.config.md`, **Shared config**.
- Change round: a correction to a task in `implemented` or `in review` goes through `/<prefix>planit` (spec plus a `spec change:` log row) or `/<prefix>designit` (`ux change:`), and `/<prefix>doit` / `/<prefix>runit` then build only that change.
- `set-status <task> implemented|done --pre-existing "<failing test>"` (repeatable): for a `red` command gate, the script runs the gate's command on a clean base in a temporary worktree and passes only if the base is red too and a named test of that gate is in both outputs; it keeps both outputs and records the failure in the receipt until a green run of the gate. `merge-pr` refuses such a task.
- `run-gate stop --blocked` takes `--kind tests|other`, `--attempt <text>` and `--base-output <file>`.

### Changed

- Implementer: checks that every gate can be checked before coding, runs only the narrowest check of what it changed, and runs each command gate once at the end. Reviewer: judges the gate results, runs only stale gates, and lists `human` gates in the acceptance question. An `unmet` gate is named in the PR, which is never auto-merged.
- `/<prefix>doit`, `/<prefix>runit`, `/<prefix>shipit` and `/<prefix>checkit` report each gate with its state. The orchestration contract has the shared gate rules (R13).
- `set-status implemented|done` checks the gates of the task instead of running a test command, and prints `gates:` instead of `tests:`. `done` accepts an `unmet` gate only when git and the `worktree`, `commit`, `push` and `pr` operations are on. `merge-pr` refuses a task with an `unmet` gate.
- A red test, lint or typecheck no longer stops a run at once. Code or tests of the task, and regressions, are fixed; a stop comes after three different attempts. A failure that is already on the base is not repaired: `interactive` asks whether to go on, `critical` and `autonomous` go on, the Reviewer compares the failing tests, and the task ends with an open PR that names the failure, also under `/<prefix>shipit` (its dependents are not started).
- `run-gate stop --blocked` requires `--kind`; a `tests` stop needs three different attempts or the output of the base.
- `/<prefix>setit` offers `/<prefix>moveit` for a project that has a `harness.config.json`, also one with its own `.seh/`, with one start screen for `git init`, `commit` / `push` and the move; writes the ignore lines before the registry, also for a project left out of the move; switches a workspace with files in the projects to a separate seh repo (formerly refused); finishes a started move first; and, when the old configs answer everything, asks one table question instead of the interview.
- The setup skill `setit-se` is now `setit`: the command `/<prefix>setit-se` is `/<prefix>setit`, with no alias. `seh install` removes the old skill and command file and says so; `seh uninstall` removes both names, and setup drops the old OMP aliases. After the update, run `/<prefix>setit`.
- `set-status "in progress"` also accepts `implemented` and `in review` when the log has an open change. `implemented` and `done` need evidence later than the newest change row.
- `/<prefix>planit` takes a correction to an existing task and passes its worktree to the Architect; a finished task is offered as a new one.
- The three Reviewer rounds are counted from the last `spec change:` or `ux change:` row.
- The run gate names the Implementer, not the Reviewer, as the next stage for a task with an open change in its log file (a log kept on a tracker is not read).
- `jira`, `ado` and `set-status` start about two thirds fewer processes per call, and other scripts start fewer too: the search for the workspace root no longer runs `dirname` for every parent directory.

### Removed

- `set-status` no longer reads or runs `agents.testCommand`.
- Agents no longer run a project's test suite, typecheck or lint as a matter of course, and do not start the app or take screenshots to check a design unless the spec asks. The Reviewer runs no tests of its own.
- The run gate guide no longer has a test command section.

### Fixed

- Gates: a change in `docs/tests/`, `docs/brainstorm/`, `docs/run-reports/` or `docs/lessons/` no longer makes a command gate `stale`.
- `move-artifacts` and `/<prefix>moveit`: a `lesson-*` rule file that no lesson in `docs/lessons/` renders is listed as unsure and stays. It was removed as a generated file, with no copy anywhere.
- An unreadable `seh.workspace.json` in a git repository is `BLOCKED:` for `config` and the scripts that read it; before, the repository was silently treated as a single project.
- Separate artifacts repo: a merged `pr-state` answer prints `delivered: yes|no`, so a Reviewer run after a hand merge marks a task `done` only when the pull request holds all of its work. A task left closed but not `done` can be reviewed or changed again, and `/<prefix>shipit` does not count it as finished.
- `dep-state` in a workspace finds a task that `close-task` moved to `docs/archive/features/`, also on the fetched base branch; before, such a dependency was `BLOCKED: no spec`.
- A later `/<prefix>setit` in a workspace refreshes live agents that are out of date after a pull, and completes a setup that stopped before the `AGENTS.md` files.

## [3.6.0] - 2026-12-21

### Added

- On OMP, `/<role> <task>` (`/architect`, `/designer`, `/critic`, `/implementer`, `/consultant`, `/reviewer`) launches that agent as a subagent with your text. `/<prefix>setit-se` writes `.omp/commands/<role>.md` and leaves a file of that name it did not write. OMP splits command arguments before substituting them: quotes around a word or a quoted phrase are dropped and repeated spaces become one.
- `agentCommands` field in `.seh/references/hosts.json` and the `agent-command` command of `.seh/references/omp-adapters.cjs`.

## [3.5.0] - 2026-12-17

### Added

- `.seh/scripts/set-status <task> "in progress"|implemented|"in review"|done`: the only way to move a task after `todo`, for file, Jira and ADO status. It refuses an illegal transition, missing log evidence (`phases:`, a Consultant verdict per phase, the Implementer's `implemented` entry, the Reviewer's `review: accepted` line), red tests, and `done` on a task that is not closed, and writes a receipt in `.seh/local/receipts/`.
- `.seh/scripts/close-task <task> --text <line>`: change record, archive of spec, prompt, log and design files in one call, safe to run again.
- Config key `agents.testCommand` (team only, `false` for a project without tests). `/<prefix>setit-se` asks for it. Until it is set, `set-status` refuses `implemented` and `done`.
- `set-status` refuses `implemented` when a project version changed during the task (common version files, per app in a monorepo).

### Changed

- During a seh task only the Reviewer changes the project version, picks the level itself (minor and major included) and asks nobody; it follows the project's own bump rules instead of the seh directory list. Specs and prompts hold no bump, level or target version; a planned bump in an older spec is ignored (`references/AGENTS.md`, Architect, Designer, Implementer, Reviewer).
- New order after acceptance: review entry, `close-task`, version bump, `set-status done`, git operations. The session that runs the pipeline launches the Reviewer with the launch lines only and does not close the task for it (`references/orchestration.md` R11, `runit`, `checkit`).

### Fixed

- `record-change` adds no second entry for a task that already has one; `archive-design` run again makes no second copy.
- `ado get` returns log comments oldest first.

## [3.4.0] - 2026-12-16

### Changed

- The version bump moves from the Implementer to the Reviewer. The Reviewer bumps `package.json` and adds the `CHANGELOG.md` line after an accepted, verified task (`agents/reviewer.md`, *After acceptance* item 3c): a patch without asking, a minor or major after the user approves the level. The Implementer does not bump the version or edit `package.json`, and does not ask about the level (`agents/implementer.md`).
- The Implementer finishes every open item it can do itself before `implemented` (a Consultant pass on a fix, a check on a copy) instead of asking the user whether to do it. A run ends with a question only for a user decision (`Q<n>`) or with `BLOCKED:`. It does not restore a baseline with `git checkout` or `git restore` on uncommitted work (`agents/implementer.md`, Close-out and *No stop between phases*).

## [3.3.0] - 2026-12-13

### Added

- `/<prefix>designit` recognises a UI change to an unfinished task (named by the user, or the one the conversation planned, built or reviewed) and has the Designer write it into that task's spec, in the task worktree when there is one, instead of a separate design file. Log row `ux change:`; a review started before it no longer counts and the Reviewer round limit counts from it. A finished task gets a design file and a follow-up task; an unclear case is one question (autonomous: a design file). Rebuilding a spec from its design file keeps the later UX changes.
- The Implementer logs its phase plan as a checkpoint `phases: 1 <name>; 2 <name>; …` (action `phase plan`) right after planning, before the first phase; a change of plan is a new entry with the reason. Each Consultant verdict names the fate of every id (`C2: continue (pass 1) — C2.1 fixed, C2.2 applied, C2.3 skipped`, or `— no findings`); `must-fix` and `should-fix` share one continuous numbering per phase, and the launch of pass 2 and of a fix round gives the highest id used. The Reviewer's close-out check gives ❌ for no `phases:` entry, a phase of the newest plan with no verdict, an id with no fate or a gap in the numbering, and a skipped `should-fix` without a reason and evidence from the closed list or with false evidence (a spec line that does not say it, or a file in the task's changes). It still does not judge the content of a `should-fix`; a skipped last id of a phase leaves no trace in the log. `/<prefix>shipit` counts `Implementer phases` and `C items` from the new format.
- Design files are archived with their tasks: the Architect records the tasks in the file's `tasks` line, and after acceptance the Reviewer runs the new `scripts/archive-design`, which moves the file to `docs/archive/designs/` when no other unfinished task uses it.

### Changed

- The per-phase file-scope reason for skipping a `should-fix` is replaced by "a file this task does not change" (a note on a file changed in another phase of the task is fixed); "contradicts the spec" and "reopens an Architect decision" need a spec quote or `path:line`.
- `/<prefix>planit` **Launch Critic**: the Critic and the one Designer revision run without asking the user first in every mode (wording; the step already said "every mode").

### Fixed

- With `agents.git.worktree` off and no seh worktree for the task, a requested `commit-task`, `push-task` or `open-pr` uses the checked-out branch whatever its name (was `BLOCKED: checkout is <x>, not task branch <task>`); `open-pr --target` never takes the base or the target as head. On the base branch `commit-task` still creates the task branch, and a detached HEAD is still `BLOCKED:`.

## [3.2.1] - 2026-12-13

### Changed

- `/<prefix>planit` **Launch Critic**: the Critic and the one Designer revision run without asking the user first in every mode (wording; the step already said "every mode").

## [3.2.0] - 2026-12-08

### Added

- Implementer **Close-out**, mandatory before `implemented` in every mode and after every Reviewer fix round: every requirement and AC is `met` with evidence produced after the last change, or an open item in a closed list of categories (`decision Q<n>`, `environment` with the attempt and the verification lesson read, `deferred` citing the spec or PRD **Deferred**, `pre-existing` with the same check run on the base). Claims of impossibility or absence ("cannot run", "not installed", "no tsconfig") need the verification lessons, the project's scripts, `command -v` and one attempt first; "fixed" needs evidence after the change. Open items are logged as `open: <item> — <category>: <evidence>`; handed-off work (the change record) is reported apart.
- Reviewer **Close-out check** (the Reviewer is the challenger): ❌ for an open item without an allowed category or without the full evidence that category requires (for `environment`: the attempt and the verification lesson read or that none exists; after a cheap read-only probe of the claim), a requirement or AC neither met nor open in an allowed category, a phase without a Consultant verdict item `C<phase>: <verdict> (pass <p>) — <fate of each id>` in the log, or a `should-fix` skipped without an allowed reason and its evidence. The Reviewer runs the project's test and typecheck scripts in every round.
- Verification lessons: `/<prefix>learnthelesson` stores a verification recipe (how to run the app, live CLIs, check scripts) in group `general` (topic such as `verification`, commands under **In this project**), and offers it when a run verified in a way no lesson describes. The Implementer reads them before claiming something cannot be verified and offers `/<prefix>learnthelesson` for a new method (with `agents.lessons.enabled: false` it only logs it).
- `/<prefix>doit` and `/<prefix>runit` reports list the Implementer's open items with category and evidence and a "handed off" list; `/<prefix>checkit` and the `/<prefix>runit` Reviewer stage list each close-out ❌ with its evidence.

### Changed

- Consultant `should-fix` is applied by default. A skip needs one reason from a closed list (contradicts the spec; concerns a file the task does not change; reopens an Architect decision), each with its evidence, logged as `C<id>: skipped — <reason>: <evidence>`; "cosmetic", "cheap", "acceptable for v1" or "later" are not reasons.
- Consultant: a wrong result on valid input is `must-fix`; no "acceptable for v1" unless the spec or PRD **Deferred** says so. It may read the project's scripts, the spec and the PRD **Deferred** list to cite them.
- Implementer: a Consultant pass for every phase, also a small or docs-only one, logged per phase. No stop between phases: only `BLOCKED:` or `Q<n>` ends the run early; the same rule is stated in `/<prefix>doit` and `/<prefix>runit`, which run the Implementer inline.
- `/<prefix>learnthelesson` Storage table: `general` lessons are always loaded, in a workspace only for that project's files (wording; matches the existing workspace rendering).

## [3.1.0] - 2026-12-07

### Added

- `critic` agent (`agents/critic.md`, model `sonnet`, read-only): fresh-eyes critique of a UX design file or a spec's UX section, positive and negative findings, `VERDICT: ready | revise`, with no Designer context.
- Designer critique round: after a draft, `/<prefix>designit` and `/<prefix>planit` (specs with `ui: true`) run the Critic once, in every mode; the Designer revises once on a `revise` verdict (`Critique:` in the launch), and a design file stays `draft` until the critique round ends: the Designer writes `draft` in every mode, `/<prefix>designit` sets `ready` on `VERDICT: ready` (critical / autonomous), and an open `must` keeps it `draft`. Rejected `must` items need a reason. In `interactive` the Critic's report is shown with the draft.
- `agents.roles.critic` in `harness.config.json`; `critic` in every host's `modelSuggest` in `hosts.json`. `/<prefix>setit-se` asks for six roles and prefills `critic` for configs from before 3.1.0, generates `critic` on every host (Codex TOML and OMP included), and makes it read-only like the Consultant (Cursor `readonly`, OpenCode `permissions`, Codex `--read-only`). `agents.roles.critic.model` may be set in `harness.config.local.json`.

## [3.0.1] - 2026-12-07

### Changed

- Version bump to 3.0.1; no behaviour change.

## [3.0.0] - 2026-12-06

### Added

- `/<prefix>designit` is available in any project and is offered in any conversation that turns to UI: a screen or flow to design, a review of a screen, a UX question, a change to a flow or its states, layout or visual questions. Trigger widened from "design from scratch" only.
- `references/AGENTS.md`: routing rule. A UI question in any conversation offers `/<prefix>designit` (not started).
- Reviewer archives a task's files on acceptance: `docs/features/<task>.feature.md`, `docs/prompt/<task>.prompt.md` and `docs/feature-log/<task>.log.md` move to `docs/archive/features/`, `docs/archive/prompt/` and `docs/archive/feature-log/` before the commit (plain move; also without git).
- `scripts/session-spawn`: sehd session control for seh-desktop (`detect`, `start`, `list`, `get`). Multi-key fan-out (`/<prefix>planit`, `/<prefix>doit`, `/<prefix>checkit`, `/<prefix>runit`, `/<prefix>shipit`) starts child sessions through `sehd` when seh-desktop orchestration is on (`SEHD_SOCKET` set); a refusal on the first start prints the commands for the user instead.

### Changed

- `seh install` no longer ignores `.seh/`: it is committed per repo (pinned version, a fresh clone runs `/<prefix>setit-se` without `seh install`). Only `.seh/local/` (per-clone state) is ignored. Install removes a `.seh/` line from `.gitignore` in the forms `.seh`, `.seh/`, `/.seh`, `/.seh/` and prints that `.seh/` belongs in the commit; other lines stay as they are, and a user rule that still ignores `.seh/` files triggers a warning.
- Work skills stop with `BLOCKED: live agents are out of date` when `.seh/local/agents-version` is missing or differs from `.seh/VERSION` (a pull brought a new `.seh/`). `/<prefix>setit-se` then regenerates only the local agents and writes the marker; no committed file changes.
- The update-check cache moves to `.seh/local/update-check.json`; install removes the old `.seh/update-check.json`. The update notice says an update is a team change: `seh install`, `/<prefix>setit-se`, one PR with the `.seh/` diff and the generated files.
- Designer gate in `/<prefix>planit`, `/<prefix>runit`, `/<prefix>doit`, `/<prefix>checkit`: the Designer runs only when the spec frontmatter has `ui: true` (and has no **UX/UI decisions** section yet).
- Fan-out skills try sehd first when `SEHD_SOCKET` is set, whatever `sessionSpawn` in `hosts.json` says; without `SEHD_SOCKET` nothing changes. The sehd wake (`[sehd] <child> (<id>) is idle`) continues the next wave; a child in `needs_input` gives no wake.

### Removed

- `agents.designer.enabled` config key: no longer read, written, or documented. An old config that still has it is ignored, not migrated.
- `/<prefix>setit-se` Designer switch question. The Designer role model question stays.
- `BLOCKED: the Designer is disabled — enable it in /<prefix>setit-se` line in `/<prefix>designit` and `agents/designer.md`.

## [2.11.0] - 2026-12-05

### Added

- `/<prefix>setit-se` asks first which harnesses are used (`agents.harnesses`, one multiselect; default: rows whose `skillsDir`/`agentsDir`/`hooksFile` exists, plus `claude-code`). Model questions only for selected rows; unselected rows get `modelSuggest` with no question. Later runs change the selection only on request.

### Changed

- Log writes (tracker and log file): only the `start` row, `target:`, user `Q<n>:` and `repro:` rows are written immediately, one write each; all other rows go into one consolidated entry at the end of the agent's run. A note, and each item of the consolidated entry, is at most 3 short lines with no headings or tables; review reports, proposed spec / UX section blocks and quoted original text are exempt.
- Skill descriptions (`/<prefix>checkit`, `designit`, `doit`, `grillit`, `planit`, `learnthelesson`, `scopeit`, `runit`, `testit`, `shipit`, `startit`, `setit-se`) name the user's intent and say the skill applies even without its name. Wording is English only and language-neutral; the `/<prefix>` command still triggers the skill.

## [2.10.0] - 2026-12-05

### Added

- Work skill `/<prefix>testit` for QA: manual test scenarios for one task from its spec into `docs/tests/<KEY>.test.md` (template `references/test.test.md`), recording of `pass` / `fail` / `blocked`, updates after a spec change without losing results, and an offer of `/<prefix>runit` for a failed scenario. No git, no tracker write, no status change, no config key.
- Work skill `/<prefix>startit`: guide by team role (product owner / analyst, designer, tech writer, QA, developer) with ready commands and one offered next step. Writes nothing, starts nothing, no config key.

### Changed

- `/<prefix>scopeit`, `/<prefix>planit`, `/<prefix>designit`, `/<prefix>grillit`, `/<prefix>testit` and `/<prefix>startit` talk to the user without developer jargon; a needed technical term is explained (new rule X5 in `references/orchestration.md`). `OK` / `UNCHANGED` / `BLOCKED:` lines are unchanged.
- Docs rule packs (`docs`, `mkdocs`, `docusaurus`) do not apply to seh's test files in `tests/` of the docs directory.

## [2.9.0] - 2026-12-04

### Added

- Local user settings: a git-ignored `harness.config.local.json` overrides `agents.git`, `agents.roles.<role>.model`, `agents.lessons.enabled`, `agents.brainstorm.consult`, `agents.brainstorm.model`, `agents.commitTrailer` and `agents.tracker.user`; any other key in it is `BLOCKED:`. In a workspace the only local file is the root one, for every project; a project file there is `BLOCKED:`. Task worktrees use the launch checkout’s file.
- `.seh/scripts/config` prints the merged config, one value (`get <key>`) or the file that supplies it (`where <key>`). Skills, agents and scripts read these settings through it.
- On a later run `/<prefix>setit-se` asks for each such key whether to write it to the project or locally (local recommended for models and `agents.git`); the first run creates no local file.
- Workspace mode: one install in a directory that is not a git repo and holds several projects, each its own git repo. `/<prefix>setit-se` run there detects them, writes the registry `seh.workspace.json` after you accept the list, asks the per-project questions project by project (previous answers offered), writes each project’s `harness.config.json`, and generates agents, skills, rule packs (scoped per project) and lessons once in the root.
- Work skills select the project from the request; tasks are named `<project>/<basename>`; the Architect splits a cross-project request into one task per project; `depends` accepts `<project>/<basename>`; `/<prefix>shipit` and session fan-out run across repos.
- `.seh/scripts/dep-state` (the `depends` gate for a task of another project) and `.seh/references/` templates for the registry, the root and project `AGENTS.md` sections and the project pointer rule.
- `hosts.json` field `projectPointer` (Cursor, Codex, OMP): those hosts get a root rule per project that points to its `AGENTS.md`.
- Bug tasks (`type: bug`) are reproduced before they are fixed: a failing test first when the project has tests, otherwise substitute evidence. The Implementer logs `repro:` entries with the root cause (`path:line`) and the passing result after the fix.
- When a defect cannot be reproduced: `interactive` asks for data or consent to a hypothesis-based fix, `critical` asks once and stops, `autonomous` fixes only when the cause can be shown from the code and is `BLOCKED:` otherwise.

### Changed

- `seh install` adds `harness.config.local.json` and the five live agent files of every host to the project `.gitignore`: agent files carry the user’s models and are generated by each developer. `/<prefix>setit-se` offers to remove already tracked ones from the index (`git rm --cached`).
- In a workspace root, project scripts take `--project <name>` (and `--worktree <abs>`) and are `BLOCKED:` without a project; `fanout-plan` takes qualified keys and can answer `sequential:` / `ready_parent:`; `lessons-render` renders every project from the root. Without `seh.workspace.json` nothing changes.
- Architect writes steps to reproduce, expected and actual behaviour and environment under Requirements of a bug spec.
- Reviewer returns ❌ for a bug without convincing reproduction evidence and runs the reproducing test on the task branch. A bug implemented before this version and reviewed after it gets one fix round.
- Consultant does not report the expected failure of a reproducing test as `must-fix`.

## [2.8.0] - 2026-12-03

### Added

- Docs-as-code projects (Markdown in git, built by MkDocs or Docusaurus) are a supported project kind. New rule packs `docs`, `mkdocs`, `docusaurus`.
- `/<prefix>setit-se` detects MkDocs and Docusaurus, scopes the docs packs to the detected docs directories (never `**/*.md`) and states the docs check commands it found. When seh’s own files sit in a docs directory, it shows the generator config change that excludes them from the site and applies it only after a yes. No new config key.

### Changed

- Implementer, Consultant, Architect and Reviewer handle docs tasks (a task that changes only documentation pages): docs phases, docs checks (build, prose lint, link check), docs `must-fix` findings, audience / document type / source of truth in the spec, `type` `feature` or `bug`, and `ui: false` for content and navigation changes.
- Any project, with code too: when it has no check command at all, the Implementer logs `no project checks` and continues.

## [2.7.1] - 2026-12-03

### Added

- `references/orchestration.md`: one contract for the session that runs a work skill (reply and conversation language, mode, launch payload, live agent files, stops on `BLOCKED:` / `Q<n>`, state read from the store after an agent, explicit user request, guard, fan-out child line). Installed as `.seh/references/orchestration.md`. No config key.

### Changed

- Work skills `runit`, `doit`, `checkit`, `shipit`, `planit`, `designit`, `grillit` read the contract instead of repeating its rules. Behaviour changes:
  - `runit`, `doit`, `checkit`, `planit`, `designit`: a user who asks, in words, for `critical` decisions gets `critical` (before: `interactive`).
  - `grillit`: "don't ask me" and similar give the Architect `autonomous`; the Architect launch carries `Conversation language:`; persona launches carry it always (was "when known").
  - `grillit`: reply in the language of the user's latest message (it had no such rule).
  - `grillit`: the Architect's `BLOCKED:` or `Q<n>` stops the round; a missing live Architect file stops with `BLOCKED: live agents are missing`.
  - `runit`: the Architect and Reviewer launches carry the user's `User approval:` and `User acceptance:` words verbatim when given.
  - `runit`, `checkit`, `designit`: the status or result is read from its store after the agent finishes, not taken from the agent's report alone.
- The guard text moved from each work skill to the contract (R8). Messages unchanged.
- `scopeit` and `learnthelesson`: the reply-language rule points to the contract. No other change.
- `docs/prd.md`: names the contract; states the Implementer runs inline and the other agents as subagents. Docs only.

### Fixed

- `doit`: an Implementer `Q<n>` stops that task; before, the session had no stop rule for it.
- `runit`: an Architect launch for an existing spec no longer drops the user's approval words.

## [2.7.0] - 2026-11-30

### Added

- Spec and prompt arrive natively formatted on Jira (ADF) and Azure DevOps (HTML): `jira` / `ado` convert markdown on `set` and back on `get`. Content stored earlier as raw markdown reads back unchanged. Azure DevOps `history` is still sent as plain text. No config key.
- `jira` / `ado` `comment` and `set <key> log` stop with `BLOCKED:`, before any request, on a body with a markdown table.
- OMP (oh-my-pi, `omp`) is a supported host: a fifth `references/hosts.json` row. Skills go to `.omp/skills` and the host command to `.omp/commands`. Agents are `omp-md` files in `.omp/agents` (OMP tool names; no read-only field). Rules are `.mdc` in `.omp/rules`. The update check is the extension `.omp/extensions/seh-check-update.js` (no trust prompt). `/<prefix>setit-se` merges `skills.ignoredSkills` in `.omp/settings.json` so OMP's aliases of seh skills from `.claude/skills` and `.agents/skills` are hidden; uninstall leaves those entries.
- Script helper `references/omp-adapters.cjs` (`agent`, `settings`) used by `/<prefix>setit-se`.

### Changed

- `skillHide: "frontmatter"` on the Cursor and OpenCode rows; setup reads the field instead of the host id (same output for both).
- Setup and runtime text (`/<prefix>setit-se`, `/<prefix>grillit` host resolution, `/<prefix>shipit` manual sessions, the guide and the README) name OMP where they list hosts.
- A tracker log row is one plain-text write, laid out `<agent> · <entry kind>` with the note below and no date; a log file moved on binding goes row by row.
- `get` returns formatting made in the tracker editor as markdown (lists, bold, tables and so on) instead of bare text.

### Fixed

- `jira set <key> log` with the log mapped to `description` appends instead of overwriting; appending to a Jira field keeps the structure already stored there.

## [2.6.0] - 2026-11-30

### Added

- Several `gh` accounts on one machine: with an SSH remote on `github.com` (host aliases from `~/.ssh/config` included), `open-pr`, `open-target-pr`, `merge-pr`, `pr-state` and the old-PR check of `start-task` / `commit-task` run `gh` as the account that owns the remote's SSH key, whichever account is active. `GH_TOKEN` or `GITHUB_TOKEN`, when set, wins. No config key.

### Changed

- When the key's owner is known and `gh` has no token for it, the PR scripts stop with `BLOCKED:` instead of acting as the active account (`pr-state` with `pr` off: `state: none`).

## [2.5.0] - 2026-11-30

### Added

- Target branch: on request, `runit`, `doit` and `shipit` work against one dedicated branch instead of `agents.baseBranch` (a given name, or a generated `feature/<slug>`). Task branches start from it, task PRs go into it and `shipit` merges them there; `checkit` reviews against the logged one. seh never merges it into the base. No config key.
- Script `start-target <branch>`: creates the target from the base or reuses it, and pushes it when `push` is on; `--check` prints `exists:` and `commit:` without writing a branch.
- Script `open-target-pr <branch>`: opens a PR from the target into `agents.baseBranch`, used by `shipit` when asked at launch.
- `--target <branch>` on `start-task`, `update-from-base`, `open-pr`, `merge-pr`, `return-to-base` and `pr-state`; `update-from-base --target` merges the target as `origin` has it.
- Task log row `target: <branch>` and launch line `Target branch: <branch>`.
- New stops: a launch target that differs from the logged one, a launch target for work started without one, a task PR into another branch.

### Changed

- `pr-state` finds a task PR into any base and prints `base:`; with `--target` it also prints `in_target:` for a PR merged elsewhere. Without a target, only a PR merged into `agents.baseBranch` counts as finished; a PR into another branch stops the task.
- With a target, the `depends` gate is decided by `pr-state` (merged into the target) instead of the task status.
- The `shipit` child prompt has a sixth line `Target branch: <branch>` when a target is used; `doit` and `runit` fan-out prompts carry the same line. The run report header names the target, its commits and the final PR.

## [2.4.1] - 2026-11-30

### Fixed

- `shipit` takes the mode from intent as `runit` does: `critical` is recognised and passed to every child instead of falling back to `interactive`.
- PRD `shipit`: a `depends` on a key outside the invocation is satisfied by a merged PR or the tracker `blocker` status, not by a local `done` without a merged PR (matches the skill).

## [2.4.0] - 2026-11-27

### Added

- Skill `learnthelesson`: turns user corrections, review fixes, resolved conflicts or CI failures, and "remember this" into project lessons. It triggers on intent (the one work skill that stays model-invocable), only proposes on its own initiative, and writes nothing without acceptance.
- Lessons live in `docs/lessons/<group>/<topic>.md` with the index `LESSONS.md`; new templates `references/lesson.md` and `references/lessons-index.md`.
- Script `lessons-render` renders lessons as `lesson-*` rule files into every host `rulesDir`, keeps the OpenCode `instructions` glob and the Codex section in `AGENTS.md`, and removes rule files whose source is gone.
- Config key `agents.lessons.enabled` (missing = on). `setit-se` does not ask about it on first run and changes it only on request.
- `AGENTS.md` template: skill row, a link to the lessons index, and the instruction to offer `learnthelesson` after a correction or review fixes.

### Changed

- `setit-se` generates `learnthelesson` for every host and runs `lessons-render` on first run, pack regeneration, and repair; `lesson-*` files survive a regeneration.
- `codex-adapters.cjs rules-section` also lists the `lesson-*` files found in the rules directory.

## [2.3.0] - 2026-11-26

### Added

- Pack `csharp`: fix an analyzer or compiler diagnostic instead of suppressing it (no new `#pragma warning disable`, `[SuppressMessage]`, or `NoWarn`), and follow the project's `.editorconfig` where it disagrees with the file's style.
- Pack `csharp` project rules also load for `.editorconfig` and `*.globalconfig`, and forbid changing analyzer severities, `NoWarn`, or those files as a side effect of a feature.

## [2.2.0] - 2026-11-26

### Added

- `.seh/scripts/next-task`: allocates the number of a new files basename from the task directories, local and remote task branches and a per-clone counter in `.git/` (`max + 1`).

### Changed

- The Architect takes the number from `next-task` instead of choosing the smallest free one: numbers on task branches are seen, gaps are no longer filled.

## [2.1.2] - 2026-11-26

### Fixed

- The Implementer no longer overwrites a local spec, prompt or log with a stub or a new file while it has content: it turns a file into a stub only after the tracker `set` succeeded, and stops with `BLOCKED:` otherwise. Found when `/<prefix>runit` replaced full specs with frontmatter-only files in a consuming repo.

## [2.1.1] - 2026-11-25

### Fixed

- `/<prefix>doit` and the Implementer no longer end with “status stays `in progress`”: a finished run sets `implemented`, as their other steps and the PRD already say, so `/<prefix>checkit` accepts the task.

## [2.1.0] - 2026-11-25

### Added

- `start-task --existing`: reuses the task worktree or attaches the task branch, and is `BLOCKED:` instead of creating a new branch.

### Changed

- Review (`/<prefix>checkit`, the Reviewer, `/<prefix>runit` entering at review) calls `start-task --existing`, so work left outside the task branch stops the review instead of getting an empty worktree.

### Fixed

- `start-task` no longer overwrites a task file in an existing worktree with the launch copy when git ignores that file (for example `docs/` in `.gitignore`).

## [2.0.0] - 2026-11-25

### Migration from 1.x

- Run `seh install`, then `/<prefix>setit-se`.
- Tracker config: until setup has run, `jira` / `ado` `get` and write verbs are `BLOCKED:`. Setup migrates `agents.tracker.readOnly` once to `agents.tracker.write`: `true` → all five actions off; `false` or missing → all on.
- Setup asks once for a missing `agents.reportChange`, and for a missing `agents.git` when a base branch is set. Until answered, both count as on.

### Added

- Config key `agents.tracker.write` with one switch per tracker write: `create`, `spec`, `prompt`, `log`, `status`. `create` lets seh create items and links, or leaves a task on a files basename.
- Config key `agents.git` (`worktree`, `commit`, `push`, `pr`; chain `pr` ⇒ `push` ⇒ `commit` ⇒ `worktree`; missing = all `true` with a base branch) in the PRD and `references/` (`harness.config.json`, `harness.config.md`, `AGENTS.md`).
- `tracker:` key in `references/spec.feature.md` frontmatter, and the PRD binding rules (naming, stub, move on binding, conflict).
- `--user-request "<words>"` on the `jira` / `ado` write verbs and `get`: the user's explicit request runs a disabled tracker action for that call (`get` then reads every part from the tracker). Empty words are `BLOCKED:`. PRD and `references/` state the rule.
- `jira get` / `ado get` accept the basename of a task whose spec has `tracker:`.
- `--user-request "<words>"` on `start-task`, `commit-task`, `push-task` and `open-pr`: the user's explicit request runs a disabled git operation for that call. Empty words are `BLOCKED:`. It does not override git disabled, and `merge-pr` takes no flag. PRD and `references/` state the rule. With `worktree` off, a requested `commit-task` on the base branch creates the task branch in that checkout, switches to it and commits.
- `pr-state` prints `local_branch:` for a task whose work exists only on a local branch, and answers `state: none` instead of `BLOCKED:` when `pr` is off and `gh` is missing or fails. `/<prefix>planit`, `doit`, `checkit` and `runit` check it before treating a spec as missing.
- Tracker skeletons start with `agents.tracker.write: null`; setup that stopped before the actions question asks it on the next run, and `jira` / `ado` answer `BLOCKED: tracker write actions are not set` until then.
- Move on binding also moves a local `status:` line once when `status` is ON, and adds local content of an artifact mapped to `comment` / `history` (spec, prompt or log) as a new entry instead of reporting a conflict.
- `open-pr` usage messages name `--user-request`; `/<prefix>designit` offers a spec “in its store”, not “on the active tracker”.
- `/<prefix>setit-se` asks which git operations seh runs (`agents.git`) in one question, and whether to write change entries (`agents.reportChange`, proposal from project-root `CHANGELOG.md`); a later run asks each once when the key is missing.

### Changed

- **Breaking.** PRD and `references/` describe per-action tracker writes: `agents.tracker.write` (`create`, `spec`, `prompt`, `log`, `status`) in `harness.tracker.json` and `harness.tracker.ado.json`; a disabled action falls back to the files-tracker location.
- **Breaking.** `jira` / `ado` guard each write verb by its `agents.tracker.write` action (`link` belongs to `create`, `comment` to `log`); `get` takes spec, prompt, log and status each from the tracker or the repo file accordingly (a key no local spec holds: status from the tracker). A tracker config without `write` is `BLOCKED:` for `get` and write verbs; `meta` still works.
- `agents.reportChange` is asked by `/<prefix>setit-se`. `done` means accepted and every enabled git operation finished; `/<prefix>shipit` needs all four.
- `depends` gate: a tracker key that no local spec holds takes its status from the tracker even with `status` OFF. A disabled `worktree` operation means sequential runs, like git disabled.
- **Breaking.** Git scripts honour `agents.git`: a disabled operation makes `start-task` (`worktree`; prints the launch checkout), `commit-task`, `push-task`, `open-pr` and `merge-pr` (`pr`) answer `UNCHANGED` + `git: <op> disabled` with no git or `gh` write. `fanout-plan` plans sequentially with `worktree` off. With `commit` off, `return-to-base` keeps a dirty worktree.
- **Breaking.** `/<prefix>setit-se` replaces the tracker read-only question with one question for the five write actions (none preselected) after `meta` succeeds, asks grouped mappings only for enabled actions, and migrates `readOnly` once to `agents.tracker.write`.
- **Breaking.** Agents pick the store of spec, prompt, log and status per `agents.tracker.write` action at run time, name and bind tasks (`create` ON: item first, basename = key; OFF: files basename, `tracker:` empty), keep a frontmatter-only stub where needed, move a bound task’s local content to the tracker once (`BLOCKED:` when both sides have it), link only with `create` ON, and read `depends` status where it lives.
- Agents skip disabled git operations: with `worktree` off they work in the launch checkout; the Reviewer runs the enabled operations only, reports what is left to the user, and with `status` ON transitions `done` after the last of them.
- Agents and work skills treat OFF as “not automatic”: on the user’s explicit request (`User write request:` launch line, verbatim) they pass `--user-request`, ask before overwriting a non-empty field, and ask for a missing mapping, saving it with consent.
- `/<prefix>planit`, `doit`, `checkit`, `runit` and session fan-out run several keys sequentially with `worktree` off. `/<prefix>shipit` is `BLOCKED:` unless all four git operations are enabled, and without keys scans local specs only when the `status` action is OFF.

### Removed

- **Breaking.** Config key `agents.tracker.readOnly`; a later `/<prefix>setit-se` migrates it once to `agents.tracker.write`.

## [1.7.1] - 2026-11-20

### Fixed

- Skills detect the `autonomous` mode (and the `/<prefix>designit` conventions mode) from the user's intent in any language. The hardcoded Polish trigger words (`samodzielnie`, `bez pytań`, `autonomicznie`, `naucz się konwencji`) and Polish examples in `planit`, `doit`, `checkit`, `runit`, `shipit`, `designit`, `setit-se` and `references/session-fanout.md` are gone. The PRD fan-out line matches. Printed per-key commands for `manual` hosts still carry the user's own mode wording.

### Changed

- Install commands drop `-p` and the `seh` bin name: `npx se-harness install`, `npx github:meehow-halas/se-harness install` (the package has a single bin). README, guide, PRD, skill `BLOCKED:` messages, `references/AGENTS.md` and `scripts/check-update` match.
- `packs/aspnetcore/web.md`: built-in validation note. `AddValidation()` does not cover nullable value-type parameters (before .NET 11) or unmapped JSON properties, so a manual check stays for those.

### Removed

- `/<prefix>checkit` variant `update` (merge the base branch into a task branch on request). A skill offers a user goal; `update-from-base` is only the Reviewer's tool for a merge conflict during auto-merge (`/<prefix>shipit`). A request to update a task branch alone now stops with `BLOCKED: updating a branch from base is not a seh step — merge the base into <branch> yourself, or resolve the conflict in the PR`. Without auto-merge a conflict in the open PR is the user's to resolve. `fanout-plan --variant update` is `BLOCKED: unknown variant update`; `/<prefix>runit` on a `done` task and the `/<prefix>shipit` report no longer suggest `/<prefix>checkit update`. PRD, guide and README match.

## [1.7.0] - 2026-11-19

### Added

- `/<prefix>scopeit`: work skill that creates or updates the project PRD (create: purpose, users, scope, non-goals, one question at a time with repo proposals the user accepts; `skip` leaves `TBD — not stated by the user`; the file is always written; optional deepening and a `/<prefix>planit` offer on first create. Update: one before/after change at a time, written after acceptance). It never writes `harness.config.json`. `skip` ends the whole dialog; the `TBD` / `None stated` markers stay in English; the PRD title name comes from the README heading, manifest or directory.
- `references/prd-template.md`: fixed PRD headings and the `TBD` rule.
- Architect: one reply line when a decision depended on a `TBD` PRD section; `TBD` is no constraint.
- Rule packs `csharp` (`language.md`, `project.md`, `tests.md`), `aspnetcore` (`web.md`, `blazor.md`, `tests.md`) and `efcore` (`data.md`) for C# 14 / .NET 10 / ASP.NET Core 10 / EF Core 10. Version-specific rules start with a `net10.0` condition; `csharp/language.md` forbids features above the project's `LangVersion`.
- `/<prefix>setit-se` detects the three packs (`.csproj`, `.sln` / `.slnx`, SDK and package references, including `Directory.Packages.props`).
- `packs/ux-a11y/react-native.md`: WCAG 2.2 AA rules for React Native files (`.tsx` / `.jsx` importing `react-native`): accessible names and `accessibilityRole` on pressables, `accessibilityState`, labelled `TextInput`, `Image` labels, no `allowFontScaling={false}` in new code, announced async messages, `Modal` with `accessibilityViewIsModal`. The pack is installed with the other ux-a11y rule files.

### Changed

- `/<prefix>setit-se` no longer asks product questions in step 2 (it only detects the PRD). With no PRD, its new last step runs the `scopeit` create procedure and registers `docs/prd.md` in `agents.docs` and the `product` line.
- `references/AGENTS.md` (the project `AGENTS.md` template) lists `/<prefix>scopeit`; setup guide lists all work skills.
- UI stack now includes Razor or Blazor in an ASP.NET Core tree. `ux-a11y/a11y.md`, `states.md` and `touch-i18n.md` also match `**/*.razor` and `**/*.cshtml`. PRD and setup guide list the new packs.
- `packs/ux-a11y/a11y.md`: marked as web DOM rules; React Native files follow `react-native.md`.

## [1.6.0] - 2026-11-18

### Added

- `/<prefix>designit` "learn conventions" (`naucz się konwencji`, `learn conventions`, `ux-conventions`): the Designer scans the project UI and writes `docs/designs/ux-conventions.md` (about 50 lines, `path:line` evidence, section **Deviations from ux-a11y**). Offers no `/<prefix>planit` / `/<prefix>runit` in this mode.
- `references/ux-conventions.md`: template of the conventions file.
- `references/AGENTS.md`: the `/<prefix>designit` row mentions the "learn conventions" mode.

### Changed

- Designer (`agents/designer.md`): third contract, `Conventions-file`. In the spec and design-file contracts it reads the file when it exists; the file beats the generic WCAG / HIG baseline in what it describes; decisions based on it end in `(ux-conventions)`. Deviations from `ux-a11y` enter the file only after user approval (proposals in critical / autonomous).
- Consultant (`agents/consultant.md`): a `ux-a11y` rule listed under **Deviations from ux-a11y** in a `status: ready` conventions file is not a finding. Matched by the quoted rule text; the Consultant may read that file. The Designer keeps headings and quoted pack rules verbatim whatever `agents.contentLanguage` is.

## [1.5.0] - 2026-11-18

### Added

- `/<prefix>designit`: the Designer designs UX/UI only, before the spec, and writes `docs/designs/<slug>.design.md` in the repo. Reads and writes no tracker, creates no spec, prompt or log, uses no git. Needs `agents.designer.enabled`; otherwise `BLOCKED`. Offers `/<prefix>planit … <path>`.
- `references/design.design.md`: template of the design file (`id`, `title`, `status` `draft` | `ready`; UX/UI sections, `D<n>` decisions, `UX:` criteria).

### Changed

- Designer (`agents/designer.md`): second contract, `Design file: <path>` (writes only that file, `D<n>` inside it, `ready` after acceptance or write).
- Architect (`agents/architect.md`): input `Design: <path>`. Writes `ui: true`, the UX/UI decisions section and `UX:` criteria from the file; conflict is a `Q<n>`; `draft` asks (interactive), `BLOCKED` (critical) or `Q<n>` (autonomous); logs `design: <path>`; never edits the file.
- `/<prefix>planit`, `/<prefix>runit`: accept a design file the user names and pass `Design:`; the Designer stage is skipped when the spec has a UX section. `/<prefix>runit` with a design file for a task that already has a spec stops with `BLOCKED` (rebuild with `/<prefix>planit <KEY> <path>`) instead of ignoring the file, unless the spec log already has `design: <that path>`. Several keys plus a design file is `BLOCKED` in both skills (fan-out would drop the file).
- Designer description and opening line name both contracts (spec and design file).
- `references/spec.feature.md` no longer says the Architect never writes the UX/UI heading (it does from a design file); `references/log.log.md` shows the `design:` row; the `/<prefix>setit-se` Designer switch question says `/<prefix>designit` needs it.
- `/<prefix>setit-se`, `src/cli.js`, `references/AGENTS.md`: `designit` in generation, prefix cleanup, host commands, `invokePrefix` and the consumer skill list.

## [1.4.1] - 2026-11-18

### Fixed

- `references/harness.config.md`: `agents.designer.enabled` on the first `/<prefix>setit-se` run is asked once (recommended `true` when a UI stack was detected), not written without a question. Matches `/<prefix>setit-se` and the PRD.
- Designer in `interactive`: approval of a **new** UX section can now arrive as `User approval:` from `/<prefix>planit` / `/<prefix>runit` (before, only a change to an existing section was forwarded, so a rerun could stop again on the same section).
- `references/spec.feature.md`: no placeholder `## UX/UI decisions` heading. A spec copied from the template with `ui: true` kept that heading, so `runit` skipped the Designer stage and the `doit` / `checkit` gate let the task through.
- `runit`, `grillit`, `references/session-fanout.md`: role lists name the Designer (same mode as the run; no persona interviews; allowed as a subagent in a fan-out child).

## [1.4.0] - 2026-11-18

### Added

- Designer agent (`agents/designer.md`): for a spec with `ui: true` and `agents.designer.enabled: true` it adds the **UX/UI decisions** section, `UX:` acceptance criteria and `D<n>` log rows. Same modes as the Architect; read-only on application code; no git; status unchanged. Run by `/<prefix>planit` and `/<prefix>runit` (stage 1b), not by the Architect.
- Spec frontmatter `ui` (`true` | `false`, absent = `false`), set by the Architect; spec and log templates updated.
- `harness.config.json` `agents.roles.designer.model` and `agents.designer.enabled`; `modelSuggest.designer` in `hosts.json` (equal to `implementer` on every host). `/<prefix>setit-se` asks the Designer model per host, migrates a config without the role, and asks whether to enable the Designer.
- Manual test scenario for the Designer (`docs/archive/designer-agent/manual-test.md`).
- Rule pack `ux-a11y` (`a11y.md`, `states.md`, `touch-i18n.md`): measurable WCAG 2.2 AA, state and touch-target rules scoped to UI files, generated by `/<prefix>setit-se` when a UI stack is detected. Consultant treats a violation as `must-fix`.
- `scripts/record-change <task> --text <one line>`: adds the change to `CHANGELOG.md` (Unreleased, Changed) when `agents.reportChange` is not `false`. With `false` it prints `UNCHANGED` and writes nothing; the flow does not stop.
- `harness.config.json` `agents.reportChange` (boolean, default `true` when missing).

### Changed

- `/<prefix>doit` and `/<prefix>checkit` stop a task with `ui: true`, the Designer enabled, and no UX section: `BLOCKED: <KEY> needs the Designer stage — run /<prefix>planit <KEY>`. `/<prefix>shipit` children start at the Designer stage when it is missing.
- Five product agents instead of four (`references/AGENTS.md`, `/<prefix>setit-se` role tables and generation, Codex TOML for the new role).
- `commit-task` adds a changed `CHANGELOG.md` by itself when `agents.reportChange` is `true` or missing. With `false`, an invalid value or no `node` it adds nothing extra and does not stop; listed paths, `CHANGELOG.md` included, are always committed.
- `record-change` places the Unreleased section above the first `## ` heading of any form (`## 1.2.0`, `## v1.2.0`), and reuses a plain `

### Added

- Run gate for Claude Code: a typed `/<prefix>runit`, `/<prefix>doit` or `/<prefix>checkit` cannot end its turn before the expected status. New `scripts/run-gate`, `UserPromptSubmit` and `Stop` hooks installed by `seh install`, run ids passed to `set-status --run`, and registered stops (`--blocked`, `--question`, `--handed-off`). Cursor, Codex, OpenCode and OMP get the same guard through thin adapters: hooks in `.codex/hooks.json` and `.cursor/hooks.json`, plugin `.opencode/plugins/seh-run-gate.js` and extension `.omp/extensions/seh-run-gate.js` (marked `seh-managed: run-gate`; a file without the marker is left alone). Cursor and OMP are `partial` (see the PRD host table). The Claude Code hook ignores the input of Cursor, which also runs `.claude/settings.json`.

## [3.4.0] - 2026-12-16

### Changed

- The version bump moves from the Implementer to the Reviewer. The Reviewer bumps `package.json` and adds the `CHANGELOG.md` line after an accepted, verified task (`agents/reviewer.md`, *After acceptance* item 3c): a patch without asking, a minor or major after the user approves the level. The Implementer does not bump the version or edit `package.json`, and does not ask about the level (`agents/implementer.md`).
- The Implementer finishes every open item it can do itself before `implemented` (a Consultant pass on a fix, a check on a copy) instead of asking the user whether to do it. A run ends with a question only for a user decision (`Q<n>`) or with `BLOCKED:`. It does not restore a baseline with `git checkout` or `git restore` on uncommitted work (`agents/implementer.md`, Close-out and *No stop between phases*).

## [3.3.0] - 2026-12-13

### Added

- `/<prefix>designit` recognises a UI change to an unfinished task (named by the user, or the one the conversation planned, built or reviewed) and has the Designer write it into that task's spec, in the task worktree when there is one, instead of a separate design file. Log row `ux change:`; a review started before it no longer counts and the Reviewer round limit counts from it. A finished task gets a design file and a follow-up task; an unclear case is one question (autonomous: a design file). Rebuilding a spec from its design file keeps the later UX changes.
- The Implementer logs its phase plan as a checkpoint `phases: 1 <name>; 2 <name>; …` (action `phase plan`) right after planning, before the first phase; a change of plan is a new entry with the reason. Each Consultant verdict names the fate of every id (`C2: continue (pass 1) — C2.1 fixed, C2.2 applied, C2.3 skipped`, or `— no findings`); `must-fix` and `should-fix` share one continuous numbering per phase, and the launch of pass 2 and of a fix round gives the highest id used. The Reviewer's close-out check gives ❌ for no `phases:` entry, a phase of the newest plan with no verdict, an id with no fate or a gap in the numbering, and a skipped `should-fix` without a reason and evidence from the closed list or with false evidence (a spec line that does not say it, or a file in the task's changes). It still does not judge the content of a `should-fix`; a skipped last id of a phase leaves no trace in the log. `/<prefix>shipit` counts `Implementer phases` and `C items` from the new format.
- Design files are archived with their tasks: the Architect records the tasks in the file's `tasks` line, and after acceptance the Reviewer runs the new `scripts/archive-design`, which moves the file to `docs/archive/designs/` when no other unfinished task uses it.

### Changed

- The per-phase file-scope reason for skipping a `should-fix` is replaced by "a file this task does not change" (a note on a file changed in another phase of the task is fixed); "contradicts the spec" and "reopens an Architect decision" need a spec quote or `path:line`.
- `/<prefix>planit` **Launch Critic**: the Critic and the one Designer revision run without asking the user first in every mode (wording; the step already said "every mode").

### Fixed

- With `agents.git.worktree` off and no seh worktree for the task, a requested `commit-task`, `push-task` or `open-pr` uses the checked-out branch whatever its name (was `BLOCKED: checkout is <x>, not task branch <task>`); `open-pr --target` never takes the base or the target as head. On the base branch `commit-task` still creates the task branch, and a detached HEAD is still `BLOCKED:`.

## [3.2.1] - 2026-12-13

### Changed

- `/<prefix>planit` **Launch Critic**: the Critic and the one Designer revision run without asking the user first in every mode (wording; the step already said "every mode").

## [3.2.0] - 2026-12-08

### Added

- Implementer **Close-out**, mandatory before `implemented` in every mode and after every Reviewer fix round: every requirement and AC is `met` with evidence produced after the last change, or an open item in a closed list of categories (`decision Q<n>`, `environment` with the attempt and the verification lesson read, `deferred` citing the spec or PRD **Deferred**, `pre-existing` with the same check run on the base). Claims of impossibility or absence ("cannot run", "not installed", "no tsconfig") need the verification lessons, the project's scripts, `command -v` and one attempt first; "fixed" needs evidence after the change. Open items are logged as `open: <item> — <category>: <evidence>`; handed-off work (the change record) is reported apart.
- Reviewer **Close-out check** (the Reviewer is the challenger): ❌ for an open item without an allowed category or without the full evidence that category requires (for `environment`: the attempt and the verification lesson read or that none exists; after a cheap read-only probe of the claim), a requirement or AC neither met nor open in an allowed category, a phase without a Consultant verdict item `C<phase>: <verdict> (pass <p>) — <fate of each id>` in the log, or a `should-fix` skipped without an allowed reason and its evidence. The Reviewer runs the project's test and typecheck scripts in every round.
- Verification lessons: `/<prefix>learnthelesson` stores a verification recipe (how to run the app, live CLIs, check scripts) in group `general` (topic such as `verification`, commands under **In this project**), and offers it when a run verified in a way no lesson describes. The Implementer reads them before claiming something cannot be verified and offers `/<prefix>learnthelesson` for a new method (with `agents.lessons.enabled: false` it only logs it).
- `/<prefix>doit` and `/<prefix>runit` reports list the Implementer's open items with category and evidence and a "handed off" list; `/<prefix>checkit` and the `/<prefix>runit` Reviewer stage list each close-out ❌ with its evidence.

### Changed

- Consultant `should-fix` is applied by default. A skip needs one reason from a closed list (contradicts the spec; concerns a file the task does not change; reopens an Architect decision), each with its evidence, logged as `C<id>: skipped — <reason>: <evidence>`; "cosmetic", "cheap", "acceptable for v1" or "later" are not reasons.
- Consultant: a wrong result on valid input is `must-fix`; no "acceptable for v1" unless the spec or PRD **Deferred** says so. It may read the project's scripts, the spec and the PRD **Deferred** list to cite them.
- Implementer: a Consultant pass for every phase, also a small or docs-only one, logged per phase. No stop between phases: only `BLOCKED:` or `Q<n>` ends the run early; the same rule is stated in `/<prefix>doit` and `/<prefix>runit`, which run the Implementer inline.
- `/<prefix>learnthelesson` Storage table: `general` lessons are always loaded, in a workspace only for that project's files (wording; matches the existing workspace rendering).

## [3.1.0] - 2026-12-07

### Added

- `critic` agent (`agents/critic.md`, model `sonnet`, read-only): fresh-eyes critique of a UX design file or a spec's UX section, positive and negative findings, `VERDICT: ready | revise`, with no Designer context.
- Designer critique round: after a draft, `/<prefix>designit` and `/<prefix>planit` (specs with `ui: true`) run the Critic once, in every mode; the Designer revises once on a `revise` verdict (`Critique:` in the launch), and a design file stays `draft` until the critique round ends: the Designer writes `draft` in every mode, `/<prefix>designit` sets `ready` on `VERDICT: ready` (critical / autonomous), and an open `must` keeps it `draft`. Rejected `must` items need a reason. In `interactive` the Critic's report is shown with the draft.
- `agents.roles.critic` in `harness.config.json`; `critic` in every host's `modelSuggest` in `hosts.json`. `/<prefix>setit-se` asks for six roles and prefills `critic` for configs from before 3.1.0, generates `critic` on every host (Codex TOML and OMP included), and makes it read-only like the Consultant (Cursor `readonly`, OpenCode `permissions`, Codex `--read-only`). `agents.roles.critic.model` may be set in `harness.config.local.json`.

## [3.0.1] - 2026-12-07

### Changed

- Version bump to 3.0.1; no behaviour change.

## [3.0.0] - 2026-12-06

### Added

- `/<prefix>designit` is available in any project and is offered in any conversation that turns to UI: a screen or flow to design, a review of a screen, a UX question, a change to a flow or its states, layout or visual questions. Trigger widened from "design from scratch" only.
- `references/AGENTS.md`: routing rule. A UI question in any conversation offers `/<prefix>designit` (not started).
- Reviewer archives a task's files on acceptance: `docs/features/<task>.feature.md`, `docs/prompt/<task>.prompt.md` and `docs/feature-log/<task>.log.md` move to `docs/archive/features/`, `docs/archive/prompt/` and `docs/archive/feature-log/` before the commit (plain move; also without git).
- `scripts/session-spawn`: sehd session control for seh-desktop (`detect`, `start`, `list`, `get`). Multi-key fan-out (`/<prefix>planit`, `/<prefix>doit`, `/<prefix>checkit`, `/<prefix>runit`, `/<prefix>shipit`) starts child sessions through `sehd` when seh-desktop orchestration is on (`SEHD_SOCKET` set); a refusal on the first start prints the commands for the user instead.

### Changed

- `seh install` no longer ignores `.seh/`: it is committed per repo (pinned version, a fresh clone runs `/<prefix>setit-se` without `seh install`). Only `.seh/local/` (per-clone state) is ignored. Install removes a `.seh/` line from `.gitignore` in the forms `.seh`, `.seh/`, `/.seh`, `/.seh/` and prints that `.seh/` belongs in the commit; other lines stay as they are, and a user rule that still ignores `.seh/` files triggers a warning.
- Work skills stop with `BLOCKED: live agents are out of date` when `.seh/local/agents-version` is missing or differs from `.seh/VERSION` (a pull brought a new `.seh/`). `/<prefix>setit-se` then regenerates only the local agents and writes the marker; no committed file changes.
- The update-check cache moves to `.seh/local/update-check.json`; install removes the old `.seh/update-check.json`. The update notice says an update is a team change: `seh install`, `/<prefix>setit-se`, one PR with the `.seh/` diff and the generated files.
- Designer gate in `/<prefix>planit`, `/<prefix>runit`, `/<prefix>doit`, `/<prefix>checkit`: the Designer runs only when the spec frontmatter has `ui: true` (and has no **UX/UI decisions** section yet).
- Fan-out skills try sehd first when `SEHD_SOCKET` is set, whatever `sessionSpawn` in `hosts.json` says; without `SEHD_SOCKET` nothing changes. The sehd wake (`[sehd] <child> (<id>) is idle`) continues the next wave; a child in `needs_input` gives no wake.

### Removed

- `agents.designer.enabled` config key: no longer read, written, or documented. An old config that still has it is ignored, not migrated.
- `/<prefix>setit-se` Designer switch question. The Designer role model question stays.
- `BLOCKED: the Designer is disabled — enable it in /<prefix>setit-se` line in `/<prefix>designit` and `agents/designer.md`.

## [2.11.0] - 2026-12-05

### Added

- `/<prefix>setit-se` asks first which harnesses are used (`agents.harnesses`, one multiselect; default: rows whose `skillsDir`/`agentsDir`/`hooksFile` exists, plus `claude-code`). Model questions only for selected rows; unselected rows get `modelSuggest` with no question. Later runs change the selection only on request.

### Changed

- Log writes (tracker and log file): only the `start` row, `target:`, user `Q<n>:` and `repro:` rows are written immediately, one write each; all other rows go into one consolidated entry at the end of the agent's run. A note, and each item of the consolidated entry, is at most 3 short lines with no headings or tables; review reports, proposed spec / UX section blocks and quoted original text are exempt.
- Skill descriptions (`/<prefix>checkit`, `designit`, `doit`, `grillit`, `planit`, `learnthelesson`, `scopeit`, `runit`, `testit`, `shipit`, `startit`, `setit-se`) name the user's intent and say the skill applies even without its name. Wording is English only and language-neutral; the `/<prefix>` command still triggers the skill.

## [2.10.0] - 2026-12-05

### Added

- Work skill `/<prefix>testit` for QA: manual test scenarios for one task from its spec into `docs/tests/<KEY>.test.md` (template `references/test.test.md`), recording of `pass` / `fail` / `blocked`, updates after a spec change without losing results, and an offer of `/<prefix>runit` for a failed scenario. No git, no tracker write, no status change, no config key.
- Work skill `/<prefix>startit`: guide by team role (product owner / analyst, designer, tech writer, QA, developer) with ready commands and one offered next step. Writes nothing, starts nothing, no config key.

### Changed

- `/<prefix>scopeit`, `/<prefix>planit`, `/<prefix>designit`, `/<prefix>grillit`, `/<prefix>testit` and `/<prefix>startit` talk to the user without developer jargon; a needed technical term is explained (new rule X5 in `references/orchestration.md`). `OK` / `UNCHANGED` / `BLOCKED:` lines are unchanged.
- Docs rule packs (`docs`, `mkdocs`, `docusaurus`) do not apply to seh's test files in `tests/` of the docs directory.

## [2.9.0] - 2026-12-04

### Added

- Local user settings: a git-ignored `harness.config.local.json` overrides `agents.git`, `agents.roles.<role>.model`, `agents.lessons.enabled`, `agents.brainstorm.consult`, `agents.brainstorm.model`, `agents.commitTrailer` and `agents.tracker.user`; any other key in it is `BLOCKED:`. In a workspace the only local file is the root one, for every project; a project file there is `BLOCKED:`. Task worktrees use the launch checkout’s file.
- `.seh/scripts/config` prints the merged config, one value (`get <key>`) or the file that supplies it (`where <key>`). Skills, agents and scripts read these settings through it.
- On a later run `/<prefix>setit-se` asks for each such key whether to write it to the project or locally (local recommended for models and `agents.git`); the first run creates no local file.
- Workspace mode: one install in a directory that is not a git repo and holds several projects, each its own git repo. `/<prefix>setit-se` run there detects them, writes the registry `seh.workspace.json` after you accept the list, asks the per-project questions project by project (previous answers offered), writes each project’s `harness.config.json`, and generates agents, skills, rule packs (scoped per project) and lessons once in the root.
- Work skills select the project from the request; tasks are named `<project>/<basename>`; the Architect splits a cross-project request into one task per project; `depends` accepts `<project>/<basename>`; `/<prefix>shipit` and session fan-out run across repos.
- `.seh/scripts/dep-state` (the `depends` gate for a task of another project) and `.seh/references/` templates for the registry, the root and project `AGENTS.md` sections and the project pointer rule.
- `hosts.json` field `projectPointer` (Cursor, Codex, OMP): those hosts get a root rule per project that points to its `AGENTS.md`.
- Bug tasks (`type: bug`) are reproduced before they are fixed: a failing test first when the project has tests, otherwise substitute evidence. The Implementer logs `repro:` entries with the root cause (`path:line`) and the passing result after the fix.
- When a defect cannot be reproduced: `interactive` asks for data or consent to a hypothesis-based fix, `critical` asks once and stops, `autonomous` fixes only when the cause can be shown from the code and is `BLOCKED:` otherwise.

### Changed

- `seh install` adds `harness.config.local.json` and the five live agent files of every host to the project `.gitignore`: agent files carry the user’s models and are generated by each developer. `/<prefix>setit-se` offers to remove already tracked ones from the index (`git rm --cached`).
- In a workspace root, project scripts take `--project <name>` (and `--worktree <abs>`) and are `BLOCKED:` without a project; `fanout-plan` takes qualified keys and can answer `sequential:` / `ready_parent:`; `lessons-render` renders every project from the root. Without `seh.workspace.json` nothing changes.
- Architect writes steps to reproduce, expected and actual behaviour and environment under Requirements of a bug spec.
- Reviewer returns ❌ for a bug without convincing reproduction evidence and runs the reproducing test on the task branch. A bug implemented before this version and reviewed after it gets one fix round.
- Consultant does not report the expected failure of a reproducing test as `must-fix`.

## [2.8.0] - 2026-12-03

### Added

- Docs-as-code projects (Markdown in git, built by MkDocs or Docusaurus) are a supported project kind. New rule packs `docs`, `mkdocs`, `docusaurus`.
- `/<prefix>setit-se` detects MkDocs and Docusaurus, scopes the docs packs to the detected docs directories (never `**/*.md`) and states the docs check commands it found. When seh’s own files sit in a docs directory, it shows the generator config change that excludes them from the site and applies it only after a yes. No new config key.

### Changed

- Implementer, Consultant, Architect and Reviewer handle docs tasks (a task that changes only documentation pages): docs phases, docs checks (build, prose lint, link check), docs `must-fix` findings, audience / document type / source of truth in the spec, `type` `feature` or `bug`, and `ui: false` for content and navigation changes.
- Any project, with code too: when it has no check command at all, the Implementer logs `no project checks` and continues.

## [2.7.1] - 2026-12-03

### Added

- `references/orchestration.md`: one contract for the session that runs a work skill (reply and conversation language, mode, launch payload, live agent files, stops on `BLOCKED:` / `Q<n>`, state read from the store after an agent, explicit user request, guard, fan-out child line). Installed as `.seh/references/orchestration.md`. No config key.

### Changed

- Work skills `runit`, `doit`, `checkit`, `shipit`, `planit`, `designit`, `grillit` read the contract instead of repeating its rules. Behaviour changes:
  - `runit`, `doit`, `checkit`, `planit`, `designit`: a user who asks, in words, for `critical` decisions gets `critical` (before: `interactive`).
  - `grillit`: "don't ask me" and similar give the Architect `autonomous`; the Architect launch carries `Conversation language:`; persona launches carry it always (was "when known").
  - `grillit`: reply in the language of the user's latest message (it had no such rule).
  - `grillit`: the Architect's `BLOCKED:` or `Q<n>` stops the round; a missing live Architect file stops with `BLOCKED: live agents are missing`.
  - `runit`: the Architect and Reviewer launches carry the user's `User approval:` and `User acceptance:` words verbatim when given.
  - `runit`, `checkit`, `designit`: the status or result is read from its store after the agent finishes, not taken from the agent's report alone.
- The guard text moved from each work skill to the contract (R8). Messages unchanged.
- `scopeit` and `learnthelesson`: the reply-language rule points to the contract. No other change.
- `docs/prd.md`: names the contract; states the Implementer runs inline and the other agents as subagents. Docs only.

### Fixed

- `doit`: an Implementer `Q<n>` stops that task; before, the session had no stop rule for it.
- `runit`: an Architect launch for an existing spec no longer drops the user's approval words.

## [2.7.0] - 2026-11-30

### Added

- Spec and prompt arrive natively formatted on Jira (ADF) and Azure DevOps (HTML): `jira` / `ado` convert markdown on `set` and back on `get`. Content stored earlier as raw markdown reads back unchanged. Azure DevOps `history` is still sent as plain text. No config key.
- `jira` / `ado` `comment` and `set <key> log` stop with `BLOCKED:`, before any request, on a body with a markdown table.
- OMP (oh-my-pi, `omp`) is a supported host: a fifth `references/hosts.json` row. Skills go to `.omp/skills` and the host command to `.omp/commands`. Agents are `omp-md` files in `.omp/agents` (OMP tool names; no read-only field). Rules are `.mdc` in `.omp/rules`. The update check is the extension `.omp/extensions/seh-check-update.js` (no trust prompt). `/<prefix>setit-se` merges `skills.ignoredSkills` in `.omp/settings.json` so OMP's aliases of seh skills from `.claude/skills` and `.agents/skills` are hidden; uninstall leaves those entries.
- Script helper `references/omp-adapters.cjs` (`agent`, `settings`) used by `/<prefix>setit-se`.

### Changed

- `skillHide: "frontmatter"` on the Cursor and OpenCode rows; setup reads the field instead of the host id (same output for both).
- Setup and runtime text (`/<prefix>setit-se`, `/<prefix>grillit` host resolution, `/<prefix>shipit` manual sessions, the guide and the README) name OMP where they list hosts.
- A tracker log row is one plain-text write, laid out `<agent> · <entry kind>` with the note below and no date; a log file moved on binding goes row by row.
- `get` returns formatting made in the tracker editor as markdown (lists, bold, tables and so on) instead of bare text.

### Fixed

- `jira set <key> log` with the log mapped to `description` appends instead of overwriting; appending to a Jira field keeps the structure already stored there.

## [2.6.0] - 2026-11-30

### Added

- Several `gh` accounts on one machine: with an SSH remote on `github.com` (host aliases from `~/.ssh/config` included), `open-pr`, `open-target-pr`, `merge-pr`, `pr-state` and the old-PR check of `start-task` / `commit-task` run `gh` as the account that owns the remote's SSH key, whichever account is active. `GH_TOKEN` or `GITHUB_TOKEN`, when set, wins. No config key.

### Changed

- When the key's owner is known and `gh` has no token for it, the PR scripts stop with `BLOCKED:` instead of acting as the active account (`pr-state` with `pr` off: `state: none`).

## [2.5.0] - 2026-11-30

### Added

- Target branch: on request, `runit`, `doit` and `shipit` work against one dedicated branch instead of `agents.baseBranch` (a given name, or a generated `feature/<slug>`). Task branches start from it, task PRs go into it and `shipit` merges them there; `checkit` reviews against the logged one. seh never merges it into the base. No config key.
- Script `start-target <branch>`: creates the target from the base or reuses it, and pushes it when `push` is on; `--check` prints `exists:` and `commit:` without writing a branch.
- Script `open-target-pr <branch>`: opens a PR from the target into `agents.baseBranch`, used by `shipit` when asked at launch.
- `--target <branch>` on `start-task`, `update-from-base`, `open-pr`, `merge-pr`, `return-to-base` and `pr-state`; `update-from-base --target` merges the target as `origin` has it.
- Task log row `target: <branch>` and launch line `Target branch: <branch>`.
- New stops: a launch target that differs from the logged one, a launch target for work started without one, a task PR into another branch.

### Changed

- `pr-state` finds a task PR into any base and prints `base:`; with `--target` it also prints `in_target:` for a PR merged elsewhere. Without a target, only a PR merged into `agents.baseBranch` counts as finished; a PR into another branch stops the task.
- With a target, the `depends` gate is decided by `pr-state` (merged into the target) instead of the task status.
- The `shipit` child prompt has a sixth line `Target branch: <branch>` when a target is used; `doit` and `runit` fan-out prompts carry the same line. The run report header names the target, its commits and the final PR.

## [2.4.1] - 2026-11-30

### Fixed

- `shipit` takes the mode from intent as `runit` does: `critical` is recognised and passed to every child instead of falling back to `interactive`.
- PRD `shipit`: a `depends` on a key outside the invocation is satisfied by a merged PR or the tracker `blocker` status, not by a local `done` without a merged PR (matches the skill).

## [2.4.0] - 2026-11-27

### Added

- Skill `learnthelesson`: turns user corrections, review fixes, resolved conflicts or CI failures, and "remember this" into project lessons. It triggers on intent (the one work skill that stays model-invocable), only proposes on its own initiative, and writes nothing without acceptance.
- Lessons live in `docs/lessons/<group>/<topic>.md` with the index `LESSONS.md`; new templates `references/lesson.md` and `references/lessons-index.md`.
- Script `lessons-render` renders lessons as `lesson-*` rule files into every host `rulesDir`, keeps the OpenCode `instructions` glob and the Codex section in `AGENTS.md`, and removes rule files whose source is gone.
- Config key `agents.lessons.enabled` (missing = on). `setit-se` does not ask about it on first run and changes it only on request.
- `AGENTS.md` template: skill row, a link to the lessons index, and the instruction to offer `learnthelesson` after a correction or review fixes.

### Changed

- `setit-se` generates `learnthelesson` for every host and runs `lessons-render` on first run, pack regeneration, and repair; `lesson-*` files survive a regeneration.
- `codex-adapters.cjs rules-section` also lists the `lesson-*` files found in the rules directory.

## [2.3.0] - 2026-11-26

### Added

- Pack `csharp`: fix an analyzer or compiler diagnostic instead of suppressing it (no new `#pragma warning disable`, `[SuppressMessage]`, or `NoWarn`), and follow the project's `.editorconfig` where it disagrees with the file's style.
- Pack `csharp` project rules also load for `.editorconfig` and `*.globalconfig`, and forbid changing analyzer severities, `NoWarn`, or those files as a side effect of a feature.

## [2.2.0] - 2026-11-26

### Added

- `.seh/scripts/next-task`: allocates the number of a new files basename from the task directories, local and remote task branches and a per-clone counter in `.git/` (`max + 1`).

### Changed

- The Architect takes the number from `next-task` instead of choosing the smallest free one: numbers on task branches are seen, gaps are no longer filled.

## [2.1.2] - 2026-11-26

### Fixed

- The Implementer no longer overwrites a local spec, prompt or log with a stub or a new file while it has content: it turns a file into a stub only after the tracker `set` succeeded, and stops with `BLOCKED:` otherwise. Found when `/<prefix>runit` replaced full specs with frontmatter-only files in a consuming repo.

## [2.1.1] - 2026-11-25

### Fixed

- `/<prefix>doit` and the Implementer no longer end with “status stays `in progress`”: a finished run sets `implemented`, as their other steps and the PRD already say, so `/<prefix>checkit` accepts the task.

## [2.1.0] - 2026-11-25

### Added

- `start-task --existing`: reuses the task worktree or attaches the task branch, and is `BLOCKED:` instead of creating a new branch.

### Changed

- Review (`/<prefix>checkit`, the Reviewer, `/<prefix>runit` entering at review) calls `start-task --existing`, so work left outside the task branch stops the review instead of getting an empty worktree.

### Fixed

- `start-task` no longer overwrites a task file in an existing worktree with the launch copy when git ignores that file (for example `docs/` in `.gitignore`).

## [2.0.0] - 2026-11-25

### Migration from 1.x

- Run `seh install`, then `/<prefix>setit-se`.
- Tracker config: until setup has run, `jira` / `ado` `get` and write verbs are `BLOCKED:`. Setup migrates `agents.tracker.readOnly` once to `agents.tracker.write`: `true` → all five actions off; `false` or missing → all on.
- Setup asks once for a missing `agents.reportChange`, and for a missing `agents.git` when a base branch is set. Until answered, both count as on.

### Added

- Config key `agents.tracker.write` with one switch per tracker write: `create`, `spec`, `prompt`, `log`, `status`. `create` lets seh create items and links, or leaves a task on a files basename.
- Config key `agents.git` (`worktree`, `commit`, `push`, `pr`; chain `pr` ⇒ `push` ⇒ `commit` ⇒ `worktree`; missing = all `true` with a base branch) in the PRD and `references/` (`harness.config.json`, `harness.config.md`, `AGENTS.md`).
- `tracker:` key in `references/spec.feature.md` frontmatter, and the PRD binding rules (naming, stub, move on binding, conflict).
- `--user-request "<words>"` on the `jira` / `ado` write verbs and `get`: the user's explicit request runs a disabled tracker action for that call (`get` then reads every part from the tracker). Empty words are `BLOCKED:`. PRD and `references/` state the rule.
- `jira get` / `ado get` accept the basename of a task whose spec has `tracker:`.
- `--user-request "<words>"` on `start-task`, `commit-task`, `push-task` and `open-pr`: the user's explicit request runs a disabled git operation for that call. Empty words are `BLOCKED:`. It does not override git disabled, and `merge-pr` takes no flag. PRD and `references/` state the rule. With `worktree` off, a requested `commit-task` on the base branch creates the task branch in that checkout, switches to it and commits.
- `pr-state` prints `local_branch:` for a task whose work exists only on a local branch, and answers `state: none` instead of `BLOCKED:` when `pr` is off and `gh` is missing or fails. `/<prefix>planit`, `doit`, `checkit` and `runit` check it before treating a spec as missing.
- Tracker skeletons start with `agents.tracker.write: null`; setup that stopped before the actions question asks it on the next run, and `jira` / `ado` answer `BLOCKED: tracker write actions are not set` until then.
- Move on binding also moves a local `status:` line once when `status` is ON, and adds local content of an artifact mapped to `comment` / `history` (spec, prompt or log) as a new entry instead of reporting a conflict.
- `open-pr` usage messages name `--user-request`; `/<prefix>designit` offers a spec “in its store”, not “on the active tracker”.
- `/<prefix>setit-se` asks which git operations seh runs (`agents.git`) in one question, and whether to write change entries (`agents.reportChange`, proposal from project-root `CHANGELOG.md`); a later run asks each once when the key is missing.

### Changed

- **Breaking.** PRD and `references/` describe per-action tracker writes: `agents.tracker.write` (`create`, `spec`, `prompt`, `log`, `status`) in `harness.tracker.json` and `harness.tracker.ado.json`; a disabled action falls back to the files-tracker location.
- **Breaking.** `jira` / `ado` guard each write verb by its `agents.tracker.write` action (`link` belongs to `create`, `comment` to `log`); `get` takes spec, prompt, log and status each from the tracker or the repo file accordingly (a key no local spec holds: status from the tracker). A tracker config without `write` is `BLOCKED:` for `get` and write verbs; `meta` still works.
- `agents.reportChange` is asked by `/<prefix>setit-se`. `done` means accepted and every enabled git operation finished; `/<prefix>shipit` needs all four.
- `depends` gate: a tracker key that no local spec holds takes its status from the tracker even with `status` OFF. A disabled `worktree` operation means sequential runs, like git disabled.
- **Breaking.** Git scripts honour `agents.git`: a disabled operation makes `start-task` (`worktree`; prints the launch checkout), `commit-task`, `push-task`, `open-pr` and `merge-pr` (`pr`) answer `UNCHANGED` + `git: <op> disabled` with no git or `gh` write. `fanout-plan` plans sequentially with `worktree` off. With `commit` off, `return-to-base` keeps a dirty worktree.
- **Breaking.** `/<prefix>setit-se` replaces the tracker read-only question with one question for the five write actions (none preselected) after `meta` succeeds, asks grouped mappings only for enabled actions, and migrates `readOnly` once to `agents.tracker.write`.
- **Breaking.** Agents pick the store of spec, prompt, log and status per `agents.tracker.write` action at run time, name and bind tasks (`create` ON: item first, basename = key; OFF: files basename, `tracker:` empty), keep a frontmatter-only stub where needed, move a bound task’s local content to the tracker once (`BLOCKED:` when both sides have it), link only with `create` ON, and read `depends` status where it lives.
- Agents skip disabled git operations: with `worktree` off they work in the launch checkout; the Reviewer runs the enabled operations only, reports what is left to the user, and with `status` ON transitions `done` after the last of them.
- Agents and work skills treat OFF as “not automatic”: on the user’s explicit request (`User write request:` launch line, verbatim) they pass `--user-request`, ask before overwriting a non-empty field, and ask for a missing mapping, saving it with consent.
- `/<prefix>planit`, `doit`, `checkit`, `runit` and session fan-out run several keys sequentially with `worktree` off. `/<prefix>shipit` is `BLOCKED:` unless all four git operations are enabled, and without keys scans local specs only when the `status` action is OFF.

### Removed

- **Breaking.** Config key `agents.tracker.readOnly`; a later `/<prefix>setit-se` migrates it once to `agents.tracker.write`.

## [1.7.1] - 2026-11-20

### Fixed

- Skills detect the `autonomous` mode (and the `/<prefix>designit` conventions mode) from the user's intent in any language. The hardcoded Polish trigger words (`samodzielnie`, `bez pytań`, `autonomicznie`, `naucz się konwencji`) and Polish examples in `planit`, `doit`, `checkit`, `runit`, `shipit`, `designit`, `setit-se` and `references/session-fanout.md` are gone. The PRD fan-out line matches. Printed per-key commands for `manual` hosts still carry the user's own mode wording.

### Changed

- Install commands drop `-p` and the `seh` bin name: `npx se-harness install`, `npx github:meehow-halas/se-harness install` (the package has a single bin). README, guide, PRD, skill `BLOCKED:` messages, `references/AGENTS.md` and `scripts/check-update` match.
- `packs/aspnetcore/web.md`: built-in validation note. `AddValidation()` does not cover nullable value-type parameters (before .NET 11) or unmapped JSON properties, so a manual check stays for those.

### Removed

- `/<prefix>checkit` variant `update` (merge the base branch into a task branch on request). A skill offers a user goal; `update-from-base` is only the Reviewer's tool for a merge conflict during auto-merge (`/<prefix>shipit`). A request to update a task branch alone now stops with `BLOCKED: updating a branch from base is not a seh step — merge the base into <branch> yourself, or resolve the conflict in the PR`. Without auto-merge a conflict in the open PR is the user's to resolve. `fanout-plan --variant update` is `BLOCKED: unknown variant update`; `/<prefix>runit` on a `done` task and the `/<prefix>shipit` report no longer suggest `/<prefix>checkit update`. PRD, guide and README match.

## [1.7.0] - 2026-11-19

### Added

- `/<prefix>scopeit`: work skill that creates or updates the project PRD (create: purpose, users, scope, non-goals, one question at a time with repo proposals the user accepts; `skip` leaves `TBD — not stated by the user`; the file is always written; optional deepening and a `/<prefix>planit` offer on first create. Update: one before/after change at a time, written after acceptance). It never writes `harness.config.json`. `skip` ends the whole dialog; the `TBD` / `None stated` markers stay in English; the PRD title name comes from the README heading, manifest or directory.
- `references/prd-template.md`: fixed PRD headings and the `TBD` rule.
- Architect: one reply line when a decision depended on a `TBD` PRD section; `TBD` is no constraint.
- Rule packs `csharp` (`language.md`, `project.md`, `tests.md`), `aspnetcore` (`web.md`, `blazor.md`, `tests.md`) and `efcore` (`data.md`) for C# 14 / .NET 10 / ASP.NET Core 10 / EF Core 10. Version-specific rules start with a `net10.0` condition; `csharp/language.md` forbids features above the project's `LangVersion`.
- `/<prefix>setit-se` detects the three packs (`.csproj`, `.sln` / `.slnx`, SDK and package references, including `Directory.Packages.props`).
- `packs/ux-a11y/react-native.md`: WCAG 2.2 AA rules for React Native files (`.tsx` / `.jsx` importing `react-native`): accessible names and `accessibilityRole` on pressables, `accessibilityState`, labelled `TextInput`, `Image` labels, no `allowFontScaling={false}` in new code, announced async messages, `Modal` with `accessibilityViewIsModal`. The pack is installed with the other ux-a11y rule files.

### Changed

- `/<prefix>setit-se` no longer asks product questions in step 2 (it only detects the PRD). With no PRD, its new last step runs the `scopeit` create procedure and registers `docs/prd.md` in `agents.docs` and the `product` line.
- `references/AGENTS.md` (the project `AGENTS.md` template) lists `/<prefix>scopeit`; setup guide lists all work skills.
- UI stack now includes Razor or Blazor in an ASP.NET Core tree. `ux-a11y/a11y.md`, `states.md` and `touch-i18n.md` also match `**/*.razor` and `**/*.cshtml`. PRD and setup guide list the new packs.
- `packs/ux-a11y/a11y.md`: marked as web DOM rules; React Native files follow `react-native.md`.

## [1.6.0] - 2026-11-18

### Added

- `/<prefix>designit` "learn conventions" (`naucz się konwencji`, `learn conventions`, `ux-conventions`): the Designer scans the project UI and writes `docs/designs/ux-conventions.md` (about 50 lines, `path:line` evidence, section **Deviations from ux-a11y**). Offers no `/<prefix>planit` / `/<prefix>runit` in this mode.
- `references/ux-conventions.md`: template of the conventions file.
- `references/AGENTS.md`: the `/<prefix>designit` row mentions the "learn conventions" mode.

### Changed

- Designer (`agents/designer.md`): third contract, `Conventions-file`. In the spec and design-file contracts it reads the file when it exists; the file beats the generic WCAG / HIG baseline in what it describes; decisions based on it end in `(ux-conventions)`. Deviations from `ux-a11y` enter the file only after user approval (proposals in critical / autonomous).
- Consultant (`agents/consultant.md`): a `ux-a11y` rule listed under **Deviations from ux-a11y** in a `status: ready` conventions file is not a finding. Matched by the quoted rule text; the Consultant may read that file. The Designer keeps headings and quoted pack rules verbatim whatever `agents.contentLanguage` is.

## [1.5.0] - 2026-11-18

### Added

- `/<prefix>designit`: the Designer designs UX/UI only, before the spec, and writes `docs/designs/<slug>.design.md` in the repo. Reads and writes no tracker, creates no spec, prompt or log, uses no git. Needs `agents.designer.enabled`; otherwise `BLOCKED`. Offers `/<prefix>planit … <path>`.
- `references/design.design.md`: template of the design file (`id`, `title`, `status` `draft` | `ready`; UX/UI sections, `D<n>` decisions, `UX:` criteria).

### Changed

- Designer (`agents/designer.md`): second contract, `Design file: <path>` (writes only that file, `D<n>` inside it, `ready` after acceptance or write).
- Architect (`agents/architect.md`): input `Design: <path>`. Writes `ui: true`, the UX/UI decisions section and `UX:` criteria from the file; conflict is a `Q<n>`; `draft` asks (interactive), `BLOCKED` (critical) or `Q<n>` (autonomous); logs `design: <path>`; never edits the file.
- `/<prefix>planit`, `/<prefix>runit`: accept a design file the user names and pass `Design:`; the Designer stage is skipped when the spec has a UX section. `/<prefix>runit` with a design file for a task that already has a spec stops with `BLOCKED` (rebuild with `/<prefix>planit <KEY> <path>`) instead of ignoring the file, unless the spec log already has `design: <that path>`. Several keys plus a design file is `BLOCKED` in both skills (fan-out would drop the file).
- Designer description and opening line name both contracts (spec and design file).
- `references/spec.feature.md` no longer says the Architect never writes the UX/UI heading (it does from a design file); `references/log.log.md` shows the `design:` row; the `/<prefix>setit-se` Designer switch question says `/<prefix>designit` needs it.
- `/<prefix>setit-se`, `src/cli.js`, `references/AGENTS.md`: `designit` in generation, prefix cleanup, host commands, `invokePrefix` and the consumer skill list.

## [1.4.1] - 2026-11-18

### Fixed

- `references/harness.config.md`: `agents.designer.enabled` on the first `/<prefix>setit-se` run is asked once (recommended `true` when a UI stack was detected), not written without a question. Matches `/<prefix>setit-se` and the PRD.
- Designer in `interactive`: approval of a **new** UX section can now arrive as `User approval:` from `/<prefix>planit` / `/<prefix>runit` (before, only a change to an existing section was forwarded, so a rerun could stop again on the same section).
- `references/spec.feature.md`: no placeholder `## UX/UI decisions` heading. A spec copied from the template with `ui: true` kept that heading, so `runit` skipped the Designer stage and the `doit` / `checkit` gate let the task through.
- `runit`, `grillit`, `references/session-fanout.md`: role lists name the Designer (same mode as the run; no persona interviews; allowed as a subagent in a fan-out child).

## [1.4.0] - 2026-11-18

### Added

- Designer agent (`agents/designer.md`): for a spec with `ui: true` and `agents.designer.enabled: true` it adds the **UX/UI decisions** section, `UX:` acceptance criteria and `D<n>` log rows. Same modes as the Architect; read-only on application code; no git; status unchanged. Run by `/<prefix>planit` and `/<prefix>runit` (stage 1b), not by the Architect.
- Spec frontmatter `ui` (`true` | `false`, absent = `false`), set by the Architect; spec and log templates updated.
- `harness.config.json` `agents.roles.designer.model` and `agents.designer.enabled`; `modelSuggest.designer` in `hosts.json` (equal to `implementer` on every host). `/<prefix>setit-se` asks the Designer model per host, migrates a config without the role, and asks whether to enable the Designer.
- Manual test scenario for the Designer (`docs/archive/designer-agent/manual-test.md`).
- Rule pack `ux-a11y` (`a11y.md`, `states.md`, `touch-i18n.md`): measurable WCAG 2.2 AA, state and touch-target rules scoped to UI files, generated by `/<prefix>setit-se` when a UI stack is detected. Consultant treats a violation as `must-fix`.
- `scripts/record-change <task> --text <one line>`: adds the change to `CHANGELOG.md` (Unreleased, Changed) when `agents.reportChange` is not `false`. With `false` it prints `UNCHANGED` and writes nothing; the flow does not stop.
- `harness.config.json` `agents.reportChange` (boolean, default `true` when missing).

### Changed

- `/<prefix>doit` and `/<prefix>checkit` stop a task with `ui: true`, the Designer enabled, and no UX section: `BLOCKED: <KEY> needs the Designer stage — run /<prefix>planit <KEY>`. `/<prefix>shipit` children start at the Designer stage when it is missing.
- Five product agents instead of four (`references/AGENTS.md`, `/<prefix>setit-se` role tables and generation, Codex TOML for the new role).
- `commit-task` adds a changed `CHANGELOG.md` by itself when `agents.reportChange` is `true` or missing. With `false`, an invalid value or no `node` it adds nothing extra and does not stop; listed paths, `CHANGELOG.md` included, are always committed.
- `record-change` places the Unreleased section above the first `## ` heading of any form (`## 1.2.0`, `## v1.2.0`), and reuses a plain `## Unreleased`.
- Reviewer, Architect and `checkit`/`shipit` texts say "change record"; the Reviewer calls `record-change` after acceptance and no longer lists `CHANGELOG.md`. Implementer and `doit` keep the explicit "do not edit `CHANGELOG.md`", now also over project rules that ask for a changelog line.

## [1.3.3] - 2026-11-18

### Fixed

- `/<prefix>setit-se` work skills: the frontmatter `name:` is the bare `<prefix><name>` (for example `_doit`), no leading `/`. The step said "(the slash command)", so a generated copy could read `name: /_doit`, and the host then invoked `//_doit`.

## [1.3.2] - 2026-11-17

### Changed

- `/<prefix>runit` with several keys and no spec: not `BLOCKED`; each child starts at Architect. With git disabled, several `runit` keys run in this session in dependency order from `fanout-plan` (`mode: sequential`), not in the order given; a sibling `depends` found by Architect sends the key back to `waiting`. No dependency ordering in a parallel `runit` fan-out (git enabled): a sibling `depends` already in the spec means the key is not started, and one found by Architect stops that child after the Architect stage; both are `BLOCKED` (rerun after the dependency is merged). Dependency-ordered automation stays `/<prefix>shipit` with specs written beforehand. Removed contradicting texts (`runit is one task` block, PRD stops list). `shipit` keeps its missing-spec `BLOCKED`.
- `/<prefix>doit` and `/<prefix>checkit` with several keys and git disabled: run in this session in dependency order from `fanout-plan` (`mode: sequential`), not in the order given. With git disabled this holds on every host, `manual` included (no per-key commands are printed).

### Fixed

- Architect no longer stops on an open `depends`: it writes the spec and records the dependency, so dependent tasks can be specced ahead for `/<prefix>shipit`. Implementer and Reviewer still gate on it.
- `/<prefix>runit`: dependency gate right after its Architect stage (before `start-task`): an open `depends` is `BLOCKED` and the spec stays in the launch checkout, so the rerun does not re-run Architect or reuse a worktree cut from the old base. Resolve reads the task worktree copy when a seh worktree exists.
- Fan-out and `/<prefix>shipit`: a child waiting on the user (open `Q<n>`, interactive acceptance) counts as running; its dependents keep waiting and the run report waits for it. Only a final `BLOCKED:` drops a key.
- Git disabled (`sequential`): a `Q<n>` is answered in the same session and the key continues; it is no longer dropped.
- `/<prefix>shipit` resolve checks `pr-state` first: a merged key is skipped without a spec check, so a rerun no longer reports it `run /<prefix>planit first` when its spec is only on the base branch.
- `/<prefix>runit` with no local spec (files / read-only tracker, git enabled) checks `pr-state` before Architect: an open PR is `task is already done`, a merged one `task is already merged`, so a rerun after `return-to-base` no longer specs the task again.
- `/<prefix>shipit` on the desktop host: a key at `in progress` / `implemented` / `in review` with no live session is planned again (its child resumes at the first missing stage) instead of staying `running` forever. A `runit` run that starts at the Reviewer stage gets `Worktree:` from `start-task` (idempotent). The run report drops the always-zero "question pending" count.
- Fan-out: `/<prefix>planit` with several keys no longer reports a key without a spec as `BLOCKED: run /<prefix>planit first`; its child writes the spec. Only `doit`, `checkit` and `shipit` keep that stop.
- `manual` hosts: printed per-key commands carry the user's mode words (for example `samodzielnie`). The fan-out end report asks nothing in `autonomous` mode.
- Reviewer auto-merge (`Auto-merge: yes`): after resolving a conflict with the base branch, the project's test/lint/typecheck runs before `push-task`; failing checks are `BLOCKED` with no merge. Up to 3 conflict-resolution attempts (was 1), since the base moves while sibling tasks merge.
- `references/harness.config.md`: ADO field-map values are explained in place instead of linking to a repo planning doc that is not installed in consuming projects.

## [1.3.1] - 2026-11-17

### Changed

- Skill names swapped. `/<prefix>shipit` is now the parallel, dependency-ordered, auto-merge skill for many specced tasks (was `/<prefix>runit`); `/<prefix>runit` is now the single-task pipeline Architect → Implementer → Reviewer (was `/<prefix>shipit`). Children started by `shipit` run `/<prefix>runit <KEY>`; the run report is `docs/run-reports/<YYYY-MM-DD-HHMM>-shipit.md`; `fanout-plan` accepts both names as before. Migration: replace old `/shipit` with `/runit`, and old `/runit` with `/shipit`. `/<prefix>setit-se` regenerates both skills on the version change.

### Fixed

- `.seh/scripts/ado` no longer stops with `BLOCKED: this directory is not a git repository` in a project without git (git disabled). It reads `harness.config.json` and `harness.credentials.local.json` from the project root, and from the main checkout only when run inside a git worktree, the same as `jira`.

## [1.3.0] - 2026-11-17

### Added

- `.seh/scripts/merge-pr <task>`: `gh pr merge <number> --squash` for the open PR of the task branch into `agents.baseBranch`. Conflict, missing PR, and gh failures are `BLOCKED:`; an already merged PR is `UNCHANGED`. No `--auto`, `--admin`, `--delete-branch`, rebase, or force.
- `.seh/scripts/pr-state <task>`: read-only `state: merged|open|none` (with `url:`, and `merged_at:` / `merge_commit:` when merged) for `<task>` or `<task>-N` into the configured base.
- Reviewer merge step (opt-in): with launch line `Auto-merge: yes`, after `open-pr` the Reviewer runs `merge-pr` (one `update-from-base` retry on conflict), then `return-to-base`. `/<prefix>shipit` forwards the line only together with `Fan-out child: yes`; a user-launched run never merges. Default behaviour is unchanged.
- `/<prefix>runit` work skill: many specced tasks (named keys, or all `todo` tasks in a files / read-only tracker) run as one `/<prefix>shipit` session each in parallel, with auto-merge into `agents.baseBranch`. A task with `depends` starts after its dependency is merged (`pr-state`). One go-ahead question; `manual` hosts print one command per ready key and recompute on rerun. Writes a run report to `docs/run-reports/<date>-runit.md` (not committed, never sent to Jira/ADO). `fanout-plan` accepts `--skill runit`; `references/session-fanout.md` allows `Auto-merge: yes` in the child prompt for `runit` only.

## [1.2.1] - 2026-11-14

### Fixed

- `references/harness.config.md`: ADO field-map link pointed at the removed `docs/azure-dev-ops/spec.md`; now `docs/azure-dev-ops/README.md`.

## [1.2.0] - 2026-11-14

### Added

- Session fan-out for multi-key runs. `/<prefix>planit`, `/<prefix>doit`, `/<prefix>checkit` and `/<prefix>shipit` given two or more keys plan with `.seh/scripts/fanout-plan` (`ready`, `waiting`, `blocked`, default `--max 4`). On the Claude Code desktop app each key starts as its own session (`references/session-fanout.md`). Other hosts (`sessionSpawn: manual`) print one command per key. Without git, the planner returns `sequential` and keys run one after another in the current session. Manually tested on each host.
- Optional git. An empty `agents.baseBranch` disables git for the harness: agents and skills skip branch, worktree, commit, push, PR, and return steps. `start-task` prints `worktree: <launch checkout>`, multi-key runs are sequential, and a task is done when accepted and written to files. `/<prefix>setit-se` asks for the base branch (suggested `dev`) and can leave it empty.
- Azure DevOps Boards tracker in full write (`agents.tracker.kind: "ado"`). `.seh/scripts/ado` provides `meta`, `get`, `create`, `set`, `comment`, `transition`, and `link` over WIT REST 7.1, with the PAT in `harness.credentials.local.json`. `/<prefix>setit-se` adds, changes, and removes the tracker. Spec, prompt, and log live on the work item; HTML fields are read as plain text. Status changes go to mapped state names. Read-only mode is listed under 1.1.0.
- Codex as the fourth host: a `codex` row in `references/hosts.json` plus format adapters (`references/codex-adapters.cjs`), no second template tree. New optional row fields: `agentFormat`, `hooksMatcher`, `invokePrefix`, `skillHide`, `rulesIndex`.
  - Skills install to `.agents/skills`. A skill is invoked as `$<prefix>setit-se` (or picked in `/skills`); Codex has no `commandsDir`, and nothing is written under `~/.codex/`. Skill text uses the row's `invokePrefix`.
  - Agents are TOML in `.codex/agents/<name>.toml` (`name`, `description`, `developer_instructions`; `model` only when set, otherwise the session model is inherited). A Codex subagent inherits the parent sandbox, so Consultant read-only is instruction text only.
  - Work skills get `<skill>/agents/openai.yaml` with `policy.allow_implicit_invocation: false`.
  - Rule packs go to `.codex/rules/*.md`, and `/<prefix>setit-se` keeps one seh-managed section in `AGENTS.md` that points at them. Path scoping is soft; content outside the section is untouched.
  - `seh install` merges the update check into `.codex/hooks.json` (`SessionStart`, matcher `startup|resume`). It runs only in a trusted project after the user reviews it in `/hooks`; setup says so. `scripts/check-update --host codex`.
  - `seh uninstall` removes only seh-owned entries from `.agents/skills`, which other tools also read.
  - `modelSuggest`: architect `gpt-6-sol`, implementer, reviewer and brainstorm `gpt-6.1-sol`, consultant `gpt-6-luna`. Availability per account is unverified; "no change" omits `model`. Reasoning effort is not configured.
  - `/<prefix>grillit` no longer takes the host from a `skillsDir` shared by several rows (`.agents/skills`): it uses the tool it runs in, or asks once. On Codex the brainstorm model is requested in the persona launch prompt (`Use model <id>.`); the Codex docs name no per-launch model parameter, so the runtime may not honour it.

### Fixed

- Codex: `$_setit-se` stopped with `BLOCKED: seh install has not been run here` although the install was complete. With the default prefix `_`, the model put the typed invocation into a shell path check, and the shell read `$_setit-se` as `$_` plus `setit-se`, so every `skillsDir` looked empty. The entry check now names the skill directory `<prefix>setit-se`, tells the model to test the literal quoted path and never to put the typed invocation in a shell command, and says a missing git repository is git disabled, never `BLOCKED`.

## [1.1.0] - 2026-11-13

Version reset from `2.0.0`: seh has no production users yet. First changelog entry.

### Added

- OpenCode slash commands. OpenCode does not turn skills into `/` commands, so `/_setit-se` did not exist there. The host table now has `commandsDir` (`.opencode/commands` for OpenCode, `null` elsewhere).
  - `seh install` writes `<commandsDir>/<prefix>setit-se.md` from `references/host-command.md`, a thin wrapper that loads the skill and passes `$ARGUMENTS`. A prefix change moves it. `seh uninstall` removes it.
  - `/<prefix>setit-se` writes the same wrapper for each work skill.
  - Each command names its host row (`Host: <id>`). `/<prefix>grillit` takes the host from that line before matching `skillsDir`, because OpenCode also loads `.claude/skills` and could otherwise pick Claude model ids. Persona and facilitator launches pass the brainstorm model explicitly.
- OpenCode work skills get `disable-model-invocation: true`, as on Cursor. The model no longer starts `/<prefix>shipit` and the others on its own. The host commands still load them by id. A copy without the field counts as missing, so a later `/<prefix>setit-se` repairs it.
- `/<prefix>setit-se` repairs incomplete host trees on a later run. If a live agent, work skill, or host command is missing while the version and prefix are unchanged (for example a new host row or `commandsDir`), it regenerates them and names the missing paths.
- Jira and Azure DevOps read-only mode (`agents.tracker.readOnly`). seh only reads the tracker; spec, prompt, log, and status live in repo files. Every write verb of `.seh/scripts/jira` and `.seh/scripts/ado` is `BLOCKED:`.

### Changed

- `/<prefix>setit-se` tracker flow: pick the tracker (files, Jira, Azure DevOps), then the read-only question, then the connection, token, and mapping. Read-only maps only `blocker` and `fetchFields`.

### Fixed

- OpenCode `modelSuggest` and the config skeleton mixed model generations (`anthropic/claude-opus-4-5`, `anthropic/claude-haiku-4-5`). They now use `anthropic/claude-opus-5-5` and `anthropic/claude-haiku-5-5`. Existing `harness.config.json` values are not changed.
- OpenCode skipped the `architect`, `implementer`, and `reviewer` agents ("agent file skipped"): a string `tools:` is invalid there. `/<prefix>setit-se` now removes `name` and `tools` from OpenCode agent copies (the name comes from the file) and keeps `mode: subagent`. A copy in the old shape counts as missing, so a later run repairs it without a version bump.
- OpenCode showed `Plugin failed: …/.opencode/plugins/seh-check-update.js` on every start. The plugin now uses the OpenCode V2 shape: a default export `{ id, setup }`, events from `ctx.event.subscribe` (`session.created`), and the notice added through `ctx.session.instructions.entry.put` (key `seh-update`). Top-level sessions only. The check runs for each new session (so a long-running OpenCode server sees a later release), uses the script's 24h cache, and never blocks OpenCode.
- `seh install` without `--prefix` reset an existing project to `_`. It now keeps the prefix in `.seh/PREFIX`, so updating no longer renames the skills. `_` is used only on a first install or when `.seh/PREFIX` holds a disallowed value.
- Autonomous `/<prefix>shipit` asked the user at the end. Architect now fixes a clear misspelling in a requested name (for example `substract` → `subtract`) in `critical` / `autonomous` and records it as `Q<n>`, and never leaves a choice open for the user. The autonomous final report lists decisions and asks nothing.

- `jira meta` and `ado meta` listed every custom field on the Jira site or in the ADO organization, so `/<prefix>setit-se` offered fields that the project does not use (for example ones left over from another project). Jira now takes fields from the project’s create metadata per issue type, with paging. ADO takes them from the project’s work item types. A field appears once even when several types have it.
- Skills and agents named Claude Code tools (`Agent tool`, `wrap_up`, `WebSearch`), which Cursor and OpenCode do not have. The text now says what to do (launch Consultant as a subagent, search the web, end-of-turn summary) without naming one host’s tool.

### Removed

- `agents.tracker.artifactsOnTrackerOnly`. A tracker in full write keeps spec, prompt, log, and status only on the issue or work item, never in repo files. The setit-se question for it is gone. A leftover key in an existing config is ignored.
