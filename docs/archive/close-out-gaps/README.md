# Close-out: kompletność logu faz i should-fix
Goal: Reviewer wykrywa z logu fazę bez przeglądu Consultanta i `should-fix` pominięty po cichu albo z nieprawdziwym powodem. Dziś zależy to od uczciwości Implementera.
Planning: complete
Source: docs/archive/backlog/016-close-out-gaps-phase-list-and-should-fix-label.md

Done 2026-12-14, in the unreleased 3.3.0 entry (the plan assumed 3.2.0, which was already released). The stage prompt was removed.

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Kompletny log faz i should-fix](01-log-completeness.md) | agent | done | `npm test`; grep starego powodu; prześledzenie 5 logów (4 × ❌, 1 bez ❌) |

## Decisions
- Q1: Zakres to luki 1, 3 i 4 z backlogu 016. Luka 2 (etykieta Consultanta) i 5 (`must-fix` poza AC jako dług) poza zakresem (sprawdzalne fakty, rola Reviewera bez zmian; `should-fix` jest domyślnie naprawiany, więc zła etykieta szkodzi głównie przy pominięciu)
- Q2: Lista faz to osobny wpis checkpoint `phases:` zaraz po zaplanowaniu, przed pierwszą fazą; zmiana planu to nowy wpis z powodem (powstaje przed ewentualnym pominięciem i przetrwa przerwany przebieg)
- Q3: Werdykt fazy we wpisie zbiorczym wymienia każde id i jego los (`C2: continue (pass 1) — C2.1 fixed, C2.2 applied, C2.3 skipped`); brak losu lub dziura w numeracji to ❌ (bez nowych zapisów w logu; znana słabość: pominięcia ostatniego id nie widać)
- Q4: Powód „poza plikami tej fazy” zmienia się na „plik, którego to zadanie nie zmienia”; Reviewer sprawdza go w diffie zadania. Powody „sprzeczne ze spec” i „otwiera decyzję Architekta” wymagają cytatu linii spec (sprawdzalne bez oceny treści uwagi)
- Q5: Jeden etap: PRD, agenci, szablon logu, przewodnik i CHANGELOG razem (jeden spójny kontrakt). Wpis w istniejącym 3.2.0, bez bumpu

## Assumptions
- `v3.2.0` nie ma na `origin` (sprawdzone 2026-12-12 po `git fetch --tags`); sprawdzić ponownie przy realizacji.
- Zadanie zaczęte przed tą zmianą nie ma wpisu `phases:`; Reviewer da ❌, a Implementer dopisze go w rundzie poprawek.
- Plan `docs/commit-current-branch/` dopisuje do tego samego wpisu 3.2.0; zmienia też `docs/prd.md` i `agents/reviewer.md`, ale w innych miejscach. Nie realizować obu równolegle w jednym drzewie; po pierwszym numery linii się przesuną.
