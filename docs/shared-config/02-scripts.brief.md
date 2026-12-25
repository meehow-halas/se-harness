# Brief 02. Skrypty

Wykonaj etap 02 planu `docs/shared-config/` w repo se-harness (`seh`: skille, agenci, reguły i skrypty dla asystentów kodowania). Pracuj w katalogu głównym repo.

## Kontekst

Workspace z kluczem `artifacts` w `seh.workspace.json` trzyma pliki seh w osobnym repo. Ten plan wprowadza tam wspólny config zespołu i cztery warstwy: `<root>/harness.config.json`, `<artifacts.dir>/<projekt>/harness.config.project.json`, `<root>/harness.config.local.json`, `<artifacts.dir>/<projekt>/harness.config.project.local.json`. Późniejsza wygrywa. Pojedynczy projekt i workspace bez `artifacts` działają bez zmian.

Przeczytaj najpierw:
- `AGENTS.md` (zasady repo, testy, wersje);
- `docs/shared-config/README.md`: **Findings**, **Podział kluczy**, **Decisions** (Q1–Q20, Q16 wycofane), **Kontrakt dla sehd**;
- `docs/prd.md`, części o `artifacts` i configu. PRD wygrywa z innymi dokumentami; sprzeczność z planem zgłoś, nie rozstrzygaj sam.

## Ograniczenia

- Bez commitów, pushów i PR. Nie dotykaj plików `.env` ani credentials.
- Bez nowych zależności i zewnętrznych działań. Bez zmian w repo se-harness-desktop, `.claude/worktrees/` i `docs/archive/`.
- Nie rozszerzaj zakresu. Czego brakuje w specyfikacji, opisz w raporcie.
- Na początku `git fetch origin --tags`; gdy istnieje `v3.7.0`, zatrzymaj się i zgłoś to.
- Nie uruchamiaj `npm test`. Trzymaj się **Test budget**.
- Nie osłabiaj i nie usuwaj istniejących testów.

## Status protocol

- Status is the `Status` cell of row 02 in `docs/shared-config/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Definition of done

Każde kryterium ze specyfikacji jest spełnione i ma dowód, a kroki z **Verification** są wykonane z podanym wynikiem. Przeglądy „ze świeżym kontekstem” robi orkiestrator.

## Specyfikacja (kopia `docs/shared-config/02-scripts.md`)

## 02. Skrypty

### Goal

`config.cjs` składa cztery warstwy i jest jedynym miejscem łączenia. Każdy skrypt dostaje złożone wartości.

### Scope

In: `scripts/` z testami, `test/workspace.js`, `references/harness.config.md`.
Out: setup (03), skille, agenci, orchestration, przewodnik (04).

### Decisions

Q1, Q2, Q3 (część skryptowa), Q5–Q11, Q13, Q14, Q17–Q20.

### Detailed plan

1. `config.cjs`:
   - tabela miejsc kluczy obok `ALLOWED`; walidacja pliku wspólnego i projektu z nazwą klucza, pliku i właściwego pliku;
   - `load`: w trybie `artifacts` wspólny → projekt → lokalny → lokalny projektu, z osobną listą kluczy dla ostatniego; poza nim ścieżka bez zmian;
   - łączenie: tracker według `kind`, `null` usuwa tracker, dodawanie `rules` / `checklist`, odmowa skalara w miejscu obiektu, uzupełnienie `agents.git` także dla pliku projektu;
   - `where`: najwyższa warstwa, która ustawia klucz; klucz nieobecny w wyniku (np. tracker usunięty przez `null`) to exit 3;
   - `check`: wszystkie warstwy, nie tylko lokalna;
   - root workspace, także z podkatalogu niezarejestrowanego: odmowa `no project selected` w `load` i `home` (F1);
   - `BLOCKED` dla starego `harness.config.json` w katalogu artefaktów, dla braku pliku wspólnego i dla braku pliku projektu, każdy z instrukcją `run /{{prefix}}setit-se in the workspace root`;
   - `BLOCKED` z właściwą ścieżką dla pliku w złym miejscu: `harness.config.project.json` i `harness.config.project.local.json` w repo projektu lub w roocie. Obecny komunikat o `harness.config.local.json` w projekcie wskazuje też nowy plik lokalny.
2. `lib.sh`, skrypty shell (Q19), tylko w trybie `artifacts`:
   - jedna funkcja składa config w głównym procesie i zapisuje JSON w zmiennej, np. `SEH_CONFIG_JSON`. Woła ją `require_local_config` w miejsce osobnego `config.cjs check`, a skrypty, które czytają config wcześniej, wołają ją same. Nie wolno jej wołać z `$(…)`, bo `BLOCKED` i zmienna by przepadły;
   - `lib.sh` na starcie robi `unset` tej zmiennej (samo przypisanie pustej wartości zostawia eksport odziedziczony ze środowiska) i nigdy jej nie eksportuje: `$(…)` ją widzi, a inne skrypty, `git` i komenda testów projektu nie. Pomocnik node dostaje ją tylko jako zmienną środowiska swojego wywołania;
   - `_extract_base_branch`, `read_report_change`, `read_commit_trailer`, `git_op_enabled` czytają ze zmiennej. Gdy jest pusta, składają config przez `config.cjs`: wolniej, ale z tym samym wynikiem;
   - `fanout-plan` przechodzi przez kilka projektów, więc składa config osobno dla każdego i nie używa wyniku poprzedniego;
   - `config_path` zwraca plik projektu i służy do sprawdzenia, czy istnieje, oraz do komunikatów. Zapasowy odczyt bez `node` zostaje dla pozostałych trybów.
3. `jira-json.js`, `ado-json.js`: jeden wspólny sposób odczytu configu w miejsce `readJson(process.argv[3])`: zmienna środowiska, a bez niej w trybie `artifacts` złożenie przez `config.cjs`, w pozostałych plik jak dziś. `jira_json` i `ado_json` w `lib-*.sh` przekazują zmienną. Obecne `trap` zostają bez zmian.
4. `lib-project.sh`: projekt z katalogu artefaktów (Q9). Skrypt wykonuje się wtedy w katalogu projektu, jak przy `--project`.
5. `fanout-plan`, `next-task`, `dep-state`, `commit-task`, `record-change`, `workspace.cjs`, `task-state.cjs`, `run-gate.cjs`: przejrzeć każde użycie `config_path`, `load` i `home`; poprawić te, które pomijają łączenie.
6. `commit-artifacts.cjs`: dopuścić dokładnie `harness.config.json` w roocie; odmawiać `harness.config.project.local.json` po nazwie, także z listowanego katalogu i bez wpisu w `.gitignore`.
7. `start-task`, `return-to-base`: bez zmian w tym trybie (nic nie jest linkowane); potwierdzić testem.
8. `references/harness.config.md`: warstwy, jedyna tabela podziału kluczy, usuwanie; `harness.config.json` pozostaje pełnym szkieletem.
9. `test/config-cases.json`: przypadki `name`, `shared`, `project`, `local`, `projectLocal` oraz `expect` albo `error` (`file`, `key`). `config.cjs` eksportuje czystą funkcję składania (dane warstw → wynik albo błąd), której używa też `load`. Jeden test przechodzi po wszystkich przypadkach w jednym procesie, bez git i plików tymczasowych. Plik nie trafia do `.seh/`.
10. `withArtifacts` w `test/workspace.js` zapisuje nowy układ. `withWorkspace` bez zmian.
11. `CHANGELOG.md`: wpis 3.7.0, „Added”; poprawić w nim zdania o configu projektu w katalogu artefaktów; nowy układ opisać wpisem `File format:` (Q18).

### Acceptance criteria

- [ ] `test/config-cases.json` przechodzi i obejmuje:
  - każdą parę z czterech warstw; klucze nienazwane zostają z niższej;
  - częściowe `agents.git` nad brakiem bloku;
  - tracker: ten sam `kind` z samym `projectKey`, inny `kind` (bez kluczy Jiry w wyniku), `null` (także z lokalnym `tracker.user`);
  - reguły ról z obu plików i z jednego (kształt bez zmian);
  - błędy z plikiem i kluczem: klucz „tylko wspólny” w projekcie, „tylko projekt” we wspólnym, model w `harness.config.project.local.json`, skalar w miejscu obiektu;
  - nieznany klucz, który przechodzi.
- [ ] Każdy liść `references/harness.config.json` i obu szkieletów trackera ma wpis w tabeli miejsc; brak wpisu oblewa test.
- [ ] `config`, `config get` i `config where` dają to samo z roota z `--project`, z repo projektu, z worktree taska i z katalogu artefaktów; `where` zwraca każdy z czterech plików. Dwa projekty dostają własne `baseBranch`, statusy, trackery i pliki lokalne, a wspólny model jest tylko w pliku wspólnym.
- [ ] Root bez `--project`, z istniejącym `harness.config.json`: `BLOCKED: no project selected`, także przy bezpośrednim wywołaniu `config.cjs`.
- [ ] Skrypty git: push włączony w projekcie, a wyłączony lokalnie, jest wyłączony w `push-task`. Klucz w złym pliku zatrzymuje skrypt, zanim coś zmieni. W katalogu artefaktów `api` skrypt działa w repo `api`, a z `--project web` daje `BLOCKED` i niczego nie zmienia.
- [ ] `jira` i `ado` (stub `curl`) używają adresu, projektu, loginu i mapowań ze złożonego configu.
- [ ] Brak pliku projektu, stary `harness.config.json` i plik w repo projektu blokują tylko ten projekt; brak wspólnego i plik projektu w roocie blokują oba. Komunikat podaje właściwy plik.
- [ ] `jira` i skrypt git jednego projektu składają config raz na uruchomienie (licznik wywołań). `fanout-plan` z kluczami dwóch projektów używa dla każdego jego własnego configu. Obca wartość `SEH_CONFIG_JSON` w środowisku nie zmienia wyniku skryptu.
- [ ] `commit-artifacts --project api -- harness.config.json` zapisuje wspólny plik; `seh.workspace.json` i oba pliki lokalne są odrzucane, `harness.config.project.local.json` także bez wpisu w `.gitignore`.
- [ ] Testy pojedynczego projektu i workspace bez `artifacts` (`config.test.js`, `workspace.test.js`) przechodzą bez zmian w asercjach.

### Test budget

Zmierzone 2026-12-25: `artifacts.test.js` 91 s (34 testy), `commit-artifacts.test.js` 115 s (43), `config.test.js` 16 s (22). Kosztują repo git i procesy, nie asercje.

- Kryteria o łączeniu, podziale kluczy i błędach w treści: tylko `test/config-cases.json`. Razem poniżej 1 s.
- Przez prawdziwe skrypty najwyżej 5 nowych testów z `withArtifacts`; jedna atrapa sprawdza kilka kryteriów:
  1. `config` / `get` / `where` z czterech miejsc, root bez `--project` (rozszerzyć obecny test „artifacts: config”);
  2. skrypty git: lokalnie wyłączony push, klucz w złym pliku, katalog artefaktów i zły `--project`, jedno składanie, obca `SEH_CONFIG_JSON` w środowisku;
  3. brak pliku projektu, brak wspólnego, stary plik, plik w złym miejscu;
  4. `jira`: złożony tracker i login (rozszerzyć obecny test);
  5. `ado`: złożony tracker.
- `commit-artifacts`: dopisać asercje do obecnych testów, bez nowej atrapy.
- Cel: najwyżej 15 s więcej łącznie, mierzone tylko na zmienionych plikach. Większy koszt: połączyć testy albo podać powód w raporcie.

### Verification

W trakcie pracy tylko pojedynczy test: `node --test --test-name-pattern '<nazwa>' scripts/<plik>.test.js`.

Na koniec etapu raz, jednym poleceniem (pliki idą równolegle): `node --test scripts/{config,artifacts,commit-artifacts,workspace,jira,ado,lib}.test.js`. Bez `npm test`.

### Files

`scripts/{config.cjs,config,lib.sh,lib-project.sh,lib-workspace.sh,lib-jira.sh,lib-ado.sh,jira,ado,jira-json.js,ado-json.js,fanout-plan,next-task,dep-state,commit-task,record-change,workspace.cjs,task-state.cjs,run-gate.cjs,commit-artifacts,commit-artifacts.cjs}` i testy obok, `test/workspace.js`, `test/config-cases.json`, `references/harness.config.md`, `CHANGELOG.md`.

Wersja: 3.7.0, ten sam wpis. Przed startem `git fetch origin --tags`; gdy `v3.7.0` istnieje, stop.

### Depends on

01 `done`.
