# Critic agent (fresh-eyes review of UX design)
Goal: Add a `critic` agent that reviews a UX design or a UI spec without the Designer's context and returns positive and negative critique. On `VERDICT: revise` the launching skill runs the Designer once more to revise; no second critique.
Planning: complete
Source: conversation 2026-12-07 (Designer has no critique step; Reviewer and Consultant do not cover design)

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [critic agent, config, role tests](01-critic-agent.md) | agent | done | `node --test references/omp-adapters.test.js references/codex-adapters.test.js`, then `npm test`; `grep -n "five" skills/setit-se/SKILL.md` returns no role count |
| 02 | [Designer wiring, skills, PRD, CHANGELOG, version 3.1.0](02-designer-wiring.md) | agent | done | `npm test`; trace in `skills/designit`, `skills/planit`: critic runs in every mode; `grep -rn "five roles" docs/prd.md docs/guide` empty |

Order: 01 → 02. Fix 01 gaps before 02 gaps (02 depends on generated critic agents).

## Gaps (check 2026-12-07, fixed 2026-12-07; `npm test` 830/830 pass)
Stage 01:
- G1: `skills/setit-se/SKILL.md:94,250,252,395,401,403,413` still say "five" agents / roles. Codex (`codex-toml`) and OMP (`omp-md`) generate only five roles and VERSION regeneration replaces five files, so `critic` is never generated or refreshed there; the repair check does not see it missing. Criterion "six roles where it listed five" not met.
- G2: host read-only applies to `consultant` only: Cursor `readonly` (`skills/setit-se/SKILL.md:382`), OpenCode `permissions` (`:393`), Codex `--read-only` (`:401`), regeneration (`:413`). Critic must get the same treatment as Consultant.

Stage 02:
- G3: `/designit` launches critic only when the file has `status: draft` (`skills/designit/SKILL.md:55`), but the Designer sets `ready` right after the first write in `critical` / `autonomous` (`agents/designer.md:184`). Result: critic never runs in those modes. Fix: the Designer keeps `draft` on the first designit run in every mode; `ready` only after the critique round (or the skill launches critic regardless of status).
- G4: `interactive` must show the critic report with the draft (stage 02 spec); not implemented in `skills/designit/SKILL.md` or `skills/planit/SKILL.md`. In interactive designit the user may accept (`ready`) before the critique, which skips it (same root as G3).
- G5: `docs/prd.md:126` "five roles"; `docs/guide/setup.md:55` "five roles". Fixed, plus PRD host-agent row and `docs/guide/hosts.md` (critic read-only, Critic column in the model table).
- G6 (found while fixing): `scripts/config.cjs:20` rejected `agents.roles.critic` in `harness.config.local.json`. Fixed; test in `scripts/config.test.js` (fails without the fix).

Fixes: G3 — designit runs the critic after every Designer draft in every mode, whatever `status`; a critique round with an open `must` writes `draft`. G4 — interactive designit shows the report with the draft and passes `Critique:` plus the user's reply to the next Designer launch; planit shows it with the Designer's report.

## Gaps (check 2026-12-07 against the reviewed plan)
Stage 01:
- G7: `src/cli.test.js:597` gitignore test listed five roles; critic not covered (code reads roles from `agents/`, test did not guard it). Fixed: `critic` added.

Stage 02:
- G8: spec 02 "first designit run leaves the file `draft` until the critique round ends" not met: Designer wrote `ready` at once in `critical` / `autonomous`. Fixed (Q7): Designer launch without `Critique:` writes `draft` in every mode; designit sets `ready` on `VERDICT: ready` (critical / autonomous); interactive: the next Designer launch (`Critique:` + `User approval:`) sets it. `agents/designer.md`, `skills/designit/SKILL.md`, PRD, CHANGELOG, `docs/guide/examples.md`.
- G9: `docs/prd.md:118,911,1035` and `docs/guide/workflow.md:96` still said five agents / five-role table; guide agent table had no Critic. Fixed.
- G10: designit / planit reports did not name the critic verdict or open `must` items ("the report says why"). Fixed.
- G11: `README.md:104` listed five agents. Fixed on the user's request.

Accepted by the user 2026-12-07; `npm test` 830/830 pass.

## Decisions
- Q1: Critic is a new role `critic` in `agents/critic.md`, not a subagent of the Designer. A subagent writes its prompt from the Designer's framing, so its review is not independent. (user chose "nowy agent critic")
- Q2: Model `sonnet` for `critic`. A fresh design review needs more judgment than Consultant's diff check (`haiku`). (recommended, not overridden)
- Q3: Trigger in `/designit` and `/planit`, only for UI work: planit when the spec has `ui: true`; designit always (a design file is UI only, it has no `ui` field). (user: "designit i planit, tylko ui: true")
- Q4: Version bump minor 3.0.1 → 3.1.0. (user: "minor: 3.1.0"). Tag `v3.0.1` not checked; check with `git fetch --tags origin` before release (CLAUDE.md Versioning 7).
- Q5 (made in stage 02, recorded here): a planit spec may live in a tracker, so the critic gets `Spec key:` plus a `Spec UX section:` block quoted by the skill, not `Spec: <path>`.
- Q7 (user, 2026-12-07): in `critical` / `autonomous` `/designit` itself changes only the `status:` line to `ready` on `VERDICT: ready` (exception to "do not write the file yourself"); no second Designer run for that.
- Q6 (made in stage 02): the Designer runs a second time only on `VERDICT: revise`. A `must` item may be rejected with a reason (`D<n>: rejected critique — …`); in `interactive` the user accepts each rejected `must` first, otherwise the design file stays `draft`.

## Assumptions
- Designer is a subagent (`references/orchestration.md:19`) and cannot launch the critic; the launching skill runs critic, then the Designer once more. Verified in stage 02 (`references/orchestration.md:19`, `skills/designit/SKILL.md:53`, `skills/planit/SKILL.md:68`).
- Critic is read-only: tools Read, Glob, Grep, no Edit or Write (`agents/critic.md:5`). Host-level read-only: see G2.
- No manual end-to-end test stage. Earlier Designer plans had one (`docs/archive/designer-agent/manual-test.md`); add a stage 03 (executor user) if the critic loop should be checked on a real host.
