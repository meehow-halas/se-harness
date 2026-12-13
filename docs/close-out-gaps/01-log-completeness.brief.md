# Brief: etap 01, kompletny log faz i should-fix

Repo: `/Users/michal.halas@stxnext.pl/projects/se-harness`. Jesteś wykonawcą tego etapu i masz tylko ten plik.

## Cel
Zmień reguły agentów `seh`, żeby Reviewer wykrywał z logu fazę bez przeglądu Consultanta oraz `should-fix` pominięty po cichu albo z nieprawdziwym powodem.

## Kontekst
- `seh` to zestaw promptów agentów. Implementer dzieli zadanie na 2–6 faz i po każdej uruchamia Consultanta (jakość; uwagi `must-fix` i `should-fix` z id `C<phase>.<n>`). Na końcu robi Close-out, a Reviewer sprawdza spec i Close-out; ❌ zaczyna rundę poprawek.
- Log ma dwa rodzaje zapisów: checkpoint (od razu, osobno) i jeden wpis zbiorczy na koniec przebiegu. Do logu pisze Implementer, Consultant nigdy.
- Dziś nic nie zapisuje listy faz, a pominięty `should-fix` bez linii `skipped` nie zostawia śladu.
- Najpierw przeczytaj `CLAUDE.md` (reguły projektu, Versioning, Tests). `docs/prd.md` jest normą: zmień go najpierw, potem agentów. Numery linii w spec są z 2026-12-12; sprawdź je grepem.
- Decyzje użytkownika: zakres to luki 1, 3 i 4; lista faz to checkpoint zaraz po zaplanowaniu; los id stoi w werdykcie fazy; powód „poza plikami fazy” zmienia się na „plik, którego zadanie nie zmienia”; jeden etap we wpisie 3.2.0 bez bumpu.

## Ograniczenia
- Bez commitów, pushy i PR. Nie dotykaj `.env`. Bez nowych zależności i działań zewnętrznych bez zgody.
- Nie zmieniaj niczego z „Out” w spec. W drzewie roboczym są cudze zmiany w `docs/backlog/` i `docs/archive/backlog/`: zostaw je.
- W plikach `agents/` i `skills/` zachowaj `{{prefix}}`. Pisz zwięźle, w stylu sąsiednich reguł, po angielsku.

## Protokół statusu
- Status is the `Status` cell of row 01 in `docs/close-out-gaps/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Gotowe, gdy
Wszystkie kryteria ze spec są spełnione, weryfikacja uruchomiona, a raport podaje prawdziwe wyniki.

## Spec (pełna kopia)

### 01 Kompletny log faz i should-fix

### Goal
Reviewer porównuje w logu plan faz z werdyktami Consultanta oraz los każdego id. Brak fazy, brak losu id i nieprawdziwy powód pominięcia `should-fix` dają ❌.

### Scope
In:
- `docs/prd.md` (norma, najpierw), `agents/implementer.md`, `agents/consultant.md`, `agents/reviewer.md`
- lista wpisów checkpoint i prefiksów powtórzona w `agents/architect.md`, `agents/designer.md`
- `references/log.log.md`, `skills/shipit/SKILL.md` (liczniki z logu), `docs/guide/{trackers,examples,workflow}.md`, `CHANGELOG.md`

Out:
- Ocena treści lub etykiety `should-fix` przez Reviewera (luka 2) i `must-fix` poza AC jako ❌ (luka 5)
- Nowy skrypt, klucz konfiguracji, rola, zmiana limitów (2 przejścia, 6 faz, 8 uruchomień)
- Główny `README.md`, `docs/archive/`, `docs/backlog/`, `docs/commit-current-branch/`

### Decisions
Q1 (zakres 1, 3, 4), Q2 (checkpoint `phases:`), Q3 (los id w werdykcie), Q4 (plik spoza zmian zadania, cytat spec), Q5 (jeden etap, wpis 3.2.0). Treść: `README.md`.

### Detailed plan
Treść reguł w plikach produktu po angielsku. PRD i agenci muszą mówić to samo.

#### A. Wpis `phases:` (PRD **Log** i **Implementer**, agenci)
- Implementer zapisuje `phases: 1 <name>; 2 <name>; …` od razu po zaplanowaniu faz, przed pierwszą fazą (w `type: bug` po kroku reprodukcji). To checkpoint: jeden zapis, nigdy we wpisie zbiorczym. Akcja wiersza: `phase plan`. Limit 3 krótkich linii obowiązuje.
- Zmiana planu: nowy wpis `phases:` z pełną aktualną listą i powodem. Obowiązuje najnowszy. Numery faz się nie zmieniają i nie są używane ponownie; fazy, nad którą praca już się zaczęła, nie wolno usunąć z listy.
- Wznowiony przebieg i runda poprawek używają istniejącej listy. Nowy wpis tylko wtedy, gdy plan się zmienia albo wpisu brakuje (zadanie zaczęte przed tą zmianą).
- `phases:` dochodzi do listy checkpointów i listy prefiksów wszędzie, gdzie są powtórzone: `docs/prd.md:443`, `:452`; `agents/implementer.md:93`, `:113`; `agents/reviewer.md:86`, `:107`; `agents/architect.md:115`, `:135`; `agents/designer.md:90`, `:110`; `references/log.log.md:5`, `:9` i wiersz przykładowy w tabeli; `docs/guide/trackers.md:21`.

#### B. Los każdego id w werdykcie (PRD **Implementer**/**Consultant**, `agents/implementer.md:94`, `:216`, `:249`, `:269`)
- Postać: `C<phase>: <verdict> (pass <p>) — C2.1 fixed, C2.2 applied, C2.3 skipped`; bez uwag: `C2: continue (pass 1) — no findings`.
- Los `must-fix`: `fixed`, `stale` albo `accepted`. Los `should-fix`: `applied` albo `skipped`. Id stoi w werdykcie przejścia, które je zgłosiło, z losem końcowym na koniec przebiegu.
- Linie `C<id>: accepted — …`, `C<id>: stale`, `C<id>: skipped — …` zostają jako osobne elementy z powodem.
- Numeracja id jest wspólna dla `must-fix` i `should-fix`, ciągła w fazie od 1. Consultant: reguła przy „Ids are stable”. Implementer podaje w uruchomieniu przejścia 2 i rundy poprawek najwyższe użyte id fazy; nowe uwagi numeruje się dalej.
- Close-out punkt 2: każda faza z najnowszego `phases:` ma werdykt, a każde zgłoszone id ma los.

#### C. Powody pominięcia `should-fix` (PRD, `agents/implementer.md:249`, `agents/reviewer.md:206`, przewodnik)
Zamknięta lista, każdy powód z dowodem w linii `C<id>: skipped — <reason>: <evidence>`:
- sprzeczne ze spec: cytat lub `path:line` linii spec;
- plik, którego to zadanie nie zmienia: ścieżka pliku (zastępuje „outside this phase's files”; uwagę do pliku zmienionego w innej fazie tego zadania trzeba naprawić);
- otwiera decyzję Architekta: cytat lub `path:line` tej decyzji w spec.

#### D. Reviewer, Close-out check (PRD i `agents/reviewer.md:8`, `:206`, `:212-219`)
❌, gdy:
- brak wpisu `phases:`, albo faza z najnowszego wpisu nie ma werdyktu Consultanta; faza z wcześniejszego wpisu, która zniknęła bez powodu, też;
- werdykt nie ma listy losów ani `no findings`, id nie ma losu, albo numeracja fazy ma dziurę;
- `skipped` nie ma linii z powodem i dowodem, albo dowód jest nieprawdziwy: wskazana linia spec nie istnieje lub nie mówi tego, co podano, albo plik jest w zmianach zadania (diff brancha względem bazy lub targetu; bez gita lista plików z podsumowania przebiegu).
Reviewer nadal nie ocenia treści `should-fix`. Zapisać wprost ograniczenie: pominięcia ostatniego id fazy log nie pokaże.

#### E. Pozostałe
- `skills/shipit/SKILL.md:176`: `Implementer phases N` z najnowszego `phases:`; `C items N` to liczba różnych id `C<phase>.<n>` w werdyktach, bez podwójnego liczenia linii `C<id>:`.
- Przewodnik: `docs/guide/examples.md:100`, `:129`, `docs/guide/workflow.md:135`, `:139`, `:162`, `:164`.
- `CHANGELOG.md`: dopisać do istniejącego wpisu 3.2.0 (także poprawić jego zdania o powodach pominięcia i werdykcie, jeśli przeczą nowej treści). Bez bumpu i bez drugiego wpisu.

### Acceptance criteria
- [ ] PRD i `agents/implementer.md` każą zapisać `phases:` jako checkpoint przed pierwszą fazą i opisują zmianę planu
- [ ] Wszystkie listy checkpointów i prefiksów z punktu A zawierają `phases:`
- [ ] PRD, Implementer i Consultant opisują los id w werdykcie oraz wspólną, ciągłą numerację
- [ ] Trzy powody pominięcia z dowodem są takie same w PRD, u Implementera i Reviewera oraz w przewodniku; stary powód „outside the phase's files” nie występuje w `agents/`, `docs/prd.md`, `docs/guide/` ani we wpisie 3.2.0
- [ ] Reviewer i PRD mają wszystkie warunki ❌ z punktu D i zdanie o ograniczeniu; granica „nie ocenia treści `should-fix`” zostaje
- [ ] `skills/shipit/SKILL.md` liczy fazy i id według nowego formatu
- [ ] Prześledzenie 4 logów wg tekstu agentów kończy się ❌: (a) `phases:` ma 3 fazy, werdykty tylko C1 i C2; (b) C2.1 i C2.3 bez C2.2; (c) `skipped` z plikiem, który jest w diffie zadania; (d) `skipped` bez dowodu. Kompletny log (e) nie daje ❌
- [ ] Wpis 3.2.0 opisuje zmianę, `package.json` nadal 3.2.0, a `v3.2.0` nie ma na origin
- [ ] `npm test` przechodzi

### Verification
1. `grep -rnE "phase.s files|outside (this|that|the) phase" agents docs/prd.md docs/guide CHANGELOG.md`: zostają tylko zakazy czytania plików spoza fazy (`agents/consultant.md:27`, `docs/prd.md:621`)
2. `grep -rn "phases:" agents docs/prd.md references/log.log.md docs/guide`
3. `git ls-remote --tags origin v3.2.0` (puste)
4. `npm test`
5. Prześledzenie logów (a)–(e) z cytatem reguły `path:line`

Nie ma testu sprawdzającego zachowanie agentów; regułę w tekście weryfikuje prześledzenie. Nie dodawać testów, które tylko szukają nowych zdań w plikach.

### Files
Jak w Scope In. Wersja: wpis 3.2.0 w `CHANGELOG.md`, bez bumpu (reguła 4 z **Versioning**). Jeśli `v3.2.0` jest już otagowane: stop, nowy numer wymaga zgody użytkownika.

### Depends on
Brak.
