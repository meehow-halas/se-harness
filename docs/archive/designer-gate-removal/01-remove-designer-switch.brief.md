# Brief: 01 Remove designer switch, widen designit trigger, release 3.0.0

Repo: /Users/michal.halas@stxnext.pl/projects/se-harness (`seh`, product repo; shipped dirs: agents/, packs/, skills/, brainstorm/, references/, scripts/, src/).

## Goal
Remove `agents.designer.enabled` from everything. `designit` always available. In planit/runit/doit/checkit the Designer runs only when the spec frontmatter has `ui: true`. Release as 3.0.0.

## Context
- Old configs may still contain the key: ignore it, do not migrate or delete.
- Keep `roles.designer.model` and the Designer agent.
- `docs/prd.md` wins over skills and docs: update it first.
- CLAUDE.md rules: any shipped-dir change needs a version bump and CHANGELOG line; `docs/guide/` and `README.md` are NOT touched; do not commit; do not touch `.env`.

## Files
- docs/prd.md: lines 529, 802, 826-827, 860, 928, 982; decision 23 (~l.1134).
- skills/designit/SKILL.md: description (l.3) and Guard (l.10, l.26).
- skills/planit/SKILL.md: l.8, l.62.
- skills/runit/SKILL.md: l.113.
- skills/doit/SKILL.md: l.86.
- skills/checkit/SKILL.md: l.67.
- skills/startit/SKILL.md: l.81.
- skills/setit-se/SKILL.md: l.90-92, l.175, l.248.
- agents/designer.md: l.10, l.28.
- references/AGENTS.md: l.31, l.43, plus new routing rule.
- references/harness.config.md: l.13.
- references/spec.feature.md: l.19.
- src/cli.test.js: l.324.
- package.json: version -> 3.0.0.
- CHANGELOG.md: new `## [3.0.0]` entry.
Before editing, grep `designer.enabled` and `Designer is disabled` again; there may be more hits.

## Changes
1. `designit` description: keep "Run the Designer once..." but widen the trigger to UI discussion in any agent (review of a screen, UX question, change to a flow or its states, layout/visual questions), not only "design from scratch". Keep the "Offers /planit" wording.
2. Remove the enabled check and BLOCKED line from designit Guard.
3. Gate in planit/runit/doit/checkit = spec `ui: true` only. Remove config reads of `agents.designer.enabled`.
4. startit: remove the branch that disables design offers.
5. setit-se: remove the Designer switch question and its default-false logic; keep the role model question.
6. designer.md: remove the "if not enabled, change nothing" clause.
7. references/AGENTS.md: remove key from the Designer rows; add rule: a UI question in any conversation → offer `/<prefix>designit` (do not start it).
8. harness.config.md and spec.feature.md: remove the key docs.
9. src/cli.test.js:324: change the assertion to "the key is not written by the default config". Do NOT delete the test. Make sure the test would fail if the key came back.
10. package.json -> 3.0.0. CHANGELOG `## [3.0.0] - <date>`: Added (designit trigger; AGENTS routing rule), Changed (Designer gate = ui: true), Removed (`agents.designer.enabled`, setup question, BLOCKED line).

## Constraints
- No commits, pushes, PRs.
- No changes to docs/guide/, README.md, docs/archive/.
- No new dependencies.

## Definition of done
- Acceptance criteria in 01-remove-designer-switch.md all met.
- `grep -rn "designer.enabled" agents packs skills brainstorm references scripts src` returns no hits. Paste the output.
- `npm test` run; paste the real result (narrowest first: src/cli.test.js).
- Report any file you could not change and why.
