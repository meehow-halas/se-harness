# Próba migracji na atrapach

Wszystko w katalogu tymczasowym. Komendy `seh`: `node <repo>/src/cli.js`, nigdy `npx` (D33). Bez prawdziwych tokenów. Git z własnym `GIT_CONFIG_GLOBAL`, każdy projekt z lokalnym bare `origin`.

## Atrapa projektu

Stan po setupie: `.seh/`, agenci, skille i reguły wszystkich hostów, `AGENTS.md` z częścią seh i własną regułą, `CLAUDE.md` jako symlink, `harness.config.json` z trackerem Jira (wszystkie `write` wyłączone, URL `.invalid`), credentials, taski z `status:` w pliku, `docs/prd.md`, kod w `src/`. Zmieniony model: `reviewer` w configu projektu.

## Scenariusz 1: tam i z powrotem

Dodatkowo: branch taska zmergowany do bazy przez `merge --no-ff` z czystym worktree, własny agent `.claude/agents/my-helper.md`, `harness.config.local.json` (model `implementer`), obok projekt `web` z taskiem `in progress`.

| Krok | Oczekiwane |
|------|------------|
| `/_moveit` w `app` | blok `mkdir … && mv … && git worktree repair … && cd … && seh install`; skill nic nie uruchamia |
| blok w terminalu | kod wyjścia 0; `git worktree list` pokazuje nową ścieżkę, `git status` w worktree działa |
| `web` przeniesiony do tego samego katalogu, `/_setit` | `plan app`: `next: copy`; `plan web`: `BLOCKED: open task 001-login`; pytanie, czy przenieść resztę |
| po zgodzie na usuwanie | w `app` zostają kod, `CHANGELOG.md`, `AGENTS.md` bez części seh, `CLAUDE.md`, `my-helper.md`, 3 wiersze w `.gitignore` |
| `web` | bajt w bajt bez zmian; brak `projects/web` i wpisu w rejestrze |
| `meta` | `BLOCKED:` (brak tokenu) |
| `/_moveit app` w roocie (ostatni projekt) | `seh.workspace.json` usunięty, `/app/` zostaje w `.gitignore` repo seh, `app` ma `.seh/`, config, pliki |
| config po powrocie | równy początkowemu poza `seh.*` (kolejność kluczy może być inna) |

Pytania w stronę repo seh (7): lista i wariant, ekran startowy, wyłączenie `web`, usuwanie, tabela configu, `AGENTS.md` w roocie, `AGENTS.md` projektu. Powrót (2): start, usuwanie.

## Scenariusz 2: workspace z dwoma projektami

`api` i `web`, pliki w projektach, bez otwartych tasków. `/_moveit` w roocie, przerwa po `copy`, zmiana jednej linii w logu `api`, ponowne `/_moveit`.

Oczekiwane: `plan api` daje `changed: docs/feature-log/…` i `next: copy`, `plan web` `next: clean`; po ponownym `copy` kopia ma nową linię; po `clean` i rejestrze z `artifacts` obie `plan` dają `next: setup`, a `.seh/local/move/` jest puste.

Pytania (8): start, `git init`, `commit`/`push`, usuwanie, tabela configu, trzy pliki `AGENTS.md`.

## Scenariusz 3: drugi klon

Klon `app` ze scenariusza 1 sprzed migracji, z ignorowanymi plikami; klon repo seh.

| Krok | Oczekiwane |
|------|------------|
| przed `git pull` w `app` | `BLOCKED: app still has tracked seh files`, `next: pull` |
| po pull, dołączenie (1 pytanie) | `next: join`; credentials w `projects/app/`, lokalne klucze w roocie; znikają agenci zgodni z szablonami roota (także po wypadnięciu ich wierszy z `.gitignore`) i `.seh/local/`; zostaje `my-helper.md`; rejestr przechodzi |
| po powrocie: pull repo seh, potem `app`, `/_moveit app` (1 pytanie) | credentials i `harness.config.local.json` w `app`, `next: setup`, `git status` czysty w obu repo |

## Czego próba nie sprawdza

Skille przechodzi agent ręcznie, bez hosta. Generowanie plików przez `/_setit` jest symulowane (w scenariuszu 2 pominięte). Ścieżki z `gh` (squash merge) i z tokenem trackera nie są ćwiczone; pokrywają je testy skryptów.
