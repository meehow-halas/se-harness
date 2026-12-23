# Brief: etap 02

Wykonaj etap 02 planu `docs/separate-artifacts/` w tym repo (`seh`, npm `se-harness`: skille, agenci, rule packs i CLI dla asystentów kodowania).

## Context

- Przeczytaj najpierw `AGENTS.md` w katalogu głównym (zasady, testy, wersjonowanie) i `docs/separate-artifacts/README.md` (ustalenia F1–F7, docelowy układ, decyzje Q1–Q9, założenia). `docs/prd.md` jest normą.
- Cel planu: pliki seh leżą w osobnym repo git (root workspace), w `projects/<nazwa>/`, a repo projektu zawiera tylko kod. Bez klucza `artifacts` w `seh.workspace.json` nic się nie zmienia.
- Szukaj przed czytaniem; numery linii w planie mogą być nieaktualne.

## Spec

## 02. PRD

### Goal

`docs/prd.md` opisuje tryb z osobnym repo plików seh na tyle dokładnie, że etapy 03–06 nie muszą nic zgadywać.

### Scope

In: `docs/prd.md`.
Out: kod, skille, agenci, przewodnik, `README.md` w katalogu głównym.

### Decisions

Q1–Q8 z `README.md`; wyniki `spike.md`.

### Detailed plan

1. **Workspace → Layout**: drugi wariant z układem z `README.md`. Definicje: **katalog projektu** (kod) i **katalog artefaktów** (`<root>/<artifacts.dir>/<nazwa>`).
2. **Registry**: klucz `artifacts` (`dir`, `commit`, `push`), walidacja i komunikaty `BLOCKED:`. `dir` jest względny, bez `..`, i nie pokrywa się z katalogiem projektu. `push` bez `commit` jest błędem.
3. **Setup**: kiedy proponowany, pytania o `commit` i `push`, `.gitignore`, `.ignore`, pozostałości seh w projekcie.
4. **Scripts**: co czyta katalog artefaktów, a co projekt; `commit-artifacts`; `depends` (Q7).
5. **Git**: kolejność po akceptacji:

   `close-task` → podbicie wersji → `commit-task` (tylko kod) → `push-task` → `open-pr` → ewentualnie `merge-pr` → `set-status done` → `commit-artifacts` → `return-to-base`

6. **Kto i kiedy woła `commit-artifacts`**: po planit, designit, scopeit, grillit, testit i learnthelesson oraz po raporcie shipit woła je sesja główna; po `implemented`, po raporcie z ❌ i po `done` agent, który zapisał status.
7. **Zakaz przecieku**: seh nie tworzy, nie zmienia i nie linkuje w repo projektu żadnego swojego pliku, także w worktree. Treść PR według założenia z `README.md`.
8. Nowa decyzja obok decyzji 34 (co zostaje, co się zmienia i dlaczego); **Deferred**: pozycje z „Out of scope”.

### Acceptance criteria

- [ ] Każdy artefakt z obecnego opisu workspace ma w nowym trybie dokładnie jedno wskazane miejsce.
- [ ] Rejestr ma opisane klucze, wartości domyślne i komunikat dla każdego błędnego wpisu.
- [ ] Tabela skryptów mówi dla każdego skryptu, na którym repo działa.
- [ ] Kolejność po akceptacji jest opisana, także dla wyłączonych operacji git, trackera ze `status` ON i nieudanego PR.
- [ ] Opis bez klucza `artifacts` nie zmienia znaczenia.
- [ ] Zmieniony jest tylko `docs/prd.md` (oraz status w planie).

### Verification

`git diff --stat`; przegląd diffu względem Q1–Q8.

### Files

`docs/prd.md` (**Workspace**, **`depends` gate**, **Git**, tabele skryptów, decyzje, **Deferred**).

### Depends on

01 `done`; `docs/change-round/` zakończony.

## Constraints

- Tylko zakres tego etapu. Nie zmieniaj `README.md` w katalogu głównym ani innych planów.
- Bez commitów, push i PR. Nie ruszaj `.env` ani danych logowania.
- Bez nowych zależności i działań zewnętrznych bez zgody użytkownika.
- Nie osłabiaj i nie usuwaj testów. Testy sprawdzają zachowanie widoczne dla wywołującego, nie kod.
- Nie podnoś wersji bez zgody użytkownika. Gdy etap zmienia katalog produktu, a bieżąca wersja jest otagowana, zgłoś to w raporcie; wpis w `CHANGELOG.md` przygotuj według `AGENTS.md`.
- Sprzeczność planu z kodem lub PRD: zatrzymaj się i zgłoś ją, nie zgaduj.

## Definition of done

Wszystkie kryteria akceptacji są spełnione, komendy z „Verification” uruchomione, a raport zawiera ich prawdziwy wynik. Kryteria zależne od użytkownika oznacz jako oczekujące.

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row 02 in `docs/separate-artifacts/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
