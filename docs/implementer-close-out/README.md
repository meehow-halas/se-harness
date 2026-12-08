# Implementer close-out (no early give-up)
Goal: The Implementer finishes what it can before `implemented` instead of leaving doable items as "not done". Every open item has an allowed category and evidence of an attempt, and the Reviewer rejects (❌) any item that has neither.
Planning: draft
Source: conversation 2026-12-08, analysis of `/_doit` sessions 027–037 in se-harness-desktop (about 120 open items; about 35 user pushes, almost all done in one turn; more than 10 real bugs found only after a push)

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [PRD and agents: close-out, challenge, should-fix](01-prd-and-agents.md) | agent | planned | `npm test`; grep for old rules in `docs/prd.md` and `agents/`; trace of 3 cases (037 C1.3, 035 Electron, 029 phase 2) ends as must-fix / ❌ |
| 02 | [Skills, lessons, CHANGELOG, 3.2.0](02-skills-and-release.md) | agent | planned | `npm test`; `package.json` 3.2.0; trace `/_doit` and `/_checkit` reports with an `environment` item without evidence |
| 03 | [Guide and README](03-guide-and-readme.md) | agent | planned | `grep -rn "may apply or skip" docs/guide README.md` empty; guide/README vs PRD contradiction check |

Order: 01 → 02 → 03.

## Decisions
- Q1: The Reviewer is the challenger: an open item without an allowed category and evidence of an attempt is ❌. No new role. The Reviewer is already independent, has sonnet and Bash to probe, runs in every flow, and its ❌ starts a fix round. (user chose "Reviewer")
- Q2: Verification recipes (how to run the app, live CLIs, the project's check scripts) are project lessons, e.g. `docs/lessons/general/verification.md`; they render as an always-loaded rule. The Implementer reads them before claiming something cannot be verified and offers `/<prefix>learnthelesson` for a new method it found. No new config key. (user chose "lessons")
- Q3: No gate script. The Implementer runs a mandatory close-out step with a checklist before `implemented`. The Reviewer checks the log for a Consultant verdict for every phase; a phase without one is ❌. This works for logs in files and in a tracker. (user chose "checklist + Reviewer")
- Q4: `should-fix` is applied by default. A skip needs one reason from a closed list: it contradicts the spec, it is outside the phase's files, or it reopens an Architect decision. "Cheap" or "cosmetic" is not a reason. Consultant: a wrong result on valid input is `must-fix`; no "acceptable for v1" unless the spec or PRD Deferred says so. (user chose "apply by default")
- Q5: Version bump minor 3.1.0 → 3.2.0; `v3.1.0` is tagged (checked after `git fetch --tags origin`, 2026-12-08). (user chose "minor: 3.2.0")
- Q6: Three agent stages (PRD and agents; skills and release; guide and README), no manual end-to-end stage: the effect is checked on the next real feature. (user chose "3 stages, no manual test")

## Evidence (summary of the analysis)
- Impossibility or environment claims made without an attempt (about 26): "can't run Electron / no DOM", "needs a manual Claude session", "actionlint not installed", "no tsconfig" (also from the Reviewer and the Consultant, 4×, while `npm run typecheck` exists). Each was done in one turn after a push (CDP, `--user-data-dir`, computer-use, `claude -p`, `brew install`).
- Skipped process duties: Consultant passes skipped in 029, 034 and 036; each late pass found a must-fix.
- Stops between phases with no blocker: 031 (twice), 029, 035.
- Spec requirements left without a reason; in 032 the Reviewer accepted `done` with open requirements.
- "Fixed" reported without checking (035).
- Consultant `should-fix` items (and one must-fix in 033) waved off as cosmetic or "acceptable for v1", then dropped from later lists.
- A test failure outside the diff repeated as "probably pre-existing" in 6 reports and never checked or parked.
