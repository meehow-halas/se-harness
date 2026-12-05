# 02 Język bez żargonu w skillach ról nie-dev

## Goal
PO/analityk i designer czytają komunikaty i oferty `scopeit`, `planit`, `grillit`, `designit` bez znajomości żargonu programistycznego.

## Scope
In:
- PRD: reguła języka dla skilli ról nie-dev (jedno miejsce, np. w **Skills**): komunikaty i oferty bez żargonu (worktree, branch, PR, merge, frontmatter, fan-out…); konieczny termin techniczny z wyjaśnieniem w tym samym zdaniu; kontrakt `OK` / `UNCHANGED` / `BLOCKED:` i ścieżki plików bez zmian.
- Tekst skierowany do usera w `skills/scopeit`, `skills/planit`, `skills/grillit`, `skills/designit` (komunikaty, pytania, oferty następnego kroku) + odwołanie do reguły.
- `skills/testit` zgodny z regułą (powinien już być z etapu 01).
- `CHANGELOG.md`: Changed, w tym samym wpisie wersji co etap 01.

Out:
- Instrukcje dla agentów i wewnętrzne kroki skilli (to, czego user nie widzi).
- Treść `BLOCKED:` drukowana przez `.seh/scripts/` (kontrakt).
- Skille dev: `doit`, `checkit`, `runit`, `shipit`, `setit-se`, `learnthelesson`.
- Nowy klucz configu; `README.md`.

## Decisions
- Q3, Q7 (README).

## Acceptance criteria
- [x] PRD zawiera regułę języka z listą skilli, do których się stosuje, i wyjątkiem dla kontraktu `OK` / `UNCHANGED` / `BLOCKED:`.
- [x] W tekście do usera w 4 skillach nie ma terminów z listy reguły bez wyjaśnienia (agent sprawdzający: lista trafień `path:line` z oceną).
- [x] Zachowanie skilli bez zmian: te same kroki, guardy, `BLOCKED:` i oferty (diff zmienia tylko sformułowania).
- [x] `npm test` zielony.
- [x] `CHANGELOG.md` ma linię Changed w wpisie wersji z etapu 01 (bez nowego bumpa).

## Verification
- `npm test`.
- Agent sprawdzający: przegląd diffu 4 skilli wg reguły z PRD.

## Files
`docs/prd.md`, `skills/scopeit/SKILL.md`, `skills/planit/SKILL.md`, `skills/grillit/SKILL.md`, `skills/designit/SKILL.md`, `CHANGELOG.md`.

## Depends on
01 (`done`).
