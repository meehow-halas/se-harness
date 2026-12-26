# Brief 04. Skille, agenci, przewodnik

Wykonaj etap 04 planu `docs/shared-config/` w repo se-harness (`seh`: skille, agenci, reguły i skrypty dla asystentów kodowania). Pracuj w katalogu głównym repo.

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
- `npm test` uruchom raz, w tle, na końcu. Nie zmieniaj głównego `README.md`.

## Status protocol

- Status is the `Status` cell of row 04 in `docs/shared-config/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Definition of done

Każde kryterium ze specyfikacji jest spełnione i ma dowód, a kroki z **Verification** są wykonane z podanym wynikiem. Przeglądy „ze świeżym kontekstem” robi orkiestrator.

## Specyfikacja (kopia `docs/shared-config/04-skills-docs.md`)

## 04. Skille, agenci, przewodnik

### Goal

Instrukcje dla agentów i użytkowników wskazują właściwy z czterech plików.

### Scope

In: `AGENTS.md` (jedna reguła), `references/`, `skills/` poza `setit-se`, `agents/`, `docs/guide/`, `docs/README.md`.
Out: główny `README.md` (zmiana tylko na prośbę użytkownika); repo se-harness-desktop.

### Decisions

Q2, Q7, Q10–Q13, Q18, Q20.

### Detailed plan

1. `references/orchestration.md`, **Separate artifacts repo**:
   - jedna reguła mapowania: „`harness.config.json`” w skillu lub agencie znaczy w tym trybie plik z podziału kluczy; odczyt zawsze przez `.seh/scripts/config`;
   - strażnik: wersja raz z pliku wspólnego, plik projektu osobno dla każdego;
   - tabela katalogów: `harness.config.project.json`;
   - **Saving seh files**: `harness.config.json` z roota może iść z wywołaniem, które go zmieniło, z `--message`;
   - X4: cztery możliwe miejsca zapisu.
2. `agents/*.md`: mapowanie trackera zapisane na prośbę idzie do pliku projektu. Zmieniać tylko zdania, których reguła z punktu 1 nie obejmuje.
3. `skills/grillit`: `model` do wspólnego (raz) albo lokalnie, `consult` według Q12, `members` do projektu; lista plików dla `commit-artifacts`.
4. `skills/learnthelesson`, reguły ról (`rules`, `checklist`) w trybie `artifacts`:
   - nowa reguła: domyślnie do pliku projektu, do wspólnego tylko gdy lekcja dotyczy wszystkich projektów. Bez dodatkowego pytania: plik widać w kolumnie **Target file** tabeli akceptacji;
   - zmiana, usunięcie i rozstrzygnięcie sprzeczności: `config` pokazuje jedną listę bez źródła, więc skill szuka reguły w obu plikach i zmienia ten, w którym ona jest (oba, gdy jest w obu). To jedyny wyjątek od odczytu przez `config`;
   - reguła wspólna: przed zmianą powiedzieć, że dotyczy wszystkich projektów. W jednym projekcie nie da się jej wyłączyć (Q2); można ją usunąć ze wspólnego i wpisać do pozostałych projektów;
   - **Save**: wspólny plik tylko w pierwszym wywołaniu `commit-artifacts`, jak root `AGENTS.md`.
5. `skills/scopeit` i pozostałe skille: sprawdzić strażnik i zdanie o `product`.
6. `references/AGENTS.workspace.md`, `AGENTS.project.md`: układ w wariancie `artifacts` („the root has none” przestaje być prawdą). `AGENTS.md`, `BLOCKED.md`: tylko gdy coś przeczy.
7. `docs/guide/setup.md` (**Separate seh repo**, **Local user settings**, ręczne przenoszenie plików, wymuszenie reinstalacji), `lessons.md`, `trackers.md`, `brainstorm.md`, `hosts.md`, `worktrees.md`: tam, gdzie opisują ten tryb.
8. `docs/README.md`: plan w **Active work**, a po zamknięciu w **Archive**.
9. Końcowy `grep -rn 'harness\.config'` poza `docs/archive/` i `.claude/`: każde trafienie sprawdzone. `src/cli.js` pozostaje bez zmian, bo komunikat po instalacji jest poprawny także dla pliku w roocie.
10. `AGENTS.md` (**Versioning**): zmiana formatu plików w repo użytkownika (nazwy, położenie, klucze, łączenie) ma w `CHANGELOG.md` wpis `File format:`, bo czytają je też inne narzędzia. Zmiana łączenia aktualizuje `test/config-cases.json`.
11. `CHANGELOG.md`: wpis 3.7.0.

### Acceptance criteria

- [ ] Strażnik opisuje jedno porównanie wersji na workspace i brak pliku jednego projektu, który nie zatrzymuje innych.
- [ ] Każdy skill, który zapisuje config (`grillit`, `learnthelesson`, agenci przy mapowaniu trackera), ma wskazany plik i sposób zapisu w repo seh.
- [ ] `learnthelesson` mówi, w którym pliku szukać reguły roli przy zmianie i usuwaniu, ostrzega przed zmianą wspólnej i zapisuje wspólny plik raz.
- [ ] Szablony `AGENTS.*` w wariancie `projects` nie zmieniają treści.
- [ ] Przewodnik pokazuje oba pliki zespołu i oba lokalne, kolejność, przykład nadpisania i `"tracker": null`.
- [ ] Żadne trafienie z punktu 9 nie przeczy PRD.
- [ ] `AGENTS.md` ma regułę `File format:`, a wpis 3.7.0 ją stosuje.
- [ ] `package.json` i `CHANGELOG.md` mają 3.7.0, jeden wpis.

### Verification

1. `npm test`: jedyny pełny przebieg w całym planie, w tle; bez nowych testów automatycznych
2. Przegląd ze świeżym kontekstem: PRD, `orchestration.md`, skille i przewodnik nie przeczą sobie w sprawie miejsca kluczy.

### Files

`AGENTS.md`, `references/{orchestration.md,AGENTS.workspace.md,AGENTS.project.md,AGENTS.md,BLOCKED.md}`, `skills/{grillit,learnthelesson,scopeit}/SKILL.md`, `agents/*.md`, `docs/guide/*.md`, `docs/README.md`, `CHANGELOG.md`.

### Depends on

03 `done`.
