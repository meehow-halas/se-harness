# Runda zmian po implementacji

Goal: gdy użytkownik zgłasza poprawkę do taska w `implemented` albo `in review`, `/<prefix>planit` dopisuje ją do specyfikacji, a `/<prefix>doit` i `/<prefix>runit` wykonują tylko tę zmianę. Dziś doit odmawia: `BLOCKED: task is already implemented…`.

Planning: complete

Source: docs/archive/backlog/planit-reset-status-after-implemented.md

## Findings

Stan kodu 2026-12-21. Backlog jest z 2026-12-11, sprzed 3.5.0.

- Po `todo` status zmienia tylko `scripts/set-status` (`FROM` w `scripts/task-state.cjs`). Do `in progress` wraca się dziś wyłącznie z `in review` z otwartym ❌.
- Odmowa doit: `skills/doit/SKILL.md:83`.
- `/<prefix>designit` ma już podobną drogę: zapisuje w logu `ux change:`, status zostaje, ale poprawka czeka na review z ❌.
- Planit uruchamia Architekta w głównym checkoucie i nie podaje `Worktree:`. Po `start-task` pliki taska są w worktree, więc dziś zmieniłby złą kopię albo jej nie znalazł.
- Bramka `depends` czyta `done` (na trackerze `blocker`), więc powrót do `in progress` jej nie psuje. Ryzyko z backlogu nie dotyczy wybranego rozwiązania.

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Runda zmian](01-change-round.md) | agent | in progress | `node --test scripts/set-status.test.js scripts/run-gate.test.js`; `npm test` |

## Decisions

- Q1: runda zmian z logu: wiersz `spec change:` pozwala `set-status` wrócić do `in progress`; status nie wraca do `todo` i nie ma nowego statusu (użytkownik, 2026-12-21). Bez zmian w configu i mapowaniu; na trackerze to przejście znane z rund po ❌ albo jego odpowiednik z `implemented`.
- Q2: `ux change:` z `/<prefix>designit` otwiera taką samą rundę (użytkownik, 2026-12-21).
- Q3: task w `done` nie przyjmuje zmian; poprawka to nowy task z `relates`. Tak działa już designit (z kodu).
- Q4: zgoda na zmianę specyfikacji według obecnej reguły Architekta **Existing spec**: `interactive` pyta, `autonomous` zapisuje oryginał w logu (z kodu).
- Q5: log implementacji zostaje; jest tylko dopisywany (z kodu).
- Q6: jeden etap: skrypt bez tekstów skilli niczego nie daje użytkownikowi.
- Q7: wersja: dopis do wpisu 3.6.0 w `CHANGELOG.md`, jeśli `v3.6.0` nie jest jeszcze otagowane; inaczej minor 3.7.0 za zgodą użytkownika.

## Assumptions

- Workflow Jira/ADO pozwala przejść z `codeReview` do `inProgress`. Gdy nie, skrypt trackera odmawia jak dziś, a status się nie zmienia.
- Etap startuje po zamknięciu planu `docs/agent-commands/`: jego niezacommitowane zmiany są w tych samych plikach (`docs/prd.md`, `references/AGENTS.md`, `CHANGELOG.md`).
