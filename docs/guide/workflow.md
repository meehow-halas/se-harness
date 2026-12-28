# Skills, agents, and modes

[← README](../../README.md) · Contracts in full: [`docs/prd.md`](../prd.md)

## Skills

Consultant is **not** a slash skill. The Implementer launches it. Single-stage skills do not chain; `/_runit` runs the full path for one task per session, and `/_shipit` runs many `/_runit` sessions to merged.

If Architect needs a persona round, work skills **stop and ask** `/_grillit`. `/_runit` does not run that round itself.

| Skill | When | What happens | Example |
|-------|------|----------------|---------|
| `/_setit` | First config (harnesses first, then models for the selected ones); later harnesses on request, models, packs, base branch, [what SE Harness may do](setup.md#what-se-harness-may-do), tracker | One question at a time; generate live files; does not commit. See [`/_setit`](setup.md#_setit). | "change the architect model" · "stop pushing" · "connect Jira" · "connect Azure DevOps" |
| `/_planit` | Spec only | Architect once, then the Designer when the spec has `ui: true` and `agents.designer.enabled` is `true`; offer next step; **do not start it**. Optional: a design file from `/_designit` (path or slug) — the Architect takes the UX from it and the Designer stage is skipped | "write a spec for login" · "tighten the spec for 001-login" · "spec PROJ-12" · "spec login from docs/designs/login.design.md" |
| `/_designit` | UX/UI design only: before the spec, or a UI change to an unfinished task | Designer once. A change to an unfinished task goes into its spec; then offers `/_doit` or `/_runit`. Otherwise writes `docs/designs/<slug>.design.md` in the repo (status `draft` → `ready`). No tracker, no spec, no git. Needs `agents.designer.enabled`. Offers `/_planit` or `/_runit` with the file; **does not start it**. Intent "learn conventions": the Designer scans the UI and writes `docs/designs/ux-conventions.md` instead (see [Designer](#agents)); offers nothing after it | "design the login screen" · "rework docs/designs/login.design.md" · "learn the project's UX conventions" |
| `/_doit` | Spec and prompt already exist | One task or a list. Parent runs `start-task` and launches Implementer per task with `Worktree:`. Several keys: one session per key (desktop app), or one after another in dependency order (git disabled or `worktree` off). Ends with status `implemented` | "implement 001-login" · "implement 001-login and 002-logout" · "implement PROJ-12" |
| `/_checkit` | One Reviewer round per named task | Same worktree / parallel rules as `/_doit` | "review this" · "review 001-login and 002-logout" |
| `/_runit` | Full path, one task per session | Architect → (Designer) → Implementer → Reviewer, starting at the first missing stage; does not merge. Optional design file as for `/_planit`. Several keys: one session each, no dependency ordering (a task that needs a sibling stops `BLOCKED`, ask again later). Git disabled or `worktree` off: one after another in dependency order | "add password reset from spec through PR" · "run MT-01 MT-02 MT-03, don't ask me" |
| `/_shipit` | Many specced tasks to merged | Needs git with all four [operations](setup.md#git-operations) on, and a spec + prompt per task. Asks once for a go-ahead, then one `/_runit` session per task with auto-merge; a dependent task starts after its dependency is merged (into the base branch, or the [target branch](#target-branch) when you ask for one). Writes a run report to `docs/run-reports/` | "ship MT-01 MT-02 MT-03, don't ask me" · "ship all todo tasks" |
| `/_scopeit` | Project PRD | Creates or updates the PRD (`docs/prd.md`): purpose, users, scope, non-goals, then optional deepening. Create is also the last step of the first `/_setit`. Update shows before/after of one section at a time and writes after your OK. Never writes config. Agents treat `TBD` sections as no constraint; the Architect adds one line when a decision depended on one. | "update the PRD" · "fill in the TBD sections" |
| `/_learnthelesson` | A correction, fixed review comments, a resolved conflict or CI failure, a repeated mistake, a new way to verify the app found during implementation, "remember this" | Proposes [project lessons](lessons.md) and writes only what you accept; no commit. The one skill the assistant may start on its own, and then it only offers in one line. Also lists, changes, removes and merges lessons | "remember this" · "turn the review fixes into lessons" · "list the lessons" |
| `/_grillit` | Personae | CRUD members, app context, consult round; does not role-play. See [Brainstorm](brainstorm.md). | "consult this spec with the personae" · "build the app context" |
| `/_startit` | You do not know where to begin | Asks or reads your role, lists what that role can do with ready commands, and offers one; writes nothing and **does not start it** | "I'm a tester, what can I do?" · "I want to describe requirements" |
| `/_testit` | Manual tests (QA) for one task with a spec | Writes scenarios from the acceptance criteria to `docs/tests/<KEY>.test.md`, records `pass` / `fail` / `blocked`, and for a failed one offers `/_runit` with a ready bug description; **does not start it**. No git, no tracker write, no status change | "prepare tests for 001-login" · "T1 passed, T2 failed: the button does nothing" · "the spec of PROJ-12 changed, update the tests" |
| `/_moveit` | Move seh files between a project and a separate seh repo | Moves the files either way, removes the originals only after your yes; commits nothing. See [Move seh files](setup.md#move-seh-files-_moveit) | "keep only code in this repo" · "make api standalone again" |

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

## seh for your role

Not a developer? Run `/_startit` and say what you do. It works in a project where a developer has already installed and set up seh.

| Role | Start with |
|------|------------|
| Product owner / analyst | `/_scopeit` (product description), `/_grillit` (persona opinions), `/_planit` (task description) |
| Designer / UX | `/_designit` (needs the Designer enabled), then `/_planit` with the design file |
| Tech writer | `/_runit` with a documentation task: new or changed content, or an error to fix |
| Tester (QA) | `/_testit` (test scenarios and results), `/_runit` to report and fix a bug |

## Target branch

For a project that does not allow automatic merges into its main branch, a run can collect its whole scope on one dedicated branch instead of the base branch (`agents.baseBranch`): task branches start from it, task PRs go into it, and `/_shipit` merges them there. There is no config key: you ask for it in the request.

```text
"ship MT-01 MT-02 on a dedicated branch" → the name is generated, e.g. feature/payment-refunds
"ship MT-01 MT-02 into feature/refunds" → your name, existing or new
```

- **Which skills.** `/_runit`, `/_doit` and `/_shipit` accept a target. `/_checkit` starts no new one: it reviews against the target logged for the task. `/_planit` takes none. Without a mention everything works against the base branch.
- **Name.** A generated name is `feature/<slug>` from the run goal or the task titles; a taken one gets `-2`, `-3`. You see it before the branch is created (`/_shipit`: at the go-ahead). It cannot be the base branch.
- **Branch.** Created from the base branch, or reused when it exists, and pushed. With the `push` [operation](setup.md#git-operations) off it stays local.
- **Remembered.** The task log gets a row `target: <branch>`, so a later review or resumed `/_runit` or `/_doit` uses it without you naming it. `/_shipit` is the exception: name the branch again on every run.
- **What stays on it.** The code, and the spec, prompt, log and status kept in repo files, reach the target with the task PR (in a [separate seh repo](#separate-seh-repo) those files stay in the seh repo).
- **Dependencies.** With a target, a dependency counts only when its PR is merged into the target, or was merged into the base branch and the target already contains it. A status alone is not enough.
- **The base branch.** The target is not updated from it during a run, and SE Harness never merges the target into it. Ask at the start of a `/_shipit` run for a pull request from the target into the base branch and one is opened at the end; merging it is yours. Branch protection on the target is yours too.

| Stop | When |
|------|------|
| `<task> targets <logged> — rerun with that branch or without a branch` | You named another branch than the task log has |
| `<task> has work started without a target — rerun without a branch` | You named a branch for a task past `todo` with no logged target |
| `<KEY> targets <logged> — rerun /_shipit naming that branch` | `/_shipit` without a branch, for a task that has one logged |
| `<task> has a PR into <other>, not into <branch> — …` | The task's PR goes into a branch this run does not work against |

## Workspace

In a [workspace](setup.md#workspace-several-projects), open the assistant on the root.

- **Choosing a project.** Name it or the task: "add a health endpoint in api", `/_doit web/003-banner`. A skill takes the project from your words and the registry. Unclear: it asks once; with "don't ask me" it stops with `BLOCKED: project is ambiguous`.
- **Task names** are `<project>/<basename>`. Numbers are per project, so `api/001-…` and `web/001-…` are different tasks.
- **A request across projects.** "Add endpoint X in api and show it in web" gives one task per project; the `web` spec has `depends: [api/<basename>]`. `/_runit` stops after the specs and offers `/_shipit` or one `/_runit` per task.
- **Several keys** may span projects: `/_runit api/001-endpoint web/001-show`. A project with git or `worktree` off runs its tasks one at a time in your session.
- **`/_shipit`** needs all four git operations in every project with a task in the run. A `web` task starts after the `api` task it depends on is merged. The run report is written into each of those projects. A [target branch](#target-branch) has the same name in all of them.
- **`/_grillit`**, **`/_scopeit`**, **`/_learnthelesson`** work on one project: its members, PRD and lessons.
- **Scripts** by hand, from the root: `.seh/scripts/next-task --project api`.

Known limit: with a target branch, an old branch of the same name in a project outside the run can keep a dependency on that project from passing. Use a new branch name or delete the old branch.

### Separate seh repo

In a workspace with a [separate seh repo](setup.md#separate-seh-repo) you work as above. This has not been run end to end on a host before release. What differs:

- **Two repos.** Specs, prompts, logs, designs, tests, run reports and the changelog are read and written in `projects/<name>/`, never in a task worktree. Code, checks, version files and PRs stay in the project repo.
- **Saving SE Harness files.** `.seh/scripts/commit-artifacts` commits only the files it is given, on the base branch of the seh repo, and pushes them (as its [git settings](setup.md#git-of-the-seh-repo) allow). Skills call it after they write, the Implementer after `implemented`, the Reviewer after ❌ or `done`. There is no branch or PR there.
- **"Does not commit", "no git".** Where these docs say so about a skill or a run report (`/_designit`, `/_testit`, `/_scopeit`, `/_grillit`, `/_learnthelesson`), it is about project code. Here SE Harness files are committed and, by default, pushed without asking; turn that off with [`agents.artifactsGit`](setup.md#git-of-the-seh-repo).
- **After acceptance.** Commit, push and PR in the project (code and version files only), then `done`, then the seh commit. A failed push or PR leaves the task `in review`; run `/_checkit` again. PR texts and commit messages in the project do not mention seh or the review.
- **Merged by hand.** If you merged the PR before the task was `done`, the next review skips the project git steps only when the PR holds all of the task's work.
- **Failed seh commit or push.** It undoes nothing and does not stop the run; the report says why and how to retry. A rebase conflict or a clash with an uncommitted file is `BLOCKED:`; SE Harness never forces. The next call pushes waiting commits.
- **Dependencies.** `depends` needs `done` **and** a merged PR, also within one project; with git or the `pr` operation off in the dependency's project, `done` is enough ([Trackers](trackers.md#statuses)).
- **Changelog of the project.** SE Harness never writes it. When the project's rules ask for a line there, the report leaves it to you.

## Agents

Exactly six product agents. Brainstorm members are not agents and are not `@`-addressable. Interview defaults depend on the host (see [Models per host](hosts.md#models-per-host)); config stores a map, not one string per role.

| Agent | Job | Must not |
|-------|-----|----------|
| **Architect** | Spec + prompt + first log row, each on the tracker or in repo files per [write action](trackers.md#write-actions). Status stays `todo`. Read-only on application code. No worktrees. Writes the [gates](#gates). | Write app code; git; a file-by-file recipe |
| **Designer** | Only for a spec with `ui: true` when `agents.designer.enabled` is `true`. Adds the **UX/UI decisions** section and `UX:` acceptance criteria to the spec, plus `D<n>` log rows. Same modes as the Architect. Through `/_designit`: changes these parts of an unfinished task's spec when your request is about its UI (log row `ux change:`); otherwise writes one design file `docs/designs/<slug>.design.md` instead, with no tracker. Reads `docs/designs/ux-conventions.md` when it exists: it wins over the generic WCAG / HIG baseline in what it describes. `/_designit` "learn conventions" writes that file (about 50 rules with `path:line` evidence; `draft` → `ready`; deviations from `ux-a11y` only after you accept them). Read-only on application code; status unchanged. | Change requirements or Architect decisions; write app code; git |
| **Critic** | Fresh-eyes review of the Designer's draft (design file, or a spec's UX section), launched by `/_designit` and `/_planit`, never by the Designer. Positives and `must` / `should` / `nit` findings with evidence, `VERDICT: ready \| revise`. On `revise` the Designer revises once; an open `must` keeps a design file `draft`. Reads no Designer log or conversation. | Edit any file; talk to the user; git; tracker |
| **Implementer** | Implements the spec (`feature` or `bug`; a bug is reproduced before the fix). Own 2–6 phase plan. After each phase, launches Consultant, without stopping between phases. Before `implemented`, runs a close-out: every requirement met with evidence, or an open item in an allowed category. Calls `.seh/scripts/start-task` (worktree; does not switch your checkout; skipped with `worktree` off). Works under `Worktree:`. | Edit `CHANGELOG.md`; open the PR; invent architecture past Questions |
| **Consultant** | Code **quality** on the **phase diff**. Structured `CONSULT` report. Not a user skill. | Edit product code; talk to the user; judge spec compliance |
| **Reviewer** | Spec compliance (requirements + acceptance criteria) only, plus the reproduction evidence of a bug and the Implementer's close-out (challenges open items that lack an allowed category or evidence). After acceptance: [change record](setup.md#change-record) when on, then the enabled [git operations](setup.md#git-operations) (commit, push, PR) from the worktree. `return-to-base` **removes** that worktree; it does not switch your primary checkout. In a `/_shipit` session only: merges the PR through `merge-pr`. | Merge the PR outside `/_shipit`; judge the content of a Consultant `should-fix` |

### Architect

Writes the spec, the implementation prompt, and the first log row. Status stays `todo`; the Implementer moves it later. With Jira or ADO, each goes to the tracker or a repo file according to its [write action](trackers.md#write-actions). Read-only on application code; no git writes; no worktrees.

If a persona round is needed, Architect **stops and asks** `/_grillit`. It does not interview personae itself. When that skill returns **PART A**, Architect decides on every blocker, conflict, and gap, then continues the spec. Details: [Brainstorm](brainstorm.md).

### Implementer and Consultant

Consultant is **not** a slash skill. The Implementer launches it after **each** phase so cheap quality feedback happens during implementation, and Reviewer can stay on the spec and the Implementer's close-out instead of code quality.

The Implementer plans 2–6 coherent phases (a slice of behaviour, not one file), runs `.seh/scripts/start-task` (git worktree; your primary checkout stays put), sets status `in progress`, and does the work under `Worktree:`. The run goes from phase to phase without ending or reporting in between; only a `BLOCKED:` line or a `Q<n>` question stops it early. When all phases are done it runs the [close-out](#close-out), then sets `implemented`, which lets the Reviewer start. After a phase:

```text
phase work → Consultant pass 1
  no must-fix → next phase
  must-fix    → Implementer fixes only those ids → Consultant pass 2
                  closed → next phase
                  still open → debt protocol, then continue
```

```mermaid
flowchart LR
  phase[Phase work] --> consult[Consultant]
  consult --> report[CONSULT report]
  report --> implementer[Implementer]
  implementer --> nextPhase[Next phase or debt]
```

Consultant reads the **phase diff**, touched files, generated rules, and tests for those files. It returns a structured report: `must-fix` can block the phase; `should-fix` never blocks and never starts a second pass, but the Implementer applies it by default; it may skip one only because it contradicts the spec, concerns a file the task does not change, or reopens an Architect decision, and logs `C<id>: skipped — <reason>: <evidence>` (a spec quote or `path:line`, or the file's path) ("cosmetic", "cheap" or "acceptable for v1" are not reasons); `notes` never block. In a [docs task](setup.md#docs-as-code-projects) it also gets the source of truth and the output of the docs checks; a broken docs build or link check, or a statement, command or code sample that does not match the source of truth, is `must-fix`. It judges samples by reading and does not execute them.

Consultant never talks to the user. In interactive mode, if `must-fix` is still open after pass 2, the **Implementer** asks whether to grant one extra pass or accept debt. Caps, stale findings, and the full report shape: [`docs/prd.md`](../prd.md) (Agents / Consultant).

A wrong result on valid input is `must-fix`, also for rare input. "Acceptable for v1" does not lower a finding unless the spec or the PRD **Deferred** list says so. Every phase gets a Consultant pass, also a small or docs-only one, and the Implementer first logs its phase plan (`phases:`), and each pass leaves one `C<phase>: <verdict> (pass <p>) — <fate of each finding>` item in the log (`— no findings` when there are none); a phase with no such item has not been reviewed.

#### Close-out

Before `implemented` (in every mode, and again after every Reviewer fix round) the Implementer runs the command of each `command` [gate](#gates), and walks every requirement and acceptance criterion of the spec. Each one is `met`, with evidence produced after the last change (a test name, a command with its output, a measurement), or it stays an **open item** in one of four categories:

| Category | Evidence |
|----------|----------|
| `decision Q<n>` | The question asked and the answer recorded (in `autonomous`: the recorded decision) |
| `environment` | The attempt (command or steps with their real output) and the [verification lesson](lessons.md#verification-recipes) read, or that none exists |
| `deferred` | The spec line, or the PRD **Deferred** entry, that puts it out of scope |
| `pre-existing` | A project check fails on code the task did not touch and also on the base; the same check run on the base, with its output. What happens then: [Red checks](#red-checks). Without that evidence it never calls a failure "probably pre-existing" |

Anything else is done before `implemented`. "Cosmetic", "v1 limit", "in a later phase" or "out of scope" without a citation are not categories. Before writing "cannot run", "not installed" or "no tsconfig", the Implementer reads the verification lessons, the project's scripts and `command -v <tool>`, and tries at least one way; a tool that has to be installed is a `decision`, not `environment`. Each open item is logged as `open: <item> — <category>: <evidence>`. The report lists the open items and, separately, work **handed off** to another role (the change record goes to the Reviewer). When the Implementer verified in a way no lesson describes, the report offers `/_learnthelesson`.

#### Red checks

A red [gate](#gates) or check does not end a run at once. A red test in code or a test the agent wrote is work, not a stop.

| Case | What happens, every mode unless named |
|------|---------------------------------------|
| Own code or own test | The agent fixes it. It stops only after three different failed attempts, listed in the report. |
| Untouched code, green on the base | A regression from the task. The agent fixes it, same limit. |
| Untouched code, red on the base | Proof first: the same check on the base with its output. No repair. `interactive`: one question, go on or stop. `critical`, `autonomous`: recorded as an open item (`pre-existing`), and the run goes on. |

The base is the commit the task branch started from. The agent runs the check on a copy of the base and compares the failing tests of both runs. For a `command` gate, `set-status --pre-existing "<failing test>"` confirms it: it runs the gate's command on a clean base in a temporary worktree and refuses when the base is green or a named test is missing from either output. Your checkout is not touched. With no proof possible (git off, the base cannot run the check) the run stops.

A task with a failure on the base is never merged automatically: the PR stays open, names the failure, and you merge it.

#### Bugs: reproduce first

For `type: bug` the Implementer reproduces the defect before changing production code. With a test command in the project it writes a test that fails with the reported symptom; otherwise it records substitute evidence (command output, log excerpt, manual steps) and why there is no test. The task log gets `repro:` entries with the root cause (`path:line`) and, after the fix, the passing result. The Architect puts steps to reproduce, expected and actual behaviour and environment under the spec's Requirements.

When the defect cannot be reproduced: `interactive` asks for data or your consent to a fix based on a hypothesis; `critical` asks that once and stops; `autonomous` fixes only when the cause can be shown from the code, otherwise `BLOCKED:`.

### Reviewer

A different axis from Consultant: **does this match the spec** (requirements + acceptance criteria), not how the code is written. It does not judge the content of a Consultant `should-fix`, only that each one was applied or skipped with an allowed reason and true evidence. Leftover `must-fix` may be ❌ only when it actually misses an acceptance criterion. For a bug it also checks the `repro:` entries and the gate result that holds the reproducing test; missing or unconvincing evidence is ❌, an allowed not-reproduced fix is ⚠️.

The Reviewer is also the **challenger** of the close-out. It runs no tests of its own: it reads the [gate](#gates) results, checks that each command covers its criteria and each source was noted, and runs again only a gate that went stale; a red one follows [Red checks](#red-checks): a failure proven on the base is not an ❌, and the Reviewer compares both outputs, so a new failure next to an old one is ❌. It gives ❌ (a fix round) when an open item has no allowed category or lacks the evidence its category needs, when a requirement is neither met with evidence nor an open item, when there is no `phases:` entry or a phase of the logged plan has no Consultant verdict, when a finding has no fate or the numbering has a gap, or when a `should-fix` was skipped without an allowed reason, or with false evidence (a spec line that does not say it, or a file the task changed). The log cannot show a skipped last finding of a phase. Before the verdict it probes a claim cheaply (`command -v`, the project's scripts, the verification lessons); a disproved claim is ❌ with that evidence, for example "says X cannot run: `<command>` shows it is available". The `/_doit`, `/_runit` and `/_shipit` reports list each gate with its state. The `/_doit` report shows the status, the Consultant verdict per phase, the open items with category and evidence (an item without them is shown marked so), and what was handed off; `/_checkit` and `/_runit` list each of these ❌ with its evidence, and `/_runit` also lists the open items with the Reviewer's verdict on each.

The Reviewer starts from `implemented` (or from `in review` on a later round without a fix in between) and sets `in review`. ❌ sets `in progress` and sends those items back to the Implementer, who sets `implemented` again. After acceptance: changelog (when on), `done`, then commit, push, PR from the worktree (those [enabled](setup.md#git-operations); with `status` on, the tracker moves to `done` after them); `return-to-base` removes that worktree. You merge on GitHub, except in `/_shipit`, where the Reviewer merges (not a task with a [failure on the base](#red-checks)); on a conflict it merges the base in, resolves it, runs the stale gates again, and retries (at most 3 attempts). Max three Reviewer rounds.

**Change round.** A correction after the implementation goes through `/_planit` (or `/_designit` for the UI): the spec changes, the log gets a `spec change:` or `ux change:` row and the status stays. `/_doit` then builds only that change (`implemented` again); `/_runit` also reviews it. The three-round limit starts over. Without such a row `/_doit` refuses to re-implement. A `done` task takes no change: plan a new task.

## Modes

Two axes. Do not mix them.

### Interaction

From **intent**, not a required slash flag. Default: `interactive`. Architect, Implementer, and Reviewer take `Mode:` on launch. `/_planit`, `/_doit`, and `/_checkit` pass that mode to the role they launch. You may name the mode in the request so every agent in a `/_runit` or `/_shipit` run shares it; you do not assemble it like a CLI flag. Consultant does not take `Mode:`.

The session that runs a work skill follows the orchestration contract, `references/orchestration.md` (installed as `.seh/references/orchestration.md`). It sets the reply and conversation language, the mode for every agent in a run, what each launch carries, how to stop on `BLOCKED:` or `Q<n>`, that state is read from the store after an agent finishes, the guard, and the fan-out child line. Each skill names only what is specific to it. The PRD wins.

| Mode | Ask the user |
|------|----------------|
| `interactive` | One `Q<n>` at a time, when it is reached. Architect confirms title, then spec+prompt, before write. Reviewer waits for explicit acceptance before changelog, commit, or PR. |
| `critical` | One question only for a **critical** decision, then stop. Otherwise decide, record one sentence, continue. Clean review = PR URL; do not merge. |
| `autonomous` | Ask nothing. Contradictions follow the existing spec, or the latest explicit sentence of the request. Preserve user data. Record each choice. Same acceptance as `critical`. |

A decision is **critical** when the request contradicts itself or an existing spec and the two readings ship different behaviour; the work needs a new dependency or external service; it would delete or overwrite user data or be hard to undo in production; or a missing fact would ship two different behaviours.

```text
"add export to CSV" → interactive (default)
"add export to CSV and don't ask me" → autonomous
"tighten the login spec; only stop me for critical decisions" → critical
```

Consultant never talks to the user; the Implementer does, if the debt protocol requires it.

## Files a task creates

One task has the same basename on all its files (example `001-feature-example-name`). On the files tracker they live in these folders; on Jira or Azure DevOps the spec, prompt and log go into the work item instead ([Trackers](trackers.md)).

| File | Written by | Path | What it holds |
|------|------------|------|---------------|
| Spec `.feature.md` | Architect | `docs/features/` | Frontmatter (`id`, `title`, `status`, `type`, `depends`, `relates`, `ui`, `tracker`) and the body: abstract, requirements, acceptance criteria, architecture decisions, UX decisions when `ui: true`. Status is kept here. |
| Prompt `.prompt.md` | Architect | `docs/prompt/` | Goal, phase order, new dependencies, code to reuse, what not to change. The Implementer still writes its own plan. |
| Log `.log.md` | Every agent | `docs/feature-log/` | Table `date \| agent \| action \| note`. User decisions (`Q<n>:`), Consultant verdicts (`C<phase>:`), open items (`open:`), reproduction for bugs (`repro:`). Written in order during the run. |
| Design `.design.md` | Designer (`/_designit`, or `/_planit` with `ui: true`) | `docs/designs/` | UX only: flows, screens, states, copy, accessibility, `UX:` criteria. Always in the repo. After acceptance of the last task built from it, moved to `docs/archive/designs/`. |
| Test `.test.md` | Tester (`/_testit`) | `docs/tests/` | One section per scenario with the result `pass`, `fail` or `blocked`. Always in the repo. |

- Design and test files stay in the repo whatever tracker you use.
- When a worktree starts, the three task files move into it and live on the task branch from then on ([Worktrees](worktrees.md)). In a [separate seh repo](#separate-seh-repo) they stay in `projects/<name>/`.
- The status strings in the spec come from `agents.statuses` in config ([Statuses](trackers.md#statuses)).

## Gates

A task names its own checks. The Architect writes them in the spec, under `## Gates`, and you approve them with the spec. There is no project-wide test command.

| Kind | Met when |
|------|----------|
| `command` | a command picked for this task exits 0, on the current files |
| `source` | the agent read every linked original before building from it, and noted what it took |
| `human` | a person accepted it, in their own words |

A software task, for example:

```markdown
## Gates

- G1 command: the tests of the Active Events tile pass
- G2 source: tile layout, https://www.figma.com/design/…?node-id=536-7707
```

A task with no code, for example a customer leaflet:

```markdown
## Gates

- G1 source: tone and terms, `docs/style-guide.md`
- G2 human: legal accepts the consent text
```

At most three gates, a project's [standing gates](setup.md#gates) included. A task with nothing to check says `- none — <reason>`. A spec without the section (written before 5.0.0) has one `command` gate for the change.

- **Only the narrow check.** While it works, an agent runs the smallest check of what it just changed, and none if the tool cannot narrow it. It does not run your whole test suite; that is for CI, or for when you ask.
- **Design.** A design you give is the original. The agent reads the linked node before it builds that view. It does not start the app or take screenshots to compare, unless the spec asks.
- **Once per state of the code.** A passed command is not run again until the code changes. The Reviewer runs no tests of its own, only gates whose result went stale.
- **Time limit.** 180 seconds by default ([`agents.gates.timeLimit`](setup.md#gates)). At the limit the command and its process group are killed. Processes that left the group, such as Docker containers or a build daemon like the Nx daemon, keep running: stop them yourself. Gate commands run one at a time on a machine, with a lower priority.
- **A gate that cannot be checked** is found before coding. You are asked to help, waive it or go on without it (`autonomous`: nothing is asked). Only a person can waive a gate. A task with an unmet gate is never merged automatically: its PR stays open and names the gate. Without a PR the task stays `in review` until you meet or waive the gate.
- **What it does not prove.** A passed gate shows that a command ran or that a source was noted, not that the source was read carefully. A regression elsewhere is found by CI or a full run you ask for.

Every mode has the same rules and limits.

## When a run stops

A run you typed (`/_runit`, `/_doit`, `/_checkit`) also cannot end before its status unless a script registered why: [Run gate](run-gate.md).

Two kinds of stop:

- **`Q<n>`**: a question with one recommended answer. Answer it and the run continues.
- **`BLOCKED: <what stopped> — <what to do>`**: one line. The run cannot go on until that is fixed. Ask again after the fix.

Common `BLOCKED:` causes:

| Message says (cause) | What to do |
|----------------------|------------|
| `seh install` missing, `.seh/` not there | Run `npx se-harness install` in the project directory. |
| `/_setit` not run yet, or not run after a package update | Run `/_setit`. |
| `.seh/VERSION` does not match `seh.generatedFrom` | Run `/_setit`; to force it, see [Force a reinstall](setup.md#force-a-reinstall-when-the-version-did-not-change). |
| Open blocker task (`depends` gate) | Finish the task it depends on first. `/_runit` stops after the Architect, before the worktree is created. |
| Dirty task worktree when the worktree must be removed | Commit or discard the changes in that worktree yourself, then ask again ([Worktrees](worktrees.md)). |
| A gate or check still red after three attempts | Read the attempts in the report and fix it, or say how, then ask again. |
| A red check with no proof on the base possible | Turn git on, or make the check runnable on a clean checkout of the base (for example its dependencies), or fix it on the base branch first. |
| Tracker comment or log with a markdown table | Remove the table, or put it in a code fence. The write is refused even with `--user-request`. |
| `<task> targets <branch>` (launch target differs from the logged one) | Run again with the logged branch, or without a branch. |
| `<task> has work started without a target` | Run again without a branch. |
| `/_shipit needs worktree, commit, push and pr enabled` | Enable them in `/_setit` ([Git operations](setup.md#git-operations)). |
| A helper in `.seh/scripts/` refused | Read the reason in the line. Usually an operation is off in config: ask for it explicitly ([On your request](setup.md#on-your-request)) or enable it. |

If the cause is not in this table, the `BLOCKED:` line names what the run needs. The PRD lists the full set: [`docs/prd.md`](../prd.md) under **Stops**.
