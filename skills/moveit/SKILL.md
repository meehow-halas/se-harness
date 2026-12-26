---
name: moveit
description: Moves a project's seh files (config, specs, logs, PRD, lessons) out of the project into a separate seh repo. Use when the user wants the project repository to hold only code, wants seh files moved, or wants a started move finished, even without naming the skill; also when the user runs /{{prefix}}moveit. Not for moving code or other files.
---

# /{{prefix}}moveit

Move the seh files of a project into its artifacts dir in a separate seh repo. `.seh/scripts/move-artifacts` finds, copies, compares and removes the files. This skill asks, gets consent and handles what the script leaves to you.

Never copy or delete a moved file by hand. Never commit, push, `git rm` or `git clone`. Never show the content of a credentials file. No task and no agents. Reply in the user's language, in everyday words; keep commands and paths exact. One question at a time. A stop is one line:

```text
BLOCKED: <what stopped> — <what the user or another skill must do>
```

`/{{prefix}}setit` calls this skill; it also runs on its own: `/{{prefix}}moveit [<name>]`.

In the commands below: `<root>` = the root of the existing or future seh repo (the current directory, with `.seh/`); `<dir>` = a project directory; `<art>` = its artifacts dir, `<artifacts.dir>/<name>` from `seh.workspace.json`, else `projects/<name>`. Quote paths that have spaces.

---

## 1. Where this runs

**Inside a project**: no `seh.workspace.json` here, and here is a `harness.config.json`, or a git repository under a directory that has `.seh/`. Print commands with the real paths, run none of them, and stop. In a linked git worktree, take the primary checkout as the project.

- A directory above the project's repository holds `.seh/`: open the assistant there and run `/{{prefix}}moveit`.
- Otherwise one block to paste, then one sentence: close this session, paste the block into a terminal, open the assistant in the new directory and run `/{{prefix}}setit`. Moving keeps the ignored files; a fresh clone would not.

  ```bash
  mkdir <parent>/app-seh &&
  mv <parent>/app <parent>/app-seh/app &&
  git -C <parent>/app-seh/app worktree repair .git/seh-worktrees/<task> &&
  cd <parent>/app-seh && npx github:meehow-halas/se-harness install
  ```

  The `repair` line only when `git worktree list` shows linked worktrees: name **every** one, by its path after the move (one outside the project keeps its path). Without the paths `repair` does not work. When `<parent>/app-seh` exists, propose another free name. When `.seh/PREFIX` is not `_`, add `--prefix '<its value>'` to `install`.

**Root without `seh.workspace.json`**, not called from setup: `BLOCKED: no seh workspace here — run /{{prefix}}setit`.

**Registry without `artifacts`** (files in the projects), not called from setup: this is the switch of the whole workspace. Run it as `.seh/skills/setit/SKILL.md` → **Switching to a separate seh repo** says.

## 2. Direction

Never ask which direction: it follows from the state. First match:

| State | Do |
|-------|----|
| `.seh/local/move/<name>.json` exists | resume that move, in its recorded direction, with its `source` as `<dir>` |
| `plan` (step 4) prints `next: join` or `next: pull` | **Clone of a finished move** |
| registered in a separate seh repo, and `<dir>` has no `.seh/` | a return to a standalone project: `BLOCKED: moving a project back is not supported yet — nothing was changed` |
| not registered, with `harness.config.json` in `<dir>` or in `<art>` | a move to the seh repo |

**A move of a project the registry does not list**, new or resumed: it ends only when setup has registered it. Called from setup: go to step 3. Not called from setup: run it as **Add a project** of `/{{prefix}}setit` (`.seh/skills/setit/SKILL.md`), which continues this move and registers the project; without a registry, `BLOCKED: no seh workspace yet — run /{{prefix}}setit`.

Without a name: one started move → resume it; several or none → ask which project. No record and the directory of `<name>` is not obvious: ask for it. A project left out earlier has `.seh/local/move/<name>.excluded`: delete that file when its move is resumed. To abandon a started move, list its copies and its record under `.seh/local/move/` for the user to delete; delete nothing.

## 3. Consent to move

One question: what will happen, in one sentence that names the direction and the projects; and a reminder that the team has closed and pushed its tasks and that other seh sessions in those projects are closed. A yes already given in `/{{prefix}}setit` (the start screen too) counts: do not ask again.

## 4. Plan, every project before the first copy

`git fetch` in `<root>` when it has `origin`; behind its upstream → stop and say to pull the seh repo first. Then per project `git -C <dir> fetch` (with `origin`) and

```text
.seh/scripts/move-artifacts plan <dir> <art>
```

Its `next:` says where to go on: `copy` → step 5, `clean` → steps 6–8, `uninstall` or `setup` → nothing left to copy or remove but what step 8 still lists, `join` / `pull` → **Clone of a finished move**. Start here after every interruption; a consent given in this session is not asked again, a new session asks the consent to remove again: also on `uninstall` or `setup`, while the `AGENTS.md` seh part or `<dir>/.seh/` is still there, show the screen of step 7 with only those lines and ask before step 8.

**`unknown:` task**: check it in the tracker (the root's `.seh/scripts/jira` or `ado`, run in `<dir>`, without `--project`) or ask the user, giving the reason (also no access to `gh`). Each confirmed one goes to `copy` as `--closed <task>`.

**Obstacles** (`BLOCKED:` lines): show those of all projects together, each with the command that fixes it.

- Switching an existing workspace: an obstacle in any project stops everything.
- Adding new projects, only some with obstacles: one question, move the others now or stop. A project not moved now is left out as in step 7. All with obstacles: stop, no question.

## 5. Copy, without another question

First the root ignore lines of every project being moved (`/{{prefix}}setit` → **Set up**: the tracked check, then the lines). Then per project:

```text
.seh/scripts/move-artifacts copy <dir> <art> [--closed <task>]...
```

One progress line each, as after `clean`: `app: copied 41, next: removal`.

## 6. Local keys

`<dir>/harness.config.local.json` (`config-local:`): put its keys into `<root>/harness.config.local.json`, or into `<art>/harness.config.project.local.json`; models go only to the root file. A value the root file or another project has differently goes to the project file; different models: one question. Make sure the root `.gitignore` has both names. Keep the source file until the consent.

## 7. One screen before removal

Run `plan` again. A `changed:` file: repeat `copy` without asking, then build the screen. Per project; leave out empty and non-applicable lines:

```text
app → projects/app
  copied and checked: 41 files (specs 12, logs 12, prompts 12, lessons 4, config)
  PRD: docs/prd.md → projects/app/docs/prd.md (can stay in app)
  remove from app: those 41 and the PRD, generated 61, earlier seh version 0
  stays: CHANGELOG.md, 3 unsure: <paths with the reason>
  only in the seh repo, no history in the project's git: 2 files (their only copy)
  credentials: moved, ignored in both repos (a commit does not save them)
  links to code that will stop working: 3
  .seh/ and hooks removed by: npx github:meehow-halas/se-harness#v<app/.seh/VERSION> uninstall
  AGENTS.md: <diff>
Commit the copies before removing: git -C <root> add projects/app && git -C <root> commit -m "…"
```

The count never includes the PRD. With files only in the seh repo, put the commit line right under their number. The full list on request. The commit is advice: the user may commit first and answer later.

- **Lines from `plan`:** `uncommitted:` = only in the seh repo; `generated-old:` = earlier seh version; `stale:` = a source file that left after the copy: show it and advise removing the old copy (an archived task would look open there); remove it only on an explicit answer.
- **`AGENTS.md` / `CLAUDE.md`:** the diff takes out only the seh part (compare with `.seh/references/AGENTS.md` and `AGENTS.project.md`). A `CLAUDE.md` symlink to `AGENTS.md` is one file. Nothing would remain → propose deleting both.
- **Uninstall command:** only when `<dir>/.seh/` exists. Where seh was installed from is not recorded: the user may give another source in the reply.

**One question for all projects**: remove, change something (keep the PRD; keep the earlier-version files; the command; the diff), or stop. When adding new projects, and more than one, the reply may also leave some out: write `.seh/local/move/<name>.excluded`, keep its files, copies and ignore lines, do not register it, and say `/{{prefix}}moveit <name>` takes it up later. Switching an existing workspace has no such option, and say why: `artifacts` covers the whole registry.

No consent: the copies stay, the registry is unchanged, and `/{{prefix}}moveit` resumes from here.

## 8. After the yes, per project, in this order

1. Delete `<dir>/harness.config.local.json` once its keys are placed.
2. `.seh/scripts/move-artifacts clean <dir> <art> [--keep-prd] [--with-old]`: `--keep-prd` when the PRD stays, `--with-old` unless the user keeps those files.
3. Write the accepted `AGENTS.md` / `CLAUDE.md`. Do this also on a resume where `plan` has nothing left to remove but the file still holds the seh part.
4. `<dir>/.seh/` exists: run the uninstall command of the screen in `<dir>`. It fails: show its output and the command to run by hand, and stop.

## Clone of a finished move

The team already moved the project; this clone has leftovers.

- `next: pull`: give `git -C <dir> pull` and stop. First `git fetch` in `<root>`: when the seh repo is the one behind, say to pull it first (the team may just have returned the project).
- `next: join`: one sentence that the team already moved the project, the list of leftovers, one consent. Then `copy`, step 6, delete the local file, `clean`. No commit commands. `unsure: .seh/…` lines: list them; the user removes them (or runs `seh uninstall` in `<dir>`), else the workspace stays blocked.

## End

After `/{{prefix}}setit` has finished its part, say:

- the source commit (`source:`), the `unsure:` files and those left in the project;
- the commit commands, the seh repo first (it holds the only copies): `git -C <root> add -A && git -C <root> commit -m "…"` (exclude a directory that is neither registered nor ignored: `add -A -- . ':!<dir>'`);
- per project, two variants, without asking. A branch and PR: `git -C <dir> switch -c <branch>`, `git -C <dir> add -u`, commit, push, PR. Or, when the team works so, a commit on the base: `git -C <dir> add -u`, commit, push. With the branch, warn: until the PR is merged, do not switch the project checkout back to the base or an older branch, or `.seh/` returns and blocks the whole workspace; start new tasks after the merge. After it: `git fetch origin <base>:<base> && git switch <base>`;
- a message for the team, to send after that merge: pull the seh repo, pull the project, put it in the directory the registry names, run `/{{prefix}}setit` in the root. A branch from before the move brings `.seh/` back and blocks the workspace: take the base branch's changes into it first;
- the three seh lines in the project's `.gitignore` may be removed once everyone has joined.
