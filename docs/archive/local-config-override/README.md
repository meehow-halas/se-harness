# Lokalne ustawienia usera seh poza repo
Goal: Developer trzyma własne ustawienia seh (modele ról, `agents.git` i inne klucze user-specific) w `harness.config.local.json` poza git. Po zmianie ustawienia lokalnego `git status` w repo projektu (i w projektach workspace) nie pokazuje zmian z tego wynikających.
Planning: complete
Source: docs/backlog/012-local-harness-config-override.md (removed after implementation; in git history)

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Kontrakt i `scripts/config`](01-config-script.md) | agent | done | `node --test scripts/config.test.js` …, `npm test` |
| 02 | [Prompty, `setit-se`, generacja](02-prompts-and-setup.md) | agent | done | grep odczytów configu, `npm test` |
| 03 | [Test manualny](03-manual-test.md) | user | done | zaakceptowany przez usera 2026-12-05 bez zapisanego przebiegu; scenariusze 3 i 4 (skrypty) w [manual-test.md](manual-test.md) |

## Decisions
- Q1: Wygenerowane pliki agentów seh (5 ról × każdy `agentsDir`) trafiają do `.gitignore` przez `seh install`; `setit-se` regeneruje je po klonie (i tak wymagane, bo `.seh/` jest ignorowane). Model żyje tylko w configu.
- Q2: Pozostałe generowane pliki (skille, rule packs, lekcje, hooki) zostają w repo. Reguła: ignorowany jest generowany plik zależny od klucza lokalnego (te nie zawierają takich wartości; hooki są we współdzielonych plikach).
- Q3: Workspace: jeden `harness.config.local.json` w roocie, nakładany na config każdego projektu (root poza git; modele i tak wspólne). Brak lokalnego pliku per projekt w workspace.
- Q4: Bez migracji. Wartości w `harness.config.json` zostają domyślnymi zespołu; plik lokalny tylko nadpisuje (brak breaking change).
- Q5: Wszystkie odczyty configu (skrypty i prompty) przez `.seh/scripts/config` (scalony JSON / `config get <klucz>`). Zapis kluczy zespołowych dalej do `harness.config.json`.
- Q6: Klucz spoza whitelisty w pliku lokalnym → `config` zwraca `BLOCKED:` z nazwą klucza (głośno, bez cichego rozjazdu).
- Q7: `setit-se`: first run nie tworzy pliku lokalnego; later run (także klon z gotowym configiem) pyta per klucz z whitelisty: projektowo czy lokalnie; plik lokalny powstaje po pierwszym wyborze „lokalnie” (z backlogu).
- Q8: 3 etapy: 01 kontrakt + skrypty + install, 02 prompty + `setit-se`, 03 test manualny (user).
- Q9: Whitelista zatwierdzona przez usera 2026-12-05: `agents.git`, `agents.roles.<role>.model`, `agents.lessons.enabled`, `agents.brainstorm.consult`, `agents.brainstorm.model`, `agents.commitTrailer`, `agents.tracker.user` (tylko gdy projekt ma `agents.tracker`; w workspace jeden login dla wszystkich projektów). `jiraOffer` poza listą.
- Scalanie (z backlogu): obiekty głęboko, tablice zastępowane, brak usuwania kluczy. `config` to skrypt, nie podkomenda `seh` (v1 CLI: tylko `install`/`uninstall`).

## Assumptions
- Root workspace nie jest repo git (PRD **Workspace → Layout**), więc pliki generowane w roocie są już poza git; problemem są configi projektów.
- Wersja: `2.9.0` nie ma jeszcze tagu, więc wg AGENTS.md zmiana dopisuje się do wpisu `2.9.0`. Jeśli przy realizacji tag już istnieje → propozycja minor `2.10.0` i zgoda usera.
- `scripts/config` wymaga `node` (bez fallbacku `python3`); bez niego `BLOCKED:`.
