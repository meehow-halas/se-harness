# 01: Status script, test command, agents

## Goal
Two scripts. `close-task` does the file work after acceptance in one call. `set-status` makes every status change during implementation and review. It refuses an illegal step, missing log evidence, red tests or a `done` on a task that is not closed, in the same way for file, Jira and ADO status.

## Scope in
- `scripts/set-status` and its test.
- `scripts/close-task` and its test.
- Config key `agents.testCommand`, its template, its PRD text and its `/<prefix>setit-se` question.
- Implementer, Reviewer, orchestration and skill text that writes or describes a status change.
- Version ownership during a task (Q7): the consumer `references/AGENTS.md`, the Architect, the Implementer, the Reviewer and the PRD.
- PRD: remove the status half of the Deferred item "Status or log helpers for the files tracker", keep log helpers deferred, describe the script, add a Decisions entry.

## Scope out
- Hooks, run ids and receipts' consumers (stage 03). This stage writes the receipt only.
- A log-writing helper.
- The Architect's first `todo` and tracker `create`.
- The reset in `docs/archive/backlog/planit-reset-status-after-implemented.md`.

## Decisions
Q2, Q4, Q7, Q8, Q9, A2.

## Detailed plan
Command: `set-status <task> <step> [--run <id>]`. `<step>` is one of `"in progress"`, `implemented`, `"in review"`, `done`. These are step names; the script maps them to `agents.statuses`, or to the tracker step (`inProgress`, `codeReview`, `inReview`, `done`).

Allowed transitions, matching the current agent rules:

| To | From |
|----|------|
| `in progress` | `todo`, `in review` (open ❌), `in progress` (resume, `UNCHANGED`) |
| `implemented` | `in progress` |
| `in review` | `implemented`, `in review` (later round, `UNCHANGED`) |
| `done` | `in review` |

Evidence, read from the store where the log lives:

| To | Required |
|----|----------|
| `in progress` | spec and prompt exist |
| `implemented` | a `phases:` entry; a `C<phase>: <verdict>` item for every phase of the newest one; a close-out row; the project version is unchanged since the task started; tests pass |
| `in review` | nothing beyond the transition |
| `done` | a Reviewer report row later than the newest `implemented` work; no open ❌ in it; the task is closed (`close-task`); tests pass |

- The log row must therefore be written before the status. Today the Implementer sets the status first and then appends the row (`agents/implementer.md`, step 4). Change that order, and the Reviewer's where it differs.
- Read the exact row formats from `references/log.log.md`, `agents/implementer.md` and `agents/reviewer.md`. If the Reviewer's row has no form a script can read reliably, define one short fixed line for it in `agents/reviewer.md` and the PRD.
- Tests: run `agents.testCommand` in the task worktree (the launch checkout when git or `worktree` is off). Exit 0 passes. Anything else prints `BLOCKED: tests failed (exit <n>) …` with the path of the saved output. Never change the status on a refusal.
- `agents.testCommand`: a non-empty string is the command, `false` means the project has no tests (the output says `tests: none`), missing or empty is `BLOCKED: no test command — run /{{prefix}}setit-se`. It is a shared project key, not a local override: a local value would let one user weaken the gate. The PRD must say that the string is run by the shell and comes from the committed config.
- Store: use the existing rule (bound task and `agents.tracker.write.status`) and call the existing `jira` / `ado` `transition` verbs. A `null` map stays `UNCHANGED` and still counts as a successful step.
- With tracker status ON, `done` is set after the last enabled git operation, as today. Files are already archived then, so the script must also find the task under `docs/archive/`.
- Receipt on `OK` and `UNCHANGED`: `.seh/local/receipts/<task>.json` in the launch checkout, also when called from a task worktree, with task, step, store, time, run id if given, test exit code and the hash of the log it checked. `.seh/local/` is already gitignored.
- `setit-se`: ask once when the key is missing, propose a command detected from the repo, write the answer. Add the key to the parameter-change table. In a workspace the key is per project.
- Allowlist: if the permission setup lists seh scripts one by one, add both scripts.
- `close-task <task> --text <one line: what changed> [--done <other task>]`, run by the Reviewer after acceptance, replaces items 3, 3a and 3b of *After acceptance*. It calls `record-change`; moves the spec, prompt and log to `docs/archive/` with the same names and unchanged content; and calls `archive-design` for each `design:` row of the log, passing `--done` on. It works in the task worktree, or in the launch checkout when git or `worktree` is off.
  - It can be run again: a part already done is skipped, the changelog gets no second entry for the same task, and a run that failed halfway is completed by the next one. A missing file (a task kept in the tracker) is not an error. `agents.reportChange: false` and `design: kept` are not errors either.
  - It writes a `closed` entry to the task's receipt, with what was recorded and moved.
- `done` requires that entry and no spec, prompt or log of the task left in the active folders. The refusal names what is missing and the `close-task` command. It is the same for a status in a file, Jira and ADO.
- New order after acceptance, in `agents/reviewer.md`: review row in the log, `close-task`, version bump, `set-status done`, then the enabled git operations, so the commit carries all of it. With tracker status ON, `set-status done` comes after the last enabled git operation, as today. With git off the order ends at `set-status done`.
- Who closes: the session that runs the pipeline launches the Reviewer with the lines from `references/orchestration.md` only. It must not narrow the job (for example "report only", "do not write the log or the changelog"), and must not write a Reviewer row, run `close-task` or set `in review` / `done` itself. When a Reviewer comes back without its log row or status, launch it again for the missing part. Put this in `references/orchestration.md` and, in one sentence, in the `runit` and `checkit` skills, because the skill file is the one that is always loaded. `implemented` is set before the Reviewer is launched.
- Version rule, in `references/AGENTS.md` (the file every session of a consuming project loads, so it works even when an agent skips its role file): during a seh task only the Reviewer changes the project version, after acceptance; no role asks the user about a bump or its level; this wins over a project rule that asks for a bump with every change or for approval of the level. It covers seh tasks only, not a release the user asks for.
- Reviewer, item 3c of *After acceptance*: choose the level itself, minor and major included, with no question in any mode. Put the version, the level and a one-line reason in the report and in the log, so the user can correct it before a release. When the project has no bump rule, bump nothing. Take the shipped paths, the version files (for example a lock file that mirrors the version) and the one-bump-per-unreleased-set rule from the project's rules, not from the directory list of the seh repo that is hard-coded there today.
- Architect (and Designer): a spec, a prompt and their `Q<n>` decisions hold no bump, level or target version, and the Architect does not ask about them, even when project rules describe versioning. Reason: specs are implemented in any order, so a version fixed in a spec is out of date when its turn comes; the Reviewer sets it from the state at acceptance. The spec does state the facts the Reviewer needs: what existing behaviour, config or public contract is removed or changed incompatibly. Versions of dependencies, runtimes and APIs stay in specs as before, and so does a task whose subject is versioning itself.
- Specs written earlier: the Implementer and the Reviewer ignore a line that plans a bump or asks for its approval. It is not a requirement, an acceptance criterion or a gap. Do not rewrite those specs.
- Version check, the same for every tech stack and with no config key: on the first `in progress` the receipt stores the project's own version from every known version file in the task's checkout, as a map of path to value; a resume or a fix round keeps the stored map. `implemented` is `BLOCKED:` when a stored value differs, and the message names each file and says to restore it because the Reviewer bumps after acceptance.
  - Known files: `package.json`; `pyproject.toml` (`project` or `tool.poetry`); `*.csproj`, `*.fsproj`, `*.vbproj` and `Directory.Build.props` (`Version`, `VersionPrefix`, `AssemblyVersion`, `FileVersion`); `Cargo.toml` (`package`, `workspace.package`); `pom.xml` (the project's own version, not the parent's or a dependency's); `build.gradle`, `build.gradle.kts`, `gradle.properties`; `composer.json`; `pubspec.yaml`; `VERSION`. Keep the list in one place in the script.
  - Monorepo: files are found at any depth inside the seh project and compared one by one. Use the files git tracks; with git off, walk the tree without dependency and build output directories. In a workspace only the task's own project is scanned.
  - Not a bump, so it passes: a changed dependency version; a version file added, moved or deleted by the task; a value that equals the one on the base branch (a merge from base brought it in).
  - A file that cannot be parsed, or a project with no known file, is skipped with a note in the output. It never blocks.
- Reviewer in a monorepo: bump only what the task changed. Apps with their own version: each changed app, each with its own level. One shared version: that one, once. A shared library: the library if it has a version; the apps that use it only when the project's rules say so. When the rules do not settle it, take the narrowest option, do not ask, and say so in the report.

## Acceptance criteria
- [x] Every allowed transition changes the status; every other pair is `BLOCKED:` and leaves the store unchanged.
- [x] `implemented` is refused when one phase of the newest `phases:` entry has no Consultant verdict, and when there is no close-out row.
- [x] `done` is refused without a Reviewer row, with an open ❌, and when the only Reviewer row is older than the last fix round.
- [x] A red test command refuses `implemented` and `done`, the status stays unchanged, and the output path is printed.
- [x] Missing key refuses, `false` passes with `tests: none`.
- [x] The script uses configured status strings; the fixture uses non-default ones.
- [x] `done` is refused when the spec, prompt or log is still in an active folder and when there is no `closed` entry; the message names the missing part. It passes after `close-task`, in all three stores.
- [x] `close-task` records the change and archives the spec, prompt, log and design files in one call, with git on and off; a second run changes nothing; a run interrupted after any part is completed by the next one; the changelog has one entry.
- [x] `close-task` passes for a task without local files, with `agents.reportChange: false`, and with a design another unfinished task still uses.
- [x] `agents/reviewer.md` has the new order, and the launch rule is in `references/orchestration.md`, `runit` and `checkit`.
- [x] File, Jira and ADO stores pass the same cases, with only the HTTP boundary stubbed. (accepted by the user 2026-12-16: `close-task` has 2 cases each for Jira and ADO)
- [x] A receipt from a worktree call lands in the launch checkout; a refusal writes none.
- [x] `agents/`, `skills/` and `references/` contain no instruction to set these statuses by editing the file or calling `transition` directly. (accepted by the user 2026-12-16: the one-time status migration in `setit-se` still asks for a hand edit; *Move on binding* keeps the existing status)
- [x] `implemented` is refused when a project version changed since the first `in progress`, also after a resume, and the message names the file. Tested for every known file type, with the status unchanged on refusal.
- [x] Monorepo fixture with several ASP.NET Core apps and one app in another stack: a changed version in one nested app is refused and only that file is named.
- [x] These pass: no version change; a changed dependency version; a new app with its first version; a value brought in from the base branch; a project with no known version file; a file that cannot be parsed (with a note).
- [x] `agents/architect.md` forbids a bump, level or target version in the spec, prompt and questions, gives the reason, and asks for incompatible changes to be stated as facts.
- [x] The Implementer and Reviewer texts say to ignore a planned bump in an existing spec.
- [x] Live check in a scratch project whose `AGENTS.md` asks for approval of a minor bump: `planit` for a new feature gives a spec, prompt and questions without a bump, level or target version.
- [x] The Reviewer text covers the monorepo cases: own versions, one shared version, a shared library, and unclear rules.
- [x] `references/AGENTS.md` states the version rule and that it wins over project rules; no text in `agents/`, `skills/` or `references/` tells a role to ask the user about a bump or its level.
- [x] The Reviewer text has no hard-coded list of seh directories for the bump, and requires the version, the level and the reason in the report.
- [x] `docs/prd.md` describes the script, the key and the version rule, and the Deferred list has only the log helper.

## Verification
1. `node --test scripts/set-status.test.js scripts/close-task.test.js`
2. `node --test scripts/jira.test.js scripts/ado.test.js scripts/config.test.js scripts/record-change.test.js scripts/archive-design.test.js`
3. `npm test`
4. Live `planit` in a scratch project, with the resulting spec quoted in the report

## Files
`scripts/set-status`, `scripts/set-status.test.js`, `scripts/close-task`, `scripts/close-task.test.js`, `scripts/record-change`, `scripts/lib.sh`, `scripts/config.cjs`, `references/harness.config.json`, `references/harness.config.md`, `references/AGENTS.md`, `references/orchestration.md`, `agents/architect.md`, `agents/designer.md`, `agents/implementer.md`, `agents/reviewer.md`, `skills/{setit-se,doit,runit,checkit}/SKILL.md`, `docs/prd.md`, `CHANGELOG.md`.

Version: do not bump `package.json`. Collect changelog lines under an `Unreleased` heading; the version is agreed in stage 05 (Q5).

## Depends on
Nothing.
