# 01 Kontrakt i `scripts/config`

## Goal
Zdefiniować w PRD lokalny override configu i dostarczyć jedno miejsce scalania: `scripts/config` (`.seh/scripts/config`). Wszystkie skrypty `scripts/` czytają config przez nie. `seh install` ignoruje lokalny plik i pliki agentów seh.

## Scope
In:
- Inwentaryzacja kluczy configu (`references/harness.config.json`, `references/harness.config.md`, PRD) i ustalenie finalnej whitelisty kluczy lokalnych. Punkt wyjścia: `agents.git`, `agents.roles.*.model`, `agents.brainstorm.model`, `agents.lessons.enabled`, `agents.brainstorm.consult`. Kandydaci do oceny: `agents.commitTrailer`, `jiraOffer`. Zespołowe: `product`, `agents.baseBranch`, `agents.statuses`, `agents.tracker`, `agents.docs`, `agents.contentLanguage`, `packsIgnored`, `seh.*`, `agents.roles.*.rules|checklist`, `agents.designer.enabled`, `agents.reportChange`.
- PRD (`docs/prd.md`): nowa sekcja/akapity: plik `harness.config.local.json`, zasady scalania, whitelist, `BLOCKED:` dla klucza spoza whitelisty, `scripts/config`, `.gitignore` z install, worktree, workspace (plik w roocie), wiersz w tabeli skryptów, decyzja w liście decyzji. Opis zachowania `/<prefix>setit-se` (pytanie per klucz, Q7) też tutaj, by kontrakt był w jednym miejscu.
- `scripts/config`: `config [--project <name>] [--worktree <abs>]` → scalony JSON na stdout; `config get <klucz.kropkowy>` → wartość (string bez cudzysłowów, reszta jako JSON); brak klucza → kod wyjścia ≠0 bez wyjścia (dokładny kod ustalić i opisać w PRD). Scalanie: obiekty głęboko, tablice zastępowane, brak usuwania kluczy. Wymaga `node` (fallback `python3`, jeśli prosto); brak obu → `BLOCKED:`.
- Lokalizacja pliku lokalnego: pojedynczy projekt = root projektu (obok `harness.config.json`); workspace = root workspace, nakładany na każdy projekt.
- Błędy: brak `harness.config.json` → jak dziś (`BLOCKED:` run setit-se); nieczytelny JSON któregokolwiek pliku → `BLOCKED:` z nazwą pliku; klucz spoza whitelisty → `BLOCKED:` z nazwą klucza i pliku.
- Przepięcie czytników w `scripts/`: `lib.sh` (`read_commit_trailer`, `_extract_base_branch`, `read_report_change`, `git_gate`, odczyt `agents.git` i pozostałe), `workspace.cjs`, `fanout-plan`, `next-task`, `dep-state`, `lib-jira.sh`/`jira`, `lib-ado.sh`/`ado` (odczyt). Zapisy mapowań trackera (`jira_json write`, `ado_json write`) dalej do `harness.config.json`.
- Worktree: `scripts/lib.sh` (link przy `start-task`) linkuje też `harness.config.local.json`, gdy istnieje; `return-to-base` usuwa ten link. W workspace task worktree widzi plik z roota.
- `src/cli.js` `GITIGNORE_ENTRIES`: `harness.config.local.json` oraz ścieżki 5 plików agentów seh w każdym `agentsDir` z `references/hosts.json` (z rozszerzeniem hosta, np. `.toml` dla Codex). Install w workspace: root nie jest repo, dopisanie wg istniejącej logiki install (sprawdzić, nie zmieniać zachowania workspace bez potrzeby).
- `references/harness.config.md`: opis pliku lokalnego i whitelisty.
- Testy (`*.test.js` obok jednostki).
- Wersja i `CHANGELOG.md`.

Out:
- Prompty agentów/skilli i `setit-se` (etap 02).
- Migracja istniejących wartości (Q4: brak).
- Ignorowanie skilli, rule packów, lekcji, hooków (Q2).

## Decisions
Q1, Q3, Q4, Q5, Q6, Q7 (README).

## Acceptance criteria
- [ ] Whitelist kluczy lokalnych zatwierdzona przez usera i zapisana w PRD oraz `references/harness.config.md`.
- [ ] PRD opisuje plik lokalny, scalanie, `BLOCKED:` dla klucza spoza whitelisty, `scripts/config`, `.gitignore`, worktree, workspace, zachowanie `setit-se` per klucz.
- [ ] `config` bez pliku lokalnego zwraca JSON równy `harness.config.json`.
- [ ] `config` z plikiem lokalnym: obiekt scalony głęboko (np. zmiana `agents.roles.architect.model.cursor` nie usuwa pozostałych hostów), tablica zastąpiona, klucz nieobecny w local zostaje.
- [ ] `config get agents.git.push` zwraca wartość z local, gdy jest nadpisana, inaczej z configu projektu.
- [ ] Klucz spoza whitelisty w local → `BLOCKED:` z nazwą klucza; nieczytelny JSON → `BLOCKED:` z nazwą pliku.
- [ ] Workspace: `config --project <name>` nakłada root `harness.config.local.json` na config projektu; działa też z task worktree projektu.
- [ ] Skrypty z listy Scope czytają przez `config`: test z override w local (np. `agents.git.push: false`, `agents.commitTrailer` jeśli lokalny, `agents.reportChange` jeśli lokalny) zmienia obserwowalne zachowanie skryptu (UNCHANGED/argv).
- [ ] `start-task` linkuje `harness.config.local.json` do worktree, gdy istnieje; `return-to-base` usuwa link; bez pliku lokalnego brak linku.
- [ ] `seh install` dopisuje `harness.config.local.json` i ścieżki plików agentów seh każdego hosta do `.gitignore`; drugi install nie dubluje wpisów.
- [ ] `seh install` nie kopiuje `*.test.js` do `.seh/` (bez regresji).
- [ ] `npm test` zielony.
- [ ] Wersja: jeśli `2.9.0` nadal bez tagu `v2.9.0` → wpis dopisany do `2.9.0` w `CHANGELOG.md`; inaczej zgoda usera na minor (`2.10.0`) przed bumpem i wpis w CHANGELOG.

## Verification
- Najpierw: `node --test scripts/config.test.js` (nowy), potem `node --test scripts/lib.test.js scripts/start-task.test.js scripts/return-to-base.test.js scripts/workspace.test.js src/cli.test.js` i testy przepiętych skryptów.
- Na końcu `npm test`.

## Files
- `docs/prd.md`, `references/harness.config.md`
- `scripts/config` (nowy), `scripts/config.test.js` (nowy)
- `scripts/lib.sh` (:142 link, :285 `config_path`, czytniki :290–:490), `scripts/workspace.cjs:100`, `scripts/fanout-plan:161,184`, `scripts/next-task:83`, `scripts/dep-state:71`, `scripts/return-to-base:54,71`, `scripts/lib-jira.sh`, `scripts/lib-ado.sh`, `scripts/jira`, `scripts/ado`, `scripts/jira-json.js`, `scripts/ado-json.js`
- `src/cli.js:26` (`GITIGNORE_ENTRIES`), `src/cli.test.js`
- `package.json`, `CHANGELOG.md`

## Depends on
—
