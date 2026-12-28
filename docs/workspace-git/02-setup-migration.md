# 02. Setup i migracja

## Goal

`/{{prefix}}setit` ustawia git rootu tak jak git projektu i przenosi stare `artifacts.commit` / `artifacts.push` do configu, a pozostałe skille znają nowe miejsce.

## Scope

**In:** `skills/setit/SKILL.md`, `skills/moveit/SKILL.md`, `skills/shipit/SKILL.md`, inne skille i agenci, którzy wspominają `commit-artifacts` lub `artifacts.commit`, `references/seh.workspace.json`, `docs/guide/`, setup w `docs/prd.md`, `CHANGELOG.md`.

**Out:** zachowanie skryptów (etap 01), projekt bez repo (etap 03), `README.md`.

Decisions: Q1, Q2, Q3, Q6, Q7.

## Detailed plan

1. **Pierwszy setup.** Układ i git to osobne pytania. Po wyborze osobnego repo seh:
   - root nie jest repo: jedno pytanie, czy zrobić `git init`. Nie: `baseBranch: ""`, pliki tylko lokalne, bez pytań o `commit` i `push`;
   - root jest repo albo właśnie nim został: gałąź bazowa (sugestia: gałąź wybrana w roocie), potem jedno pytanie o `commit` i `push`, domyślnie włączone;
   - ekran startowy przy przenoszeniu projektów pokazuje te same wartości.
   Rejestr dostaje samo `artifacts.dir`. `git init` nadal tylko po wyraźnej zgodzie.
2. **Migracja** przy późniejszym uruchomieniu, gdy rejestr ma `artifacts.commit` lub `push` albo wspólny plik nie ma `agents.artifactsGit`:
   - `commit` i `push` bez zmian; brak wartości w rejestrze znaczy jak dotąd `commit: true`, `push` równe `commit`;
   - `baseBranch`: gałąź wybrana w roocie, potwierdzona przez użytkownika; detached HEAD: zapytać; brak repo: `""`;
   - pokazać diff obu plików, zapisać po jednej zgodzie, najpierw config, potem usunąć klucze z rejestru; przerwana migracja kończy się przy następnym uruchomieniu bez utraty wartości.
3. **Każde uruchomienie** zgłasza brak repo przy włączonym `commit` i proponuje `git init` albo wyłączenie gita. Reszta setupu idzie dalej.
4. **Zmiana wartości:** `baseBranch` tylko dla zespołu; `commit` i `push` z pytaniem „wszyscy” albo „tylko ja” (plik lokalny w roocie).
5. **`moveit`:** rady o commicie w repo seh tylko wtedy, gdy root jest repo; bez repo informacja, że kopie są jedyne i bez historii.
6. **`shipit` i inne:** raport nazywa wyłączony commit lub push rootu według `agents.artifactsGit` i podaje komendę po `BLOCKED:`.
7. **Przewodnik:** tabela wariantów i opis konfiguracji gita rootu.

## Acceptance criteria

- [ ] `setit` opisuje pierwszy setup w trzech stanach: root jest repo, zgoda na `git init`, odmowa; każdy daje jednoznaczny zapis w obu plikach.
- [ ] Opis migracji obejmuje: oba klucze, tylko `commit: false`, brak kluczy, detached HEAD, brak repo i przerwanie po zapisie configu.
- [ ] Próba na tymczasowym workspace: stary rejestr z `commit: true, push: false`, migracja według kroków skilla, potem `commit-artifacts` commituje i nie pushuje.
- [ ] Ta sama próba bez repo w roocie: po migracji `commit-artifacts` daje `UNCHANGED`, `git: disabled`.
- [ ] `grep -rn "artifacts\.commit\|artifacts\.push" skills agents references docs/guide docs/prd.md` pokazuje tylko opis starego formatu i migracji.
- [ ] `git init` nigdzie nie jest wykonywane bez zgody.
- [ ] `CHANGELOG.md` opisuje migrację w tym samym wpisie wersji co etap 01.

## Verification

`node --test src/cli.test.js` oraz dwie próby z kryteriów w katalogu tymczasowym, z wypisanym wynikiem skryptów. Zachowanie skilla w sesji sprawdza niezależna lektura każdego stanu z kryteriów.

## Files

`skills/setit/SKILL.md`, `skills/moveit/SKILL.md`, `skills/shipit/SKILL.md`, `references/seh.workspace.json`, `docs/guide/setup.md`, `docs/prd.md`, `CHANGELOG.md`.

## Depends on

Etap 01 (`done`).
