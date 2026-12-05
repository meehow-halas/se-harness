# Setit: choose harnesses before model questions
Goal: Na pierwszym (i ponownym, na prośbę) `/<prefix>setit-se` user najpierw zaznacza harnessy, których używa w projekcie (multiselect). Pytania o modele zadawane tylko dla zaznaczonych. Niezaznaczone wiersze dostają pełny config z `modelSuggest` bez pytania.
Planning: complete
Source: rozmowa (sesja z log-checkpoints, zlecenie od sesji nadrzędnej)

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | setit-harness-select | agent | planned | `npm test`; agent review kryteriów; ręczny scenariusz w `01-setit-harness-select.md` |

## Decisions
- Q1: Wybór harnessów steruje tylko pytaniami o modele. Wszystkie wiersze `references/hosts.json` nadal są zapisywane (install i generacja bez zmian w zakresie wierszy). PRD 19 zostaje w mocy, dopisujemy wyjątek dla pytań. (Rekomendacja; user: OK)
- Q2: Wybór zapisany jako nowy klucz `agents.harnesses` (lista `id` z `hosts.json`) w `harness.config.json`. Widoczny stan dla usera. (user: klucz w configu)
- Q3: Domyślne zaznaczenie przy pierwszym uruchomieniu: harnessy, których katalog (`skillsDir` / `agentsDir` / `hooksFile`) już istnieje w repo, plus `claude-code` zawsze. (user: wykryte + Claude Code)
- Q4: Przy kolejnym `setit-se` (config istnieje) multiselect tylko na prośbę usera (np. „zmień harnessy”). Zgodnie z regułą later-run: jedna zmiana naraz. (user: tylko na prośbę)
- Q5: Zmiana wersji: propozycja minor (nowy klucz configu) → `2.11.0`, wpis w `CHANGELOG.md` pod `[2.11.0]`. Wymaga zgody usera przed bumpem (CLAUDE.md). Wpis 2.10.1 nie jest otagowany, więc zgodnie z regułą 4 podnosimy numer w tym samym wpisie zamiast drugiego wpisu.

## Assumptions
- `agents.harnesses` jest kluczem projektowym (wspólnym, w `harness.config.json`), nie lokalnym. Do potwierdzenia przy zatwierdzaniu.
- Niezaznaczony harness nie traci wpisu w configu: `agents.roles.<role>.model[<id>]` wypełniony z `modelSuggest` (bez pytania), żeby gate „role model missing” nie blokował.
- Odznaczenie harnessu nie usuwa jego plików na dysku. Usuwanie nie wchodzi w zakres.
- Brak testów JS dla zachowania: flow żyje w `SKILL.md` (prompt). Weryfikacja: `npm test` (zmiana w `src/` nie planowana) plus przegląd agenta i ręczny scenariusz.
