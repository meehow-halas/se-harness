# 01 setit-harness-select

Goal: `setit-se` najpierw pyta multiselect o harnessy (klucz `agents.harnesses`), a pytania o modele zadaje tylko dla zaznaczonych. Niezaznaczone dostają `modelSuggest` bez pytania. Zmiana wyboru tylko na prośbę usera.

Scope in:
- `skills/setit-se/SKILL.md`: nowy krok wyboru harnessów przed „Role model maps” (first run) i w later run na prośbę; reguła „Per-host confirm” tylko dla zaznaczonych; prefill `modelSuggest` dla niezaznaczonych; sekcja „Do not” bez zakazu pytania o harnessy w tym jednym miejscu.
- `references/harness.config.json`: klucz `agents.harnesses` (domyślnie `[]`, a setit-se wypełnia).
- `references/hosts.json`: bez zmian w modelSuggest (sprawdzić, że każdy wiersz ma wszystkie role; brak = pytanie bez sugestii dla zaznaczonego).
- `docs/prd.md`: decyzja 19 (wyjątek dla pytań o modele), sekcja „`/<prefix>setit-se` (detail)” i „What `/<prefix>setit-se` does”.
- `CHANGELOG.md`: wpis `[2.11.0]` (Added: `agents.harnesses`; Changed: setit-se flow) — po zgodzie na poziom.
- `package.json` `version`: `2.11.0` — po zgodzie.
- `agents/`: bez zmian, chyba że przegląd wykaże odwołanie do „pytaj o wszystkie modele”.

Scope out:
- Install (`src/cli.js`), uninstall, generacja plików dla wierszy: bez zmian.
- Usuwanie plików odznaczonych harnessów.
- README.md (CLAUDE.md: nie synchronizować bez prośby).
- Tag i merge (poza zakresem; tylko po prośbie).

Decisions: Q1–Q5 (see `README.md`).

Detailed plan:
1. Dodać w SKILL.md krok „Harnesses” (multiselect, lista z `hosts.json`, domyślnie wg Q3).
2. Zapisać `agents.harnesses` w configu; dla odznaczonych wypełnić `agents.roles.<role>.model[<id>]` z `modelSuggest`.
3. Pytania per-host confirm tylko dla zaznaczonych.
4. Later run: krok tylko gdy user prosi o zmianę harnessów; nowo zaznaczony bez mapy → per-host confirm.
5. PRD i CHANGELOG, wersja po zgodzie.

Acceptance criteria:
- [ ] Pierwszy setit-se pyta o harnessy przed jakimkolwiek pytaniem o modele; nie pyta o modele dla odznaczonych.
- [ ] Po pierwszym setit-se `agents.harnesses` w `harness.config.json` = dokładnie zaznaczone `id`.
- [ ] Każdy wiersz `hosts.json` ma kompletną mapę `agents.roles.<role>.model[<id>]` (także odznaczony, z `modelSuggest`).
- [ ] Odznaczony harness nie daje pytania o model ani o `skip/yes` w tej sesji.
- [ ] Domyślne zaznaczenie = wiersze z istniejącym `skillsDir`/`agentsDir`/`hooksFile` + `claude-code`.
- [ ] Kolejne setit-se bez prośby o zmianę nie pyta o harnessy i nie zmienia `agents.harnesses`.
- [ ] Prośba o zmianę: zmiana zapisana; nowo dodany bez mapy dostaje per-host confirm; odznaczony nie traci mapy i plików.
- [ ] PRD 19 i sekcja setit-se opisują wyjątek; brak sprzecznych zdań („nie pytaj o harnessy”) w SKILL.md i PRD.
- [ ] `CHANGELOG.md` ma wpis `[2.11.0]` (lub zatwierdzony poziom) i `package.json` ma tę samą wersję; bez tagu.
- [ ] `npm test` zielony (wynik podany dosłownie).

Verification:
- `npm test` z wynikiem.
- Agent-review (general-purpose) każdego kryterium z `path:line`.
- Ręczny scenariusz: nowe repo z `.claude/` i `.cursor/`: zaznaczenie tylko Claude Code → pytania o modele tylko dla Claude Code; config ma `agents.harnesses: ["claude-code"]` i mapy dla wszystkich wierszy.

Files / materials:
- `skills/setit-se/SKILL.md`, `references/harness.config.json`, `references/hosts.json`, `docs/prd.md`, `CHANGELOG.md`, `package.json`.

Depends on: none.
