# Brief: stage 03 — guide and README

Repo: /Users/michal.halas@stxnext.pl/projects/se-harness. Read `CLAUDE.md` first (tests, versioning, do not commit, do not touch `.env`, README only where this spec says). Do not edit files outside the scope below.

## Context
- Problem: across 11 `/_doit` runs in se-harness-desktop the Implementer left doable work as "not done" (impossibility claims without an attempt, skipped Consultant passes, stops between phases, spec requirements left without reason, should-fix waved off, false "no tsconfig"). Pushed by the user, almost everything was done in one turn and exposed more than 10 real bugs. Plan and decisions: `docs/implementer-close-out/README.md`.
- `docs/prd.md` is normative; agents and skills must match it. Agent and skill sources: `agents/`, `skills/`, `references/` (installed with a `{{prefix}}` placeholder; keep it).
- Stages 01–02 are done: the PRD and agents are the source; the guide describes them.

## Spec (copy of `03-guide-and-readme.md`)

Goal: The user guide and the README describe the new behaviour wherever they describe the old one. The user asked for this explicitly ("update the readme and guide if they need it").

## Scope
In:
- `docs/guide/workflow.md`: Implementer, Consultant and Reviewer sections (known hits: "may apply or skip", "treat Consultant `should-fix` as ❌", "Leftover Consultant `should-fix` is not ❌"); add the close-out step, the open-item categories, and the Reviewer as challenger.
- `docs/guide/lessons.md`: verification recipes as a lesson (group `general`), with an example.
- `README.md`: only sentences that became untrue (agent descriptions, flow diagram). The user allowed README edits for this plan.

Out:
- Rewriting beyond what changed. PRD (stages 01–02). The `docs/README.md` archive row (written when the plan is archived).

## Acceptance criteria
- [ ] `docs/guide/workflow.md` contradicts nothing in stages 01–02 (should-fix, Reviewer scope, the end of a run at `implemented`) and describes the close-out and the open-item categories.
- [ ] `docs/guide/lessons.md` describes verification recipes as a lesson.
- [ ] `README.md` changed only in sentences that became untrue; if none, unchanged, and the report says so.
- [ ] `grep -rn "may apply or skip" docs/guide README.md` returns nothing.

## Verification
- The grep above. An independent agent compares guide and README with `docs/prd.md` (the PRD wins) and lists contradictions.

## Files
`docs/guide/workflow.md`, `docs/guide/lessons.md`, maybe `README.md`. Docs only: no version bump of its own (CLAUDE.md Versioning 1).

## Depends on
02 (`done`).

## Definition of done
Every acceptance criterion met, tests run, real output quoted.

## Status protocol
Status is the `Status` cell of row 03 in `docs/implementer-close-out/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
