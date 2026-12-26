# Brief 01. PRD

Wykonaj etap 01 planu `docs/shared-config/` w repo se-harness (`seh`: skille, agenci, reguły i skrypty dla asystentów kodowania). Pracuj w katalogu głównym repo.

## Kontekst

Workspace z kluczem `artifacts` w `seh.workspace.json` trzyma pliki seh w osobnym repo. Ten plan wprowadza tam wspólny config zespołu i cztery warstwy: `<root>/harness.config.json`, `<artifacts.dir>/<projekt>/harness.config.project.json`, `<root>/harness.config.local.json`, `<artifacts.dir>/<projekt>/harness.config.project.local.json`. Późniejsza wygrywa. Pojedynczy projekt i workspace bez `artifacts` działają bez zmian.

Przeczytaj najpierw:
- `AGENTS.md` (zasady repo, testy, wersje);
- `docs/shared-config/README.md`: **Findings**, **Podział kluczy**, **Decisions** (Q1–Q20, Q16 wycofane), **Kontrakt dla sehd**;
- `docs/prd.md`, części o `artifacts` i configu. PRD wygrywa z innymi dokumentami; sprzeczność z planem zgłoś, nie rozstrzygaj sam.

## Ograniczenia

- Bez commitów, pushów i PR. Nie dotykaj plików `.env` ani credentials.
- Bez nowych zależności i zewnętrznych działań. Bez zmian w repo se-harness-desktop, `.claude/worktrees/` i `docs/archive/`.
- Nie rozszerzaj zakresu. Czego brakuje w specyfikacji, opisz w raporcie.
- Zmieniasz tylko `docs/prd.md`. Tabeli kluczy nie kopiuj do PRD.

## Status protocol

- Status is the `Status` cell of row 01 in `docs/shared-config/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Definition of done

Każde kryterium ze specyfikacji jest spełnione i ma dowód, a kroki z **Verification** są wykonane z podanym wynikiem. Przeglądy „ze świeżym kontekstem” robi orkiestrator.

## Specyfikacja (kopia `docs/shared-config/01-prd.md`)

## 01. PRD

### Goal

`docs/prd.md` opisuje cztery warstwy configu w trybie `artifacts`, zanim powstanie kod.

### Scope

In: `docs/prd.md`.
Out: skrypty, skille, referencje, przewodnik.

### Decisions

Q1–Q20, tabela **Podział kluczy** i **Kontrakt dla sehd** z `README.md`.

### Detailed plan

1. **Separate artifacts repo** (Layout): układ plików, `harness.config.project.json` w tabeli „Where each file is”, wspólny `harness.config.json` w roocie. Root nadal nie jest projektem.
2. Nowa podsekcja **Shared config**: kolejność czterech warstw, listy kluczy obu plików lokalnych, łączenie, tracker według `kind`, dodawane reguły ról, usuwanie, brakujące pliki, plik w złym miejscu, stary plik. Podział kluczy: zasada (trzy grupy) i link do tabeli w `references/harness.config.md`, bez jej kopii. To norma także dla sehd, z regułą wykrywania (najpierw rejestr z `artifacts`) i zdaniem, że pliki są jedynym kontraktem, bez API (Q18).
3. **Setup** i **`/<prefix>setit-se` (detail)**: co jest pytane raz, a co w projekcie; stary config jako podpowiedzi; zapis później. Zdania „There is no shared or inherited team config” i o modelach pisanych do każdego configu zostają tylko dla wariantu bez `artifacts`.
4. **Work** (Guard), **Scripts** (`config`, `commit-artifacts`, wybór projektu z katalogu artefaktów), **Local user settings** (drugi plik lokalny tylko w tym trybie), **Runtime config and generated files**.
5. **Decisions**: nowa decyzja z powodem i odrzuconymi opcjami; uzupełnienie decyzji 40.
6. **Deferred**: wpis „Shared or inherited config defaults across workspace projects” ograniczony do workspace bez `artifacts`, z powodem (root nie jest repo git).

### Acceptance criteria

- [ ] PRD opisuje grupy kluczy i wskazuje tabelę w `references/harness.config.md` jako jedyną; sama tabela powstaje w etapie 02.
- [ ] PRD opisuje kolejność, usuwanie trackera, brak każdego z plików i stary plik.
- [ ] PRD podaje kolejność wykrywania i to, że root z `artifacts` nigdy nie jest projektem.
- [ ] Wpis w Deferred dotyczy tylko workspace bez `artifacts`.
- [ ] Opis pojedynczego projektu i workspace bez `artifacts` nie zmienia znaczenia.
- [ ] Żadne zdanie PRD nie przeczy nowej podsekcji (przegląd `grep -n 'harness\.config\|generatedFrom\|shared' docs/prd.md`).

### Verification

Przegląd `git diff docs/prd.md` ze świeżym kontekstem względem `README.md`.

### Files

`docs/prd.md`. Wersja i changelog: bez zmian (tylko dokumentacja).

### Depends on

Brak.
