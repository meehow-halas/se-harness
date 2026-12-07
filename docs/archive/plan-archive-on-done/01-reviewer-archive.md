# 01 Reviewer archives task files

## Change
- `agents/reviewer.md` "After acceptance", new item 3a (after record-change, before commit): move `docs/features/<task>.feature.md` → `docs/archive/features/`, `docs/prompt/<task>.prompt.md` → `docs/archive/prompt/`, `docs/feature-log/<task>.log.md` → `docs/archive/feature-log/`, skip missing files. Runs in the launch checkout when git or `worktree` is disabled; the git-disabled stop line now names item 3a.
- `agents/reviewer.md` item 4: commit paths include the files moved by 3a (old and new paths).
- `agents/reviewer.md` "Reviewer writes": archive move added to the spec-change exceptions.
- `CHANGELOG.md` 3.0.0 `Added`: one line.

## Verification
- `node --test src/cli.test.js`: 74 pass, 0 fail.
- Agent markdown is not covered by a behaviour test; not run end to end.
