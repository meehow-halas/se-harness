# Brief: etap 01

Wykonaj etap 01 planu `docs/separate-artifacts/` w tym repo (`seh`, npm `se-harness`: skille, agenci, rule packs i CLI dla asystentów kodowania).

## Context

- Przeczytaj najpierw `AGENTS.md` w katalogu głównym (zasady, testy, wersjonowanie) i `docs/separate-artifacts/README.md` (ustalenia F1–F7, docelowy układ, decyzje Q1–Q9, założenia). `docs/prd.md` jest normą.
- Cel planu: pliki seh leżą w osobnym repo git (root workspace), w `projects/<nazwa>/`, a repo projektu zawiera tylko kod. Bez klucza `artifacts` w `seh.workspace.json` nic się nie zmienia.
- Szukaj przed czytaniem; numery linii w planie mogą być nieaktualne.

## Spec

## 01. Test hostów

### Goal

Wiadomo, jak Claude Code, Cursor, OpenCode, OMP i Codex zachowują się w roocie, który jest repo git i ignoruje repo projektu.

### Scope

In: próbny root poza tym repo; plik `spike.md` w katalogu planu.
Out: zmiany w katalogach produktu; sprawdzenia wymagające ręcznej pracy użytkownika (wpis „nie uruchomiono”).

### Decisions

Q2 z `README.md`.

### Detailed plan

Zbuduj atrapę: root jako repo git, w nim `/app/` w `.gitignore`, a `app/` jako osobne repo z worktree w `app/.git/seh-worktrees/x`. Dla każdego hosta sprawdź:

1. Szukanie treści i plików widzi `app/` bez `.ignore` oraz z `.ignore` (`!/app/`).
2. Szukanie i edycja działają w worktree pod `app/.git/`.
3. Reguły z globem `app/**` ładują się przy pracy na plikach `app/`.
4. Reguła wskazująca `projects/app/AGENTS.md` jest odczytana; `app/AGENTS.md` lub `app/CLAUDE.md` nadal ładuje się tak jak w dzisiejszym workspace.
5. Hook `run-gate` uruchamia się w roocie.
6. `git -C app …` działa z regułami uprawnień jak dziś.

Host niedostępny na maszynie: wpis „nie uruchomiono” ze źródłem w dokumentacji. Nie instaluj hostów bez zgody.

### Acceptance criteria

- [ ] `spike.md` ma tabelę host × sześć sprawdzeń: wynik, wersja hosta, dowód (komenda i wynik).
- [ ] Każda komórka bez uruchomienia jest oznaczona jako niesprawdzona.
- [ ] `spike.md` kończy się listą ustaleń dla etapów 02 i 05, w tym czy `.ignore` wystarcza.
- [ ] `git status` tego repo pokazuje tylko pliki planu.

### Verification

`git status --short`; niezależne sprawdzenie dowodów w `spike.md`.

### Files

`docs/separate-artifacts/spike.md`. Wzór: `docs/archive/workspace/spike.md`.

### Depends on

Nic.

## Constraints

- Tylko zakres tego etapu. Nie zmieniaj `README.md` w katalogu głównym ani innych planów.
- Bez commitów, push i PR. Nie ruszaj `.env` ani danych logowania.
- Bez nowych zależności i działań zewnętrznych bez zgody użytkownika.
- Nie osłabiaj i nie usuwaj testów. Testy sprawdzają zachowanie widoczne dla wywołującego, nie kod.
- Nie podnoś wersji bez zgody użytkownika. Gdy etap zmienia katalog produktu, a bieżąca wersja jest otagowana, zgłoś to w raporcie; wpis w `CHANGELOG.md` przygotuj według `AGENTS.md`.
- Sprzeczność planu z kodem lub PRD: zatrzymaj się i zgłoś ją, nie zgaduj.

## Definition of done

Wszystkie kryteria akceptacji są spełnione, komendy z „Verification” uruchomione, a raport zawiera ich prawdziwy wynik. Kryteria zależne od użytkownika oznacz jako oczekujące.

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol

- Status is the `Status` cell of row 01 in `docs/separate-artifacts/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
