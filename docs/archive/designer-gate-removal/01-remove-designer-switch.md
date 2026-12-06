# 01 Remove designer switch, widen designit trigger, release 3.0.0

Goal: remove `agents.designer.enabled` everywhere in shipped directories. `designit` is always available. Within `planit`/`runit`/`doit`/`checkit`, the Designer runs only for a spec with `ui: true`. Release as 3.0.0.

## Scope

In:
- `docs/prd.md`: lines 529, 802, 826-827, 860, 928, 982, decision 23 (~l.1134). Designer gate = `ui: true` only; `designit` always available; no config key; no `BLOCKED: the Designer is disabled` line.
- `skills/designit/SKILL.md`: description trigger widened (UI discussion in any agent: review, UX questions, screen/flow/state changes, not only "design from scratch"); drop the `agents.designer.enabled` guard (l.10, l.26).
- `skills/planit/SKILL.md` (l.8, l.62), `skills/runit/SKILL.md` (l.113), `skills/doit/SKILL.md` (l.86), `skills/checkit/SKILL.md` (l.67): condition = `ui: true` only.
- `skills/startit/SKILL.md` (l.81): remove the disabled-designer branch.
- `skills/setit-se/SKILL.md` (l.90-92, l.175, l.248): remove the Designer switch question. Keep the designer role model question.
- `agents/designer.md` (l.10, l.28): remove the enabled check.
- `references/AGENTS.md` (l.31, l.43): update; add routing rule "UI question in any conversation → offer `/<prefix>designit`".
- `references/harness.config.md` (l.13), `references/spec.feature.md` (l.19): remove the key.
- `src/cli.test.js` (l.324): change the assertion. Assert the key is NOT written. Do not delete the test.
- `package.json`: version `3.0.0`.
- `CHANGELOG.md`: new `## [3.0.0]` entry: Added (designit trigger, AGENTS routing rule), Changed (Designer gate = `ui: true`), Removed (`agents.designer.enabled`, setup question, BLOCKED line).

Out:
- `docs/guide/*` (separate follow-up).
- `README.md` (CLAUDE.md: no change unless asked).
- `docs/archive/*` and older CHANGELOG entries (history).
- The `roles.designer.model` key and the Designer agent.

## Decisions
- Q1: old configs with the key are ignored, not migrated.
- Q3: 3.0.0 (major), approved.
- Q4: `ui: true` is the only Designer condition in the pipeline.
- Q5: trigger and routing rule as above.

## Acceptance criteria
- [ ] `grep -rn "designer.enabled"` over `agents/ packs/ skills/ brainstorm/ references/ scripts/ src/` returns no hits.
- [ ] `designit` runs with no config key; no `BLOCKED: the Designer is disabled` text anywhere in shipped dirs.
- [ ] `planit`, `runit`, `doit`, `checkit` start the Designer only when the spec frontmatter has `ui: true`.
- [ ] `designit` description covers UI discussion in any agent, not only design-from-scratch.
- [ ] `references/AGENTS.md` has the routing rule for UI questions.
- [ ] `setit-se` no longer asks the Designer switch; still asks the designer role model.
- [ ] `src/cli.test.js` asserts the key is not written; `npm test` passes.
- [ ] `docs/prd.md` no longer mentions the key; decision 23 updated.
- [ ] `package.json` is `3.0.0`; `CHANGELOG.md` has a `[3.0.0]` entry with Added / Changed / Removed.
- [ ] `docs/guide/` and `README.md` are unchanged.

## Verification
- `npm test` (narrowest first: `src/cli.test.js`, then full).
- The grep above.
- Quote the real output of both. Do not claim passing without running.

## Files / materials
- See Scope. Paths relative to repo root.

## Depends on
- none
