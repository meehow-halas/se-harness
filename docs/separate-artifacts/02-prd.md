# 02. PRD

## Goal

`docs/prd.md` opisuje tryb z osobnym repo plików seh na tyle dokładnie, że etapy 03–06 nie muszą nic zgadywać.

## Scope

In: `docs/prd.md`.
Out: kod, skille, agenci, przewodnik, `README.md` w katalogu głównym.

## Decisions

Q1–Q8 z `README.md`; wyniki `spike.md`.

## Detailed plan

1. **Workspace → Layout**: drugi wariant z układem z `README.md`. Definicje: **katalog projektu** (kod) i **katalog artefaktów** (`<root>/<artifacts.dir>/<nazwa>`).
2. **Registry**: klucz `artifacts` (`dir`, `commit`, `push`), walidacja i komunikaty `BLOCKED:`. `dir` jest względny, bez `..`, i nie pokrywa się z katalogiem projektu. `push` bez `commit` jest błędem.
3. **Setup**: kiedy proponowany, pytania o `commit` i `push`, `.gitignore`, `.ignore`, pozostałości seh w projekcie.
4. **Scripts**: co czyta katalog artefaktów, a co projekt; `commit-artifacts`; `depends` (Q7).
5. **Git**: kolejność po akceptacji:

   `close-task` → podbicie wersji → `commit-task` (tylko kod) → `push-task` → `open-pr` → ewentualnie `merge-pr` → `set-status done` → `commit-artifacts` → `return-to-base`

6. **Kto i kiedy woła `commit-artifacts`**: po planit, designit, scopeit, grillit, testit i learnthelesson oraz po raporcie shipit woła je sesja główna; po `implemented`, po raporcie z ❌ i po `done` agent, który zapisał status.
7. **Zakaz przecieku**: seh nie tworzy, nie zmienia i nie linkuje w repo projektu żadnego swojego pliku, także w worktree. Treść PR według założenia z `README.md`.
8. Nowa decyzja obok decyzji 34 (co zostaje, co się zmienia i dlaczego); **Deferred**: pozycje z „Out of scope”.

## Acceptance criteria

- [x] Każdy artefakt z obecnego opisu workspace ma w nowym trybie dokładnie jedno wskazane miejsce.
- [x] Rejestr ma opisane klucze, wartości domyślne i komunikat dla każdego błędnego wpisu.
- [x] Tabela skryptów mówi dla każdego skryptu, na którym repo działa.
- [x] Kolejność po akceptacji jest opisana, także dla wyłączonych operacji git, trackera ze `status` ON i nieudanego PR.
- [x] Opis bez klucza `artifacts` nie zmienia znaczenia.
- [x] Zmieniony jest tylko `docs/prd.md` (oraz status w planie).

## Verification

`git diff --stat`; przegląd diffu względem Q1–Q8.

## Files

`docs/prd.md` (**Workspace**, **`depends` gate**, **Git**, tabele skryptów, decyzje, **Deferred**).

## Depends on

01 `done`; `docs/change-round/` zakończony.
