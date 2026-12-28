# Brief 02: Setup i migracja

Jesteś wykonawcą jednego etapu w repo `se-harness` (narzędzie `seh`: skille, agenci i skrypty POSIX/Node dla asystentów kodowania). Pracuj w katalogu głównym repo. Ten plik zawiera wszystko, czego potrzebujesz; pełna specyfikacja jest niżej.

## Kontekst

- Najpierw przeczytaj `CLAUDE.md` / `AGENTS.md` w repo: zasady testów, wersji i changeloga obowiązują. Norma zachowania to `docs/prd.md`.
- **Workspace:** jeden root z `.seh/` i `seh.workspace.json`, w nim projekty. Z kluczem `artifacts` pliki seh wszystkich projektów są w roocie (**repo seh**), w `<artifacts.dir>/<projekt>/`, a repozytoria projektów trzymają tylko kod.
- Zasada całego planu: układ katalogów i użycie gita to osobne decyzje.

Decyzje (skrót):

- Q1: git w roocie ma model konfiguracji jak w projekcie, ale tylko z operacjami `commit` i `push`; bez `worktree`, gałęzi zadań i PR (wszystkie sesje dzielą jeden checkout plików seh i od razu widzą statusy; na osobnych gałęziach status byłby widoczny dopiero po merge'u).
- Q2: rejestr (`seh.workspace.json`) trzyma tylko układ (`artifacts.dir`, `projects`); konfiguracja gita rootu idzie do wspólnego `harness.config.json`, z osobistym nadpisaniem `commit` / `push` w `harness.config.local.json`. Robocza nazwa klucza: `agents.artifactsGit` (`baseBranch`, `commit`, `push`), bo `agents.git` jest tam domyślnym ustawieniem projektów. `/<prefix>setit` przenosi stare `artifacts.commit` / `artifacts.push` (układ i git to osobne decyzje; klucza `artifacts` nie ma w wydaniu v3.6.0, więc migracja dotyczy tylko workspace'ów z `dev` i desktopu).
- Q3: wyłącznik jak w projekcie. Puste `baseBranch` rootu: git wyłączony, repo niewymagane. `baseBranch` ustawione i `commit: false`: seh nie commituje, repo niewymagane. `baseBranch` ustawione i `commit: true`: repo wymagane. Brak klucza: `commit-artifacts` daje `BLOCKED:` i odsyła do `/<prefix>setit`. Brak repo przy włączonym `commit` zatrzymuje tylko zapis do gita: `BLOCKED:` daje `commit-artifacts`, `/<prefix>setit` zgłasza to przy każdym uruchomieniu, reszta skryptów działa (tak jest w pojedynczym projekcie; rejestr nie musi znać configu, który sam czyta rejestr).
- Q4: projekt w workspace może nie mieć repo; osobny, ostatni etap. Wyłącznikiem jest samo `agents.baseBranch` projektu (`agents.git` nie wpływa na wymóg repo, bo można je ustawić lokalnie). Projekt z repo rozpoznawany po gicie, bez repo po ścieżce z rejestru. Brak repo przy ustawionym `baseBranch` zatrzymuje tylko skrypty gita tego projektu. Podkatalog cudzego repo nadal jest błędem rejestru, z wyjątkiem repo rootu. Każda operacja git najpierw sprawdza, że katalog projektu jest szczytem własnego repo: inaczej przy roocie-repo zadziałałaby na repo seh. (W pojedynczym projekcie brak gita jest już normalny.)
- Q6: gdy w roocie jest wybrana inna gałąź niż `baseBranch`, `commit-artifacts` daje `BLOCKED:` z nazwami obu gałęzi i nic nie commituje; pliki zostają, raport podaje komendę do powtórzenia. seh nie przełącza gałęzi (checkout dzielą wszystkie sesje). (zapisy zespołu trafiają w jedno miejsce; przy chronionym `main` `baseBranch` może wskazywać inną gałąź)
- Q7: `commit-artifacts` dodaje `agents.commitTrailer` z configu projektu, którego dotyczy zapis (brak lub pusty: bez linii), i przyjmuje `--user-request "<słowa>"`: jednorazowy commit przy wyłączonym `commit`, config bez zmian. Push idzie wtedy według ustawienia `push`; przy wyłączonym tylko z dodatkową flagą `--push`, gdy użytkownik poprosił też o push. Prośba nie omija pustego `baseBranch`, braku repo ani złej gałęzi. (te same zasady co w projekcie)
- Q5: trzy etapy: root (format i skrypty), setup z migracją, projekt bez repo. Etapów 01 i 02 nie wydawać osobno. Zmiany z 2026-12-28 (pierwszy commit brancha `workspace-git`) są punktem wyjścia etapu 01.

## Ograniczenia

- Bez commitów, pushy i PR. Nie dotykaj `.env` ani `README.md` w katalogu głównym repo. Bez nowych zależności i działań na zewnątrz bez zgody użytkownika.
- Pracuj na branchu `workspace-git`. Zmiany wcześniejszych prac (w commitach i w drzewie roboczym) nie są do wycofania: buduj na nich.
- Nie osłabiaj i nie usuwaj testów, żeby przeszły. Test ma sprawdzać to, co widzi wywołujący, i używać wartości innych niż domyślne.
- Zmiana numeru wersji tylko za zgodą użytkownika. Punkt „user consent” zostaw otwarty i opisz w raporcie.
- Nie rozszerzaj zakresu: znaleziska spoza niego wpisz do raportu.

## Specyfikacja

### Goal

`/{{prefix}}setit` ustawia git rootu tak jak git projektu i przenosi stare `artifacts.commit` / `artifacts.push` do configu, a pozostałe skille znają nowe miejsce.

### Scope

**In:** `skills/setit/SKILL.md`, `skills/moveit/SKILL.md`, `skills/shipit/SKILL.md`, inne skille i agenci, którzy wspominają `commit-artifacts` lub `artifacts.commit`, `references/seh.workspace.json`, `docs/guide/`, setup w `docs/prd.md`, `CHANGELOG.md`.

**Out:** zachowanie skryptów (etap 01), projekt bez repo (etap 03), `README.md`.

Decisions: Q1, Q2, Q3, Q6, Q7.

### Detailed plan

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

### Acceptance criteria

- [ ] `setit` opisuje pierwszy setup w trzech stanach: root jest repo, zgoda na `git init`, odmowa; każdy daje jednoznaczny zapis w obu plikach.
- [ ] Opis migracji obejmuje: oba klucze, tylko `commit: false`, brak kluczy, detached HEAD, brak repo i przerwanie po zapisie configu.
- [ ] Próba na tymczasowym workspace: stary rejestr z `commit: true, push: false`, migracja według kroków skilla, potem `commit-artifacts` commituje i nie pushuje.
- [ ] Ta sama próba bez repo w roocie: po migracji `commit-artifacts` daje `UNCHANGED`, `git: disabled`.
- [ ] `grep -rn "artifacts\.commit\|artifacts\.push" skills agents references docs/guide docs/prd.md` pokazuje tylko opis starego formatu i migracji.
- [ ] `git init` nigdzie nie jest wykonywane bez zgody.
- [ ] `CHANGELOG.md` opisuje migrację w tym samym wpisie wersji co etap 01.

### Verification

`node --test src/cli.test.js` oraz dwie próby z kryteriów w katalogu tymczasowym, z wypisanym wynikiem skryptów. Zachowanie skilla w sesji sprawdza niezależna lektura każdego stanu z kryteriów.

### Files

`skills/setit/SKILL.md`, `skills/moveit/SKILL.md`, `skills/shipit/SKILL.md`, `references/seh.workspace.json`, `docs/guide/setup.md`, `docs/prd.md`, `CHANGELOG.md`.

### Depends on

Etap 01 (`done`).

## Definition of done

Wszystkie kryteria akceptacji spełnione i pokazane dowodem, poza punktami „user consent”; testy z sekcji Verification uruchomione, z prawdziwym wynikiem w raporcie.

## Status protocol

- Status is the `Status` cell of row 02 in `docs/workspace-git/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.
