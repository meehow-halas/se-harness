# Komendy agentów na OMP

Goal: na OMP użytkownik wywołuje agenta seh wprost przez `/architect <zadanie>`, tak jak przez `@architect` w Claude Code i OpenCode albo `/architect` w Cursorze. Komendy generuje `/<prefix>setit-se`.

Planning: complete

Source: rozmowa 2026-12-21 (wywoływanie agentów przez `@` / `/` na różnych hostach)

## Findings

Sprawdzone 2026-12-21. „Probe” = uruchomienie w repo testowym z agentem `architect`, który odsyła otrzymany tekst.

| Host | Wywołanie agenta | Dowód | Praca w seh |
|------|------------------|-------|-------------|
| Claude Code | `@` + wybór z listy albo `@agent-architect` | dokumentacja (code.claude.com, sub-agents); bez probe | brak |
| Cursor | `/architect` | dokumentacja i probe, cursor-agent 2026.12.15 | brak |
| OpenCode | `@architect` | probe, 2.3.0; opisane w dokumentacji v1, w aktualnej nie znaleziono | brak |
| OMP | brak własnej składni: `@architect` to plik (`File not found`) | probe, 19.8.6 | **komenda `.omp/commands/architect.md`**: probe potwierdził, że uruchamia agenta przez `task` i przekazuje tekst |
| Codex | zdaniem („użyj agenta architect”); składni `@` ani `/` nie znaleziono w dokumentacji (`/agent` przełącza wątki) | dokumentacja; bez probe (CLI nie zainstalowane) | brak |

OMP ma własny precedens: `/review` każe sesji głównej wywołać `task` z `agent: "reviewer"` (`docs/slash-command-internals.md`, v19.8.6).

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Komendy agentów na OMP](01-omp-agent-commands.md) | agent | done | `node --test references/omp-adapters.test.js`; `npm test`; probe na `omp` |

## Decisions

- Q1: komendy dostaje wszystkich sześciu agentów: architect, designer, critic, implementer, consultant, reviewer (jak na innych hostach, bez listy wyjątków; użytkownik, 2026-12-21).
- Q2: tylko OMP. Claude Code, Cursor i OpenCode mają własne wywołanie, a Codex nie ma katalogu komend w projekcie (wynika z Findings).
- Q3: nazwa bez prefiksu, `/architect`, równa nazwie agenta (tak podał użytkownik; tak samo działa Cursor).
- Q4: sterowanie polem `agentCommands: true` w wierszu `hosts.json`, bez warunku na `id` (zasada z PRD: host = wiersz + adapter).
- Q5: treść komendy tworzy helper `references/omp-adapters.cjs`, a nie sam opis w skillu, bo helper da się przetestować.
- Q6: jeden etap; zmiany są małe i zależne od siebie.
- Q7: wersja 3.5.0 → 3.6.0 (minor: nowe zachowanie, zgodne wstecz; `v3.5.0` jest otagowane; zgoda użytkownika razem z planem, 2026-12-21).

## Assumptions

- Plik `.omp/commands/<rola>.md`, którego seh nie napisał, zostaje nietknięty; setup mówi o nim użytkownikowi i pisze pozostałe.
- Komenda bez tekstu pyta o zadanie i nie uruchamia agenta.
- Wywołanie wprost omija pipeline skilli (bramki, kolejność etapów), tak samo jak `@architect` na innych hostach. Pełną ścieżkę dają nadal skille `/_planit`, `/_doit`, `/_checkit`.
- `seh uninstall` zostawia te pliki, jak inne pliki wygenerowane przez setup.

## Result

2026-12-21, 3.6.0: all criteria PASS in an independent check. Accepted by the user: OMP splits command arguments, so quotes around a word or phrase are dropped and repeated spaces become one (seen in the probe for quotes, from the OMP source for spaces).
