# Target branch: one branch per run instead of baseBranch

Goal: a run (`/<prefix>shipit`, and every skill that can work against a branch other than `agents.baseBranch`) may target a dedicated aggregation branch. Task branches start from it, task PRs go into it and are merged there, so the whole scope of the run stays on one branch and never reaches `agents.baseBranch` automatically.

Planning: complete

Source: conversation 2026-11-30 (projects where automatic merges into the main branch are not allowed)

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [PRD and references](01-prd-references.md) | agent | done | diff review against criteria; `npm test` |
| 02 | [Git scripts](02-scripts.md) | agent | done | `node --test` on the touched `scripts/*.test.js`; `npm test` |
| 03 | [Agents and skills](03-agents-skills.md) | agent | done | diff review against PRD; `npm test` |
| 04 | [Guide, changelog, version](04-docs-release.md) | agent | done | link check; diff review; `npm test` |

## Decisions

- Q1: the parent opens a PR target → `agents.baseBranch` only when the user asked for it at launch; it never merges it. (user, 2026-11-30)
- Q2: a target branch is used only on request. Without a mention the run works as today (PRs into `agents.baseBranch`). A mention of a dedicated branch without a name → the agent generates the name; the user may give their own. Backward compatible. (user, 2026-11-30)
- Q3: the target branch is not refreshed from `agents.baseBranch` during the run. (user, 2026-11-30)
- Q4: every skill, agent and script that could work against a branch other than `agents.baseBranch` honours the target: scripts `start-task`, `update-from-base`, `open-pr`, `merge-pr`, `pr-state`, `return-to-base`; skills `runit`, `doit`, `checkit`, `planit` (its `pr-state` check), `shipit`; agents Implementer and Reviewer. (user, 2026-11-30)
- Q5: task files (spec, prompt, log, status in repo files) stay with the code on the task branch and reach the target with the task PR, as today with the base. `pr-state` looks up the task PR by head (`<task>`, `<task>-N`) into any base and prints `base:`, so a run without a target does not overwrite a task whose PR goes into a target branch. (user, 2026-11-30; rejected: target in spec frontmatter, status/log committed separately on the base)
- Q6: minor version bump (2.5.0), CHANGELOG entry in stage 04. (user, 2026-11-30)
- Q7: the task remembers its target as a task log row `target: <branch>` (like `design: <path>`), written by the Implementer when the task branch is created. Later runs (Reviewer, `/<prefix>checkit`, `/<prefix>runit` resume) read it. A launch target that differs from the logged one is `BLOCKED:`. The row lives wherever the log lives (repo file or tracker). (user, 2026-11-30; rejected: git config per clone, target named at every launch)
- Q8: new script `start-target <branch>`: creates the branch from `agents.baseBranch` and pushes it; an existing branch (local or remote) is reused; equal to `agents.baseBranch` is `BLOCKED:`. The `/<prefix>shipit` parent calls it once before the first wave; a single-task skill calls it before `start-task`. (user, 2026-11-30; rejected: `start-task --target` creating it, parallel children race on create and push)
- Q9: a generated name is `feature/<slug>`: short kebab-case slug from the run goal or task titles (for example `feature/payment-refunds`); a taken name gets `-2`, `-3`. Shown at the go-ahead (shipit) or before `start-target` (single-task skills). (user, 2026-11-30)
- Q10: four stages: PRD/references → scripts → agents/skills → guide/release. (user, 2026-11-30)
- Q11: no manual test stage and no `manual-test.md`. (user, 2026-11-30)
- Q12: skills pass the target to agents as the launch line `Target branch: <branch>` (same pattern as `Design: <path>`); the `/<prefix>shipit` child prompt gets it as a sixth line, only when a target is used. Agents pass it to scripts as `--target <branch>`. (settled by context: `skills/runit/SKILL.md:96`, `skills/shipit/SKILL.md:113`)
- Q13: the PR target → base is a new script `open-target-pr <branch> [--title] [--body]` (`gh pr create --base <agents.baseBranch> --head <branch>`); `pr` off → `UNCHANGED`. `open-pr` stays task-only. (settled by context: scripts are one operation each, `docs/prd.md:558`)
- Q14: `start-target` pushes only when `push` is enabled in `agents.git`; otherwise it creates the branch locally and says so. `/<prefix>shipit` already needs all four operations. (settled by context: `docs/prd.md:540`)
- Q15: with a target, "finished" for `depends` and for `shipit` skip/waves means `pr-state` `merged` with `base:` equal to the target, or merged into `agents.baseBranch` before the target was created (already in the target). (settled by context: Q5 and `docs/prd.md:788`)
- Q16: a launch target for a task with no `target:` row and status past `todo` is `BLOCKED:`; at `todo` the row is written. (user, 2026-11-30)
- Q17: `start-target --check` prints `commit:`; the `/<prefix>shipit` run report reads the target’s commits from it. (user, 2026-11-30)

## Assumptions

- `gh pr list --head <branch> --state all` without `--base` returns PRs into any base, with `baseRefName` available in `--json`. Stage 02 checks it against the fake `gh` used in `scripts/pr-state.test.js`.
- Branch protection on the target branch is the user's concern; `merge-pr` keeps `--squash` without `--admin`.
