# Brief: 02 Język bez żargonu w skillach ról nie-dev

Executor: agent. Repo: se-harness (npm `se-harness`, binary `seh`). Przeczytaj `AGENTS.md`/`CLAUDE.md` w roocie: PRD (`docs/prd.md`) jest normą, reguły testów, wersjonowania i CHANGELOG obowiązują.

## Kontekst
- Plan: `docs/multi-role-team-support/README.md` (decyzje Q1–Q8).
- Skille źródłowe: `skills/<name>/SKILL.md` bez prefiksu; `seh install` kopiuje do `.seh/`, `setit-se` generuje live skille z prefiksem.
- Zmieniasz tylko tekst skierowany do usera; logika, kroki i `BLOCKED:` bez zmian.
- `CHANGELOG.md`: dopisz do wpisu wersji z etapu 01, bez nowego bumpa.

## Nie zmieniaj
- `README.md`, agentów (`agents/`), packów, skryptów w `scripts/` (chyba że spec mówi inaczej).
- Nie usuwaj ani nie osłabiaj testów.

## Ograniczenia
- Bez commitów, pushy, PR. Bez `.env`. Bez nowych zależności i akcji zewnętrznych.
- Bump wersji (minor) tylko po zgodzie usera; bez zgody przygotuj zmianę i zostaw kryterium otwarte.
- Testy: najwęższy najpierw, potem `npm test`; raportuj faktyczny wynik.

## Definition of done
Wszystkie kryteria akceptacji ze specu spełnione i sprawdzalne (`path:line`, wynik testów).

---

## Spec (kopia)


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
- [ ] PRD zawiera regułę języka z listą skilli, do których się stosuje, i wyjątkiem dla kontraktu `OK` / `UNCHANGED` / `BLOCKED:`.
- [ ] W tekście do usera w 4 skillach nie ma terminów z listy reguły bez wyjaśnienia (agent sprawdzający: lista trafień `path:line` z oceną).
- [ ] Zachowanie skilli bez zmian: te same kroki, guardy, `BLOCKED:` i oferty (diff zmienia tylko sformułowania).
- [ ] `npm test` zielony.
- [ ] `CHANGELOG.md` ma linię Changed w wpisie wersji z etapu 01 (bez nowego bumpa).

## Verification
- `npm test`.
- Agent sprawdzający: przegląd diffu 4 skilli wg reguły z PRD.

## Files
`docs/prd.md`, `skills/scopeit/SKILL.md`, `skills/planit/SKILL.md`, `skills/grillit/SKILL.md`, `skills/designit/SKILL.md`, `CHANGELOG.md`.

## Depends on
01 (`done`).
