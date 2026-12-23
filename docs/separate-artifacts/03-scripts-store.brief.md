# Brief: etap 03

Wykonaj etap 03 planu `docs/separate-artifacts/` w tym repo (`seh`, npm `se-harness`: skille, agenci, rule packs i CLI dla asystentów kodowania).

## Context

- Przeczytaj najpierw `AGENTS.md` w katalogu głównym (zasady, testy, wersjonowanie) i `docs/separate-artifacts/README.md` (ustalenia F1–F7, docelowy układ, decyzje Q1–Q9, założenia). `docs/prd.md` jest normą.
- Cel planu: pliki seh leżą w osobnym repo git (root workspace), w `projects/<nazwa>/`, a repo projektu zawiera tylko kod. Bez klucza `artifacts` w `seh.workspace.json` nic się nie zmienia.
- Szukaj przed czytaniem; numery linii w planie mogą być nieaktualne.

## Spec

## 03. Skrypty: dwa katalogi

### Goal

Skrypty czytają i piszą pliki seh w katalogu artefaktów, a na kodzie i git działają w repo projektu. Repo projektu nie dostaje żadnego pliku seh.

### Scope

In: `scripts/` i ich testy; wspólna atrapa w `test/workspace.js`.
Out: commit i push repo seh (04), setup (05), skille i agenci (06).

### Decisions

Q2, Q4, Q6, Q7 z `README.md`; PRD z etapu 02.

### Detailed plan

1. `workspace.cjs`: odczyt i walidacja `artifacts`; `projects` zwraca też katalog artefaktów. Root z `.git` jest workspace tylko wtedy, gdy rejestr ma `artifacts` (`seh_find_workspace`, `workspaceRoot` w `config.cjs`).
2. `lib.sh`: jedna funkcja zwracająca katalog artefaktów; bez trybu zwraca `project_root`. Używają jej `config_path`, `record-change`, `next-task`, `archive-design`, `lib-jira.sh`, `lib-ado.sh`, `commit-task`.
3. `config.cjs`: config projektu z katalogu artefaktów, także z worktree projektu. Plik lokalny użytkownika zostaje w roocie.
4. `task-state.cjs`: osobne pola na kod (`work`) i artefakty. Status, log, archiwum i designy z katalogu artefaktów; testy, wersje i git z `work`.
5. `start-task`: bez kopiowania plików taska i bez linków w worktree. `return-to-base` działa bez nich.
6. `commit-task`: ścieżka w katalogu artefaktów albo poza repo projektu to `BLOCKED:`; `CHANGELOG.md` nie jest dodawany.
7. `next-task`: skanuje katalogi artefaktów i branche projektu; licznik zostaje w git projektu.
8. `dep-state`: w tym trybie `satisfied: yes` według Q7. Bramka dla zależności z tego samego projektu też z niego korzysta. Stan PR z `pr-state`.
9. `lessons-render`, `fanout-plan`, `workspace.cjs dependency` / `basename`, `jira-json.js`, `ado-json.js`: ścieżki z katalogu artefaktów.
10. `run-gate.cjs`: sprawdź, czy znajduje root i receipts bez zmian; popraw tylko, gdy test pokaże błąd.

Testy: atrapa z rootem jako repo git, dwoma projektami, `artifacts.dir` innym niż `projects` i różnymi branchami bazowymi.

### Acceptance criteria

- [ ] Po ciągu `start-task` → zmiana kodu → `set-status` → `close-task` → `commit-task` → `return-to-base` w repo projektu (checkout, worktree, commity) nie ma żadnego pliku ani linku seh.
- [ ] Spec, log, archiwum, changelog i designy zmieniają się tylko w katalogu artefaktów właściwego projektu; drugi projekt pozostaje bez zmian.
- [ ] Istniejący `CHANGELOG.md` i `AGENTS.md` projektu pozostają bez zmian.
- [ ] `config` zwraca te same wartości z roota (`--project`), z projektu i z jego worktree.
- [ ] `commit-task` odmawia ścieżki z katalogu artefaktów i niczego nie dodaje do indeksu.
- [ ] `dep-state`: `done` z otwartym PR daje `no`, `done` ze zmergowanym `yes`, a przy wyłączonym `pr` samo `done` daje `yes`.
- [ ] Root z `.git` bez `artifacts` nie jest workspace, jak dziś.
- [ ] Błędne wpisy `artifacts` dają `BLOCKED:` z nazwą pola.
- [ ] Istniejące testy przechodzą bez zmian w asercjach.
- [ ] Zgoda użytkownika na wersję minor; `package.json` i nowy wpis w `CHANGELOG.md` mają ten sam numer. Etapy 04–07 dopisują do tego wpisu.

### Verification

1. `node --test scripts/<zmieniony>.test.js` dla każdego zmienionego skryptu
2. `npm test`

### Files

`scripts/{lib.sh,lib-project.sh,lib-workspace.sh,workspace.cjs,config.cjs,task-state.cjs,start-task,return-to-base,commit-task,next-task,dep-state,record-change,archive-design,lessons-render,lessons-render.cjs,fanout-plan,lib-jira.sh,lib-ado.sh,jira-json.js,ado-json.js}`, `test/workspace.js`, testy obok skryptów, `CHANGELOG.md`, `package.json`.

### Depends on

02 `done`.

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

- Status is the `Status` cell of row 03 in `docs/separate-artifacts/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
