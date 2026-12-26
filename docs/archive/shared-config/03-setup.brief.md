# Brief 03. Setup

Wykonaj etap 03 planu `docs/shared-config/` w repo se-harness (`seh`: skille, agenci, reguły i skrypty dla asystentów kodowania). Pracuj w katalogu głównym repo.

## Kontekst

Workspace z kluczem `artifacts` w `seh.workspace.json` trzyma pliki seh w osobnym repo. Ten plan wprowadza tam wspólny config zespołu i cztery warstwy: `<root>/harness.config.json`, `<artifacts.dir>/<projekt>/harness.config.project.json`, `<root>/harness.config.local.json`, `<artifacts.dir>/<projekt>/harness.config.project.local.json`. Późniejsza wygrywa. Pojedynczy projekt i workspace bez `artifacts` działają bez zmian.

Przeczytaj najpierw:
- `AGENTS.md` (zasady repo, testy, wersje);
- `docs/shared-config/README.md`: **Findings**, **Podział kluczy**, **Decisions** (Q1–Q25, Q16 wycofane), **Kontrakt dla sehd**;
- `docs/prd.md`, części o `artifacts` i configu. PRD wygrywa z innymi dokumentami; sprzeczność z planem zgłoś, nie rozstrzygaj sam.

## Ograniczenia

- Bez commitów, pushów i PR. Nie dotykaj plików `.env` ani credentials.
- Bez nowych zależności i zewnętrznych działań. Bez zmian w repo se-harness-desktop, `.claude/worktrees/` i `docs/archive/`.
- Nie rozszerzaj zakresu. Czego brakuje w specyfikacji, opisz w raporcie.
- Nie uruchamiaj `npm test`. Próbny setup rób w katalogu tymczasowym, bez prawdziwych tokenów; nie w tym repo ani w żadnym projekcie użytkownika.

## Status protocol

- Status is the `Status` cell of row 03 in `docs/shared-config/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Definition of done

Każde kryterium ze specyfikacji jest spełnione i ma dowód, a kroki z **Verification** są wykonane z podanym wynikiem. Przeglądy „ze świeżym kontekstem” robi orkiestrator.

## Specyfikacja (kopia `docs/shared-config/03-setup.md`)

## 03. Setup

### Goal

`/<prefix>setit-se` w trybie `artifacts` pyta o wartości wspólne raz, zapisuje każdy klucz we właściwym pliku i korzysta ze starego configu jako podpowiedzi.

### Scope

In: `skills/setit-se/SKILL.md`, sekcja **Separate seh repo** i miejsca, które ona zastępuje.
Out: wariant bez `artifacts` i pojedynczy projekt; pozostałe skille (04).

### Decisions

Q3, Q4, Q7, Q10, Q12, Q13, Q15, Q21–Q25; podział kluczy.

### Detailed plan

1. **Pierwszy przebieg, raz przed projektami:** harnessy, modele ról, język treści, operacje git (gdy choć jeden projekt ma git z `origin`), changelog, wspólna reguła roli (opcjonalna). Zapis do `<root>/harness.config.json`, razem z domyślnymi ze szkieletu: `agents.statuses`, `agents.brainstorm.consult`. Tracker nie tutaj (punkt 3).
2. **W każdym projekcie:** branch bazowy, komenda testów, pakiety reguł, PRD (`product`, `agents.docs`). Potem jedno pytanie z tabelą wspólnych wartości: „co w tym projekcie ma być inne?”; `skip` = nic. Do `harness.config.project.json` trafiają tylko różnice.
3. **Tracker**, po zapisaniu configów, **Root generation** i plikach `AGENTS.md`. Nie może być wcześniej: `meta` potrzebuje tokenu, a ten leży w katalogu artefaktów konkretnego projektu.
   1. Raz, tylko gdy wspólny plik nie ma trackera i `jiraOffer` nie jest `declined`: Azure DevOps, Jira czy pliki. Pliki: `jiraOffer: "declined"` we wspólnym i koniec pytań o tracker, także w projektach (tracker nadal można dodać na prośbę).
   2. Adres, login i `projectKey` / `project` do wspólnego. Pytanie, które projekty bez wpisu `agents.tracker` go używają (domyślnie wszystkie); token i `meta` dla pierwszego z nich.
   3. `meta --project <ten projekt>` do skutku, potem **Tracker actions question** i **Mappings**. Odpowiedzi do wspólnego.
   4. Każdy inny projekt z rejestru bez wpisu `agents.tracker` (projekt ze starym configiem jest pomijany), jedno pytanie: ten sam tracker, inny albo żaden. Ten sam: różnice w `projectKey` / `project`, własny token, własne `meta` i sprawdzenie wspólnych mapowań; do pliku projektu trafia `"tracker": {}` albo tylko to, co nie pasuje. Pierwszy projekt też dostaje `{}`. `{}` zapisywane po `meta` `OK` tego projektu; różnice potrzebne do `meta` przed nim. Inny: pełne dodanie trackera w pliku projektu. Żaden: `"tracker": null`.

   Przerwanie przed `meta` `OK`: we wspólnym zostaje `write: null`, a **Later run** wraca do tego kroku raz, nie w każdym projekcie. Przerwanie po `meta`: brak wpisu `agents.tracker` w projekcie = jeszcze nie pytany (dziedziczy wspólny do czasu pytania).
4. **`seh.generatedFrom` i `seh.generatedPrefix`:** do wspólnego pliku dopiero po udanym **Root generation**, żeby przerwany setup był widoczny.
5. **Stary config (Q3):** jego wartości są podpowiedziami w zwykłych pytaniach z punktów 1–2; nie ma osobnej procedury. Na pytania wspólne podpowiada pierwszy stary config z rejestru, różnice pozostałych są pokazane. W tabeli wyjątków projektu jego różnice są wpisane z góry: `skip` je zachowuje, wartość wspólną wybiera się jawnie. Żadna wartość nie ginie: każdy klucz, o który setup nie pyta (także nieznany), idzie do pliku projektu; tylko klucz „tylko wspólny” idzie do wspólnego, a gdy ten ma już inną wartość, setup mówi, która obowiązuje. Wartość jednego projektu nie staje się domyślną dla innych. Wartości równej wspólnej projekt nie zapisuje (`statuses` porównywane po kluczu; brak `lessons.enabled` liczy się jako `true`); z `rules` i `checklist` do projektu idą tylko wpisy, których nie ma we wspólnym. Stary tracker bez `kind` dostaje przed porównaniem `kind: "jira"`. `seh.*` jest pomijane. Tracker, z kompletem mapowań czy bez, jest zapisywany razem z resztą, bo stary plik znika przed punktem 3: do wspólnego, gdy ten go nie ma (projekt dostaje `{}`), inaczej do projektu (`{}`, różnice albo cały inny tracker); stary config bez trackera zawsze daje `"tracker": null`. Punkt 3 nie daje temu projektowi wyboru, tylko uzupełnia brakujące mapowania. Gdy wspólny plik już istnieje, różnice wchodzą do tabeli wyjątków projektu, a inny model jest pokazany z informacją, że obowiązuje wspólny. Jedna tabela klucz → plik i jedno „tak” na zapis oraz usunięcie starego pliku (z informacją, gdy nie ma go w git). Potem kolejno: zapis nowych plików, usunięcie starego, `config --project <nazwa>`. `BLOCKED` naprawia się w nowych plikach, bo wszystkie wartości już w nich są. Bez zgody nic się nie zmienia, a projekt zostaje `BLOCKED`.
6. **Later run:** stary `harness.config.json` w katalogu artefaktów = punkt 5, także gdy nowe pliki już są; brak trackera we wspólnym i `jiraOffer: null` = pytanie 3.1; brak pliku wspólnego = pytania wspólne, brak pliku projektu = pytania tego projektu, wspólny tracker i brak wpisu `agents.tracker` = pytanie o tracker (3.4). Wersja, prefix i modele porównywane raz; krok „projects that disagree on a model” nie dotyczy tego trybu. Migracje i brakujące klucze: wspólne raz, własne na projekt.
7. **Zapis zmiany (Q12):** pytanie „wszystkie projekty / ten projekt / tylko ja / tylko ja w tym projekcie”; pokazać tylko odpowiedzi dozwolone dla klucza. Zalecane: projekt, gdy użytkownik go nazwał, inaczej wszystkie; dla modeli i `agents.git` jak dziś lokalnie. Modele mają tylko „wszystkie projekty” i „tylko ja”. Gdy wyższa warstwa nadal nadpisuje zapisaną wartość, powiedzieć to i zapytać, czy ją usunąć. Gdy wartość projektu równa się wspólnej, wpis projektu znika (wpis trackera zostaje jako `{}`). Usunięcie trackera: jeden projekt = `"tracker": null`; wszystkie = znika blok wspólny i wpisy `agents.tracker` we wszystkich projektach.
8. **Dodanie projektu:** tylko punkty 2 i 3. **Usunięcie:** wspólny plik bez zmian.
9. **`.gitignore` w roocie:** wiersz `harness.config.project.local.json` obok credentials, dodawany w **Set up** i uzupełniany w **Later run**. Pierwszy przebieg nie tworzy żadnego pliku lokalnego.
10. Zakończenie: lista plików do pierwszego commitu obejmuje wspólny config. Setup nadal nie commituje.
11. `CHANGELOG.md`: wpis 3.7.0.

### Acceptance criteria

- [ ] Dla każdego klucza ze szkieletu skill mówi (wprost albo przez tabelę w `references/harness.config.md`), do którego pliku trafia.
- [ ] Żadne zdanie dla trybu `artifacts` nie każe pisać modeli ani `seh.*` do configu projektu.
- [ ] Opisane są: brak pliku wspólnego, brak pliku projektu, stary plik, przerwany setup.
- [ ] Żadne pytanie o statusy, pola lub akcje trackera nie pada przed `meta` `OK`, a token zawsze trafia do katalogu artefaktów projektu, dla którego działa `meta`.
- [ ] Stary plik jest usuwany dopiero po zgodzie i po zapisie nowych.
- [ ] Migracja przenosi każdy klucz poza `seh.*`; klucz, o który setup nie pyta, nie trafia do wspólnego, chyba że jest „tylko wspólny” albo to tracker; stary config bez trackera daje `null`.
- [ ] Po wyborze „pliki” pytanie o tracker nie wraca; przerwanie przed nim, a także przerwana lub odrzucona migracja, są podejmowane w **Later run**.
- [ ] Migracja nie zapisuje w projekcie wartości równych wspólnym ani reguł ról, które są we wspólnym.
- [ ] Przy wspólnym trackerze „ten sam” zostawia `{}` (albo różnice), a projekt bez wpisu jest pytany w **Later run**.
- [ ] Przejście `/_setit-se` na atrapach (dwa projekty, wspólna Jira, ADO w drugim, bez prawdziwych tokenów) daje oczekiwane pliki; `config --project` działa dla obu, a repo projektów pozostają bez zmian. Krok wymagający tokenu (`meta`) kończy się oczekiwanym `BLOCKED` i jest tak zapisany w raporcie; mapowania i trackery kolejnych projektów sprawdza przegląd tekstu.
- [ ] Teksty dla pojedynczego projektu i workspace bez `artifacts` mają to samo znaczenie (przegląd diffu).

### Verification

1. `node --test src/cli.test.js` (bez `npm test`; bez nowych testów automatycznych)
2. Próbny setup (Q15): atrapa w katalogu tymczasowym, `seh install` z tego repo, agent przechodzi skill z ustalonymi odpowiedziami. Raport: host, lista plików, odchylenia.
3. Przegląd ze świeżym kontekstem: pytania o tracker od wspólnej Jiry do ADO i braku trackera w kolejnych projektach, późniejsza zmiana modelu, dodanie projektu, stary plik.

### Files

`skills/setit-se/SKILL.md`, `CHANGELOG.md`.

### Depends on

02 `done`.
