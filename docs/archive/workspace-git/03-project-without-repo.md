# 03. Projekt bez repo

## Goal

Projekt w workspace może nie mieć repo, na tych samych zasadach co w pojedynczym projekcie: git włącza `agents.baseBranch`.

## Scope

**In:** oba warianty workspace (z `artifacts` i bez), rozpoznawanie projektu, operacje git, receipty, `rules-mirror`, wykrywanie projektów w `setit` i przy `seh install`, `moveit`, testy, PRD, `references/`, changelog.

**Out:** równoległa praca nad projektem bez repo (zadania idą po kolei, jak przy wyłączonym gicie), `README.md`.

Decisions: Q4.

## Detailed plan

1. **Rejestr** (`scripts/workspace.cjs`): katalog bez własnego repo jest poprawny. Katalog wewnątrz cudzego repo nadal jest błędem, z wyjątkiem repo rootu. Trzecia kolumna `projects` jest pusta, gdy projekt nie ma repo (dziś byłoby tam `null` albo repo rootu); ustalić i opisać ten format.
2. **Rozpoznanie** (`scripts/config.cjs`, `scripts/lib-workspace.sh`, `scripts/lib-project.sh`): najpierw git common dir projektu z repo, potem ścieżka (najdłuższy pasujący katalog z rejestru), przed regułą „jestem w roocie”.
3. **`project_root`** (`scripts/lib.sh`): w podkatalogu projektu bez repo zwraca katalog projektu.
4. **Git:** każda operacja git projektu najpierw sprawdza, że katalog projektu jest szczytem własnego repo. `baseBranch` puste: `git: disabled`, jak dziś. `baseBranch` ustawione bez repo: `BLOCKED:` tylko w skryptach gita tego projektu.
5. **Receipty** (`scripts/task-state.cjs:121`): dziś warunek wymaga git common dir. Bez zmiany receipt trafiłby do `.seh/local` w projekcie, a własny `.seh/` blokuje rejestr. Mają być w `.seh/local/receipts/<projekt>/` rootu.
6. **`scripts/rules-mirror.cjs`:** bez repo szuka reguł bez `git ls-files` i `git check-ignore`, z pominięciem `node_modules` i katalogów budowania.
7. **`scripts/gate.cjs`, `scripts/run-gate.cjs`, `scripts/fanout-plan`, `scripts/dep-state`, `scripts/next-task`:** sprawdzić ścieżkę bez gita, zmieniać tylko to, co zawodzi.
8. **Setup:** kandydatami są też katalogi bez repo, ale tylko wskazane przez użytkownika. `baseBranch` zostaje wtedy puste, linie ignore jak dla innych projektów.

Problemy potwierdzone próbą 2026-12-28 (samo wyłączenie sprawdzenia repo): przy roocie bez repo każdy skrypt daje `no project selected`, także z `--project`; przy roocie-repo `start-task` podaje root jako `worktree:`. Pozostałe wynikają z lektury kodu.

## Acceptance criteria

- [x] Projekt bez repo przechodzi zadanie od `next-task` do `close-task`: root bez repo i root z repo, z `artifacts`; root bez repo, bez `artifacts`. — `scripts/project-without-repo.test.js`, testy cyklu w 3 układach
- [x] Przy roocie z repo i projekcie bez repo żaden skrypt projektu nie zmienia refów, indeksu, worktree ani HEAD repo rootu; także przy `baseBranch` projektu ustawionym na gałąź, która istnieje w repo rootu, i z `--user-request`. — `scripts/project-without-repo.test.js`, test izolacji gita rootu; `scripts/lib.sh:35,93`
- [x] Dwa projekty bez repo w jednym roocie: skrypt z podkatalogu drugiego wybiera drugi. — `scripts/project-without-repo.test.js`, testy selekcji
- [x] Projekt z `baseBranch` i bez repo: skrypty gita dają `BLOCKED:`, `config` i `set-status` działają, inne projekty działają w pełni. — `scripts/lib.sh:35,93`, test izolacji i „the other projects work in full”
- [x] W projekcie z `artifacts` nie powstaje `.seh/` ani żaden plik seh. — test cyklu porównuje drzewo plików projektu
- [x] Podkatalog cudzego repo jest nadal błędem rejestru. — `scripts/workspace.cjs:90`, testy rejestru
- [x] `rules-mirror` tworzy wpisy dla projektu bez repo i pomija `node_modules`. — `scripts/project-without-repo.test.js`, testy mirrored rules
- [x] Testy projektów z repo przechodzą bez zmian ich oczekiwań, poza testem odrzucającym projekt bez repo. — diff testów: usunięty tylko test odrzucający projekt bez repo; 550/550
- [x] PRD, `references/`, `setit` i `CHANGELOG.md` opisują zachowanie; lista reguł dla desktopu ma nową regułę projektu. — `docs/prd.md:146,381`, `CHANGELOG.md:14`, `skills/setit/SKILL.md`
- [x] user consent: wersja (nowe zachowanie, poziom minor, jeśli 01 i 02 są już wydane). — nie dotyczy: 01 i 02 niewydane (ostatni tag v3.6.0), wpis w 5.1.0 bez nowego numeru

## Verification

Najpierw nowe testy, potem w równoległych częściach: `scripts/workspace.test.js`, `scripts/artifacts.test.js`, `scripts/config.test.js`, `scripts/lib.test.js`, `scripts/rules-mirror.test.js`, `scripts/set-status.test.js`, `scripts/close-task.test.js`, `scripts/gate.test.js`, `scripts/next-task.test.js`, `scripts/fanout-plan.test.js`, `scripts/start-task.test.js`, `scripts/git-disabled.test.js`. Pełne `npm test` za zgodą użytkownika.

## Files

`scripts/workspace.cjs`, `scripts/config.cjs`, `scripts/lib.sh`, `scripts/lib-workspace.sh`, `scripts/lib-project.sh`, `scripts/task-state.cjs`, `scripts/rules-mirror.cjs`, `skills/setit/SKILL.md`, `skills/moveit/SKILL.md`, `docs/prd.md`, `references/orchestration.md`, `references/harness.config.md`, `CHANGELOG.md`, `test/workspace.js`.

## Depends on

Etap 02 (`done`).
