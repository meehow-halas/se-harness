---
title: "Skrypt logów dla trackera plikowego"
type: optimization
date: 2026-11-25
source: lista PRD Deferred przeniesiona z planu v2
tags: [tracker, scripts]
---

## Kontekst
Odłożone: pozycja PRD Deferred, poza zakresem v1. Wymaga nowego zakresu wersji, nic nie jest zatwierdzone.

## Problem / cel
Status zadania zmienia dziś skrypt `set-status` (plan run-gate, etap 01), także dla trackera plikowego. Zostaje log: agenci sami dopisują wiersze do logu trackera plikowego (Git, uwaga pod tabelą skryptów; Decisions, pkt 14).

## Pytania otwarte
- Czy dodać helper w `.seh/scripts/` do zapisu logu (wiersz z agentem, akcją i notatką)?

## Powiązane pliki
- `docs/prd.md`: sekcja Deferred, "Status or log helpers for the files tracker in `.seh/scripts/`" (część o statusie zrealizowana: `set-status`)
- `scripts/set-status`, `scripts/task-state.cjs`: status już załatwiony; helper logu mógłby użyć tego samego formatu wiersza
- `scripts/`: miejsce na helper

## Historia
- 2026-11-25: utworzono (przeniesione z planu v2)
- 2026-12-17: część o statusie zrealizowana w planie run-gate (`set-status`); zostaje tylko helper logu
