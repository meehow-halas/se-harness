# Artefakty seh w osobnym repo

Goal: wszystko, co należy do seh (config, specyfikacje, prompty, logi, designy, PRD, lessons, instrukcje), leży w osobnym repo git, a repo projektu zawiera tylko kod. Worktree, commity, PR-y, `/<prefix>shipit` i praca równoległa działają jak dziś.

Planning: complete

Source: rozmowa 2026-12-23

## Findings

Stan kodu 2026-12-23, wersja 3.6.0 (otagowana).

| # | Obszar | Dziś | Skutek |
|---|--------|------|--------|
| F1 | Root workspace | Wykrywany tylko bez `.git` (`scripts/lib.sh:59`, `scripts/config.cjs` `workspaceRoot`) | Root jako repo git wymaga jawnego znacznika w rejestrze |
| F2 | Pliki i kod | Jeden katalog dla obu: `project_root` (`scripts/lib.sh:46`), `ctx.work` (`scripts/task-state.cjs`) | Skrypty muszą rozróżniać katalog kodu i katalog plików seh |
| F3 | Worktree | `start-task` kopiuje pliki taska i linkuje `.seh` oraz config (`sync_launch_files`) | W nowym trybie nic z tego nie może trafić do worktree projektu |
| F4 | Commit | `commit-task` dodaje `CHANGELOG.md`, a Reviewer podaje też pliki taska | Dwa commity w dwóch repo |
| F5 | `depends` | `done` dociera do base razem z merge'em PR | W repo seh `done` byłby widoczny przed merge'em: bramka musi sprawdzać PR. Pokrewne: `docs/backlog/001-depends-gate-requires-merge.md` |
| F6 | Szukanie | ripgrep z roota pomija ignorowany katalog projektu; `.ignore` z `!/app/` to naprawia (sprawdzone na `rg`) | Setup musi pisać `.ignore`; narzędzia hostów do sprawdzenia w 01 |
| F7 | Push przy równoległych sesjach | `rebase --autostash` ruszałby niezacommitowane pliki innych sesji | Rebase w tymczasowym worktree i `git read-tree -m -u`: pliki innych sesji zostają, a kolizja jest odmową (sprawdzone na atrapie) |

## Target layout

```text
shop-seh/                     repo seh (root workspace)
├── .seh/  .claude/  …        jak dziś
├── seh.workspace.json
├── .gitignore                /app/
├── .ignore                   !/app/
├── AGENTS.md  CLAUDE.md
├── projects/app/             pliki seh projektu app
│   ├── harness.config.json
│   ├── AGENTS.md  CHANGELOG.md
│   └── docs/                 features, prompt, feature-log, designs, prd.md, lessons…
└── app/                      repo projektu: tylko kod, własny origin
```

```json
{
  "artifacts": { "dir": "projects", "commit": true, "push": true },
  "projects": { "app": "app" }
}
```

Bez klucza `artifacts` workspace i pojedynczy projekt działają dokładnie jak dziś.

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Test hostów](01-host-spike.md) | agent | done | `spike.md`: host × sprawdzenie z dowodem |
| 02 | [PRD](02-prd.md) | agent | in progress | przegląd diffu `docs/prd.md` |
| 03 | [Skrypty: dwa katalogi](03-scripts-store.md) | agent | in progress | testy zmienionych skryptów; `npm test` |
| 04 | [Commit i push repo seh](04-commit-artifacts.md) | agent | in progress | `node --test scripts/commit-artifacts.test.js`; `npm test` |
| 05 | [Setup](05-setup.md) | agent | planned | `npm test`; przegląd `setit-se` |
| 06 | [Skille i agenci](06-skills-agents.md) | agent | planned | `npm test`; przegląd ze świeżym kontekstem |
| 07 | [Dokumentacja i wydanie](07-release.md) | agent | planned | `npm test`; przegląd przewodnika względem PRD |

## Decisions

- Q1: pliki seh są commitowane na bieżącym branchu jednego checkoutu repo seh, tylko pliki danego taska, z blokadą dla równoległych sesji; PR powstaje tylko w repo projektu (użytkownik, 2026-12-23). Odrzucone: branch i PR także w repo seh; brak commitów.
- Q2: rozszerzenie workspace: root może być repo git, a config, `docs/` i `AGENTS.md` projektu leżą w `projects/<nazwa>/`; repo projektu jest ignorowanym podkatalogiem (użytkownik, 2026-12-23). Odrzucone: tryb jednego projektu z plikami w roocie.
- Q3: commit i push repo seh mają osobny przełącznik, domyślnie włączony; bez `origin` tylko commit; odrzucony push: fetch i rebase, przy konflikcie `BLOCKED:`, nigdy force (użytkownik, 2026-12-23). Odrzucone: push ręczny; wspólne ustawienia z `agents.git`.
- Q4: `CHANGELOG.md` pisany przez seh leży w `projects/<nazwa>/`; istniejące `CHANGELOG.md`, `AGENTS.md` i `CLAUDE.md` projektu seh tylko czyta (użytkownik, 2026-12-23). Odrzucone: changelog w repo projektu; pytanie w setupie.
- Q5: siedem etapów (użytkownik, 2026-12-23). Odrzucone: pięć etapów; prototyp jako etap 01.
- Q6: tryb dotyczy całego workspace, nie pojedynczego projektu (rekomendacja; wynika z Q2).
- Q7: w tym trybie `depends` przechodzi, gdy task jest `done` **i** jego PR jest zmergowany; gdy operacja `pr` albo git są wyłączone, wystarczy `done` (rekomendacja; zachowuje dzisiejsze znaczenie, F5).
- Q8: `done` jest zapisywane po ostatniej włączonej operacji git projektu, jak dziś przy trackerze ze `status` ON. Nieudany PR nie zostawia w repo seh taska `done` (rekomendacja).
- Q9: plan nie zawiera testów manualnych; użytkownik sprawdzi tryb w codziennej pracy, a problemy poprawi jako osobne bugi (użytkownik, 2026-12-23). Odrzucone: przebieg ręczny jako warunek wydania.

## Assumptions

- Nazwa brancha zostaje nazwą taska (`001-login`), bo na niej opierają się skrypty. Treść PR nie wspomina o seh, plikach specyfikacji ani wyniku review.
- Podbicie wersji zostaje w repo projektu, bo wynika z reguł projektu, nie z seh.
- Przenoszenie plików z istniejących projektów i workspace jest poza zakresem; setup wykrywa je i mówi, co przenieść ręcznie.
- Zmiana jest zgodna wstecz, więc poziom to minor (3.7.0 lub następny wolny). Zgoda użytkownika jest potrzebna przed etapem 03, bo to pierwsza zmiana w katalogach produktu, a 3.6.0 jest otagowane.
- Etap 02 startuje po zakończeniu `docs/change-round/`: wspólne pliki to `scripts/task-state.cjs`, skille i agenci.

## Out of scope

- Testy manualne (Q9).
- PR-y i branche w repo seh.
- Mieszanie obu trybów w jednym workspace; przełączanie istniejącego workspace.
- Automatyczne klonowanie repo projektów po sklonowaniu repo seh.
- Git submodules.
