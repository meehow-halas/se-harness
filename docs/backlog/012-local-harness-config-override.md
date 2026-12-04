---
title: "Lokalne ustawienia usera seh poza repo"
type: feature
date: 2026-11-30
source: rozmowa o lokalnych ustawieniach seh bez wpływu na repo
tags: [config, setit-se, gitignore]
---

## Context
Zaparkowane: wymaga zmiany czytników configu i decyzji o podziale kluczy zespół/lokalne.

## Problem / goal
Developer chce mieć własne ustawienia seh (np. model roli, `agents.git`) bez zmian w repo.
Na repo projektu i repo seh (workspace) nie trafia nic specyficznego dla usera, włącznie z modelami agentów.

## Proposed solution
- Zasada obejmuje wszystkie ustawienia specyficzne dla usera, nie tylko whitelistę niżej. Przy implementacji zrobić inwentaryzację kluczy i plików.
- `harness.config.local.json`: częściowy config nadpisujący `harness.config.json`. Scalanie: obiekty głębiej, tablice zastępowane (nie łączone), brak usuwania kluczy.
- Jedno miejsce scalania: skrypt `scripts/config` (instalowany jako `.seh/scripts/config`), czyta oba pliki i zwraca wynikowy config albo wartość klucza (`config get <klucz>`). Skrypty i agenci odwołują się tylko do niego, nie do plików JSON. Uwaga: v1 CLI to tylko `install`/`uninstall` (AGENTS.md), więc to skrypt, nie podkomenda `seh`; podkomenda wymagałaby zmiany PRD.
- `seh install` dopisuje `harness.config.local.json` do `.gitignore` (jak `harness.credentials.local.json`).
- Klucze lokalne (whitelista): `agents.git`, `agents.roles.*.model`, `agents.lessons.enabled`, `agents.brainstorm.consult`. Zespołowe, odrzucane w lokalnym: `product`, `agents.baseBranch`, `agents.statuses`, `agents.tracker`, `agents.docs`, `packsIgnored`, `contentLanguage`, `seh.*`.
- `_setit-se`: przy pierwszym uruchomieniu (brak `harness.config.json`) nie tworzy ani nie zmienia configu lokalnego. Przy kolejnych zapyta per klucz: projektowo czy lokalnie. Plik lokalny powstaje dopiero po wyborze lokalnego klucza.

## Acceptance criteria
- Po `setit-se` i zmianie ustawienia lokalnego (np. modelu roli) `git status` w repo projektu i repo seh nie pokazuje zmian z tego wynikających.

## Open questions
- Czy `_setit-se` ma pytać, gdy developer klonuje repo z gotowym configiem? Przyjęte: tak, traktowane jak kolejny run (pytanie per klucz).
- Wygenerowane pliki agentów (`<agentsDir>`) mają `model:`, a install nie dopisuje ich do `.gitignore`. Ignorować je czy trzymać model poza nimi?
- Skille, rule packs i hooki generowane per host: wspólne czy lokalne?
- Tryb workspace: gdzie leży override, per projekt czy raz w repo seh?
- Modele już zacommitowane w `harness.config.json`: migracja?

## Risks
- Skrypty i agenci czytający `harness.config.json` wprost zignorują override po cichu. Stąd jedno miejsce scalania.
- Generowane agenty zapisują `model:` z configu; override modelu musi być uwzględniony przy generacji.
- Worktree: `scripts/lib.sh:126` linkuje tylko `harness.config.json`; bez `harness.config.local.json` task worktree traci override.
- Nowe zachowanie configu = zmiana minor wersji (AGENTS.md); poziom wymaga akceptacji przy implementacji.

## Related files
- `references/harness.config.md`: opis configu, do rozszerzenia
- `scripts/lib.sh:126`: link configu do worktree
- `scripts/lib.sh:280`: odczyt configu przez `node -e` (wzorzec do wspólnego scalania)
- `src/cli.js:26`: `GITIGNORE_ENTRIES`
- `skills/setit-se/SKILL.md:42`: rozróżnienie first/later run

## History
- 2026-11-30: created
- 2026-12-04: rozszerzony zakres: wszystkie ustawienia usera (w tym modele agentów) poza repo projektu i seh; kryterium akceptacji i pytania
