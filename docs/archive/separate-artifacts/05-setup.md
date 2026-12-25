# 05. Setup

## Goal

`/<prefix>setit-se` w repo seh tworzy i utrzymuje układ z `README.md`, nie zapisując niczego w repo projektów.

## Scope

In: `skills/setit-se`, szablony w `references/`, `src/cli.js` tylko gdy test pokaże potrzebę.
Out: przenoszenie plików z istniejących projektów; klonowanie repo.

## Decisions

Q2, Q3, Q4, Q6 z `README.md`; wyniki `spike.md`.

## Detailed plan

1. **Wykrywanie**: root bez configu i rejestru, z repo git w podkatalogach. Root jest repo git: zaproponuj osobne repo plików seh. Root nie jest repo: zapytaj raz o wariant (pliki w projektach, jak dziś, albo osobne repo; drugi wymaga `git init`, za zgodą).
2. **Pytania**: lista projektów, potem raz `commit` i `push` repo seh. Bez `origin` powiedz, że push ruszy po jego dodaniu.
3. **Rejestr** z `artifacts`, sprawdzony przez `workspace.cjs`.
4. **`.gitignore` i `.ignore`** w roocie: po linii na projekt, bez zmiany innych linii. Projekt już śledzony przez repo seh (także jako gitlink): stop i wyjaśnienie, bez `git rm`.
5. **Pliki projektu** w katalogu artefaktów: config, dane logowania (ignorowane), PRD, `AGENTS.md`. Istniejące instrukcje projektu są czytane, a nie kopiowane ani zmieniane.
6. **Reguły wskazujące** dla każdego projektu i hosta: czytaj `<artefakty>/AGENTS.md` oraz `<projekt>/AGENTS.md` lub `CLAUDE.md`, gdy istnieje.
7. **Pozostałości seh w projekcie** (`harness.config.json`, `docs/features/`…): wypisz je i powiedz, dokąd przenieść; nic nie usuwaj. `.seh/` w projekcie wyklucza go jak dziś.
8. **Kolejne uruchomienie**: zmiana `commit` / `push`; dodanie i usunięcie projektu z liniami ignore; brakujący katalog projektu po świeżym klonie: nazwij go i poproś o sklonowanie.
9. `lessons-render` i rule packs: globy na katalog projektu, źródło lessons z katalogu artefaktów.

## Acceptance criteria

- [ ] Skill opisuje każdy krok z planu, a ścieżka bez `artifacts` i ścieżka pojedynczego projektu nie zmieniają zachowania.
- [ ] Żaden krok nie zapisuje w repo projektu, także `.gitignore` i `CLAUDE.md`.
- [ ] Szablony `AGENTS.workspace.md` i `AGENTS.project.md` nie twierdzą w nowym trybie, że root nie jest repo i że pliki są w projekcie.
- [ ] Rejestr z szablonu przechodzi `workspace.cjs projects`.
- [ ] `seh install` i `seh uninstall` w roocie będącym repo nie ruszają `projects/` ani repo projektów (test).
- [ ] `npm test` przechodzi.

## Verification

1. `node --test src/cli.test.js`
2. `npm test`
3. `grep -n "not a git repo" skills references`: każde trafienie uwzględnia nowy tryb.

## Files

`skills/setit-se/SKILL.md`, `references/{seh.workspace.json,AGENTS.workspace.md,AGENTS.project.md,project-pointer.md,harness.config.md}`, `src/cli.test.js`, `CHANGELOG.md`.

## Depends on

04 `done`.
