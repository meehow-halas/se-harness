# Brief: etap 05

Wykonaj etap 05 planu `docs/separate-artifacts/` w tym repo (`seh`, npm `se-harness`: skille, agenci, rule packs i CLI dla asystentów kodowania).

## Context

- Przeczytaj najpierw `AGENTS.md` w katalogu głównym (zasady, testy, wersjonowanie) i `docs/separate-artifacts/README.md` (ustalenia F1–F7, docelowy układ, decyzje Q1–Q9, założenia). `docs/prd.md` jest normą.
- Cel planu: pliki seh leżą w osobnym repo git (root workspace), w `projects/<nazwa>/`, a repo projektu zawiera tylko kod. Bez klucza `artifacts` w `seh.workspace.json` nic się nie zmienia.
- Szukaj przed czytaniem; numery linii w planie mogą być nieaktualne.

## Spec

## 05. Setup

### Goal

`/<prefix>setit-se` w repo seh tworzy i utrzymuje układ z `README.md`, nie zapisując niczego w repo projektów.

### Scope

In: `skills/setit-se`, szablony w `references/`, `src/cli.js` tylko gdy test pokaże potrzebę.
Out: przenoszenie plików z istniejących projektów; klonowanie repo.

### Decisions

Q2, Q3, Q4, Q6 z `README.md`; wyniki `spike.md`.

### Detailed plan

1. **Wykrywanie**: root bez configu i rejestru, z repo git w podkatalogach. Root jest repo git: zaproponuj osobne repo plików seh. Root nie jest repo: zapytaj raz o wariant (pliki w projektach, jak dziś, albo osobne repo; drugi wymaga `git init`, za zgodą).
2. **Pytania**: lista projektów, potem raz `commit` i `push` repo seh. Bez `origin` powiedz, że push ruszy po jego dodaniu.
3. **Rejestr** z `artifacts`, sprawdzony przez `workspace.cjs`.
4. **`.gitignore` i `.ignore`** w roocie: po linii na projekt, bez zmiany innych linii. Projekt już śledzony przez repo seh (także jako gitlink): stop i wyjaśnienie, bez `git rm`.
5. **Pliki projektu** w katalogu artefaktów: config, dane logowania (ignorowane), PRD, `AGENTS.md`. Istniejące instrukcje projektu są czytane, a nie kopiowane ani zmieniane.
6. **Reguły wskazujące** dla każdego projektu i hosta: czytaj `<artefakty>/AGENTS.md` oraz `<projekt>/AGENTS.md` lub `CLAUDE.md`, gdy istnieje.
7. **Pozostałości seh w projekcie** (`harness.config.json`, `docs/features/`…): wypisz je i powiedz, dokąd przenieść; nic nie usuwaj. `.seh/` w projekcie wyklucza go jak dziś.
8. **Kolejne uruchomienie**: zmiana `commit` / `push`; dodanie i usunięcie projektu z liniami ignore; brakujący katalog projektu po świeżym klonie: nazwij go i poproś o sklonowanie.
9. `lessons-render` i rule packs: globy na katalog projektu, źródło lessons z katalogu artefaktów.

### Acceptance criteria

- [ ] Skill opisuje każdy krok z planu, a ścieżka bez `artifacts` i ścieżka pojedynczego projektu nie zmieniają zachowania.
- [ ] Żaden krok nie zapisuje w repo projektu, także `.gitignore` i `CLAUDE.md`.
- [ ] Szablony `AGENTS.workspace.md` i `AGENTS.project.md` nie twierdzą w nowym trybie, że root nie jest repo i że pliki są w projekcie.
- [ ] Rejestr z szablonu przechodzi `workspace.cjs projects`.
- [ ] `seh install` i `seh uninstall` w roocie będącym repo nie ruszają `projects/` ani repo projektów (test).
- [ ] `npm test` przechodzi.

### Verification

1. `node --test src/cli.test.js`
2. `npm test`
3. `grep -n "not a git repo" skills references`: każde trafienie uwzględnia nowy tryb.

### Files

`skills/setit-se/SKILL.md`, `references/{seh.workspace.json,AGENTS.workspace.md,AGENTS.project.md,project-pointer.md,harness.config.md}`, `src/cli.test.js`, `CHANGELOG.md`.

### Depends on

04 `done`.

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

- Status is the `Status` cell of row 05 in `docs/separate-artifacts/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
