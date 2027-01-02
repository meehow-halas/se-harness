# Example runs

What you can ask SE Harness to do, and what happens then. Simple runs come first. Each example gives the request, the steps in order, and why SE Harness does it that way.

Setup and reference: [`README.md`](../../README.md).

The examples assume every [git operation](setup.md#git-operations), [tracker write](trackers.md#write-actions) and the [change record](setup.md#change-record) are on. A step that is off is skipped unless you [ask for it](setup.md#on-your-request).

## Before you read

A few words used below:

- **Task key**: the name of one task. With the files tracker it is a file name such as `001-login`; with Jira it is an issue key such as `MT-01`; with Azure DevOps a work item id. The examples use `MT-01`, `MT-02`, `MT-03`.
- **Spec**: what the task must do (requirements, acceptance criteria). Written by the **Architect**. Together with the **prompt** (how to approach the work) and the **log** (decisions, history) it lives on the tracker or in repo files ([write actions](trackers.md#write-actions)).
- **Status**: where the task is: `todo` → `in progress` → `implemented` → `in review` → `done`. Every agent checks it before working, so a task is never implemented twice or reviewed before it is built.
- **Worktree**: a separate folder with its own git branch for one task. Your own checkout is never switched, and several tasks can be worked on at once without touching each other.
- **PR**: the pull request the Reviewer opens at the end. You merge it on GitHub, except in `/_shipit`, which merges by itself.
- **Base branch / target branch**: task PRs go into the base branch (`agents.baseBranch`), unless you ask for a dedicated [target branch](workflow.md#target-branch) for the run.
- **Mode**: how much SE Harness asks you.
  - `interactive` (default): one question at a time, and the Reviewer waits for your "accept".
  - `autonomous`: nothing is asked. Say so in the request, for example "don't ask me" or "autonomous", in any language. Agents decide, record each decision in the log, and a clean review counts as your acceptance.
- **`BLOCKED:`**: a one-line stop. It says what stopped and what to do next. One task's stop never stops the other tasks of the same run.
- **`Q<n>`**: a numbered question with a recommended answer (interactive mode).
- **Skill names**: the examples use the default prefix `_` (`/_runit`). A slash name labels the skill that answers; you describe what you want and the assistant picks the skill. On Codex a skill is called with `$` (`$_runit`).
- **Session**: one conversation with the assistant. In the Claude Code desktop app SE Harness can start one session per task by itself. On other hosts it prints one ready-to-paste request per task.

## 1. One step at a time

Use these when you want to control each step yourself.

### Write a spec only

```text
write a spec for: add password reset by e-mail
```

*Answered by `/_planit`.*

1. The Architect reads the project (PRD, code) and asks you one question at a time: title first, then the open points.
2. It shows the spec and prompt and writes them only after you confirm.
3. It creates the task (for example `MT-04`) with status `todo`, and suggests the next step without starting it.

Why: the spec is the contract for everything after it. Nothing is built until you agree on what "done" means.

### Design the UX first, then the spec

```text
design the UX of a login screen with "remember me"
```

*Answered by `/_designit`.*

1. The Designer is enabled (`agents.designer.enabled` in `/_setit`). Otherwise: `BLOCKED: the Designer is disabled — enable it in /_setit`.
2. The Designer reads the project's UI code and design system and asks you one question at a time: flows, screens, states (loading, empty, error), copy, accessibility, components to reuse.
3. It shows the whole file and writes `docs/designs/login-screen.design.md` (`status: draft`). The Critic then reviews it without the Designer's context and you see its report with the draft. After you accept it, the Designer applies or rejects the critique and sets `ready` (an open `must` keeps it `draft`). The tracker, the spec and code git are not touched.
4. It suggests the next step without starting it:

```text
write the spec for the login screen, using docs/designs/login-screen.design.md
```

*Answered by `/_planit`.*

5. The Architect writes the spec with `ui: true` and takes the UX decisions and `UX:` criteria from that file. The log gets a row `design: docs/designs/login-screen.design.md`. The Designer does not run again: the UX section is already there.

Once the task is built, remarks on its screens belong to that task: ask for the change in the same conversation, or name the task (`/_designit`). It goes into the task's spec, not into a new file, until the task is finished. The design file is archived to `docs/archive/designs/` with the last task built from it.

To change the design file itself before that, ask for the change and name `docs/designs/login-screen.design.md` (`/_designit`). A run request takes the same design file as a spec request. If the task already has a spec, ask for it to be rebuilt from the design file first.

Why: the UX is worked out on its own, without the requirements and the tracker. The file stays in the repo. The Architect uses it only when you name it, so nothing picks up a half-finished design by itself.

### Teach the Designer your UX conventions

```text
learn the project's UX conventions
```

*Answered by `/_designit`.*

1. Same gate as above: the Designer must be enabled.
2. The Designer scans the UI code, design tokens, component library and docs. It also reads the `ux-a11y` pack to spot where the project differs from it.
3. It shows the whole file, then writes `docs/designs/ux-conventions.md` (`status: draft`): about 50 one-line rules, each with `path:line` evidence. A project practice that breaks a `ux-a11y` rule is proposed under **Deviations from ux-a11y**, with the pack rule quoted, the practice and the reason.
4. You accept the rules and each deviation. Then it sets `ready`. Nothing is offered after it: no `/_planit`, no `/_runit`.
5. Later, `/_designit`, `/_planit` and `/_runit` use the file. Its rules beat the generic WCAG / HIG baseline, and a decision based on it ends in `(ux-conventions)`. With `ready`, the Consultant no longer flags the accepted deviations in `/_runit`.

Ask again to update the file; it changes only what is new or outdated. In critical or autonomous mode, deviations are only listed in the report as proposals, never written. A `draft` file is a hint only: no deviation counts until it is `ready`.

Why: the generic rules do not know your product. A deviation without your approval would let the Implementer and the Consultant disagree, so a person always decides.

### Implement one task

```text
implement MT-01
```

*Answered by `/_doit`.*

1. `/_doit` checks that `MT-01` has a spec and a prompt. If not: `BLOCKED: run /_planit MT-01 first`.
2. It checks `depends`: every task this one depends on must already be `done`. Otherwise `MT-01` stops, because building on missing code would fail later.
3. `start-task` creates the worktree and branch `MT-01` from the base branch. Your checkout stays as it is.
4. The Implementer sets `in progress`, splits the work into 2–6 phases and builds them one by one, without stopping between phases. Only a question or a `BLOCKED:` line ends the run early. It runs only the narrow check of what it changed, never the whole suite, and at the end the command of each [gate](workflow.md#gates). A red check does not end the run by itself: the agent fixes it, or proves that it was already red on the base ([Red checks](workflow.md#red-checks)).
5. After each phase the **Consultant** checks code quality on that phase only. Serious findings (`must-fix`) are fixed before the next phase. Smaller ones (`should-fix`) are applied too; one is skipped only when it contradicts the spec, concerns a file the task does not change, or reopens an Architect decision, with that reason and its evidence (a spec line or the file path) in the log. The Implementer first writes its phase plan to the log (`phases:`), and each Consultant verdict there names the fate of every finding.
6. Before it finishes, the Implementer runs a [close-out](workflow.md#close-out): every requirement and acceptance criterion is met with evidence, or stays an open item with a category and the evidence that category needs: `decision Q<n>` (the question and the recorded answer), `environment` (the attempt with its real output), `deferred` (the spec line or PRD **Deferred** entry), `pre-existing` (the same check run on the base; `interactive` asks whether to go on, `critical` and `autonomous` go on). "Can't run the app" without a try is not an open item; it is work still to do.
7. At the end the status is `implemented`. No review, no code commit, no PR yet. The report lists the open items with their category and evidence, and what was handed off to the Reviewer (the change record). `/_doit` suggests the review as the next step.

Why: implementation and review are different jobs. The Consultant judges *how* the code is written; the Reviewer later judges *whether it matches the spec* and challenges what the Implementer left open.

### Implement two tasks

```text
implement MT-01 and MT-02
```

*Answered by `/_doit`.*

- **Claude Code desktop app**: one new session per task, working at the same time. Each one runs exactly as "Implement one task" above. This session shows a table with a link to each one.
- **Cursor, OpenCode, OMP, Codex**: this session prints one request per task. You paste each one into a new session.
- **Git disabled**: both run here, one after another (see section 5).

If `MT-02` depends on `MT-01`, `MT-02` waits until `MT-01` is `done`, which means reviewed and accepted. So with `/_doit` alone a dependent task ends `BLOCKED`: review the first one with `/_checkit` before you implement the second.

### Review one task

```text
review MT-01
```

*Answered by `/_checkit`.*

1. The status must be `implemented` (or `in review` on a later round).
2. The Reviewer sets `in review`, reads the [gate](workflow.md#gates) results (it runs no tests of its own, only a gate that went stale), and compares the code with the spec: each requirement and acceptance criterion, met or not. It also checks the Implementer's close-out: an open item without an allowed category or evidence, a phase of the logged plan without a Consultant verdict, a finding without a fate, or a `should-fix` skipped without an allowed reason or with false evidence. It probes a claim like "cannot run" itself before it accepts it. A test that was already red on the base is not an ❌; a new failure next to it is.
3. It reports ✅ (matches), ⚠️ (note, nothing to fix) and ❌ (misses the spec or fails the close-out check). Each close-out ❌ comes with its evidence, for example "says the app cannot run: `npm run dev` starts it".
4. With ❌, the status goes back to `in progress`; ask for `MT-01` to be implemented again to fix those items only.
5. With no ❌, interactive mode waits for your "accept". Then the Reviewer writes the final review to the log, sets `done`, adds a `CHANGELOG.md` line, commits, pushes and opens the PR, and removes the worktree. (In a [separate seh repo](setup.md#separate-seh-repo), `done` comes after the PR.)
6. You merge the PR on GitHub. The task is already `done` and needs nothing more from SE Harness.

Why: the PR is opened only after you accept, so nothing reaches GitHub that you did not approve.

### Find out what you can do

```text
I'm a tester, what can I do here?
```

*Answered by `/_startit`.*

1. It reads your role from your words, or asks once: product owner or analyst, designer, tech writer, tester, developer.
2. It lists a few typical tasks for that role, each with a ready request and one sentence on the result. Designer requests are listed only when the Designer is enabled.
3. It suggests one next step. You send it yourself; nothing is started or written.

Why: people who are not programmers do not have to know the skill names. A developer still has to install and set up SE Harness first.

### Test a task by hand

```text
prepare tests for MT-01
```

*Answered by `/_testit`.*

1. It reads the spec. Without one: `BLOCKED`, with the advice to write it first (`/_planit`).
2. It writes `docs/tests/MT-01.test.md`: at least one scenario per acceptance criterion, each with steps and the expected result. Facts nobody gave are `unknown`.
3. You test and report, for example "T1 passed, T2 failed: the button does nothing". It writes `pass`, `fail` or `blocked` into the file.
4. For a failed scenario it prints a ready request for a new bug (`/_runit`) and does not start it.
5. When the spec changes, ask to update the tests: new scenarios are added, changed ones marked to test again, and no result is deleted.

No git, no tracker write, no status change. The file stays in your project folder; committing it is up to you. In a [separate seh repo](setup.md#separate-seh-repo) the file is in `projects/<name>/`.

## 2. One task from start to PR

`/_runit` runs the whole path in one go: Architect → Implementer (with Consultant) → Reviewer, up to three review rounds. It starts at the first missing stage. For a task that already has a spec it starts at the Implementer; for one already `implemented` it goes straight to the Reviewer.

### From a sentence, with questions

```text
add CSV export to the reports page, from spec to PR
```

*Answered by `/_runit`.*

1. The Architect asks its questions, you confirm, and it writes the spec (new key, status `todo`).
2. The Implementer builds it in a worktree with the Consultant after each phase (`implemented`).
3. The Reviewer reviews. ❌ sends only those items back to the Implementer, then the Reviewer looks again, at most three rounds.
4. On a clean review it waits for your "accept", then opens the PR (`done`).

The run pauses only for questions. Between stages it does not stop to ask "shall I continue?".

### An existing task, no questions

```text
take MT-01 from start to PR, don't ask me
```

*Answered by `/_runit`.*

1. "Don't ask me" means `autonomous`: no question to you at any stage.
2. If `MT-01` has no spec yet, the Architect writes one from the tracker item and your words, and decides open points itself (each one logged as `Q<n>` with its reason).
3. Implementer, Consultant and Reviewer run as above. A clean review counts as acceptance, so the PR opens without waiting.
4. The final report lists the decisions the agents took, as facts, the open items with their category, evidence and the Reviewer's verdict, each close-out ❌ with its evidence, what was handed off, and a `/_learnthelesson` offer when the Implementer found a new way to verify. To change a decision, give a new request.
5. You merge the PR on GitHub.

If the Architect finds that `MT-01` needs another task that is not `done` yet, the run stops right after the spec: `BLOCKED: depends on MT-02 — rerun /_runit MT-01 after MT-02 is merged`. The spec stays, so the rerun starts at the Implementer, in a fresh worktree that already contains the merged `MT-02` code.

### A documentation task

```text
write a how-to for running the import script, from start to PR
```

*Answered by `/_runit`, in a [docs-as-code project](setup.md#docs-as-code-projects).*

1. The Architect writes a `type: feature` spec that names the audience, the document type (how-to) and the source of truth (for example the script itself). A content change is `ui: false`, so the Designer does not run.
2. The Implementer writes the page in phases and runs your docs checks (for example `mkdocs build --strict` or `docusaurus build`). No new automated test is needed.
3. The Consultant compares each phase with the source of truth.
4. The Reviewer checks the page against the spec. After you accept, it opens the PR.

Why: in a docs task the pages are the product, so "broken" means a failing build, a dead link or a statement the source does not support.

### A bug

```text
new bug: exporting an empty report crashes, it should download an empty file
```

*Answered by `/_runit`.*

1. The Architect writes a `type: bug` spec with steps to reproduce, expected and actual behaviour and environment.
2. The Implementer reproduces the bug before changing code: a test that fails with the reported symptom when the project has tests, otherwise other evidence. The log gets `repro:` entries with the root cause.
3. If it cannot be reproduced: `interactive` asks for data or your consent to a fix based on a hypothesis, `critical` asks once and stops, `autonomous` fixes only when the code shows the cause and is `BLOCKED` otherwise.
4. The Reviewer checks the evidence and the gate result that holds the reproducing test.

Why: a fix for a bug nobody reproduced can look right and change nothing.

## 3. Several tasks at once, you merge

`/_runit` with several keys starts one session per task. Each session does what section 2 describes. `/_runit` does **not** order the tasks by dependencies here: when something needs another task first, that task stops with `BLOCKED` and you rerun it later. For automatic ordering use `/_shipit` (section 4).

### Three tasks, no questions

```text
take MT-01, MT-02 and MT-03 from start to PR, don't ask me
```

*Answered by `/_runit`.*

Claude Code desktop app, git enabled:

1. This session checks each key. A key without a spec is fine: its own session starts with the Architect.
2. A key whose existing spec depends on one of the other two is not started: `BLOCKED: depends on MT-01 — rerun /_runit MT-03 after MT-01 is merged`.
3. Up to four sessions start at once, one per task, each in `autonomous` mode. More than four needs your yes.
4. Each session writes its spec (if needed), implements, reviews and opens its own PR.
5. If an Architect finds a dependency on a sibling task while writing the spec, that session stops after the spec with the same `BLOCKED` line. The others continue.
6. When every session has finished, this session shows a table: key, link to the session, result (`done`, or the `BLOCKED` line). It asks nothing.
7. You merge the PRs. Each PR adds its own `CHANGELOG.md` line, so the second and third merges usually need a small conflict resolution.

Why no automatic ordering here: these tasks may have no spec yet, so their dependencies are unknown until the Architects run. Waiting for a merge you do yourself on GitHub would leave sessions idle. A clear stop is simpler and safer.

### Two tasks, with questions

```text
take MT-01 and MT-02 from start to PR
```

*Answered by `/_runit`.*

Same as above, but each session asks its own questions and waits for your "accept". You answer in that task's session; this session does not pass answers along. While a session waits for you it still counts as running, and this session shows an interim table.

### On Cursor, OpenCode, OMP or Codex

```text
take MT-01 and MT-02 from start to PR, don't ask me
```

*Answered by `/_runit`.*

These hosts cannot start sessions. `/_runit` prints one ready-to-paste request per task, each keeping your wording about not asking questions; paste each one into a new session. The new sessions then also run without questions.

### A change across two projects (workspace)

```text
add a health endpoint in api and show its state in web
```

*Answered by `/_runit`, in a [workspace](setup.md#workspace-several-projects) root.*

1. The Architect writes one task per project, for example `api/001-health` and `web/001-health-state`; the `web` spec has `depends: [api/001-health]`.
2. `/_runit` runs one task, so it stops after the specs and offers `/_shipit` with both keys, or `/_runit` for each in dependency order.
3. Each task gets its worktree and PR in its own project's repo.

## 4. Many tasks to merged, unattended

`/_shipit` is for running many tasks without you, for example overnight. It needs:

- **Git**, with `worktree`, `commit`, `push` and `pr` on: it merges.
- **A spec and prompt for every task beforehand**: it never writes specs. Have them written first (`/_planit`), with you, including which task depends on which.

### Overnight run with a dependency

During the day:

```text
write specs for MT-01, MT-02 and MT-03
```

*Answered by `/_planit`.*

You answer the Architects' questions. The spec of `MT-02` records that it depends on `MT-01`. An open dependency is not a stop for the Architect, so all three specs get written.

In the evening:

```text
ship MT-01, MT-02 and MT-03, don't ask me
```

*Answered by `/_shipit`.*

1. `/_shipit` checks every key: spec and prompt present, PR state (`pr-state`), dependencies.
2. It shows the plan and asks once for a go-ahead. This is its only question. Plan:
   - first wave `MT-01`, `MT-03`;
   - `MT-02` waiting for `MT-01`;
   - finished tasks will be **merged into the base branch**.
3. After your yes it starts one session for `MT-01` and one for `MT-03`. Each runs `/_runit` in `autonomous` mode with auto-merge.
4. In each session the Reviewer opens the PR, waits for its checks, and merges it itself.
   - A red check, or checks still unfinished at the [time limit](setup.md#git-operations), leave the PR open with `BLOCKED`; tasks that depend on it are not started.
   - If the base branch moved and the PR conflicts (often just `CHANGELOG.md`), it merges the base in, resolves the conflict, runs the stale gates again, and tries again, up to 3 times.
   - A failing check after resolving is fixed, or after three attempts stops that task with `BLOCKED`: nothing broken is merged.
   - A task with a failure that is also on the base is not merged: its PR stays open for you, and tasks that depend on it are not started.
5. When `MT-01` is merged, `MT-02` starts. Its worktree is cut from the updated base, so it already contains `MT-01`'s code.
6. At the end `/_shipit` writes a run report to `docs/run-reports/<date>-shipit.md`. It holds what was merged, what stopped and why, the decisions agents took, open warnings, and the next steps for you. It shows a short table in chat and asks nothing.

If `MT-01` stops with `BLOCKED`, `MT-02` is never started (`blocked` in the report). `MT-03` is not affected.

Why a dependent starts only after the merge: an opened PR is not yet in the base branch, and a task cut from the base would miss that code.

### Without merging into the base branch

For a project where nothing may be merged into the main branch automatically:

```text
ship MT-01, MT-02 and MT-03 on a dedicated branch, then open a PR into the base branch, don't ask me
```

*Answered by `/_shipit`.*

1. It checks the keys as above and proposes a name, for example `feature/payment-refunds`. You can also name the branch yourself.
2. The go-ahead shows the plan, the branch, and that a final PR into the base branch will be opened. Finished tasks are merged into the target.
3. After your yes it creates the branch from the base branch, pushes it, and starts the sessions. Each task branch starts from the target; each PR goes into it and is merged there.
4. `MT-02` starts when `MT-01` is merged into the target, so it contains `MT-01`'s code.
5. At the end it opens one PR from the target into the base branch and does not merge it. The run report also names the target, its commit before and after, and that PR.
6. You review and merge the final PR yourself.

Without the words about a final PR, none is opened and the work stays on the target. If the run is interrupted, ask again and name the same branch (and the final PR, if you want it).

Why one branch: the whole scope can be checked together before any of it reaches the base branch.

### With questions

```text
ship MT-01 and MT-02
```

*Answered by `/_shipit`.*

Same, but each session asks you and waits for your "accept" before its merge. While a session waits for you it counts as running: tasks that depend on it keep waiting, and the run report is written only when nobody is running or waiting. Answer in the task's own session.

### A single task

```text
ship MT-01, don't ask me
```

*Answered by `/_shipit`.*

One session, the same go-ahead question, then spec check → implement → review → merge, and a run report. Use it when you want the task merged without opening the PR yourself.

### Resume after an interrupted night

```text
ship MT-01, MT-02 and MT-03, don't ask me
```

*Answered by `/_shipit`.*

`/_shipit` keeps no state of its own. It reads the facts again and continues:

- already merged → skipped;
- still running in a live session → left alone;
- started but no session alive any more → planned again, and its new session resumes at the first missing stage;
- `done` with the PR still open → `BLOCKED` until you merge it, and its dependents wait.

Tasks with no keys given: asking to ship everything without questions takes every `todo` task that has a spec and a prompt. This works with the files tracker or Jira / Azure DevOps with the `status` action off; with `status` on you name the keys.

## 5. Without git

An empty `agents.baseBranch` in `harness.config.json` turns git off. The flow and the statuses stay the same; only git actions disappear:

- no worktree: work happens in your checkout;
- no commit, push or PR: `done` is set after acceptance, with a `CHANGELOG.md` line when the change record is on;
- no parallel sessions: several tasks always run one after another, here, on every host;
- `/_shipit` is not available: there is nothing to merge.

```text
take MT-01 and MT-02 from start to PR, don't ask me
```

*Answered by `/_runit`.*

1. `/_runit` asks the planner (`fanout-plan`) which task goes first. The order you typed does not matter: if `MT-01` depends on `MT-02`, `MT-02` runs first.
2. Each task runs the full path here. A task is finished at `done`, and the next one starts.
3. If an Architect finds a new dependency on a task of this run, that task goes back in the queue and runs again after it, starting at the Implementer.
4. A question (`Q<n>`) is asked here; after your answer the same task continues.
5. A `BLOCKED` task is skipped, and so are the tasks that depend on it; the rest continue.

Asking to implement or review both tasks follows the same order. Remember that `/_doit` ends at `implemented`, so a dependent task still waits for a review.

## 6. When something stops

Every stop is one line, `BLOCKED: <what> — <what to do>`. Common ones:

| Line | What it means | What to do |
|---|---|---|
| `run /_planit MT-01 first` | `/_doit`, `/_checkit` or `/_shipit` needs a spec | Write the spec |
| `depends on MT-02 — rerun … after MT-02 is merged` | This task needs code that is not in the base branch yet | Merge `MT-02`'s PR, then ask again |
| `MT-01 targets feature/refunds — rerun …` | The task works against a [target branch](workflow.md#target-branch) and the request does not match it | Name that branch; outside `/_shipit` you can also leave the branch out |
| `MT-01 has a PR into <other>, not into <branch> — …` | The task's PR goes into another branch | Ask again naming `<other>`, or bring the code into `<branch>` yourself |
| `task is already done — the PR is opened` | Nothing left to do for this task | Merge the PR (resolve its conflict first if it has one) |
| `MT-01 is done but its PR is not merged` (`/_shipit`) | `/_shipit` does not merge PRs it did not open in this run | Merge it, then ask to ship again |
| `project checks fail after merging …` | Checks still red after a conflict was resolved and three attempts | Fix the branch in its worktree, merge the PR |
| `checks failed on <PR>: …` or `checks of <PR> not finished after …` | `/_shipit` does not merge over red or unfinished [checks](setup.md#git-operations) | Fix the branch or rerun the checks on GitHub, then merge the PR or ask for the review again |
| `/_shipit needs worktree, commit, push and pr enabled — …` | A [git operation](setup.md#git-operations) is off | Turn all four on in setup (`/_setit`), or use `/_runit` |
| `tracker config predates 2.0 — run /_setit` | A 1.x tracker config | Run setup; it [migrates](trackers.md#upgrading-from-1x) the config |
| `the Designer is disabled — enable it in /_setit` | `/_designit` needs the Designer | Turn the Designer on in setup (`/_setit`) |
| `design … is draft — finish it in /_designit or rerun interactive` | Critical mode got a design file still in `draft` | Finish the design, or ask again in interactive mode |
| `MT-01 already has a spec — run /_planit MT-01 <design path> …` | `/_runit` got a design file for a task whose spec was not built from it | Ask for the spec to be rebuilt from the design, then ask for the run again |
| `conventions file write did not persist for docs/designs/ux-conventions.md` | `/_designit` "learn conventions" could not save the file (checked after a retry) | Check the folder is writable, ask again |
| `<KEY> has no spec (the task description with acceptance criteria) here — …` | `/_testit` has nothing to build tests from | Write the spec (`/_planit`), or ask a developer for the version of the project that contains it |
| `project is ambiguous — name it as <project>/<key> or by name (…)` | In a workspace, `autonomous` could not tell which project you mean | Name the project |
| `generated files do not match the installed templates` | The SE Harness package was updated but the project was not | Ask for setup again (`/_setit`) |

A question (`Q<n>`) pauses its own task, not the others: answer it in that session and that task continues.
