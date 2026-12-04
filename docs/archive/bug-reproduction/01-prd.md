# 01 — PRD

## Goal

`docs/prd.md` defines how seh reproduces a defect before fixing it. Reviewable before any shipped file changes.

## Scope

In: `docs/prd.md` — Spec, Log, Architect, Implementer, Consultant, Reviewer, Decisions; Modes only if the critical / autonomous wording needs it.

Out: `agents/`, `references/`, `skills/`, `scripts/`, `src/`, `docs/guide/`, `README.md`, version, `CHANGELOG.md` (no shipped directory changes here).

## Decisions

Q1–Q3.

## Detailed plan

Applies to `type: bug` only. Features: no change. No new agent, skill, script, CLI command, config key or spec section heading.

### Spec and Architect

- Under **Requirements** a bug spec states: steps to reproduce, expected behaviour, actual behaviour, environment.
- A fact nobody gave is written as `unknown`, never invented. Whether it becomes a `Q<n>` follows the existing mode rules.
- The Architect does not reproduce (read-only on application code, no worktree).

### Implementer: reproduction step

- Runs after status `in progress` and before phase 1. It is not a phase: not counted in 2–6, no Consultant launch.
- Project has a test command: write a test that **fails with the reported symptom** before changing production code. A failure from setup, import or syntax is not a reproduction.
- No test command, or the defect cannot sensibly be tested (visual, environment, timing): substitute evidence (script or command with its output, log excerpt, manual steps with observed result) plus the reason there is no test. Do not add a test framework the project does not have.
- Docs bug: evidence is the contradiction between the page (`path:line`) and the source of truth; no test.
- Log entry, note starts `repro:` — command or steps, observed failure, root cause as `path:line` and why it produces the symptom. Plain text, no markdown table.
- After the fix: the same test or evidence now passes; log entry `repro: fixed — <command>, <result>`. Assertions of the reproducing test are not weakened to get there.
- The reproducing test is expected to fail until the phase that fixes it. Until then it is not a "broken by this phase" failure for the Consultant or the debt protocol. After the fix phase it is an ordinary test.
- Root cause that contradicts the spec's architectural decisions: existing Questions rules.

### Defect not reproduced (Q2)

| Mode | Behaviour |
|------|-----------|
| `interactive` | One question: ask for the missing data, or consent to a fix based on a stated hypothesis. Record `Q<n>`. No consent, no production change. |
| `critical` | One question (same content), then stop. A later run with the recorded answer follows it. |
| `autonomous` | Fix only when the cause can be shown from the code: log `repro: not reproduced — <attempts>; cause: path:line, why`. Otherwise `BLOCKED: <task> could not be reproduced — add steps or data to the spec`. |

On a stop the status stays `in progress`; no production code is changed. Temporary reproduction scripts are not part of the change.

### Consultant

The launch names the reproducing test and whether it is expected to fail in this phase.

### Reviewer

For `type: bug`, in addition to spec compliance:

- ❌ when: no `repro:` entry; no root cause with `path:line`; no after-fix result; the test does not match the reported symptom; the assertion no longer checks what the logged failure showed; the test fails on the task branch.
- The Reviewer runs the reproducing test on the task branch. It does not run it against the base (Q3).
- Substitute evidence with its reason is acceptable. An allowed `not reproduced` path (consent in `interactive` or `critical`, cause shown from code in `autonomous`) is ⚠️, not ❌.
- Fix round for missing evidence: the Implementer may undo the fix by editing files to observe the failure, restore it, and log both. No git operations. A new log entry counts as progress for the "same ❌ with no code change" rule.

## Acceptance criteria

- [x] PRD states every rule above, each in its section, without contradicting Modes, Consultant caps, debt protocol or the Reviewer "only spec misses" wording.
- [x] PRD Decisions has a new entry (next free number) for reproduction before fix.
- [x] Only `docs/prd.md` changed.

## Verification

`npm test`; PRD diff review by the user.

## Files

`docs/prd.md`

## Depends on

—
