# Brief 03. Skrypt `move-artifacts` do repo seh

Wykonaj etap 03 planu `docs/mode-migration/` w repo se-harness (`seh`: skille, agenci, reguły i skrypty dla asystentów kodowania). Pracuj w katalogu głównym repo.

## Kontekst

Plan zmienia nazwę skilla setupu `setit-se` na `setit` i dodaje skill `moveit`, który przenosi pliki seh między projektem a osobnym repo seh (`artifacts` w `seh.workspace.json`), w obie strony. Dziś setup tylko wypisuje znalezione pliki seh, a `scripts/workspace.cjs` odrzuca projekt z własnym `.seh/`. Ten etap daje sam skrypt; skill i setup użyją go w etapie 04. Wzorce: `scripts/commit-artifacts` z `.cjs` (kontrole ścieżek, credentials), `scripts/task-state.cjs` (spec i status), `scripts/pr-state` (`delivered_in`), `references/omp-adapters.cjs` i `references/codex-adapters.cjs` (pliki wygenerowane), `scripts/lib.sh` (kontrakt wyjścia), `test/helpers.js` i `test/workspace.js` (atrapy).

Przeczytaj najpierw:
- `AGENTS.md` (zasady repo, testy, wersje);
- `docs/mode-migration/03-move-script.md`: specyfikacja tego etapu, w całości. To ona mówi, co zrobić, jakie są kryteria i które testy uruchomić;
- `docs/mode-migration/README.md`: **Findings**, **Decisions** (Q1–Q10, D1–D33), **Out of scope**;
- `docs/prd.md`, części o workspace, `artifacts` i setupie. PRD wygrywa z innymi dokumentami; sprzeczność z planem zgłoś, nie rozstrzygaj sam.

## Ograniczenia

- Bez commitów, pushów i PR. Nie dotykaj plików `.env` ani credentials.
- Bez nowych zależności i zewnętrznych działań (`git fetch` tego repo wolno). Bez zmian w `.claude/worktrees/`, `docs/archive/` i w `README.md` w katalogu głównym.
- Testy sprawdzają zachowanie widoczne dla wywołującego, nie treść kodu. Nie osłabiaj istniejących testów.
- Atrapy tylko w katalogu tymczasowym, nigdy w tym repo ani w projekcie użytkownika. Komendy `seh` uruchamiaj z lokalnego repo: `node <repo>/src/cli.js` (D33), nie przez `npx`.
- Uruchamiaj tylko testy ze specyfikacji. Nie rozszerzaj zakresu; braki w specyfikacji opisz w raporcie.
- Pliki produktu i PRD są po angielsku, pliki planu po polsku.

## Status protocol

- Status is the `Status` cell of row 03 in `docs/mode-migration/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Roles

- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Definition of done

Każde kryterium ze specyfikacji jest spełnione z dowodem albo opisane jako niespełnione; testy z **Verification** uruchomione, z prawdziwym wynikiem w raporcie. Kryterium oznaczone „user consent” zostaw otwarte.
