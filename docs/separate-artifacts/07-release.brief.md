# Brief: etap 07

Wykonaj etap 07 planu `docs/separate-artifacts/` w tym repo (`seh`, npm `se-harness`: skille, agenci, rule packs i CLI dla asystentów kodowania).

## Context

- Przeczytaj najpierw `AGENTS.md` w katalogu głównym (zasady, testy, wersjonowanie) i `docs/separate-artifacts/README.md` (ustalenia F1–F7, docelowy układ, decyzje Q1–Q9, założenia). `docs/prd.md` jest normą.
- Cel planu: pliki seh leżą w osobnym repo git (root workspace), w `projects/<nazwa>/`, a repo projektu zawiera tylko kod. Bez klucza `artifacts` w `seh.workspace.json` nic się nie zmienia.
- Szukaj przed czytaniem; numery linii w planie mogą być nieaktualne.

## Spec

## 07. Dokumentacja i wydanie

### Goal

Tryb jest opisany w przewodniku, a wersja i changelog są gotowe do wydania.

### Scope

In: `docs/guide/`, `docs/README.md`, `CHANGELOG.md`.
Out: testy manualne (Q9); `README.md` w katalogu głównym (osobna prośba użytkownika); tag i merge do `main` (robi użytkownik).

### Decisions

Wszystkie z `README.md`.

### Detailed plan

1. Przewodnik: `setup.md` (nowy układ, kiedy który wariant, świeży klon, przeniesienie plików ręcznie), `workflow.md`, `worktrees.md`, `trackers.md` (`depends`).
2. Sprawdź, że wpis w `CHANGELOG.md` z etapu 03 obejmuje całość etapów 03–06 i że jego wersja nie jest otagowana.
3. Przewodnik mówi wprost, że pełny przebieg na hostach nie był testowany przed wydaniem.

### Acceptance criteria

- [ ] Przewodnik opisuje oba warianty workspace zgodnie z PRD, z ograniczeniami z „Out of scope”.
- [ ] `CHANGELOG.md` i `package.json` mają tę samą, nieotagowaną wersję; jest jeden wpis na całą zmianę.
- [ ] Przewodnik nie przedstawia niesprawdzonego zachowania jako sprawdzonego.
- [ ] `npm test` przechodzi.

### Verification

`npm test`; przegląd przewodnika względem PRD.

### Files

`docs/guide/{setup,workflow,worktrees,trackers}.md`, `docs/README.md`, `CHANGELOG.md`.

### Depends on

06 `done`.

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

- Status is the `Status` cell of row 07 in `docs/separate-artifacts/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
