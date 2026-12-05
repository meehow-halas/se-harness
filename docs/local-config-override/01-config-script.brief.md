# Brief: 01 Kontrakt i `scripts/config`

Repo: `se-harness` (`seh`), root repo. Przeczytaj najpierw `AGENTS.md` (zasady testów, wersjonowania, CHANGELOG), `docs/prd.md` (normatywny), `docs/local-config-override/README.md` (decyzje Q1–Q8) i spec `docs/local-config-override/01-config-script.md` (pełny zakres i kryteria; traktuj go jako część tego briefu).

## Cel
Developer trzyma własne ustawienia seh w `harness.config.local.json` (ignorowany przez git). Jedno miejsce scalania: nowy skrypt `scripts/config` (instalowany jako `.seh/scripts/config`). Wszystkie skrypty w `scripts/` czytają config przez niego. `seh install` dopisuje do `.gitignore` plik lokalny i pliki 5 agentów seh każdego hosta.

## Kontekst
- Dziś każdy czytnik w `scripts/` parsuje `harness.config.json` sam (`scripts/lib.sh:285` `config_path`, czytniki `node -e`/`python3`/sed w `scripts/lib.sh:290-490`; `scripts/workspace.cjs:100`; `scripts/fanout-plan:161,184`; `scripts/next-task:83`; `scripts/dep-state:71`; `scripts/lib-jira.sh`, `scripts/lib-ado.sh`, `scripts/jira`, `scripts/ado`, helpery `*-json.js`).
- Worktree: `scripts/lib.sh:142` linkuje `harness.config.json` do task worktree; `scripts/return-to-base:54,71` usuwa linki.
- `src/cli.js:26` `GITIGNORE_ENTRIES`; hosty i `agentsDir` w `references/hosts.json` (Codex: agenci `.toml`).
- Workspace (PRD **Workspace**): root nie jest repo git, projekty to osobne repo; skrypty biorą `--project <name>` i `--worktree <abs>` (`scripts/lib-workspace.sh`, `scripts/lib-project.sh`). Plik lokalny w workspace leży w roocie i nakłada się na każdy projekt (Q3).

## Zadania (kolejność)
1. Inwentaryzacja kluczy i propozycja whitelisty → **zatrzymaj się i poproś usera o akceptację listy** przed pisaniem PRD.
2. PRD: kontrakt (plik lokalny, scalanie, whitelist, `BLOCKED:`, `config`, `.gitignore`, worktree, workspace, `setit-se` per klucz wg Q7), wiersz w tabeli skryptów, decyzja w liście decyzji. `references/harness.config.md`.
3. `scripts/config` + `scripts/config.test.js` (test-first: kontrakt z kryteriów spec).
4. Przepięcie czytników w `scripts/` na `config`; zapisy mapowań trackera zostają do `harness.config.json`.
5. Worktree link/unlink pliku lokalnego; workspace (root local, także z task worktree).
6. `src/cli.js` `.gitignore` + testy.
7. Wersja/CHANGELOG: jeśli tag `v2.9.0` nie istnieje → dopisz do wpisu `2.9.0`; inaczej zaproponuj minor `2.10.0` i czekaj na zgodę.

## Nie zmieniaj
- Promptów w `agents/`, `skills/`, `brainstorm/`, `references/*.md` poza `references/harness.config.md` (etap 02).
- `README.md`. Nie dodawaj podkomend `seh` (v1: tylko `install`/`uninstall`).
- Nie osłabiaj ani nie usuwaj istniejących testów.

## Ograniczenia
- Bez commitów, pushy, PR. Nie dotykaj `.env`. Bez nowych zależności npm. Bez akcji zewnętrznych.
- Testy wg `AGENTS.md` **Tests**: obserwowalne zachowanie (exit, `OK`/`UNCHANGED`/`BLOCKED:`, pliki, argv), fixture z wartościami innymi niż domyślne/hardcode.
- POSIX `sh` w skryptach shell.

## Definition of done
Wszystkie kryteria z `01-config-script.md` spełnione; `node --test scripts/config.test.js` i `npm test` zielone (cytuj realny wynik); CHANGELOG zaktualizowany; lista zmienionych plików.
