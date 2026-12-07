# `.seh/` w repo projektu
Goal: `.seh/` jest commitowane w repo projektu jak zależność vendorowana (wersja seh przypięta per repo). Świeży klon działa po samym `/<prefix>setit-se`, bez `seh install`. Lokalnie zostaje tylko to, co per użytkownik lub per klon.
Planning: complete
Source: rozmowa 2026-12-07

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Kontrakt, install, migracja `.gitignore`](01-install-contract.md) | agent | done | `node --test src/cli.test.js scripts/check-update.test.js`, potem `npm test` |
| 02 | [Guard, `setit-se`, teksty](02-guard-and-setup.md) | agent | done | grep z kryteriów etapu 02, `npm test` |
| 03 | [Test manualny](03-manual-test.md) | user | done | scenariusze 1–4 w `03-manual-test.md` |

Kolejność: 01 → 02 → 03. Problem, który plan rozwiązuje (stan 3.0.0): `seh install` ignoruje `.seh/` (`src/cli.js:31`, PRD `docs/prd.md:116`), a commitowane skille, hooki i `setit-se` zależą od `.seh/`. Świeży klon kończy się `BLOCKED: seh install has not been run here` (`references/orchestration.md:40`). Każdy dev instaluje własną wersję, więc `seh.generatedFrom` w repo i `.seh/VERSION` per dev rozjeżdżają się (ping-pong w PR).

## Decisions
- Q1: `.seh/` commitowane w całości (`agents/`, `packs/`, `skills/`, `brainstorm/`, `references/`, `scripts/`, `VERSION`, `PREFIX`). Ignorowane w nim tylko `.seh/local/`. (Wersja zespołowa musi być jedna w repo.)
- Q2: Bez zmian w regułach: commitowane `harness.config.json`, skille robocze, `setit-se`, paczki reguł, lekcje, hooki, sekcja `AGENTS.md`, host settings. Ignorowane: `harness.config.local.json`, `harness.credentials.local.json`, pliki agentów (Q1/Q2 z `docs/archive/local-config-override/`). (Modele ról są per użytkownik.)
- Q3: Update seh to zmiana zespołowa: `seh install` + `/<prefix>setit-se` + jeden PR z diffem `.seh/` i wygenerowanych plików. `check-update` dalej tylko informuje; komunikat mówi, że update idzie przez PR. (Bez tego ping-pong wraca.)
- Q4: Migracja istniejących repo przez `seh install`: usuwa z `.gitignore` wyłącznie linię `.seh/` w formach `.seh`, `.seh/`, `/.seh`, `/.seh/`; dopisuje wpisy per klon; drukuje, że `.seh/` trzeba dodać do commita. Inne linie bez zmian. `seh uninstall` nadal nie rusza `.gitignore`. (Patrz też Q10.)
- Q5: Lokalne agenty po pullu z nową wersją: znacznik per klon `.seh/local/agents-version` (wersja `.seh/VERSION`, z której wygenerowano lokalne agenty). Guard: znacznik ≠ `.seh/VERSION` lub brak → `BLOCKED: live agents are out of date — run /<prefix>setit-se`. `setit-se` regeneruje wtedy tylko agentów, bez zmian w plikach commitowanych. (Znacznik to stan, nie ustawienie: nie w `harness.config.local.json`, nie we frontmatterze agentów.)
- Q6: `.seh/PREFIX` commitowany = prefiks zespołowy. `seh install --prefix` innym niż commitowany działa jak dziś, ale zmiana prefiksu to zmiana zespołowa przez PR.
- Q7: Workspace bez zmian (D7 ze starego szkicu): root nie jest repo git, problem nie występuje. Poza zakresem tego planu.
- Q8: Stan per klon w jednym katalogu `.seh/local/` (jeden wpis w `.gitignore`: `.seh/local/`). Cache `check-update` przenosi się z `.seh/update-check.json` do `.seh/local/update-check.json`; install usuwa stary plik, jeśli został.
- Q9: Wersja: `3.0.0` bez tagu `v3.0.0` (`git fetch --tags origin` 2026-12-07 nie pokazuje tagu) → zmiana dopisuje się do wpisu `3.0.0` w `CHANGELOG.md`, bez nowego numeru. Potwierdzone przez usera 2026-12-07: zostajemy przy `3.0.0`, tag `v3.0.0` nie jest tworzony w ramach tego planu. Jeśli tag pojawi się przy realizacji → `4.0.0` i ponowna zgoda usera.
- Q10: Install sam usuwa linię `.seh/` z `.gitignore` (tylko formy z Q4) i drukuje, że `.seh/` trzeba dodać do commita. Linia dopisana przez usera w innej formie (np. `.seh/**`) nie jest ruszana; install drukuje ostrzeżenie.

## Assumptions
- Jedyne zapisy runtime do `.seh/` dziś: `scripts/check-update` (cache, `scripts/check-update:33`), przenoszony do `.seh/local/`. `next-task` trzyma licznik w git common dir (`scripts/next-task:99`). Sprawdzone grepem `scripts/ skills/ agents/ references/`; inne zapisy niewykryte.
- Install kasuje i kopiuje `.seh/` w całości (`src/cli.js`, funkcja install; sprawdzić przy realizacji). W repo update widać jako zwykły diff, także usunięcia.
- `*.test.js` nie trafiają do `.seh/` (bez zmian), więc commitowane `.seh/` nie zawiera testów.
- Tag `v3.0.0` nie istnieje, mimo że `3.0.0` jest na `origin/main` (rule: tag po merge na `main`). Zgodnie z Q9 zmiana idzie do wpisu `3.0.0`. Czy tagować / czy to ma być `4.0.0` — decyzja usera, nie wykonawcy.
- `README.md` bez zmian (zasada repo). `docs/guide/setup.md` i `references/AGENTS.md` aktualizowane, bo opisują ignorowanie `.seh/`.
