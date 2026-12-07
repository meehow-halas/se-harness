# 02 Guard, `setit-se`, teksty

## Goal
Po pullu nowej wersji `.seh/` lokalne agenty nie zostają ze starych szablonów. Teksty dla użytkownika nie mówią już, że `.seh/` jest ignorowane, ani że świeży klon wymaga `seh install`.

## Scope
In:
- Znacznik `.seh/local/agents-version` (Q5): `setit-se` zapisuje go po każdej generacji agentów (pierwszy run, zmiana wersji, zmiana modelu roli).
- `references/orchestration.md`, guard (kroki 1–4 w sekcji przed R8, ok. `:35-55`): nowy krok po kroku 3: znacznik ≠ `.seh/VERSION` lub brak → `BLOCKED: live agents are out of date — run /{{prefix}}setit-se`. Kroki 1–4 bez zmiany semantyki. Komunikat kroku 1 zostaje dla repo, w którym seh nigdy nie było.
- `skills/setit-se/SKILL.md`, ścieżka later-run (sekcja „Later run”, ok. `:46`): gdy `.seh/VERSION` = `seh.generatedFrom`, ale znacznik nieaktualny → regeneruje tylko pliki agentów, nie dotyka plików commitowanych, nie pyta o nic; komunikat jednym zdaniem. Wyjątek od „no silent repeat” w tej sekcji opisać wprost.
- Upgrade (Q3): przy regeneracji po zmianie wersji `setit-se` mówi, że diff `.seh/` i wygenerowanych plików idzie jednym PR.
- Teksty: `references/AGENTS.md:13` (bootstrap: `.seh/` w `.gitignore` → `.seh/` commitowane, `.seh/local/` ignorowane), `docs/guide/setup.md` (sekcja o `.seh/` i ignorowaniu; znaleźć grepem, nie po numerze linii). Świeży klon = `/<prefix>setit-se`, bez `seh install`, gdy `.seh/` jest w repo.
- `CHANGELOG.md`: dopisać do wpisu `3.0.0` z etapu 01.

Out:
- `src/`, `.gitignore` (etap 01).
- Scenariusze testów manualnych: są w `03-manual-test.md` (etap 03), nie w tym etapie.
- Workspace (Q7).
- `skills/setit-se/SKILL.md` linia o live agent files w `.gitignore` (`:144`) zostaje: dotyczy plików per użytkownik (Q2), nie ignorowania `.seh/`.

## Decisions
Q3, Q5, Q9.

## Acceptance criteria
- [ ] Guard: znacznik zgodny → brak stopu; znacznik starszy lub brak → nowy `BLOCKED:`; kolejność kroków w `orchestration.md` jawna (numery kroków bez luk).
- [ ] Scenariusz „kolega podbił wersję” (ścieżka later-run z przeterminowanym znacznikiem) opisany w `skills/setit-se/SKILL.md`; wykonanie → etap 03, scenariusz 3 (agent nie uruchamia hosta).
- [ ] Scenariusz „świeży klon” opisany w `skills/setit-se/SKILL.md` (later run, bez `seh install`); wykonanie → etap 03, scenariusz 2.
- [ ] `grep -rn -i "gitignore" references skills docs/guide` nie zawiera zdania, że `.seh/` (lub jego podkatalog poza `.seh/local/`) jest ignorowane.
- [ ] Ręczny przegląd trafień `grep -rn "\.seh/" references skills docs/guide | grep -i ignor`: żadna linia nie mówi, że `.seh/` (poza `.seh/local/`) jest ignorowane. Słowo „ignore” w znaczeniu `packsIgnored`, `ignoredSkills`, „ignores this model choice” daje fałszywe trafienia (przegląd: 9 trafień, 0 z tym twierdzeniem).
- [ ] `CHANGELOG.md`: wpis `3.0.0` zawiera linię z etapu 02 (Changed/Fixed).
- [ ] `npm test` zielony.

## Verification
Greps z kryteriów powyżej (z outputem), potem `npm test`. Scenariusze „kolega” i „świeży klon” sprawdza etap 03.

## Files
`references/orchestration.md`, `skills/setit-se/SKILL.md`, `references/AGENTS.md`, `docs/guide/setup.md`, `CHANGELOG.md`

## Depends on
01 (`done`).
