# Commit, push i PR z bieżącego brancha przy wyłączonym worktree
Goal: Gdy `agents.git.worktree` jest wyłączone, a user prosi o commit, push lub PR, skrypty działają na bieżącym branchu i nie wymagają, żeby nazywał się jak task.
Planning: complete
Source: docs/archive/backlog/014-create-task-branch-check-git-off.md

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | Use the current branch in commit-task, push-task, open-pr | agent | in progress | `node --test scripts/git-ops.test.js`, potem testy pozostałych skryptów git |

## Decisions
- Q1: "create-task" z backlogu to `commit-task`. (Logi sesji se-harness-desktop: `BLOCKED: checkout is <branch>, not task branch <task>` dla tasków 010, 031, 041, 048; `create-task` nie występuje w repo ani w logach wywołań.)
- Q2: Poprawka obejmuje `commit-task`, `push-task` i `open-pr`. (User w sesji 048: "wypchnij na tym branch na którym jesteśmy i pr do dev z tego brancha". Sam `commit-task` zostawiłby push i PR szukające brancha taska.)
- Q3: Na `agents.baseBranch` bez zmian: `commit-task` tworzy branch taska. (Chroni branch bazowy; decyzja usera.)

## Assumptions
- "Wyłączony git" w backlogu to ustawiony `agents.baseBranch` i operacje `agents.git` na `false` (taki config ma se-harness-desktop). Przy pustym `agents.baseBranch` skrypty już odpowiadają `UNCHANGED`, `git: disabled`.
- Wersja: wpis "Fixed" w istniejącym 3.2.0, bez bumpu. Na 2026-12-12 tag `v3.2.0` nie istnieje na `origin`; sprawdzić ponownie przy realizacji.
- Gdy task ma worktree seh (utworzony na prośbę usera), jego branch nadal wygrywa z bieżącym checkoutem.
