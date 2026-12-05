# Brief: 03 Przewodnik po rolach `startit`

Executor: agent. Repo: se-harness (npm `se-harness`, binary `seh`). Przeczytaj `AGENTS.md`/`CLAUDE.md` w roocie: PRD (`docs/prd.md`) jest normą, reguły testów, wersjonowania i CHANGELOG obowiązują.

## Kontekst
- Plan: `docs/multi-role-team-support/README.md` (decyzje Q1–Q8).
- Skille źródłowe: `skills/<name>/SKILL.md` bez prefiksu; `seh install` kopiuje do `.seh/`, `setit-se` generuje live skille z prefiksem.
- Wzór rejestracji nowego skilla: zmiany z etapu 01 (`testit`) w `src/cli.js`, `skills/setit-se/SKILL.md`, `references/`.
- Reguła języka: PRD (dodana w etapie 02).
- `CHANGELOG.md`: dopisz do wpisu wersji z etapu 01, bez nowego bumpa.

## Nie zmieniaj
- `README.md`, agentów (`agents/`), packów, skryptów w `scripts/` (chyba że spec mówi inaczej).
- Nie usuwaj ani nie osłabiaj testów.

## Ograniczenia
- Bez commitów, pushy, PR. Bez `.env`. Bez nowych zależności i akcji zewnętrznych.
- Bump wersji (minor) tylko po zgodzie usera; bez zgody przygotuj zmianę i zostaw kryterium otwarte.
- Testy: najwęższy najpierw, potem `npm test`; raportuj faktyczny wynik.

## Definition of done
Wszystkie kryteria akceptacji ze specu spełnione i sprawdzalne (`path:line`, wynik testów).

---

## Spec (kopia)


## Goal
Osoba z dowolną rolą w zespole wpisuje jeden skill i dowiaduje się, co może zrobić w seh i którym skillem zacząć.

## Scope
In:
- Nowy work skill `skills/startit/SKILL.md`.
- PRD: wiersz w tabeli **Skills**, sekcja `### /<prefix>startit`, lista guardu work skills.
- Rejestracja nazwy we wszystkich listach work skills (jak w 01).
- `docs/guide/workflow.md`: krótki opis „seh dla twojej roli”.
- `CHANGELOG.md`: Added, w tym samym wpisie wersji co etap 01.

Out:
- Konfiguracja roli w `harness.config.json` lub pamięć roli między sesjami.
- Startowanie wskazanego skilla (tylko oferta).
- Ścieżki dla dev (przewodnik może jedną linią odesłać do `runit`/`doit`).
- `README.md`.

## Decisions
- Q2, Q4, Q7 (README).

## Detailed plan
- Rola z intencji („jestem QA”, „chcę opisać wymagania”); niejasna → jedno pytanie z 4 rolami + „developer”.
- Mapa ról:
  - PO/analityk: `scopeit` (PRD), `grillit` (konsultacja z personami), `planit` (spec zadania).
  - Designer/UX: `designit` (projekt UX, konwencje UX), potem `planit` z plikiem designu.
  - Tech writer: `runit` z zadaniem dokumentacyjnym (opis jak w PRD **Artifact contract**: `feature` = nowa/zmieniona treść, `bug` = błędna treść).
  - QA: `testit` (scenariusze, wyniki), zgłoszenie błędu przez `runit`.
- Dla roli: 2–4 typowe zadania, każde z jednym zdaniem „co dostaniesz” i gotowym wywołaniem w prefiksie hosta (`invokePrefix`).
- Pokazuje tylko skille dostępne w tej konfiguracji (np. `designit` tylko przy `agents.designer.enabled` = `true`; inaczej: poproś dev o włączenie przez `setit-se`).
- Kończy ofertą jednego następnego kroku; nie startuje go. Niczego nie zapisuje.
- Guard work skills jak w innych.
- Język: reguła z 02.

## Acceptance criteria
- [ ] `skills/startit/SKILL.md`: rozpoznanie roli, mapa 4 ról z ofertami, filtr wg configu (`designit`), brak zapisu plików i brak startu skilla.
- [ ] PRD: wiersz `/<prefix>startit`, `startit` w guardzie, sekcja `### /<prefix>startit`.
- [ ] `seh install` kopiuje `skills/startit/` (test w `src/cli.test.js`).
- [ ] `invokePrefix` przepisuje `/<prefix>startit` (test).
- [ ] Każda lista nazw work skills zawiera `startit`.
- [ ] Tekst skilla zgodny z regułą języka z PRD (agent sprawdzający).
- [ ] `npm test` zielony; `CHANGELOG.md` ma linię Added w wpisie wersji z 01.

## Verification
- `node --test src/cli.test.js`, potem `npm test`.
- Agent sprawdzający: kryteria vs pliki (`path:line`).

## Files
`skills/startit/SKILL.md`, `docs/prd.md`, `src/cli.js`, `src/cli.test.js`, `skills/setit-se/SKILL.md`, `references/omp-adapters.cjs`, `references/omp-adapters.test.js`, `references/orchestration.md`, `references/AGENTS.md`, `docs/guide/workflow.md`, `CHANGELOG.md`.

## Depends on
02 (`done`).
