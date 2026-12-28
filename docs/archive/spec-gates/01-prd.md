# 01 PRD: gates

Goal: `docs/prd.md` defines gates, their life in a task, and what replaces `agents.testCommand`, before any code changes.

Scope in: `docs/prd.md` only. Scope out: scripts, agents, skills, guide, changelog, README.

Decisions: Q1–Q10; assumptions A1–A9.

## Detailed plan

1. **New section "Gates"** next to **Task status and close**, the single place for the rules; other sections refer to it.

   Spec section, after **Acceptance criteria**:

   ```markdown
   ## Gates

   - G1 command: the tests of the Active Events tile pass
   - G2 source: tile layout, https://www.figma.com/design/…?node-id=536-7707
   - G3 human: legal accepts the consent text
   ```

   Ids are stable and not reused. `- none — <reason>` is allowed.

   | Kind | Met when | Recorded by |
   |------|----------|-------------|
   | `command` | the task's command exits 0 within the limit, on the current state of the code | `gate run` |
   | `source` | the Implementer read every linked item before coding and recorded what it took from it | `gate read` |
   | `human` | a person accepted it, in their own words | `gate accept` |

   Examples from more than one field: a test filter, a docs build, an API contract, a style guide, a legal text.
2. **Script contract** `.seh/scripts/gate <subcommand> <task> …`, with the usual `OK` / `UNCHANGED` / `BLOCKED:` output:

   | Call | Effect |
   |------|--------|
   | `list <task>` | gates of the spec and standing gates, each with its state: `open`, `met`, `stale`, `red`, `timed-out`, `waived`, `unmet` |
   | `run <task> <G> --command "<cmd>"` | runs it in the task's checkout with limit, lock and lower priority; `UNCHANGED` without a run when the same command is already met on this state of the code |
   | `read <task> <G> --source <link or path> --took "<values>"` | records one item of a source |
   | `accept <task> <G> --words "<verbatim>"` | records the acceptance of a `human` gate |
   | `waive <task> <G> --words "<verbatim>"` | records that a person gave the gate up |
   | `unmet <task> <G> --reason "<text>"` | records a gate that could not be met and nobody waived |

3. **`set-status`.** `implemented` needs every `command` and `source` gate `met`, `waived` or `unmet`; `done` also needs every `human` gate settled. A `red` or `stale` command, or an open gate, is `BLOCKED:` naming the gate and the call to run. `set-status` itself runs no command, except the base run of `--pre-existing`. The **Tests** paragraph and the table column "tests pass" are replaced.
4. **Unmet gates.** Who may waive, by mode: `interactive` and `critical` ask one `Q<n>`; `autonomous` asks nothing and records `unmet`. A task with an `unmet` gate: the PR body names it, `merge-pr` refuses it, `/<prefix>shipit` counts it as not finished. With PRs disabled the task stays `in review` (A6).
5. **Feasibility.** Before phase 1 the Implementer checks that each gate can be checked (tool present, source readable, a person available in this mode). A gate that cannot: the rule of point 4, before any code.
6. **Implementer.** Phase checks per Q4. **Red checks** and **Close-out** refer to gates; `environment` cannot close a gate. Looping a suite to chase an unstable test is forbidden: run that test alone, or record an open item.
7. **Reviewer.** Runs no project tests, typecheck or lint of its own. It judges whether each command covers the acceptance criteria (too narrow or beside the point is ❌) and whether `gate read` covers every link of a `source` gate. It runs a gate again only when it is `stale`, also after resolving merge conflicts.
8. **Design sources.** Q9 and Q10. A design link in the request or an attached design becomes a `source` gate by default. An agent that has no tool to read the source says so and writes no values for what the source covers. The PRD line "Figma or images are only a text link" is replaced.
9. **Config.** `agents.testCommand` is removed from every section. New `agents.gates`: `timeLimit` (seconds, team or local) and `always` (list of standing gates `{ kind, text, command?, when? }`, `when`: `ui` or `bug`; team only; shared and project lists are added, shared first). A missing key means 180 and no standing gate.
10. **Setup.** Q11. The test command question is removed.
11. **Decisions list:** one new decision that replaces the test part of the status script decision and names the rejected options: a faster static command (`affected` was still too slow), full tests only at night, visual comparison by default, no gate at all.

## Acceptance criteria

- [x] The gate rules are in one section; other sections refer to it without repeating them.
- [x] `grep -n "testCommand" docs/prd.md` finds only the migration and the decision that removes it.
- [x] No sentence tells an agent to run the project's whole test suite during a task.
- [x] Every `BLOCKED:` case of `gate`, `set-status` and `merge-pr` is named.
- [x] Limits and unmet-gate rules are the same in all three modes, apart from who is asked.
- [x] The PRD states that screenshots and visual comparison happen only when the spec asks for them.
- [x] User consent: the user accepts the PRD diff. (accepted 2026-12-28)

Evidence: independent check 2026-12-28 of `docs/prd.md` (sections **Gates**, **Task status and close**, **Reviewer**); the two gaps and the contradictions it found were fixed afterwards and checked by grep, not by a second independent run.

Verification: the greps above and `grep -niE "figma|screenshot|test suite|project.s test" docs/prd.md`, each hit agrees with the new section; then the user reads the diff.

Files: `docs/prd.md`. No version bump (documentation only).

Depends on: nothing.
