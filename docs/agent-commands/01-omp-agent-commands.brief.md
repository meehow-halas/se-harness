# Brief 01: komendy agentów na OMP

Pracujesz w repo `se-harness` (katalog główny repo). Najpierw przeczytaj `AGENTS.md`: zasady testów, wersji i zakresu obowiązują. `docs/prd.md` jest normą.

## Kontekst

seh instaluje skille i agentów na kilku hostach opisanych w `references/hosts.json`. Na OMP (`omp`) `@nazwa` oznacza plik, więc nie da się wprost wywołać agenta. Komenda `.omp/commands/<nazwa>.md` jest prostym promptem z `$ARGUMENTS`; probe na omp 19.8.6 potwierdził, że taki prompt uruchamia agenta przez narzędzie `task`. `/<prefix>setit-se` już pisze do `.omp/commands/` komendy skilli z `references/host-command.md`; komendy agentów to osobny rodzaj pliku.

Przeczytaj przed zmianą: `references/omp-adapters.cjs` i jego test, w `skills/setit-se/SKILL.md` sekcje **Missing generated files (repair)**, **Live agents** i **Host commands**, w `docs/prd.md` tabelę z wierszem **Host agent files** i decyzję 31. Dane do tabeli hostów: sekcja Findings w `docs/agent-commands/README.md`.

## Spec

### Goal

`/<prefix>setit-se` tworzy na OMP sześć komend, `.omp/commands/<rola>.md`. `/<rola> <zadanie>` uruchamia agenta seh o tej nazwie jako subagenta i przekazuje mu tekst użytkownika bez zmian.

### Scope

In:
- pole `agentCommands: true` w wierszu `omp` w `references/hosts.json`
- polecenie `agent-command` w `references/omp-adapters.cjs` i testy
- generowanie, naprawa brakujących plików i regeneracja w `skills/setit-se/SKILL.md`
- PRD, `references/AGENTS.md`, `docs/guide/hosts.md`, `CHANGELOG.md`, wersja

Out:
- komendy agentów na Claude Code, Cursor, OpenCode i Codex
- zmiany w plikach `agents/`, skillach roboczych, `src/cli.js` i `README.md`
- siódmy agent; persony brainstormu

### Decisions

Q1–Q7 z `README.md`: sześć ról; tylko OMP; nazwa bez prefiksu; pole w `hosts.json`; treść z helpera; jeden etap; wersja 3.6.0.

### Detailed plan

1. `references/omp-adapters.cjs`: `agent-command <agent.md> [--target <path>]` wypisuje na stdout plik komendy. Nazwa i opis pochodzą z frontmatter szablonu (opis przez `yamlString`, bo może zawierać `:` i cudzysłowy). Kształt, sprawdzony na omp 19.8.6 poza linią `Host:` i zdaniem o pustym zadaniu:

   ```markdown
   ---
   description: "<description agenta>"
   ---

   Launch the agent `<name>` with the task tool, once, and pass it the user's text below unchanged as its task. Do not do the work in this session. When it finishes, relay its report. If the text is empty, ask the user for the task and launch nothing.

   Host: `omp` (agent command written by /{{prefix}}setit-se).

   Task from the user (may be empty): $ARGUMENTS
   ```

   `{{prefix}}` w pliku helpera zamienia `seh install`, jak w każdym pliku tekstowym `.seh/`.
   `--target`: gdy plik istnieje i nie ma linii `` Host: `omp` (agent command written by ``, helper kończy się kodem 1 z `BLOCKED: <path> is not a seh agent command`. Helper niczego nie zapisuje; robi to wywołujący, jak w `agent` i `settings`.
2. `references/hosts.json`: `"agentCommands": true` w wierszu `omp`.
3. `skills/setit-se/SKILL.md`:
   - nowy akapit **Agent commands** po **Host commands**: dla wiersza z `agentCommands: true` uruchom helper dla każdej z sześciu ról i zapisz stdout do `<commandsDir>/<rola>.md`. Przy `BLOCKED: … is not a seh agent command` zostaw plik, powiedz o nim użytkownikowi i przejdź do następnej roli. Zmiana prefiksu nie zmienia nazw tych plików, więc nic nie usuwa;
   - **Missing generated files (repair)**: brak któregoś z sześciu plików na takim wierszu liczy się jako brak; plik użytkownika o tej nazwie nie;
   - regeneracja przy zmianie `VERSION` obejmuje te komendy. Są w repo, więc **Local agents out of date** ich nie rusza;
   - jedno zdanie w komunikacie po generowaniu: na OMP agenta wywołuje `/<rola> <zadanie>`.
4. `docs/prd.md`: wiersz w tabeli generowanych plików (przy **Host agent files**) i punkt (h) w decyzji 31. `references/AGENTS.md`: zdanie o komendach agentów przy `commandsDir`. `docs/guide/hosts.md`: punkt w „OMP differences” i krótka tabela wywołania agenta na każdym hoście (dane z Findings w `README.md` planu).
5. Wersja 3.6.0 w `package.json` i nowy wpis `## [3.6.0]` w `CHANGELOG.md` (Added). Zgoda użytkownika: Q7; tag `v3.5.0` już istnieje.

### Acceptance criteria

- [ ] `agent-command` dla każdego z sześciu szablonów `agents/*.md` kończy się kodem 0; wynik nazywa tego agenta, niesie jego opis i zawiera `$ARGUMENTS`.
- [ ] Opis z dwukropkiem i cudzysłowami daje poprawny YAML; szablon bez `name` albo `description` daje `BLOCKED:` i kod 1.
- [ ] `--target` na cudzym pliku daje `BLOCKED:`, kod 1 i pusty stdout, a plik się nie zmienia; na pliku seh i na brakującej ścieżce daje kod 0.
- [ ] Po `seh install --prefix x_` helper z `.seh/references/` nie wypisuje `{{prefix}}`, tylko `/x_setit-se`.
- [ ] Tylko wiersz `omp` w `hosts.json` ma `agentCommands: true`.
- [ ] `setit-se/SKILL.md` opisuje generowanie, naprawę, regenerację i zachowanie pliku użytkownika; warunkiem jest pole, a nie `id` hosta.
- [ ] PRD, `references/AGENTS.md` i `docs/guide/hosts.md` opisują to samo zachowanie; `README.md` w katalogu głównym bez zmian.
- [ ] Żadna z sześciu nazw nie jest wbudowaną komendą OMP (sprawdzone na zainstalowanej wersji).
- [ ] Probe: w repo tymczasowym z plikami z helpera `omp -p --mode json "/architect <tekst>" </dev/null` uruchamia `task` z agentem `architect`, a tekst dociera do agenta.
- [ ] podbicie do 3.6.0 (zgoda: Q7); wersja i wpis w `CHANGELOG.md` zgodne.
- [ ] `npm test` przechodzi.

### Verification

1. `node --test references/omp-adapters.test.js`
2. `node --test src/cli.test.js` (prefiks po instalacji)
3. `npm test`
4. Probe na `omp`, poza repo, z `</dev/null` (bez tego omp czeka na stdin) i limitem 60 s. Zużywa tokeny modelu; użyj agenta-atrapy, która odsyła otrzymany tekst.

### Files

- `references/omp-adapters.cjs`, `references/omp-adapters.test.js`, `references/hosts.json`, `references/AGENTS.md`
- `skills/setit-se/SKILL.md`
- `src/cli.test.js` (tylko test prefiksu)
- `docs/prd.md`, `docs/guide/hosts.md`
- `package.json`, `CHANGELOG.md`

### Depends on

Nic (pierwszy etap).

## Ograniczenia

- Bez commitów, pushy i PR. Nie ruszaj `.env`. Bez nowych zależności.
- Nie zmieniaj `README.md` w katalogu głównym, `agents/`, `src/cli.js` ani innych skilli.
- Nie zapisuj nic w `~/.omp/` ani w innym katalogu globalnym.
- Nie osłabiaj i nie usuwaj testów.
- Wersja: 3.6.0, zgoda użytkownika już jest (Q7). Innej nie ustawiaj.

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

(`README.md` = `docs/agent-commands/README.md`, wiersz 01.)
