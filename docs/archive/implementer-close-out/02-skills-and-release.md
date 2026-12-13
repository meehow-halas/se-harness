# 02 Skills, lessons, CHANGELOG, version 3.2.0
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
