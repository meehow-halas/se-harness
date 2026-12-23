# 04. Commit i push repo seh

## Goal

Jeden skrypt bezpiecznie zapisuje pliki seh jednego taska w repo seh i wypycha je, także gdy kilka sesji pracuje w tym samym checkoucie.

## Scope

In: nowy `scripts/commit-artifacts` i testy; rejestracja w miejscach, które wyliczają skrypty.
Out: branche i PR-y w repo seh; wołanie skryptu ze skilli i agentów (06).

## Decisions

Q1, Q3 z `README.md`; ustalenie F7.

## Detailed plan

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

## Acceptance criteria

- [ ] Commit zawiera tylko podane ścieżki; zmiana i wpis w indeksie innej sesji zostają nietknięte.
- [ ] Dwa równoległe wywołania dla dwóch tasków kończą się dwoma commitami bez utraty plików.
- [ ] Gdy zdalne repo jest do przodu, oba zestawy commitów są na `origin`, a niezacommitowane pliki innych sesji się nie zmieniają.
- [ ] Konflikt i kolizja z niezacommitowanym plikiem dają `BLOCKED:`; `origin`, checkout i pliki są jak przed wywołaniem, poza lokalnym commitem.
- [ ] Bez `origin` jest commit i `OK`; `commit: false` i `push: false` działają osobno.
- [ ] Ponowienie po nieudanym pushu wypycha zaległy commit.
- [ ] Ścieżka spoza katalogu artefaktów projektu i plik z danymi logowania są odrzucane.
- [ ] Repo projektu (refy, status, worktree) się nie zmienia.
- [ ] Po każdym wyniku nie zostaje blokada ani tymczasowy worktree.

## Verification

1. `node --test scripts/commit-artifacts.test.js` (prawdziwy git, lokalne repo bare jako `origin`)
2. `npm test`

## Files

`scripts/commit-artifacts`, `scripts/commit-artifacts.test.js`, `scripts/lib.sh`, `scripts/lib-project.sh`, `CHANGELOG.md`.

## Depends on

03 `done`.
