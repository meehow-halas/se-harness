---
title: "Migracja projektu między trybami seh"
type: feature
date: 2026-12-26
source: pytanie, czy setit-se przenosi projekt między trybami, podczas prac nad wspólnym configiem zespołu
tags: [setup, workspace, artifacts, migration]
---

## Context
Zaparkowane: nowy zakres, poza planem `docs/archive/shared-config/`.

## Problem / goal
Nie ma automatycznej migracji między seh w projekcie a osobnym repo seh wyżej. Projekt → osobne repo to ręczne przenoszenie (setup tylko wypisuje pliki), powrót nie ma obsługi ani instrukcji.

## Proposed solution
- `_setit-se` przenosi seh między trybami w obie strony: projekt ↔ osobne repo seh.
- Obejmuje też workspace z plikami w projektach → osobne repo (dziś setup tego nie przełączy).

## Open questions
- Czy przenosić historię git plików seh, czy tylko same pliki?
- Co z otwartymi taskami na własnych branchach lub PR (ręcznie: najpierw domknąć i zmergować)?
- Jak dzielić i sklejać config (wspólny, projektu, lokalne) oraz gdzie trafiają credentials?
- Kto sprząta `.seh/` i wygenerowanych agentów, skille i reguły w projekcie (`seh uninstall` ich nie usuwa)?

## Related files
- `docs/guide/setup.md`: „Move a project's files by hand”, obecna ścieżka ręczna
- `skills/setit-se/SKILL.md`: krok „Leftovers”, który wypisuje znalezione pliki
- `docs/prd.md`: „seh leftovers in a project” (nic nie jest przenoszone ani usuwane)

## History
- 2026-12-26: created
