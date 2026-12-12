---
title: "Close-out: luki w wykrywaniu brakującej fazy i źle oznaczonego should-fix"
type: fix
date: 2026-12-12
source: niezależne prześledzenie 3 przypadków (037 C1.3, 035 Electron, 029 faza 2) po etapie 01 planu implementer-close-out
tags: [reviewer, consultant, implementer, close-out, log]
---

## Context
Zaparkowane: wykracza poza etap 01 (nowa reguła, nie poprawka tekstu); część luk to świadome założenia Q1/Q3 planu `docs/archive/implementer-close-out/README.md`. Przypadki 035 i 029 kończą jako ❌, 037 tylko częściowo.

## Problem / goal
1. **Brak listy faz w logu.** Reviewer wykrywa brak `C<n>: <verdict>` (`agents/reviewer.md:218`) tylko, gdy zna liczbę faz; tekst nie mówi skąd ją bierze. Faza niezalogowana w ogóle prześlizguje się. (Założenie: nie czytano całego parsowania logu przez Reviewera; sprawdzić.)
2. **Etykieta Consultanta nie jest kontrolowana.** Błąd poprawności na rzadkim wejściu opisany jako `should-fix` / „acceptable for v1” (`agents/consultant.md:63`, `:67`) kończy jako „naprawiony” albo ❌, nigdy jako `must-fix`: Reviewer nie ocenia treści `should-fix` (`agents/reviewer.md:8`).
3. **Ciche pominięcie `should-fix`.** Bez linii `C<id>: skipped` nie ma śladu, więc ❌ zależy od uczciwości Implementera.
4. **Fałszywy dozwolony powód pominięcia** (np. „poza plikami tej fazy”) nie jest weryfikowany.
5. **Pozostały `must-fix` poza AC** trafia do długu, nie do ❌ (`agents/reviewer.md:205`). Zgodne z PRD, ale to druga droga, którą błąd poprawności przeżywa.

## Proposed solution
- A: Implementer loguje listę faz (np. `phases: <n>` przy starcie); Reviewer porównuje z `C<phase>:`.
- B: Reviewer próbkuje pominięte `should-fix` i ❌, gdy dotyczą wyniku błędnego na poprawnym wejściu (cienka kontrola etykiety, bez oceny stylu).
- C: nic: przyjąć jako ograniczenie Q1/Q3 (Reviewer sprawdza kategorie i dowody, nie treść).

## Open questions
- Czy B nie łamie granicy „Reviewer: tylko zgodność ze spec i close-out”?
- Gdzie zapisać listę faz: skonsolidowany wpis, czy checkpoint przy starcie?
- Czy punkt 5 ma zostać długiem?

## Risks
- B poszerza rolę Reviewera i koszt rundy.
- A dodaje element logu (zmiana PRD **Log**, wersja minor).

## Related files
- `agents/reviewer.md:8`, `:205`, `:212-219`
- `agents/consultant.md:63`, `:67`
- `agents/implementer.md:94`, `:249`
- `docs/prd.md:443`, `:636-640`

## History
- 2026-12-12: created
- 2026-12-12: moved to plan close-out-gaps (luki 1, 3, 4; luki 2 i 5 poza zakresem)
