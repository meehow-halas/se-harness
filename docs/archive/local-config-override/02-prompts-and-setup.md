# 02 Prompty, `setit-se` i generacja z scalonego configu

## Goal
Agenci, skille i referencje czytają config przez `.seh/scripts/config`. `/<prefix>setit-se` pyta per klucz lokalny, czy zapisać projektowo czy lokalnie, i generuje pliki agentów z scalonego configu. Workspace używa pliku lokalnego w roocie.

## Scope
In:
- Każde „Read `harness.config.json`” w `agents/`, `skills/`, `references/`, `brainstorm/` → odczyt przez `.seh/scripts/config` (scalony JSON) lub `config get <klucz>`; w workspace z `--project <name>`. Zapis kluczy zespołowych (mapowania trackera, `agents.roles.<role>.rules`, `product` itd.) dalej do `harness.config.json`.
- Guard (`.seh/VERSION` vs `seh.generatedFrom`, brak `harness.config.json`) bez zmiany semantyki (`seh.*` jest zespołowe); `BLOCKED:` z `config` przekazywany dalej.
- `skills/setit-se/SKILL.md`:
  - First run (brak `harness.config.json`): bez zmian, nie tworzy ani nie zmienia pliku lokalnego.
  - Later run (w tym klon z gotowym configiem): przy zmianie klucza z whitelisty jedno pytanie: projektowo (zespół) czy lokalnie (Recommended: lokalnie dla modeli i `agents.git`). Plik lokalny powstaje dopiero po pierwszym wyborze „lokalnie”. Zapis lokalny = tylko zmieniony klucz (częściowy config).
  - Generacja agentów (`model:`, Codex `--model`, OMP `--model`) z wartości scalonych; zmiana lokalnego modelu przepisuje tylko frontmatter tego pliku (jak dziś).
  - Workspace: wybór „lokalnie” zapisuje do roota; modele z pliku lokalnego roota obowiązują wszystkie projekty; spójność modeli między projektami liczona po scaleniu.
- `references/session-fanout.md` (model roli), `references/orchestration.md`, `references/AGENTS.md`, `references/AGENTS.workspace.md`, `references/AGENTS.project.md`, `skills/learnthelesson`, `skills/scopeit`, `skills/grillit`, `skills/planit|doit|checkit|runit|shipit`, `agents/*.md`, `brainstorm/app-context.md`.
- `docs/guide/`: tylko jeśli opisuje odczyt configu i zmiana jest konieczna dla zgodności z PRD (README.md nie ruszać).
- `docs/archive/local-config-override/manual-test.md`: scenariusze etapu 03.
- Wersja i `CHANGELOG.md` (dopisać do wpisu z etapu 01).

Out:
- `scripts/` i `src/` (etap 01), poza poprawkami błędów wykrytych tutaj.
- Ignorowanie skilli/packów/lekcji/hooków (Q2), migracja (Q4).

## Decisions
Q2, Q3, Q4, Q5, Q7 (README).

## Acceptance criteria
- [ ] `grep -rn "harness.config.json" agents skills references brainstorm` zwraca tylko miejsca: zapis kluczy zespołowych, guard istnienia pliku, opis plików; żadne miejsce nie każe czytać wartości wprost z pliku.
- [ ] `setit-se` later run: per klucz z whitelisty pytanie projekt/lokalnie; first run nie tworzy `harness.config.local.json`.
- [ ] `setit-se` generuje `model:` z wartości scalonej (opis w SKILL.md wskazuje `config get agents.roles.<role>.model.<host id>`).
- [ ] Workspace: `setit-se` zapisuje lokalne wartości do roota, nie do projektów.
- [ ] `references/session-fanout.md` bierze model roli z `config`.
- [ ] `manual-test.md` zawiera scenariusze z etapu 03.
- [ ] `npm test` zielony (testy treści skilli/agentów, jeśli są, zaktualizowane, nie osłabione).
- [ ] `CHANGELOG.md` opisuje zmiany promptów i `setit-se`.

## Verification
- `grep` z kryterium 1; `npm test`.
- Agent weryfikujący czyta `skills/setit-se/SKILL.md` i sprawdza zgodność z PRD z etapu 01.

## Files
- `agents/*.md`, `skills/*/SKILL.md`, `references/*.md`, `brainstorm/app-context.md`
- `docs/archive/local-config-override/manual-test.md` (nowy)
- `CHANGELOG.md`

## Depends on
01 (`done`)
