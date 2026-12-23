# Brief: etap 04

Wykonaj etap 04 planu `docs/separate-artifacts/` w tym repo (`seh`, npm `se-harness`: skille, agenci, rule packs i CLI dla asystentów kodowania).

## Context

- Przeczytaj najpierw `AGENTS.md` w katalogu głównym (zasady, testy, wersjonowanie) i `docs/separate-artifacts/README.md` (ustalenia F1–F7, docelowy układ, decyzje Q1–Q9, założenia). `docs/prd.md` jest normą.
- Cel planu: pliki seh leżą w osobnym repo git (root workspace), w `projects/<nazwa>/`, a repo projektu zawiera tylko kod. Bez klucza `artifacts` w `seh.workspace.json` nic się nie zmienia.
- Szukaj przed czytaniem; numery linii w planie mogą być nieaktualne.

## Spec

## 04. Commit i push repo seh

### Goal

Jeden skrypt bezpiecznie zapisuje pliki seh jednego taska w repo seh i wypycha je, także gdy kilka sesji pracuje w tym samym checkoucie.

### Scope

In: nowy `scripts/commit-artifacts` i testy; rejestracja w miejscach, które wyliczają skrypty.
Out: branche i PR-y w repo seh; wołanie skryptu ze skilli i agentów (06).

### Decisions

Q1, Q3 z `README.md`; ustalenie F7.

### Detailed plan

`commit-artifacts --project <nazwa> [<task>] [--message <tekst>] -- <ścieżka> …`

1. Działa tylko z kluczem `artifacts`; inaczej `BLOCKED:`. `commit: false` → `UNCHANGED` z `git: commit disabled`.
2. Ścieżki muszą leżeć w katalogu artefaktów tego projektu; dla lessons i ustawień dozwolone są też wygenerowane reguły w roocie, które wymienia PRD. Pliki ignorowane i dane logowania: `BLOCKED:`.
3. Blokada katalogiem w git common dir repo seh, wzór: `next-task`. Limit czekania, potem `BLOCKED:` ze ścieżką blokady.
4. Commit tylko podanych ścieżek (`git commit --only`): cudze zmiany i cudzy indeks zostają. Brak zmian to nie błąd.
5. Push na upstream bieżącego brancha, a bez niego na `origin/<branch>`. Bez `origin`: sam commit i `push: no origin`. Odłączony HEAD albo trwający merge lub rebase: `BLOCKED:` przed commitem.
6. Zdalne repo jest do przodu:
   - fetch, rebase lokalnych commitów w tymczasowym worktree;
   - próba na sucho `git read-tree -n -m -u <stary> <nowy>`; kolizja z niezacommitowanym plikiem to `BLOCKED:` **przed** pushem;
   - push, potem `git read-tree -m -u` i `git update-ref` ze starą wartością;
   - najwyżej 3 próby; tymczasowy worktree jest zawsze usuwany.
7. Konflikt rebase: `BLOCKED:` z listą plików. Lokalny commit zostaje, a checkout się nie zmienia.
8. Zakazane: force, `--autostash`, `git add -A`, `reset --hard`.
9. Ponowne uruchomienie po nieudanym pushu wypycha zaległe commity, także gdy nie ma nowych zmian.

Wynik: `OK` / `UNCHANGED` / `BLOCKED:` oraz `commit:`, `push:`, `branch:`.

### Acceptance criteria

- [ ] Commit zawiera tylko podane ścieżki; zmiana i wpis w indeksie innej sesji zostają nietknięte.
- [ ] Dwa równoległe wywołania dla dwóch tasków kończą się dwoma commitami bez utraty plików.
- [ ] Gdy zdalne repo jest do przodu, oba zestawy commitów są na `origin`, a niezacommitowane pliki innych sesji się nie zmieniają.
- [ ] Konflikt i kolizja z niezacommitowanym plikiem dają `BLOCKED:`; `origin`, checkout i pliki są jak przed wywołaniem, poza lokalnym commitem.
- [ ] Bez `origin` jest commit i `OK`; `commit: false` i `push: false` działają osobno.
- [ ] Ponowienie po nieudanym pushu wypycha zaległy commit.
- [ ] Ścieżka spoza katalogu artefaktów projektu i plik z danymi logowania są odrzucane.
- [ ] Repo projektu (refy, status, worktree) się nie zmienia.
- [ ] Po każdym wyniku nie zostaje blokada ani tymczasowy worktree.

### Verification

1. `node --test scripts/commit-artifacts.test.js` (prawdziwy git, lokalne repo bare jako `origin`)
2. `npm test`

### Files

`scripts/commit-artifacts`, `scripts/commit-artifacts.test.js`, `scripts/lib.sh`, `scripts/lib-project.sh`, `CHANGELOG.md`.

### Depends on

03 `done`.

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

- Status is the `Status` cell of row 04 in `docs/separate-artifacts/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
