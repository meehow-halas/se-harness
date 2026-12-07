# 02 Guard, `setit-se`, teksty

## Goal
Po pullu nowej wersji `.seh/` lokalne agenty nie zostają ze starych szablonów. Teksty dla użytkownika nie mówią już, że `.seh/` jest ignorowane ani że klon wymaga `seh install`.

## Scope
In:
- Znacznik `.seh/local/agents-version` (D5, O2): `setit-se` zapisuje go po każdej generacji agentów (pierwszy run, zmiana wersji, zmiana modelu roli). W workspace w roocie.
- `references/orchestration.md` guard: nowy krok po kroku 3 (`:49`): znacznik ≠ `.seh/VERSION` lub brak → `BLOCKED: live agents are out of date — run /{{prefix}}setit-se`. Kroki 1–4 bez zmian semantyki; komunikat kroku 1 nadal poprawny dla repo, gdzie seh nigdy nie było.
- `skills/setit-se/SKILL.md`: later run z `.seh/VERSION` = `seh.generatedFrom`, ale nieaktualnym znacznikiem → regeneruje tylko pliki agentów, nie dotyka plików commitowanych, nie pyta o nic; komunikat jednym zdaniem. Usunąć sformułowania o ignorowanym `.seh/` (`:144` i okolice).
- Upgrade (D3): przy regeneracji po zmianie wersji `setit-se` mówi, że diff `.seh/` i wygenerowanych plików idzie jednym PR.
- `references/AGENTS.md:13`, `docs/guide/setup.md:109-111`: świeży klon = `/<prefix>setit-se`; `.seh/` commitowane.
- `docs/committed-seh/manual-test.md`: scenariusze etapu 03.
- `CHANGELOG.md`: dopisać do wpisu z etapu 01.

Out:
- `src/`, ścieżki `.gitignore` (etap 01). Workspace (D7).

## Acceptance criteria
- [ ] Guard: znacznik zgodny → brak stopu; znacznik starszy lub brak → nowy `BLOCKED:`; kolejność kroków w `orchestration.md` jawna.
- [ ] `setit-se` w scenariuszu „kolega podbił wersję”: zmienia tylko ignorowane pliki agentów i znacznik; `git status` czysty.
- [ ] `setit-se` na świeżym klonie z commitowanym `.seh/`: generuje agentów, nie żąda `seh install`, `git status` czysty.
- [ ] `grep -rn -i "\.seh/" references skills agents docs/guide` nie zawiera twierdzenia, że `.seh/` jest ignorowane lub per developer.
- [ ] `npm test` zielony.

## Verification
grep jak wyżej, `npm test`.

## Files
`references/orchestration.md`, `skills/setit-se/SKILL.md`, `references/AGENTS.md`, `docs/guide/setup.md`, `docs/committed-seh/manual-test.md`, `CHANGELOG.md`

## Depends on
01.
