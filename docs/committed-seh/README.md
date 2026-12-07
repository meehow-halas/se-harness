# `.seh/` w repo projektu
Goal: `.seh/` jest commitowane w repo projektu jak zależność vendorowana (wersja seh przypięta per repo). Świeży klon działa po samym `/<prefix>setit-se`, bez `seh install`. Lokalnie zostaje tylko to, co per użytkownik (modele w plikach agentów, `harness.config.local.json`, credentials) lub per klon (cache, stan generacji).
Planning: complete
Source: rozmowa 2026-12-07

## Problem (stan 3.0.0)
- Install ignoruje `.seh/` (`src/cli.js:29`, PRD `docs/prd.md:116`), a commitowane pliki od niego zależą: skille i agenty wołają `.seh/scripts/*`, hooki `.seh/scripts/check-update`, `setit-se` czyta `.seh/`. Świeży klon: skille widoczne, ale `BLOCKED: seh install has not been run here` (`references/orchestration.md:37`).
- Każdy dev instaluje swoją wersję. `seh.generatedFrom` w repo jest jedno, `.seh/VERSION` per dev → `setit-se` regeneruje skille/packi raz w jedną, raz w drugą stronę (ping-pong w PR) albo skille z wersji X chodzą na skryptach z wersji Y (kontrakt `OK`/`UNCHANGED`/`BLOCKED:` może się rozjechać).
- Prefiks: `.seh/PREFIX` też per dev; różne `--prefix` dają różne nazwy commitowanych skilli.

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Kontrakt, install, migracja `.gitignore`](01-install-contract.md) | agent | todo | `node --test src/cli.test.js scripts/check-update.test.js`, `npm test` |
| 02 | [Guard, `setit-se`, teksty](02-guard-and-setup.md) | agent | todo | grep tekstów o ignorowanym `.seh/`, `npm test` |
| 03 | [Test manualny](03-manual-test.md) | user | todo | scenariusze w `manual-test.md` |

## Decisions (proponowane, do akceptacji)
- D1: `.seh/` commitowane w całości (`agents/`, `packs/`, `skills/`, `brainstorm/`, `references/`, `scripts/`, `VERSION`, `PREFIX`). Ignorowane w nim tylko `.seh/local/` (O1).
- D2: Pozostałe reguły bez zmian: commitowane `harness.config.json`, skille robocze, `setit-se`, paczki reguł, lekcje, hooki, sekcja `AGENTS.md`, host settings; ignorowane `harness.config.local.json`, `harness.credentials.local.json`, pliki agentów (Q1/Q2 z `docs/archive/local-config-override/`).
- D3: Aktualizacja seh to zmiana zespołowa: `seh install` + `/<prefix>setit-se` + jeden PR z diffem `.seh/` i wygenerowanych plików. `check-update` dalej tylko informuje; komunikat mówi, że update idzie przez PR (nie zmienia nic sam).
- D4: Migracja istniejących repo przez `seh install`: usuwa z `.gitignore` wyłącznie linię `.seh/` w formach, które sam uznaje za swoje (`.seh`, `.seh/`, `/.seh`, `/.seh/`), dopisuje wpisy per klon, drukuje, że `.seh/` trzeba dodać do commita. Inne linie bez zmian. `seh uninstall` dalej nie rusza `.gitignore`.
- D5: Po pullu z nową wersją `.seh/` od kolegi `seh.generatedFrom` już równa się `.seh/VERSION`, ale lokalne (ignorowane) pliki agentów są ze starych szablonów. Potrzebny znacznik per klon: wersja, z której wygenerowano lokalne agenty. Guard: znacznik ≠ `.seh/VERSION` → `BLOCKED: live agents are out of date — run /<prefix>setit-se`; `setit-se` regeneruje wtedy tylko agentów (bez zmian w plikach commitowanych). Miejsce znacznika: `.seh/local/agents-version` (O2).
- D6: `.seh/PREFIX` commitowany = prefiks zespołowy. `seh install --prefix` innym niż commitowany działa jak dziś (zmiana prefiksu), ale to zmiana zespołowa przez PR.
- D7: Workspace bez zmian: root nie jest repo git, problem nie występuje. Install w roocie workspace nie zmienia zachowania.

## Resolved questions (zaakceptowane przez usera 2026-12-07)
- O1: Stan per klon w jednym katalogu `.seh/local/` (jeden wpis w `.gitignore`: `.seh/local/`). Cache `check-update` przenosi się z `.seh/update-check.json` do `.seh/local/update-check.json`; stary plik install usuwa.
- O2: Znacznik D5 = `.seh/local/agents-version` (jedna linia: wersja `.seh/VERSION`, z której wygenerowano lokalne agenty). Stan, nie ustawienie użytkownika: nie w `harness.config.local.json`, nie we frontmatterze agentów.
- O3: Major. `3.0.0` bez tagu `v3.0.0` (sprawdzone po `git fetch --tags` 2026-12-07) → zmiana dopisuje się do wpisu `3.0.0` w `CHANGELOG.md`, bez nowego numeru. Jeśli przy realizacji tag już istnieje → `4.0.0` i ponowna zgoda usera.
- O4: Install sam usuwa linię `.seh/` z `.gitignore` (tylko formy uznane w D4) i drukuje, że `.seh/` trzeba dodać do commita.

## Assumptions
- Jedyne zapisy runtime do `.seh/` dziś: `scripts/check-update` (cache, przenoszony do `.seh/local/`). `next-task` trzyma licznik w git common dir (`scripts/next-task:99`). Sprawdzone grepem `scripts/ skills/ agents/ references/`; inne zapisy niewykryte.
- Install kasuje i kopiuje `.seh/` w całości (`src/cli.js:250`); w repo update widać jako zwykły diff (także usunięcia).
- `*.test.js` nie trafiają do `.seh/` (bez zmian), więc commitowane `.seh/` nie zawiera testów.
- `README.md` bez zmian (AGENTS.md). `docs/guide/setup.md` i `references/AGENTS.md` aktualizowane, bo opisują ignorowanie `.seh/`.
