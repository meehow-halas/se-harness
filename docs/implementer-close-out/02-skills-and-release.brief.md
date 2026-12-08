# Brief: stage 02 — skills, lessons, CHANGELOG, 3.2.0

Repo: /Users/michal.halas@stxnext.pl/projects/se-harness. Read `CLAUDE.md` first (tests, versioning, do not commit, do not touch `.env`, README only where this spec says). Do not edit files outside the scope below.

## Context
- Problem: across 11 `/_doit` runs in se-harness-desktop the Implementer left doable work as "not done" (impossibility claims without an attempt, skipped Consultant passes, stops between phases, spec requirements left without reason, should-fix waved off, false "no tsconfig"). Pushed by the user, almost everything was done in one turn and exposed more than 10 real bugs. Plan and decisions: `docs/implementer-close-out/README.md`.
- `docs/prd.md` is normative; agents and skills must match it. Agent and skill sources: `agents/`, `skills/`, `references/` (installed with a `{{prefix}}` placeholder; keep it).
- Stage 01 is done: read the changed agents/implementer.md, consultant.md, reviewer.md and PRD sections first. Version bump 3.2.0 is approved by the user (Q5).

## Spec (copy of `02-skills-and-release.md`)

Goal: The skills that launch the Implementer and the Reviewer report open items and challenge results, `/<prefix>learnthelesson` has a home for verification recipes, and the change ships as 3.2.0.

## Scope
In:
- `skills/doit/SKILL.md`, `skills/runit/SKILL.md`: the final report lists the Implementer's open items with categories and a "handed off" list; the session running the Implementer inline does not end between phases (consistent with stage 01).
- `skills/checkit/SKILL.md` and the Reviewer stage of `skills/runit/SKILL.md`: the report names challenge ❌ items with their evidence.
- `skills/learnthelesson/SKILL.md` and the PRD `/<prefix>learnthelesson` **Storage** table: purpose "Verification recipe (how to run the app, live CLIs, check scripts)" → group `general`, topic such as `verification`; commands go in `## In this project`. The trigger also covers an Implementer that found a new verification method (offer only, as today).
- `references/orchestration.md`: only if a rule there contradicts the no-stop rule or the report (check; change only on a contradiction).
- `CHANGELOG.md`: `[3.2.0]` entry (Added / Changed) covering stages 01 and 02.
- `package.json` (and `package-lock.json` if it holds the version): 3.1.0 → 3.2.0 (Q5).

Out:
- Guide and README (stage 03). New scripts or config keys.

## Decisions
Q2, Q5. See `README.md`.

## Acceptance criteria
- [ ] `skills/doit` and `skills/runit` final reports have an open-items section with categories and a "handed off" section.
- [ ] `skills/checkit` and the `runit` Reviewer stage report challenge ❌ items with evidence.
- [ ] `skills/learnthelesson/SKILL.md` and `docs/prd.md` (Storage) have the verification-recipe row.
- [ ] No skill or reference lets the Implementer end the run between phases without `BLOCKED:` or `Q<n>`.
- [ ] `package.json` is `3.2.0`; `CHANGELOG.md` has `[3.2.0]` describing the close-out, the Reviewer challenge, should-fix applied by default, the Consultant correctness rule and verification lessons.
- [ ] `npm test` passes.

## Verification
- `npm test`; quote the result. `grep -n '"version"' package.json`; `grep -n "3.2.0" CHANGELOG.md`.
- An independent agent traces `/_doit` → report and `/_checkit` → report for a task with one `environment` open item without evidence: the report shows it and the Reviewer gives ❌.

## Files
`skills/doit/SKILL.md`, `skills/runit/SKILL.md`, `skills/checkit/SKILL.md`, `skills/learnthelesson/SKILL.md`, `docs/prd.md` (Storage, skill reports), maybe `references/orchestration.md`, `CHANGELOG.md`, `package.json`.

## Depends on
01 (`done`).

## Definition of done
Every acceptance criterion met, tests run, real output quoted.

## Status protocol
Status is the `Status` cell of row 02 in `docs/implementer-close-out/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
