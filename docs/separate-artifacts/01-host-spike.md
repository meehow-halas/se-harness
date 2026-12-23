# 01. Test hostów

## Goal

Wiadomo, jak Claude Code, Cursor, OpenCode, OMP i Codex zachowują się w roocie, który jest repo git i ignoruje repo projektu.

## Scope

In: próbny root poza tym repo; plik `spike.md` w katalogu planu.
Out: zmiany w katalogach produktu; sprawdzenia wymagające ręcznej pracy użytkownika (wpis „nie uruchomiono”).

## Decisions

Q2 z `README.md`.

## Detailed plan

Zbuduj atrapę: root jako repo git, w nim `/app/` w `.gitignore`, a `app/` jako osobne repo z worktree w `app/.git/seh-worktrees/x`. Dla każdego hosta sprawdź:

1. Szukanie treści i plików widzi `app/` bez `.ignore` oraz z `.ignore` (`!/app/`).
2. Szukanie i edycja działają w worktree pod `app/.git/`.
3. Reguły z globem `app/**` ładują się przy pracy na plikach `app/`.
4. Reguła wskazująca `projects/app/AGENTS.md` jest odczytana; `app/AGENTS.md` lub `app/CLAUDE.md` nadal ładuje się tak jak w dzisiejszym workspace.
5. Hook `run-gate` uruchamia się w roocie.
6. `git -C app …` działa z regułami uprawnień jak dziś.

Host niedostępny na maszynie: wpis „nie uruchomiono” ze źródłem w dokumentacji. Nie instaluj hostów bez zgody.

## Acceptance criteria

- [ ] `spike.md` ma tabelę host × sześć sprawdzeń: wynik, wersja hosta, dowód (komenda i wynik).
- [ ] Każda komórka bez uruchomienia jest oznaczona jako niesprawdzona.
- [ ] `spike.md` kończy się listą ustaleń dla etapów 02 i 05, w tym czy `.ignore` wystarcza.
- [ ] `git status` tego repo pokazuje tylko pliki planu.

## Verification

`git status --short`; niezależne sprawdzenie dowodów w `spike.md`.

## Files

`docs/separate-artifacts/spike.md`. Wzór: `docs/archive/workspace/spike.md`.

## Depends on

Nic.
