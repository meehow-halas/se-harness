# 01 UI change goes into the task's spec
Goal: `/<prefix>designit` recognises a UI change to an unfinished task, and the Designer writes it into that task's spec, so that the normal build and review stages pick it up.

## Scope
In:
- `skills/designit/SKILL.md`, `skills/runit/SKILL.md` (round count).
- `agents/designer.md`, `agents/reviewer.md` (stale review, round count).
- `references/orchestration.md` (launch payload), `references/log.log.md`, `references/AGENTS.md`.
- `docs/prd.md`, `docs/guide/`, `CHANGELOG.md`, `package.json`.

Out:
- Searching `docs/features/` or a tracker for a task that might fit.
- Requirement or architecture changes: those stay with the Architect.
- A new agent, status or config key.

## Decisions
Q1, Q2, Q4, Q5, Q8. See `README.md`.

## Detailed plan

### What the request belongs to
In this order: a design file the user names; a task the user names; a task this conversation planned, built or reviewed, when the request is about its UI; otherwise a design file. Unclear: one question (`autonomous`: a design file, and the report names the possible task).

### By state of the task
| State | Result | Next step offered |
|-------|--------|-------------------|
| `todo`, in progress | Spec changed | `/<prefix>doit <task>` |
| implemented, in review | Spec changed | `/<prefix>runit <task>`: unmet `UX:` criteria become ❌ and the fix rounds build them |
| finished | Design file | `/<prefix>planit` or `/<prefix>runit` for a new task that relates to the old one |
| work only on a local branch, no worktree | `BLOCKED:` | `/<prefix>runit <task>` |

### Designer
- The launch carries the task key, `UX change: <the user's words>` and `Worktree:` when the task has one.
- It changes the **UX/UI decisions** section and the `UX:` criteria, under the existing-spec rules, approval included. It may set `ui: true`. Status stays.
- It logs `ux change: …`. The Critic then runs once, as after `/<prefix>planit`.

### Reviewer
A `ux change:` row newer than the last review report needs a new review round before acceptance. The limit of three rounds counts from that row.

## Acceptance criteria
- [x] `designit` decides between a task and a design file before it resolves the input, with one question when unclear and no search for tasks.
- [x] For an unfinished task `designit` launches the Designer with the task key and `UX change:`, writes no design file, and offers a next step that matches the status.
- [x] For a finished task `designit` writes a design file and offers a new task related to the old one.
- [x] `agents/designer.md` defines `UX change`: where it writes (worktree or launch checkout), any status except `done`, status unchanged, a `UX:` criterion per change, the `ux change:` log item.
- [x] `agents/reviewer.md` does not accept on a review older than a `ux change:` row; `agents/reviewer.md` and `skills/runit/SKILL.md` count rounds from that row.
- [x] `references/orchestration.md` R3 allows `UX change:` and `Worktree:` for the Designer.
- [x] `docs/prd.md` describes the same behaviour as the skill and agents.
- [x] `package.json` is 3.3.0 and `CHANGELOG.md` has a matching entry.
- [x] `npm test` passes. No tests were added in this stage: it changes prompt text only.

## Verification
- `npm test`.
- An independent agent reads the files and checks each criterion with `path:line`.

## Depends on
Nothing.
