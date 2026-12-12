---
title: "create-task sprawdza branch przy wyłączonym git"
type: fix
date: 2026-12-10
source: rozmowa o create-task, sprawdzanie brancha mimo wyłączonego git
tags: [create-task, git]
---

## Kontekst
Zaparkowane: do poprawy w create-task, bez decyzji o zakresie.

## Problem / cel
create-task sprawdza branch, na którym jest implementacja, nawet gdy git jest wyłączony. Przy wyłączonym git ta kontrola nie powinna działać.

## Acceptance criteria
- Przy wyłączonym git create-task nie odczytuje ani nie sprawdza brancha.

## Related files
- `skills/create-task` (do potwierdzenia ścieżki i miejsca kontroli)

## History
- 2026-12-10: created
- 2026-12-12: moved to plan commit-current-branch (create-task = `commit-task`)
