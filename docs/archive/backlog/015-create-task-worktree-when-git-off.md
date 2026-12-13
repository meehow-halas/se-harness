---
title: "create-task tworzy worktree przy wyłączonym git"
type: fix
date: 2026-12-10
source: rozmowa o create-task, prośba o branch przy wyłączonym worktree
tags: [create-task, git, worktree]
---

## Kontekst
Zaparkowane: do poprawy w create-task, powiązane z `008-shared-branch-for-subtasks.md` (`worktree: false`), ale to osobny problem.

## Problem / cel
Gdy user prosi o branch dla taska przy wyłączonym worktree, create-task nadal tworzy worktree. Przy wyłączonym git nie powinien tworzyć ani brancha, ani worktree.

## Proposed solution
- Przy wyłączonym git create-task nie tworzy worktree.
- Wyjątek: worktree tylko na wyraźną prośbę usera, nigdy automatycznie.

## Acceptance criteria
- Przy wyłączonym git create-task nie tworzy worktree, nawet gdy user prosi o branch.
- Worktree powstaje wyłącznie na wyraźne żądanie usera.

## Related files
- `docs/backlog/008-shared-branch-for-subtasks.md`: powiązany temat `worktree: false`

## History
- 2026-12-10: created
- 2026-12-12: zamknięte jako superseded przez plan commit-current-branch (create-task = `commit-task`; skill `create-task` nie istnieje w repo)
