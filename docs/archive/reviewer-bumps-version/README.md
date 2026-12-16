# Reviewer bumps the version after acceptance
Goal: the Implementer stops proposing or performing the version bump. The Reviewer makes the bump after an accepted and verified task, in the same commit as the change.
Planning: complete
Source: conversation in se-harness-desktop: Implementer close-out asked the user to approve the bump level; the orchestrator relayed it as a next step.

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | Move the bump from Implementer to Reviewer | agent | done | `npm test`, criteria in `01-move-bump-to-reviewer.md` |
| 02 | Implementer finishes doable open items before `implemented` | agent | done | `npm test`, criteria in `02-finish-doable-open-items.md`; depends on 01 |

## Decisions
- Q3: Stage 02 edits the same `agents/implementer.md` as 01, so it runs after 01 (`Depends on`). Both stages share one CHANGELOG `[3.4.0]` entry and one bump (AGENTS.md rule 4). Reason: one unreleased change set.
- Q4: Stage 01 runs as option A. Its `AGENTS.md`/`references/AGENTS.md` criterion is waived: the bump rule lives in `se-harness-desktop/AGENTS.md`, which is outside this repo; `references/AGENTS.md` has no versioning section; `agents/implementer.md` had no bump instruction, so its step became a prohibition. Reason: the user chose A.
- Q5: Tags `v3.2.0`, `v3.2.1`, `v3.3.0` are missing on origin though `release: 3.3.0` is on `main`. Not fixed here (AGENTS.md rule 6). Bump went to 3.4.0, not into the 3.3.0 entry, because 3.3.0 was released.
- Q1: The Reviewer bumps the version after acceptance; the Implementer does not bump and does not ask about the level. Reason: the user asked for it; a bump is a release step, not part of implementation.
- Q2: This change is a minor bump, 3.3.0 -> 3.4.0. Reason: it changes agent behaviour (no config key), so AGENTS.md rule 3 applies and needs the user's approval for this level.

## Assumptions
- The Reviewer's commit (After acceptance, item 4) includes `package.json` and `CHANGELOG.md`, so the bump ships in the same commit as the change.
- No `package-lock.json` in se-harness needs changing; check at execution and mirror `version` there if it exists.
