# Designer gate removal

Goal: `/<prefix>designit` works in any project and in any agent conversation about UI. Remove `agents.designer.enabled`. The Designer stage in `planit`/`runit`/`doit`/`checkit` is gated by the spec's `ui: true` only.

Planning: complete
Source: conversation (designit trigger and routing review, 2026-12-06)

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | Remove designer switch, widen designit trigger, release 3.0.0 | agent | planned | `npm test`; grep for `designer.enabled` in shipped dirs |

## Decisions
- Q1: Old configs with `agents.designer.enabled` are ignored, not migrated or deleted (user choice: "Ignoruj").
- Q2: `docs/guide/` is NOT in this change; separate follow-up (user choice: "Nie, osobno").
- Q3: Version 2.11.0 → 3.0.0, major (removed config key). Approved by user.
- Q4: Designer stage in planit/runit/doit/checkit runs only when spec has `ui: true`. Removing the switch does not change this rule (user clarification).
- Q5: `designit` trigger widened to UI discussion in any agent; `references/AGENTS.md` gets a routing rule "UI question in conversation → offer `/<prefix>designit`" (user agreed in review).
- Q6: Single stage. No real dependency needs a split.

## Assumptions
- `docs/prd.md` wins over skills and docs; it is updated in this stage (decision 23 included).
- `roles.designer.model` stays; the Designer agent still exists.
