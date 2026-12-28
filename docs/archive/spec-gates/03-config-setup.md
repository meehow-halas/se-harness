# 03 Config and setup

Goal: `agents.testCommand` is gone, `agents.gates` merges correctly, and setup migrates existing projects.

Scope in: `scripts/config.cjs`, `scripts/config.test.js`, `test/config-cases.json`, `references/harness.config.json`, `references/harness.config.md`, `skills/setit/SKILL.md`, `skills/moveit/SKILL.md` if it names the key, `CHANGELOG.md`. Scope out: other skills and agents (stage 04).

Decisions: Q2, Q11; assumption A1.

## Detailed plan

1. **Layers.** `agents.gates.always`: team only, shared and project lists added, shared first, like `agents.roles.*.checklist`. `agents.gates.timeLimit`: normal override, also from the local config. A local `always` is refused, because one user could weaken or change the team's gates.
2. **Validation.** `timeLimit` is a positive number; an `always` entry has a known `kind`, a `text`, a `command` when the kind is `command`, and a known or absent `when`. Otherwise `BLOCKED:` naming the key.
3. **Old key.** A config that still has `agents.testCommand` does not break the scripts before setup has run; the key is ignored.
4. **`setit`.** Remove the test command question and its rows. Migration on a later run, per project in a workspace: `false`, empty or missing → remove silently; a command → one question with the recommendation to remove it, the other option writes it as a standing `command` gate. Say in the question that a standing gate runs in every task and is stopped at the time limit. New parameter rows for `agents.gates`.
5. **References.** The template config has no `testCommand` and an empty `agents.gates.always`; `harness.config.md` describes both keys and the layer table.
6. **Changelog:** `File format:` line for the removed and the new keys and for the merging.

## Acceptance criteria

- [x] `test/config-cases.json` has cases for `always` (shared plus project, order) and for `timeLimit` in every layer; the tests run them.
- [x] A local `agents.gates.always` is refused; a local `timeLimit` wins.
- [x] Each invalid shape of point 2 is `BLOCKED:` and names the key.
- [x] An old config with `testCommand` still loads.
- [x] `grep -rn "testCommand" skills references` finds only the migration in `setit`.
- [x] The migration covers a single project, a workspace and a separate seh repo.

Verification: `node --test scripts/config.test.js` and `node --test src/cli.test.js`.

Files: as in scope. Version already 5.0.0 from stage 02; extend the same changelog entry.

Depends on: 02 (`done`).
