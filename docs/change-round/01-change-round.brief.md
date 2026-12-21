# Brief 01: runda zmian

Pracujesz w repo `se-harness` (katalog główny repo). Najpierw przeczytaj `AGENTS.md`: zasady testów, wersji i zakresu obowiązują. `docs/prd.md` jest normą.

## Kontekst

seh prowadzi task przez statusy `todo → in progress → implemented → in review → done`. Po `todo` status zmienia tylko `.seh/scripts/set-status` (`scripts/set-status` → `scripts/task-state.cjs`), który sprawdza dowody w logu taska. Gdy użytkownik po implementacji zgłasza poprawkę, planit zmienia specyfikację, ale doit odmawia pracy (`skills/doit/SKILL.md`, **Resolve the tasks**), bo task jest już `implemented`. Designit ma podobny przypadek: wiersz logu `ux change:`.

Przeczytaj przed zmianą: `FROM`, `parseLog`, `plannedPhases`, `currentReport` i `setStatus` w `scripts/task-state.cjs`; `reason` w `scripts/run-gate.cjs`; **Task or design file** i **UX change of a task** w `skills/designit/SKILL.md`; **UX change** w `agents/designer.md`; **Existing spec** w `agents/architect.md`; **Reviewer fix rounds** w `agents/implementer.md`; **Acceptance** w `agents/reviewer.md`; **Statuses** i **Task status and close** w `docs/prd.md`.

## Spec

### Goal

Poprawka zgłoszona do taska w `implemented` albo `in review` trafia przez planit (lub designit) do specyfikacji, a doit i runit wykonują tylko ją. Bez zapisanej zmiany doit nadal odmawia ponownej implementacji.

### Scope

In:
- `scripts/task-state.cjs` (`set-status`) i podpowiedź następnego etapu w `scripts/run-gate.cjs`
- `skills/planit`, `skills/doit`, `skills/runit`, `skills/designit`, `skills/checkit` (tylko teksty, które opisują ten przepływ)
- `agents/architect.md`, `agents/implementer.md`, `agents/reviewer.md`, `agents/designer.md` (tylko gdy opis `ux change:` przestaje być prawdziwy)
- `references/log.log.md`, `references/AGENTS.md`, `docs/prd.md`, `docs/guide/workflow.md`, `CHANGELOG.md`

Out:
- nowy status, nowy klucz configu, powrót do `todo`
- zmiany w tasku `done`
- skrypt do pisania logu
- `README.md` w katalogu głównym

### Decisions

Q1–Q7 z `README.md`: runda z wiersza logu; `ux change:` działa tak samo; `done` = nowy task; zgoda według **Existing spec**; log tylko dopisywany; jeden etap; dopis do 3.6.0, jeśli nieotagowane.

### Detailed plan

**Pojęcia.** Wiersz zmiany to pozycja logu zaczynająca się od `spec change:` (agent `architect`, akcja `spec change`) albo `ux change:` (agent `designer`, akcja `ux change`). Zmiana jest **otwarta**, gdy najnowszy wiersz zmiany jest późniejszy niż ostatni wpis `implementer` / `implemented` i niż ostatni raport Reviewera.

1. `set-status` (`scripts/task-state.cjs`):

   | Do | Nowa reguła |
   |----|-------------|
   | `in progress` | także z `implemented` i `in review`, gdy zmiana jest otwarta; z `in review` nadal też z otwartym ❌; bez obu `BLOCKED:` z podpowiedzią `/{{prefix}}planit <task>` |
   | `implemented` | wpis `implemented` musi być późniejszy także niż najnowszy wiersz zmiany |
   | `in review` | bez zmian |
   | `done` | raport Reviewera musi być późniejszy także niż najnowszy wiersz zmiany |

   Runda zmian zachowuje wersje zapisane na starcie taska, tak jak runda po ❌. `parseLog` rozpoznaje oba wiersze w pliku i w komentarzach trackera; `spec change:` i `ux change:` kończą też listę `phases:` w `plannedPhases`.
2. `run-gate`: dla `doit` i `runit` przy statusie `implemented` / `in review` z otwartą zmianą podpowiada etap `implementer`, nie `reviewer`. Warunki zakończenia runu zostają. Jeśli odczyt logu wymagałby w hooku wywołania trackera, nie dodawaj go: podpowiedź dla takiego taska zostaje jak dziś, a raport to mówi.
3. planit:
   - rozpoznaje, że prośba dotyczy istniejącego taska: nazwany przez użytkownika albo ten, który ta rozmowa planowała, budowała lub sprawdzała, gdy prośba dotyczy jego zakresu. Niejasne: jedno pytanie; w `autonomous` nowy task z `relates`. Ta sama kolejność co w designit **Task or design file**;
   - czyta status tam, gdzie żyje, i przekazuje Architektowi `Worktree: <abs>`, gdy worktree taska istnieje;
   - task zakończony (`done`, PR otwarty lub zmergowany, spec tylko w archiwum): nic nie zmienia, proponuje nowy task z `relates`;
   - po zmianie w `implemented` / `in review` raportuje, że status się nie zmienił, i proponuje doit albo runit.
4. Architekt: przy statusie po `todo` zmienia w specyfikacji tylko to, o co prosi użytkownik, w plikach z `Worktree:`, gdy jest podany. Każda zmiana ma kryterium akceptacji; kryterium, które przestało być prawdziwe, zastępuje. Statusu nie rusza. Po zapisaniu specyfikacji (nie wcześniej) dopisuje `spec change: <co się zmieniło, jedna linia>` z nazwami zmienionych kryteriów. Task w `todo` nie dostaje tego wiersza.
5. doit: status `implemented` / `in review` z otwartą zmianą to **runda zmian**, a nie odmowa. Bez otwartej zmiany i przy `done` odmawia jak dziś; komunikat wskazuje planit jako drogę zgłoszenia poprawki. runit: przy otwartej zmianie zaczyna od etapu 2, inaczej jak dziś od review.
6. Implementer, **Change round**: `set-status "in progress"`, potem tylko punkty z otwartych wierszy zmian. Praca, która nie należy do istniejącej fazy, dostaje nową fazę w nowym wpisie `phases:` z pełną listą. Consultant tylko dla faz, których dotyczy zmiana, potem **Close-out**, wpis `implemented`, status. Dla `type: bug` obowiązuje reprodukcja, gdy zmiana opisuje nowy błąd.
7. Reviewer i runit: limit trzech rund liczy się od ostatniego wiersza zmiany obu rodzajów. Reguła „zmiana nowsza niż rozpoczęte review wymaga nowej rundy” obejmuje oba.
8. designit: w `implemented` / `in review` proponuje doit albo runit, bo runda startuje bez review.
9. PRD (**Statuses**, **Task status and close**, Implementer, Reviewer, planit/doit/runit, nowa decyzja), `references/log.log.md`, `references/AGENTS.md` i przewodnik opisują to samo.

### Acceptance criteria

- [ ] `set-status "in progress"` z `implemented` i z `in review` przechodzi po nowym `spec change:` oraz po nowym `ux change:`; test dla pliku, Jira i ADO.
- [ ] Bez wiersza zmiany, z wierszem starszym niż ostatni wpis `implemented` albo starszym niż ostatni raport jest `BLOCKED:`, a status się nie zmienia (wyjątek: `in review` z otwartym ❌, jak dziś).
- [ ] `done` → `in progress` jest `BLOCKED:` także z nowym wierszem zmiany.
- [ ] Po rundzie zmian `implemented` wymaga nowego wpisu `implemented`, a `done` raportu Reviewera późniejszego niż zmiana.
- [ ] Pełna ścieżka w teście: `implemented` → zmiana → `in progress` → `implemented` → `in review` → `done`.
- [ ] Runda zmian zachowuje wersje ze startu: podbita wersja projektu nadal blokuje `implemented`.
- [ ] `run-gate` dla otwartej zmiany w plikowym logu wskazuje `implementer`; bez niej `reviewer`.
- [ ] planit przekazuje `Worktree:`, odsyła task zakończony do nowego taska i nie zmienia statusu; Architekt dopisuje `spec change:` dopiero po sprawdzonym zapisie specyfikacji.
- [ ] doit i runit opisują rundę zmian tak samo; odmowa doit bez zmiany zostaje.
- [ ] Limit rund i reguła nowego review w `agents/reviewer.md`, `skills/runit/SKILL.md` i PRD obejmują oba wiersze.
- [ ] PRD, `references/` i przewodnik nie mówią już, że do `in progress` wraca się tylko po ❌.
- [ ] `CHANGELOG.md` i wersja zgodne z Q7.
- [ ] `npm test` przechodzi.

### Verification

1. `node --test scripts/set-status.test.js`
2. `node --test scripts/run-gate.test.js`
3. `npm test`
4. `grep -rnE 'ux change|already implemented|open ❌' skills agents references docs/prd.md docs/guide`: każde trafienie zgodne z nową regułą.

### Files

- `scripts/task-state.cjs`, `scripts/set-status.test.js`, `scripts/run-gate.cjs`, `scripts/run-gate.test.js`
- `skills/{planit,doit,runit,designit,checkit}/SKILL.md`
- `agents/{architect,implementer,reviewer,designer}.md`
- `references/log.log.md`, `references/AGENTS.md`
- `docs/prd.md`, `docs/guide/workflow.md`
- `CHANGELOG.md`, `package.json` (według Q7)

### Depends on

Nic w tym planie. Przed startem: plan `docs/agent-commands/` zakończony (wspólne pliki).

## Ograniczenia

- Bez commitów, pushy i PR. Nie ruszaj `.env`. Bez nowych zależności.
- Nie cofaj ani nie poprawiaj cudzych zmian w drzewie roboczym. Gdy `docs/agent-commands/` nie jest zakończony (jego wiersz etapu nie ma `done`, a plan nie jest w archiwum), zatrzymaj się i zgłoś to.
- Nie zmieniaj `README.md` w katalogu głównym. Nie osłabiaj i nie usuwaj testów.
- Wersję ustaw według Q7: `git fetch --tags origin`, potem sprawdź `v3.6.0`. Gdy jest otagowane, zatrzymaj się na podbiciu do 3.7.0 i poproś orkiestratora o zgodę użytkownika.

## Definition of done

Wszystkie kryteria akceptacji spełnione i poparte dowodem, testy uruchomione, raport oddany.

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row NN in `README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

(`README.md` = `docs/change-round/README.md`, wiersz 01.)
