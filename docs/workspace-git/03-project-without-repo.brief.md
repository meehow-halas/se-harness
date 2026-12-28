# Brief 03: Projekt bez repo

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

Projekt w workspace może nie mieć repo, na tych samych zasadach co w pojedynczym projekcie: git włącza `agents.baseBranch`.

### Scope

**In:** oba warianty workspace (z `artifacts` i bez), rozpoznawanie projektu, operacje git, receipty, `rules-mirror`, wykrywanie projektów w `setit` i przy `seh install`, `moveit`, testy, PRD, `references/`, changelog.

**Out:** równoległa praca nad projektem bez repo (zadania idą po kolei, jak przy wyłączonym gicie), `README.md`.

Decisions: Q4.

### Detailed plan

1. **Rejestr** (`scripts/workspace.cjs`): katalog bez własnego repo jest poprawny. Katalog wewnątrz cudzego repo nadal jest błędem, z wyjątkiem repo rootu. Trzecia kolumna `projects` jest pusta, gdy projekt nie ma repo (dziś byłoby tam `null` albo repo rootu); ustalić i opisać ten format.
2. **Rozpoznanie** (`scripts/config.cjs`, `scripts/lib-workspace.sh`, `scripts/lib-project.sh`): najpierw git common dir projektu z repo, potem ścieżka (najdłuższy pasujący katalog z rejestru), przed regułą „jestem w roocie”.
3. **`project_root`** (`scripts/lib.sh`): w podkatalogu projektu bez repo zwraca katalog projektu.
4. **Git:** każda operacja git projektu najpierw sprawdza, że katalog projektu jest szczytem własnego repo. `baseBranch` puste: `git: disabled`, jak dziś. `baseBranch` ustawione bez repo: `BLOCKED:` tylko w skryptach gita tego projektu.
5. **Receipty** (`scripts/task-state.cjs:121`): dziś warunek wymaga git common dir. Bez zmiany receipt trafiłby do `.seh/local` w projekcie, a własny `.seh/` blokuje rejestr. Mają być w `.seh/local/receipts/<projekt>/` rootu.
6. **`scripts/rules-mirror.cjs`:** bez repo szuka reguł bez `git ls-files` i `git check-ignore`, z pominięciem `node_modules` i katalogów budowania.
7. **`scripts/gate.cjs`, `scripts/run-gate.cjs`, `scripts/fanout-plan`, `scripts/dep-state`, `scripts/next-task`:** sprawdzić ścieżkę bez gita, zmieniać tylko to, co zawodzi.
8. **Setup:** kandydatami są też katalogi bez repo, ale tylko wskazane przez użytkownika. `baseBranch` zostaje wtedy puste, linie ignore jak dla innych projektów.

Problemy potwierdzone próbą 2026-12-28 (samo wyłączenie sprawdzenia repo): przy roocie bez repo każdy skrypt daje `no project selected`, także z `--project`; przy roocie-repo `start-task` podaje root jako `worktree:`. Pozostałe wynikają z lektury kodu.

### Acceptance criteria

- [ ] Projekt bez repo przechodzi zadanie od `next-task` do `close-task`: root bez repo i root z repo, z `artifacts`; root bez repo, bez `artifacts`.
- [ ] Przy roocie z repo i projekcie bez repo żaden skrypt projektu nie zmienia refów, indeksu, worktree ani HEAD repo rootu; także przy `baseBranch` projektu ustawionym na gałąź, która istnieje w repo rootu, i z `--user-request`.
- [ ] Dwa projekty bez repo w jednym roocie: skrypt z podkatalogu drugiego wybiera drugi.
- [ ] Projekt z `baseBranch` i bez repo: skrypty gita dają `BLOCKED:`, `config` i `set-status` działają, inne projekty działają w pełni.
- [ ] W projekcie z `artifacts` nie powstaje `.seh/` ani żaden plik seh.
- [ ] Podkatalog cudzego repo jest nadal błędem rejestru.
- [ ] `rules-mirror` tworzy wpisy dla projektu bez repo i pomija `node_modules`.
- [ ] Testy projektów z repo przechodzą bez zmian ich oczekiwań, poza testem odrzucającym projekt bez repo.
- [ ] PRD, `references/`, `setit` i `CHANGELOG.md` opisują zachowanie; lista reguł dla desktopu ma nową regułę projektu.
- [ ] user consent: wersja (nowe zachowanie, poziom minor, jeśli 01 i 02 są już wydane).

### Verification

Najpierw nowe testy, potem w równoległych częściach: `scripts/workspace.test.js`, `scripts/artifacts.test.js`, `scripts/config.test.js`, `scripts/lib.test.js`, `scripts/rules-mirror.test.js`, `scripts/set-status.test.js`, `scripts/close-task.test.js`, `scripts/gate.test.js`, `scripts/next-task.test.js`, `scripts/fanout-plan.test.js`, `scripts/start-task.test.js`, `scripts/git-disabled.test.js`. Pełne `npm test` za zgodą użytkownika.

### Files

`scripts/workspace.cjs`, `scripts/config.cjs`, `scripts/lib.sh`, `scripts/lib-workspace.sh`, `scripts/lib-project.sh`, `scripts/task-state.cjs`, `scripts/rules-mirror.cjs`, `skills/setit/SKILL.md`, `skills/moveit/SKILL.md`, `docs/prd.md`, `references/orchestration.md`, `references/harness.config.md`, `CHANGELOG.md`, `test/workspace.js`.

### Depends on

Etap 02 (`done`).

## Definition of done

Wszystkie kryteria akceptacji spełnione i pokazane dowodem, poza punktami „user consent”; testy z sekcji Verification uruchomione, z prawdziwym wynikiem w raporcie.

## Status protocol

- Status is the `Status` cell of row 03 in `docs/workspace-git/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.
