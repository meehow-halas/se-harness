# 07. Dokumentacja i wydanie

## Goal

Tryb jest opisany w przewodniku, a wersja i changelog są gotowe do wydania.

## Scope

In: `docs/guide/`, `docs/README.md`, `CHANGELOG.md`.
Out: testy manualne (Q9); `README.md` w katalogu głównym (osobna prośba użytkownika); tag i merge do `main` (robi użytkownik).

## Decisions

Wszystkie z `README.md`.

## Detailed plan

1. Przewodnik: `setup.md` (nowy układ, kiedy który wariant, świeży klon, przeniesienie plików ręcznie), `workflow.md`, `worktrees.md`, `trackers.md` (`depends`).
2. Sprawdź, że wpis w `CHANGELOG.md` z etapu 03 obejmuje całość etapów 03–06 i że jego wersja nie jest otagowana.
3. Przewodnik mówi wprost, że pełny przebieg na hostach nie był testowany przed wydaniem.

## Acceptance criteria

- [x] Przewodnik opisuje oba warianty workspace zgodnie z PRD, z ograniczeniami z „Out of scope”.
- [x] `CHANGELOG.md` i `package.json` mają tę samą, nieotagowaną wersję; jest jeden wpis na całą zmianę.
- [x] Przewodnik nie przedstawia niesprawdzonego zachowania jako sprawdzonego.
- [x] `npm test` przechodzi.

## Verification

`npm test`; przegląd przewodnika względem PRD.

## Files

`docs/guide/{setup,workflow,worktrees,trackers}.md`, `docs/README.md`, `CHANGELOG.md`.

## Depends on

06 `done`.
