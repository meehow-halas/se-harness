# Brief: 02-scripts

You execute one stage of the plan in `docs/target-branch/` in the se-harness repo (`seh`: skills, agents, rule packs, small CLI).

## Context
- Read first: `AGENTS.md` (project rules), `docs/target-branch/README.md` (decisions Q1–Q15, assumptions), `docs/prd.md` (normative; wins over everything else).
- Shipped directories: `agents/`, `packs/`, `skills/`, `brainstorm/`, `references/`, `scripts/`, `src/`. Skill names in `skills/` have no prefix; `{{prefix}}` is rendered at install.
- Git scripts are POSIX `sh` in `scripts/`, sourcing `scripts/lib.sh`; output contract `OK` / `UNCHANGED` / `BLOCKED: <reason> — <what to do>`.
- Tests: `npm test`; `*.test.js` next to the unit; assert observable behaviour (exit status, output contract, files, git refs, `gh` argv), vary every input the contract reads, never restate the implementation.

## Constraints
- Do not change `package.json` version or `CHANGELOG.md` (stage 04 does, Q6).
- Do not edit `README.md`.
- No commits, no pushes, no `.env`, no new dependencies, nothing outside this repo.
- Do not touch files of other stages beyond what this spec lists.
- Without a target, behaviour must stay exactly as today.

## Definition of done
Every acceptance criterion below holds, the listed verification passes with real output quoted, and the stage spec checkboxes are ticked.

## Spec (copied)

# 02 Git scripts

## Goal

The git scripts can work against a target branch, and `pr-state` sees a task PR whatever its base.

## Scope

In:
- New `scripts/start-target`, `scripts/open-target-pr` with tests `scripts/start-target.test.js`, `scripts/open-target-pr.test.js`.
- `--target <branch>` on `start-task`, `update-from-base`, `open-pr`, `merge-pr`, `return-to-base`; tests extended in their existing `*.test.js`.
- `pr-state`: lookup by head into any base, `base:` line; `scripts/pr-state.test.js`.
- Shared helpers in `scripts/lib.sh` (target validation) with `scripts/lib.test.js` if added there.

Out: agents, skills, docs. `push-task`, `commit-task`, `fanout-plan` unchanged (they do not use the base).

## Decisions

Q3, Q5, Q8, Q13, Q14, Q15.

## Detailed plan

1. Target validation (lib): non-empty, valid ref name (`git check-ref-format --branch`), not equal to `agents.baseBranch`; otherwise `BLOCKED:`. Git disabled → the usual git-disabled answer.
2. `start-target <branch>`: exists locally → reuse; exists only on `origin` → create a local tracking branch; missing → create from `agents.baseBranch` (the same base ref `start-task` uses today) and push with upstream when `push` is on (Q14); push off → local only, line `git: push disabled`. An existing local branch not on `origin` is pushed with upstream when `push` is on. Output `OK` + `branch:` + `created: yes|no`; nothing to do → `UNCHANGED`, `branch:`, `created: no`. `--check`: read-only, `OK` + `branch:` + `exists: yes|no` (local or `origin`). No force, no switch of the caller.
3. `start-task <task> --target <branch>`: the task branch starts from the target; target missing locally → `BLOCKED: ... run start-target`. An existing task branch is reused as today.
4. `update-from-base`, `open-pr`, `merge-pr`, `return-to-base` with `--target`: use the branch instead of `agents.baseBranch`. `merge-pr --target` merges only a PR whose base is the target.
5. `pr-state <task>`: query PRs by head without `--base`; print `base:`; open beats merged; `local_branch:` logic compares with `agents.baseBranch` unless `--target` is given. With `--target`, a `merged` PR whose `base:` is not the target also prints `in_target: yes|no` (the target contains the merge commit).
6. `open-target-pr <branch> [--title] [--body]`: `gh pr create --base <agents.baseBranch> --head <branch>`; existing open PR → `UNCHANGED` with `url:`; `pr` off → `UNCHANGED`, `git: pr disabled`.
7. Every script without `--target` behaves exactly as before.

## Acceptance criteria

- [ ] Fixtures use a base branch and a target name nobody would hardcode (not `main`, `dev`, `feature/x`).
- [ ] `start-target`: creates from base and pushes (remote ref exists); second call `created: no`, nothing pushed again; remote-only branch is tracked; target = base → `BLOCKED:`, exit non-zero; invalid name → `BLOCKED:`; push off → local only, no remote ref.
- [ ] `start-target --check`: `exists: no` for a missing branch, `exists: yes` for a local-only and for a remote-only one; no ref created or pushed. A local branch not on `origin` is pushed (push on).
- [ ] `pr-state --target`: a PR merged into the base prints `in_target: yes` when the target contains the merge commit, `no` when it does not; no `in_target:` line without `--target` or when `base:` is the target.
- [ ] `start-task --target`: the task branch's merge-base with the target is the target tip, not the base tip (fixture where they differ); missing target → `BLOCKED:`.
- [ ] `open-pr --target` and `merge-pr --target`: fake `gh` argv shows `--base <target>`; `merge-pr --target` refuses a PR into another base.
- [ ] `update-from-base --target` merges the target, not the base (fixture with different commits on each).
- [ ] `return-to-base --target` from the primary checkout checks out the target.
- [ ] `pr-state`: a PR into the target is found without `--target` and prints `base: <target>`; open beats merged across bases; no PR → `state: none` as before.
- [ ] `open-target-pr`: argv `--base <base> --head <target>`; second call with an open PR → `UNCHANGED`; `pr` off → `UNCHANGED`.
- [ ] Every existing test still passes unchanged (no-target behaviour).
- [ ] `npm test` passes.

## Verification

`node --test scripts/start-target.test.js scripts/open-target-pr.test.js scripts/start-task.test.js scripts/open-pr.test.js scripts/merge-pr.test.js scripts/update-from-base.test.js scripts/return-to-base.test.js scripts/pr-state.test.js scripts/lib.test.js`, then `npm test`.

## Files

`scripts/start-target`, `scripts/open-target-pr`, `scripts/start-task`, `scripts/update-from-base`, `scripts/open-pr`, `scripts/merge-pr`, `scripts/return-to-base`, `scripts/pr-state`, `scripts/lib.sh`, matching `*.test.js`. Check `package.json` `files` / install copy covers new scripts (executable bit).

## Depends on

01 (`done`).
