# Brief 01: Git w roocie: format i skrypty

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

Rejestr opisuje tylko układ katalogów, a git repo seh jest w configu, na zasadach projektu (bez `worktree` i `pr`). Repo w roocie jest potrzebne tylko do zapisu przez gita.

### Scope

**In:** format i merging nowego klucza, `workspace.cjs`, `config.cjs`, `lib.sh`, `commit-artifacts`, `move-artifacts.cjs`, testy, `docs/prd.md`, `references/`, `CHANGELOG.md`, lista reguł dla se-harness-desktop w PRD.

**Out:** pytania i migracja w `setit`, teksty `moveit` i `shipit`, przewodnik (etap 02); projekt bez repo (etap 03); `README.md`; repo se-harness-desktop.

Decisions: Q1, Q2, Q3, Q5, Q6, Q7.

### Detailed plan

Punkt wyjścia: zmiany z 2026-12-28, pierwszy commit brancha `workspace-git`. Zostają: `scripts/config.cjs` (`locate`), `scripts/lib.sh` (`project_root`), `scripts/move-artifacts.cjs` i większość testów. Do przerobienia: warunek w `scripts/workspace.cjs`, `scripts/commit-artifacts`, teksty i wpis w changelogu, bo opisują `artifacts.commit`.

1. **Format.** Wspólny `harness.config.json`:

   ```json
   { "agents": { "artifactsGit": { "baseBranch": "main", "commit": true, "push": true } } }
   ```

   - Miejsce: tylko plik wspólny. `commit` i `push` wolno nadpisać w `harness.config.local.json` w roocie. W `harness.config.project.json` i `harness.config.project.local.json` klucz to `BLOCKED:` (jeden root na cały workspace). `baseBranch` nie może być lokalne.
   - `baseBranch`: string albo `null`; `commit`, `push`: boolean. Zły typ: `BLOCKED:` z nazwą pliku i klucza.
   - Brak `commit` lub `push` znaczy `true`. Łańcuch: `push` działa tylko przy włączonym `commit`; `push: true` przy `commit: false` nie jest błędem, tylko wyłączonym pushem (jak `agents.git`).
2. **Rejestr.** `artifacts` trzyma `dir`. Stare `commit` i `push` są akceptowane i ignorowane, dopóki `setit` ich nie przeniesie. `workspace.cjs` nie sprawdza, czy root jest repo, i traci komendę `artifacts`, jeśli nic jej już nie używa.
3. **`commit-artifacts`.** Czyta skomponowany config projektu z `--project`. Kolejność:
   - brak klucza `agents.artifactsGit` lub jego `baseBranch`: `BLOCKED:` z odesłaniem do `/{{prefix}}setit`;
   - puste `baseBranch`: `UNCHANGED`, `git: disabled`, także z `--user-request`;
   - `commit` wyłączony i brak `--user-request`: `UNCHANGED`, `git: commit disabled`;
   - root nie jest szczytem własnego repo: `BLOCKED:` (repo nadrzędne się nie liczy);
   - wybrana gałąź inna niż `baseBranch` lub detached HEAD: `BLOCKED:` z obiema nazwami, nic nie jest commitowane, gałąź nie jest przełączana;
   - commit, z linią `agents.commitTrailer`, gdy niepusta;
   - push według `push`; przy `--user-request` i wyłączonym `push` tylko z `--push`. `--push` bez `--user-request` i pusta wartość `--user-request` to `BLOCKED:`.
4. **`move-artifacts --to project`.** Skomponowany config oddawanego projektu nie zawiera `agents.artifactsGit`.
5. **Dokumenty.** PRD (układ, rejestr, tabela błędów, Shared config, tabela `commit-artifacts`), `references/harness.config.md` (tabela kluczy), `references/orchestration.md` (R10, zapis plików seh, kiedy wolno dodać `--user-request`), szablony `AGENTS`. W PRD, przy Shared config, krótka lista reguł dla narzędzi czytających pliki, m.in. se-harness-desktop.
6. **Changelog.** Wpis `File format:` w bieżącej, nieotagowanej wersji; zastępuje wpis o `artifacts.commit` z 2026-12-28.

### Acceptance criteria

- [ ] Root bez repo, projekt z repo, `baseBranch: ""`: `workspace.cjs projects .`, `config`, `next-task`, `start-task`, `set-status`, `close-task`, `dep-state`, `lessons-render` i `rules-mirror` działają; także gdy root leży wewnątrz cudzego repo.
- [ ] Brak repo przy włączonym `commit`: `commit-artifacts` daje `BLOCKED:`, a `config` i `set-status` działają.
- [ ] `baseBranch` ustawione i `commit: false`, bez repo: `UNCHANGED`, `git: commit disabled`.
- [ ] Brak klucza: `BLOCKED:` z odesłaniem do setupu; stare `artifacts.commit` / `push` w rejestrze niczego nie zmieniają i nie psują.
- [ ] Inna gałąź niż `baseBranch`: `BLOCKED:` z obiema nazwami; HEAD, indeks i pliki bez zmian. Test używa nazwy gałęzi innej niż domyślna.
- [ ] Lokalne `commit: false` i lokalne `push: false` działają; lokalne `baseBranch` i klucz w plikach projektu to `BLOCKED:`.
- [ ] Trailer z configu projektu jest w commicie; bez klucza lub pusty: brak linii.
- [ ] `--user-request` commituje przy `commit: false`, pushuje tylko przy włączonym `push` albo z `--push`, nie omija pustego `baseBranch`, braku repo ani złej gałęzi.
- [ ] Dotychczasowe zachowania `commit-artifacts` (blokada, rebase w osobnym worktree, odrzucanie sekretów, ponowny push) przechodzą testy z nowym configiem.
- [ ] Config projektu oddanego przez `move-artifacts --to project` nie ma `agents.artifactsGit`.
- [ ] `test/config-cases.json` ma przypadki nowego klucza.
- [ ] PRD, `references/` i `CHANGELOG.md` zgodne z zachowaniem; żaden tekst w zakresie nie opisuje `artifacts.commit` / `artifacts.push` inaczej niż jako stary format.
- [ ] user consent: numer wersji (propozycja: dopisanie do nieotagowanego 5.1.0, bez podbicia; tagi pobrane z `origin` przed sprawdzeniem).

### Verification

Najpierw pojedyncze pliki, długie w równoległych częściach (`--test-name-pattern`): `scripts/commit-artifacts.test.js`, `scripts/artifacts.test.js`, `scripts/config.test.js`, `scripts/workspace.test.js`, `scripts/move-artifacts.test.js`, `scripts/lib.test.js`, `scripts/lessons-render.test.js`, `scripts/rules-mirror.test.js`. Pełne `npm test` tylko za zgodą użytkownika.

### Files

`scripts/workspace.cjs`, `scripts/config.cjs`, `scripts/lib.sh`, `scripts/commit-artifacts`, `scripts/move-artifacts.cjs`, `test/workspace.js`, `test/config-cases.json`, `docs/prd.md`, `references/harness.config.md`, `references/orchestration.md`, `references/AGENTS.workspace.md`, `references/AGENTS.project.md`, `CHANGELOG.md`.

### Depends on

Brak. Nie wydawać bez etapu 02: `commit-artifacts` odsyła do `setit`, które dopiero tam umie migrować.

## Definition of done

Wszystkie kryteria akceptacji spełnione i pokazane dowodem, poza punktami „user consent”; testy z sekcji Verification uruchomione, z prawdziwym wynikiem w raporcie.

## Status protocol

- Status is the `Status` cell of row 01 in `docs/workspace-git/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.
