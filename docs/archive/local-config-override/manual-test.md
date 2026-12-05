# Lokalne ustawienia usera: test manualny

Przebieg 2026-12-05: user sprawdził, co mógł, i zaakceptował całość bez zapisu wyników per scenariusz; 3 i 4 uruchomił agent na tymczasowym projekcie. Puste „Wynik” = brak zapisanego przebiegu.

Host interaktywny, bieżący build: `node <seh>/src/cli.js install` w projekcie testowym. Wynik i data w tabeli.

| # | Scenariusz | Kroki | Oczekiwane | Wynik |
|---|------------|-------|------------|-------|
| 1 | Pojedynczy projekt, first run | install, `/_setit-se`, commit | brak `harness.config.local.json`; `.gitignore` ma ten plik i pliki 5 agentów seh każdego hosta | |
| 2 | Later run, model roli | `/_setit-se`, zmiana modelu → „lokalnie” (Recommended) | plik lokalny tylko z tym kluczem; `harness.config.json` bez zmian; nowy `model:` w pliku agenta; `git status` czysty | |
| 3 | `agents.git.push` lokalnie | ustaw `false` lokalnie, `.seh/scripts/push-task <task>` z worktree | `UNCHANGED`, `git: push disabled` | OK 2026-12-05 (skrypt, 2.10.0): nic nie wypchnięte; bez pliku lokalnego ten sam branch się wypycha |
| 4 | Klucz zespołowy w local | dopisz `product` do pliku lokalnego, uruchom `.seh/scripts/config` i work skill | `BLOCKED:` z nazwą klucza | Częściowo 2026-12-05: `config`, `push-task`, `start-task` `BLOCKED:` z `product`, remote bez zmian; work skill nie uruchamiany |
| 5 | Klon repo | drugi katalog: install, `/_setit-se`; zmiana lokalna w klonie | agenci wygenerowani z configu zespołu; pierwszy klon bez zmian | |
| 6 | Task worktree | `/_doit` na małym zadaniu z override | worktree widzi override (model, `agents.git`) | |
| 7 | Workspace | zmiana modelu → „lokalnie” | plik w roocie, brak plików lokalnych w projektach; `git status` czysty w każdym projekcie | |
