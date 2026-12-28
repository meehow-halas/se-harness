# 01. Git w roocie: format i skrypty

## Goal

Rejestr opisuje tylko układ katalogów, a git repo seh jest w configu, na zasadach projektu (bez `worktree` i `pr`). Repo w roocie jest potrzebne tylko do zapisu przez gita.

## Scope

**In:** format i merging nowego klucza, `workspace.cjs`, `config.cjs`, `lib.sh`, `commit-artifacts`, `move-artifacts.cjs`, testy, `docs/prd.md`, `references/`, `CHANGELOG.md`, lista reguł dla se-harness-desktop w PRD.

**Out:** pytania i migracja w `setit`, teksty `moveit` i `shipit`, przewodnik (etap 02); projekt bez repo (etap 03); `README.md`; repo se-harness-desktop.

Decisions: Q1, Q2, Q3, Q5, Q6, Q7.

## Detailed plan

Punkt wyjścia: zmiany z 2026-12-28, pierwszy commit brancha `workspace-git`. Zostają: `scripts/config.cjs` (`locate`), `scripts/lib.sh` (`project_root`), `scripts/move-artifacts.cjs` i większość testów. Do przerobienia: warunek w `scripts/workspace.cjs`, `scripts/commit-artifacts`, teksty i wpis w changelogu, bo opisują `artifacts.commit`.

1. **Format.** Wspólny `harness.config.json`:

   ```json
   { "agents": { "artifactsGit": { "baseBranch": "main", "commit": true, "push": true } } }
   ```

   - Miejsce: tylko plik wspólny. `commit` i `push` wolno nadpisać w `harness.config.local.json` w roocie. W `harness.config.project.json` i `harness.config.project.local.json` klucz to `BLOCKED:` (jeden root na cały workspace). `baseBranch` nie może być lokalne.
   - `baseBranch`: string albo `null`; `commit`, `push`: boolean. Zły typ: `BLOCKED:` z nazwą pliku i klucza.
   - Brak `commit` lub `push` znaczy `true`. Łańcuch: `push` działa tylko przy włączonym `commit`; `push: true` przy `commit: false` nie jest błędem, tylko wyłączonym pushem (jak `agents.git`).
2. **Rejestr.** `artifacts` trzyma `dir`. Stare `commit` i `push` są akceptowane i ignorowane, dopóki `setit` ich nie przeniesie. `workspace.cjs` nie sprawdza, czy root jest repo, i traci komendę `artifacts`, jeśli nic jej już nie używa.
3. **`commit-artifacts`.** Czyta skomponowany config projektu z `--project`. Kolejność:
   - brak klucza `agents.artifactsGit` lub jego `baseBranch`: `BLOCKED:` z odesłaniem do `/{{prefix}}setit`;
   - puste `baseBranch`: `UNCHANGED`, `git: disabled`, także z `--user-request`;
   - `commit` wyłączony i brak `--user-request`: `UNCHANGED`, `git: commit disabled`;
   - root nie jest szczytem własnego repo: `BLOCKED:` (repo nadrzędne się nie liczy);
   - wybrana gałąź inna niż `baseBranch` lub detached HEAD: `BLOCKED:` z obiema nazwami, nic nie jest commitowane, gałąź nie jest przełączana;
   - commit, z linią `agents.commitTrailer`, gdy niepusta;
   - push według `push`; przy `--user-request` i wyłączonym `push` tylko z `--push`. `--push` bez `--user-request` i pusta wartość `--user-request` to `BLOCKED:`.
4. **`move-artifacts --to project`.** Skomponowany config oddawanego projektu nie zawiera `agents.artifactsGit`.
5. **Dokumenty.** PRD (układ, rejestr, tabela błędów, Shared config, tabela `commit-artifacts`), `references/harness.config.md` (tabela kluczy), `references/orchestration.md` (R10, zapis plików seh, kiedy wolno dodać `--user-request`), szablony `AGENTS`. W PRD, przy Shared config, krótka lista reguł dla narzędzi czytających pliki, m.in. se-harness-desktop.
6. **Changelog.** Wpis `File format:` w bieżącej, nieotagowanej wersji; zastępuje wpis o `artifacts.commit` z 2026-12-28.

## Acceptance criteria

- [x] Root bez repo, projekt z repo, `baseBranch: ""`: `workspace.cjs projects .`, `config`, `next-task`, `start-task`, `set-status`, `close-task`, `dep-state`, `lessons-render` i `rules-mirror` działają; także gdy root leży wewnątrz cudzego repo.
- [x] Brak repo przy włączonym `commit`: `commit-artifacts` daje `BLOCKED:`, a `config` i `set-status` działają.
- [x] `baseBranch` ustawione i `commit: false`, bez repo: `UNCHANGED`, `git: commit disabled`.
- [x] Brak klucza: `BLOCKED:` z odesłaniem do setupu; stare `artifacts.commit` / `push` w rejestrze niczego nie zmieniają i nie psują.
- [x] Inna gałąź niż `baseBranch`: `BLOCKED:` z obiema nazwami; HEAD, indeks i pliki bez zmian. Test używa nazwy gałęzi innej niż domyślna.
- [x] Lokalne `commit: false` i lokalne `push: false` działają; lokalne `baseBranch` i klucz w plikach projektu to `BLOCKED:`.
- [x] Trailer z configu projektu jest w commicie; bez klucza lub pusty: brak linii.
- [x] `--user-request` commituje przy `commit: false`, pushuje tylko przy włączonym `push` albo z `--push`, nie omija pustego `baseBranch`, braku repo ani złej gałęzi.
- [x] Dotychczasowe zachowania `commit-artifacts` (blokada, rebase w osobnym worktree, odrzucanie sekretów, ponowny push) przechodzą testy z nowym configiem.
- [x] Config projektu oddanego przez `move-artifacts --to project` nie ma `agents.artifactsGit`.
- [x] `test/config-cases.json` ma przypadki nowego klucza.
- [x] PRD, `references/` i `CHANGELOG.md` zgodne z zachowaniem; żaden tekst w zakresie nie opisuje `artifacts.commit` / `artifacts.push` inaczej niż jako stary format.
- [ ] user consent: numer wersji (propozycja: dopisanie do nieotagowanego 5.1.0, bez podbicia; tagi pobrane z `origin` przed sprawdzeniem).

## Verification

Najpierw pojedyncze pliki, długie w równoległych częściach (`--test-name-pattern`): `scripts/commit-artifacts.test.js`, `scripts/artifacts.test.js`, `scripts/config.test.js`, `scripts/workspace.test.js`, `scripts/move-artifacts.test.js`, `scripts/lib.test.js`, `scripts/lessons-render.test.js`, `scripts/rules-mirror.test.js`. Pełne `npm test` tylko za zgodą użytkownika.

## Files

`scripts/workspace.cjs`, `scripts/config.cjs`, `scripts/lib.sh`, `scripts/commit-artifacts`, `scripts/move-artifacts.cjs`, `test/workspace.js`, `test/config-cases.json`, `docs/prd.md`, `references/harness.config.md`, `references/orchestration.md`, `references/AGENTS.workspace.md`, `references/AGENTS.project.md`, `CHANGELOG.md`.

## Depends on

Brak. Nie wydawać bez etapu 02: `commit-artifacts` odsyła do `setit`, które dopiero tam umie migrować.
