# Brief: etap 06

Wykonaj etap 06 planu `docs/separate-artifacts/` w tym repo (`seh`, npm `se-harness`: skille, agenci, rule packs i CLI dla asystentów kodowania).

## Context

- Przeczytaj najpierw `AGENTS.md` w katalogu głównym (zasady, testy, wersjonowanie) i `docs/separate-artifacts/README.md` (ustalenia F1–F7, docelowy układ, decyzje Q1–Q9, założenia). `docs/prd.md` jest normą.
- Cel planu: pliki seh leżą w osobnym repo git (root workspace), w `projects/<nazwa>/`, a repo projektu zawiera tylko kod. Bez klucza `artifacts` w `seh.workspace.json` nic się nie zmienia.
- Szukaj przed czytaniem; numery linii w planie mogą być nieaktualne.

## Spec

## 06. Skille i agenci

### Goal

Pełny przepływ, od planit do shipit, pisze pliki seh w katalogu artefaktów i zapisuje je w repo seh, a do projektu trafia tylko kod.

### Scope

In: `references/orchestration.md`, `references/session-fanout.md`, `agents/`, skille robocze.
Out: setup (05), nowe skille i role.

### Decisions

Q1, Q3, Q4, Q7, Q8 z `README.md`; PRD.

### Detailed plan

1. **R10**: przy `artifacts` ścieżki seh wskazują katalog artefaktów, a kod i testy katalog projektu lub worktree. Każde uruchomienie agenta dostaje `Artifacts dir: <abs>` obok `Project:` i `Project dir:`. Reguła jest w jednym miejscu, agenci tylko do niej odsyłają.
2. **Architekt, Designer, Critic, Consultant**: pliki taska i designy z `Artifacts dir`, nigdy z worktree.
3. **Implementer**: kod w worktree, log i status w katalogu artefaktów. Po `implemented` woła `commit-artifacts`.
4. **Reviewer**: kolejność z PRD. `commit-task` dostaje tylko kod i pliki wersji, a pliki taska i ścieżki z `close-task` trafiają do `commit-artifacts`. Raport z ❌ też jest zapisywany. Treść PR: krótki opis zmiany i klucz taska.
5. **Skille**: planit, designit, scopeit, grillit, testit, learnthelesson i shipit (raport) wołają `commit-artifacts` po swoim zapisie. `BLOCKED:` z niego nie cofa pracy: raport podaje powód i sposób ponowienia.
6. **Fan-out**: bez zmian w planowaniu. Dzieci dzielą checkout repo seh i pracują tylko na plikach swojego taska. Bramka `depends` przez `dep-state`.
7. **shipit** nie wymaga `commit` ani `push` repo seh; wyłączone operacje wymienia w raporcie.

### Acceptance criteria

- [ ] Każde miejsce, które nazywa `docs/…`, config albo changelog, ma w nowym trybie jednoznaczny katalog.
- [ ] Żaden tekst nie każe podać `commit-task` pliku seh w tym trybie.
- [ ] Każdy zapis artefaktów ma dokładnie jedno wskazane miejsce wywołania `commit-artifacts`.
- [ ] `done` pojawia się po ostatniej włączonej operacji git projektu; nieudany PR zostawia task w `in review`.
- [ ] Agent uruchomiony bez `Artifacts dir:` w tym trybie zatrzymuje się z `BLOCKED:`.
- [ ] Świeży recenzent potwierdza, że pojedynczy projekt i dzisiejszy workspace mają niezmienione zachowanie.
- [ ] `npm test` przechodzi.

### Verification

1. `npm test`
2. `grep -rnE 'docs/(features|prompt|feature-log|designs|lessons|tests|run-reports|brainstorm)|CHANGELOG' agents skills references`: każde trafienie zgodne z R10.
3. Przegląd diffu ze świeżym kontekstem.

### Files

`references/{orchestration.md,session-fanout.md,AGENTS.md}`, `agents/*.md`, `skills/{planit,designit,doit,checkit,runit,shipit,scopeit,grillit,testit,learnthelesson,startit}/SKILL.md`, `CHANGELOG.md`.

### Depends on

05 `done`.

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

- Status is the `Status` cell of row 06 in `docs/separate-artifacts/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
