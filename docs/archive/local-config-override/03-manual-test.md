# 03 Test manualny end-to-end

## Goal
Potwierdzić w realnym hoście, że ustawienia lokalne nie zostawiają śladu w git projektu ani workspace.

## Scope
In: scenariusze z `docs/archive/local-config-override/manual-test.md` na projekcie testowym i workspace testowym, z bieżącym buildem (`seh install` z tego repo).
Out: zmiany kodu (wykryte błędy = gap → poprawka w 01/02 albo nowy etap).

## Decisions
Q1, Q3, Q7 (README).

## Detailed plan
1. Pojedynczy projekt: `seh install`, `/_setit-se` first run, commit. Sprawdzić `.gitignore` (plik lokalny, pliki agentów seh).
2. Later run: zmiana modelu roli → wybór „lokalnie”. `git status` czysty; `harness.config.local.json` istnieje, `harness.config.json` bez zmian; plik agenta ma nowy `model:`.
3. Zmiana `agents.git.push` lokalnie → `push-task` daje UNCHANGED zgodnie z override.
4. Klucz spoza whitelisty w local → work skill/skrypt daje `BLOCKED:` z nazwą klucza.
5. Klon repo (drugi katalog): install + setit-se → agenci wygenerowani z configu zespołu; zmiana lokalna nie dotyka pierwszego klonu.
6. Task worktree (`/_doit` na małym zadaniu): worktree widzi override (model/`agents.git`).
7. Workspace: plik lokalny w roocie, zmiana modelu → `git status` czysty w każdym projekcie.

## Acceptance criteria
- [ ] Scenariusze 1–7 przeszły (potwierdzenie usera), wynik zapisany w `manual-test.md` z datą.

## Verification
Potwierdzenie usera per scenariusz.

## Files
- `docs/archive/local-config-override/manual-test.md`

## Depends on
02 (`done`)
