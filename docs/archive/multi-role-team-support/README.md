# seh dla innych ról w zespole
Goal: Osoby z rolami innymi niż developer (PO/analityk, designer/UX, tech writer, QA) prowadzą pracę nad projektem z seh: przewodnik po rolach wskazuje, co mogą zrobić i którym skillem, QA dostaje własny skill, a skille tych ról mówią bez żargonu.
Planning: complete
Source: docs/backlog/013-multi-role-team-support.md (removed after implementation; in git history)

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | Skill QA `testit` | agent | done | `npm test` (`src/cli.test.js`, `references/omp-adapters.test.js`) + agent sprawdzający |
| 02 | Język bez żargonu w `scopeit`, `planit`, `grillit`, `designit` | agent | done | agent sprawdzający (przegląd tekstu wg reguły z PRD) |
| 03 | Przewodnik po rolach `startit` | agent | done | `npm test` + agent sprawdzający |

## Decisions
- Q1: Od razu budowa, bez etapu rozpoznania z użytkownikami (decyzja usera).
- Q2: Zakres: wszystkie cztery role: PO/analityk, designer/UX, tech writer, QA.
- Q3: Usuwane bariery: prowadzenie po rolach i język. Poza zakresem: repo/git i asystent kodujący (warunek działania seh), instalacja i `setit-se`.
- Q4: Prowadzenie po rolach = nowy skill-przewodnik (roboczo `startit`): ustala rolę (z intencji lub pytaniem), pokazuje, co ta rola robi w seh, i oferuje właściwy skill. Działa w asystencie; nowe zachowanie → minor bump (zgoda usera przed bumpem).
- Q5: QA dostaje nowy skill (roboczo `testit`), nie tylko mapowanie na istniejące.
- Q6: `testit`: wejście = klucz zadania ze specem; robi scenariusze testów manualnych z kryteriów akceptacji do `docs/tests/<KEY>.test.md` (zawsze w repo, jak designy; bez trackera, bez klucza configu). QA wpisuje wyniki w tym pliku; przy fail skill oferuje zgłoszenie błędu przez `runit`, nie startuje go.
- Q7: Język bez żargonu w skillach ról nie-dev: przewodnik, `testit`, `scopeit`, `planit`, `grillit`, `designit` (komunikaty i oferty; termin techniczny tylko z wyjaśnieniem). Kontrakt `OK` / `UNCHANGED` / `BLOCKED:` bez zmian. Bez klucza configu.
- Q8: 3 etapy: 01 `testit` → 02 język → 03 `startit` (przewodnik na końcu, bo prowadzi do wszystkich). Bez etapu testu manualnego. Każdy etap aktualizuje PRD w swoim zakresie. Jeden minor bump (proponowany 2.10.0) na całość: etap 01 robi bump po zgodzie usera, kolejne dopisują do tego samego wpisu `CHANGELOG.md`.

## Assumptions
- Bariery z backlogu 013 (repo/git i asystent kodujący, instalacja i `setit-se`, programistyczny język, brak prowadzenia po rolach) są prawdziwe; niesprawdzone z użytkownikami.
- Osoba z rolą nie-dev ma już repo z zainstalowanym i skonfigurowanym seh (dev zrobił `seh install` i `setit-se`).
- Tech writer nie dostaje nowego skilla: przewodnik prowadzi go do `runit` z zadaniem dokumentacyjnym (spec `type: feature`/`bug`, PRD **Artifact contract**).
- Nazwy `testit` i `startit` są robocze; ostateczne ustala etap (pytanie do usera, jeśli się zmienią).
