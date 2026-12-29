# Git w roocie workspace'u i w projekcie

Goal: Układ katalogów i użycie gita to osobne decyzje. Git w repo seh (root) ma model konfiguracji podobny do gita w projekcie, a repo jest wymagane tylko tam, gdzie git jest włączony.
Planning: complete
Source: prompt agenta se-harness-desktop, wklejony w rozmowie 2026-12-28

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Git w roocie: format i skrypty](01-root-git.md) | agent | done | testy `commit-artifacts`, `artifacts`, `config`, `workspace`, `move-artifacts`, `lib` |
| 02 | [Setup i migracja](02-setup-migration.md) | agent | done | `src/cli.test.js`, dwie próby migracji w katalogu tymczasowym |
| 03 | [Projekt bez repo](03-project-without-repo.md) | agent | done | nowe testy projektu bez repo, potem testy workspace i zadań; 550/550 pass, po ostatniej poprawce `setit` `artifacts` i `src` 146/146; pełne `npm test` nieuruchomione |

## Decisions

- Q1: git w roocie ma model konfiguracji jak w projekcie, ale tylko z operacjami `commit` i `push`; bez `worktree`, gałęzi zadań i PR (wszystkie sesje dzielą jeden checkout plików seh i od razu widzą statusy; na osobnych gałęziach status byłby widoczny dopiero po merge'u).
- Q2: rejestr (`seh.workspace.json`) trzyma tylko układ (`artifacts.dir`, `projects`); konfiguracja gita rootu idzie do wspólnego `harness.config.json`, z osobistym nadpisaniem `commit` / `push` w `harness.config.local.json`. Robocza nazwa klucza: `agents.artifactsGit` (`baseBranch`, `commit`, `push`), bo `agents.git` jest tam domyślnym ustawieniem projektów. `/<prefix>setit` przenosi stare `artifacts.commit` / `artifacts.push` (układ i git to osobne decyzje; klucza `artifacts` nie ma w wydaniu v3.6.0, więc migracja dotyczy tylko workspace'ów z `dev` i desktopu).
- Q3: wyłącznik jak w projekcie. Puste `baseBranch` rootu: git wyłączony, repo niewymagane. `baseBranch` ustawione i `commit: false`: seh nie commituje, repo niewymagane. `baseBranch` ustawione i `commit: true`: repo wymagane. Brak klucza: `commit-artifacts` daje `BLOCKED:` i odsyła do `/<prefix>setit`. Brak repo przy włączonym `commit` zatrzymuje tylko zapis do gita: `BLOCKED:` daje `commit-artifacts`, `/<prefix>setit` zgłasza to przy każdym uruchomieniu, reszta skryptów działa (tak jest w pojedynczym projekcie; rejestr nie musi znać configu, który sam czyta rejestr).
- Q4: projekt w workspace może nie mieć repo; osobny, ostatni etap. Wyłącznikiem jest samo `agents.baseBranch` projektu (`agents.git` nie wpływa na wymóg repo, bo można je ustawić lokalnie). Projekt z repo rozpoznawany po gicie, bez repo po ścieżce z rejestru. Brak repo przy ustawionym `baseBranch` zatrzymuje tylko skrypty gita tego projektu. Podkatalog cudzego repo nadal jest błędem rejestru, z wyjątkiem repo rootu. Każda operacja git najpierw sprawdza, że katalog projektu jest szczytem własnego repo: inaczej przy roocie-repo zadziałałaby na repo seh. (W pojedynczym projekcie brak gita jest już normalny.)
- Q6: gdy w roocie jest wybrana inna gałąź niż `baseBranch`, `commit-artifacts` daje `BLOCKED:` z nazwami obu gałęzi i nic nie commituje; pliki zostają, raport podaje komendę do powtórzenia. seh nie przełącza gałęzi (checkout dzielą wszystkie sesje). (zapisy zespołu trafiają w jedno miejsce; przy chronionym `main` `baseBranch` może wskazywać inną gałąź)
- Q7: `commit-artifacts` dodaje `agents.commitTrailer` z configu projektu, którego dotyczy zapis (brak lub pusty: bez linii), i przyjmuje `--user-request "<słowa>"`: jednorazowy commit przy wyłączonym `commit`, config bez zmian. Push idzie wtedy według ustawienia `push`; przy wyłączonym tylko z dodatkową flagą `--push`, gdy użytkownik poprosił też o push. Prośba nie omija pustego `baseBranch`, braku repo ani złej gałęzi. (te same zasady co w projekcie)
- Q5: trzy etapy: root (format i skrypty), setup z migracją, projekt bez repo. Etapów 01 i 02 nie wydawać osobno. Zmiany z 2026-12-28 (pierwszy commit brancha `workspace-git`) są punktem wyjścia etapu 01.

## Assumptions

- Stare `artifacts.commit` / `artifacts.push` skrypty akceptują i ignorują do czasu migracji, zamiast blokować cały workspace.
- `push: true` przy `commit: false` to wyłączony push, nie błąd, jak w łańcuchu `agents.git`.
- Brak `commit` lub `push` przy ustawionym `baseBranch` znaczy `true`, jak w `agents.git`.
- Zmiany trafiają do nieotagowanej wersji 5.1.0 (ostatni tag na `origin`: v3.6.0). Do potwierdzenia przez użytkownika w etapie 01.
