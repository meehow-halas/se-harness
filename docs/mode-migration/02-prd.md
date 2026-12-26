# 02. PRD: zakres i kontrakt migracji

## Goal

`docs/prd.md` opisuje migrację w obie strony, zanim powstanie kod, i nie trzyma jej już w **Deferred**.

## Scope

In: `docs/prd.md`.
Out: skille, skrypty, przewodnik.

## Decisions

Q1, Q3–Q8; D3–D7, D9–D17, D19, D20, D22, D23, D25–D31. Pozostałe decyzje są wewnętrzne i zostają w specyfikacjach.

## Detailed plan

1. **Deferred:** z punktu „Both workspace variants in one workspace; switching an existing workspace or moving a project’s seh files for the user” zostaje tylko pierwsza część. Dodać: powrót całego workspace do plików w projektach; przenoszenie historii git.
2. **Separate artifacts repo → Setup:** „seh leftovers” i `.seh/` w projekcie: setup proponuje `/<prefix>moveit`, gdy projekt ma `harness.config.json`; pliki seh bez configu tylko wypisuje, jak dziś (D23). Po odmowie działa jak dziś: projekt z `.seh/` nie wchodzi do rejestru, pozostałe pliki są tylko wypisane. Sam setup nadal nic nie przenosi ani nie usuwa.
   - **Detection:** projekt z własnym `.seh/` jest na liście kandydatów z dopiskiem, że wymaga przeniesienia. Dla plików w projektach nadal odpada z ostrzeżeniem.
   - **Later run:** gdy w projekcie z rejestru leży `.seh/` albo `harness.config.local.json`, setup proponuje `/<prefix>moveit` zamiast błędu rejestru.
   - **Usuwanie projektu:** setup nadal nie usuwa ostatniego projektu z rejestru. Wyjątek: robi to `/<prefix>moveit` przy powrocie, razem z plikiem `seh.workspace.json`.
   - **Zaczęta migracja:** setup sprawdza ją przed kontrolą rejestru i przed pierwszym przebiegiem i odsyła do `/<prefix>moveit` (D28).
   - **Nowe repo seh z projektem do przeniesienia:** jeden ekran startowy zamiast osobnych pytań o `git init`, commit i push oraz migrację (D30). `git init` nadal tylko po wyraźnym „tak”.
   - **No leak:** wyjątek dla trzech wierszy ochronnych w `.gitignore` projektu, które zostają po migracji (D13). seh ich tam nie dopisuje.
3. **Nowa sekcja o `/<prefix>moveit`:**
   - trzy przejścia: projekt → osobne repo; workspace z plikami w projektach → osobne repo (wszystkie projekty naraz); projekt z osobnego repo → samodzielny projekt;
   - czwarty tryb: klon, który pobrał już wykonaną migrację, w dowolną stronę (D12);
   - skąd wiadomo, w którą stronę (D22);
   - warunki: brak otwartych tasków (Q5, D9), także w worktree, na branchach i w PR zmergowanych do brancha, który nie trafił do bazy (D25); checkout projektu na branchu bazowym; projekt i repo seh nie za swoim upstreamem (D29); credentials ignorowane w miejscu docelowym;
   - kolejność: zgoda na migrację → `plan` → `copy` ze sprawdzeniem → jeden ekran i zgoda na usuwanie → `clean`; ponowne `/<prefix>moveit` wznawia od `next:` (D10, D11, D16); liczba pytań według D20;
   - co jest przenoszone, co zostaje (D5, D6, D13), po czym rozpoznawany jest plik seh i co jest niepewne (D19), że plik zmieniony po `copy` jest kopiowany ponownie, a kopia zmieniona w repo seh to konflikt;
   - config: w stronę repo seh dzieli go setup (**Old full config**), z jedną tabelą zamiast wywiadu, gdy stary config ma odpowiedzi (D14); przy powrocie `harness.config.json` powstaje z dwóch warstw zespołu, a `harness.config.local.json` z dwóch warstw użytkownika, po usunięciu wpisu z rejestru (D15);
   - powrót: zgoda na usuwanie obejmuje wyjęcie z rejestru, wiersz projektu w `.gitignore` repo seh zostaje, z `AGENTS.md` znika sekcja workspace (D17);
   - zapis zmian w projekcie: branch i PR albo commit na bazie, z ostrzeżeniem z D27;
   - co jest tylko wypisywane: credentials, których commit nie zapisze, i względne linki, które przestaną działać (D31);
   - granica wobec setupu: kto pisze rejestr, config, `AGENTS.md` i pliki generowane;
   - brak commitów i historii git (Q7, D7).
4. **Tabela skryptów:** `move-artifacts plan|copy|clean|finish`, wejście, wyjście `OK` / `UNCHANGED` / `BLOCKED:`, skutki uboczne. W wierszu `pr-state`: opcja `--delivered`, która drukuje `delivered:` także poza workspace z `artifacts` i przyjmuje wiele tasków, po jednym bloku na task (D26); bez niej jeden task i niezmienione wyjście.
5. **Tabela skilli:** wiersz `/<prefix>moveit`; ukrywany przed modelem jak pozostałe skille robocze; działa bez taska i bez agentów.
6. **Późniejszy setup pojedynczego projektu:** pusty `seh.generatedFrom` przy istniejącym configu oznacza projekt po powrocie albo przerwany setup: pełne generowanie, bez komunikatu o zmianach nazw, plus krok `AGENTS.md` / `CLAUDE.md` z pierwszego przebiegu, tylko gdy brakuje `AGENTS.md`.
7. **Decisions** w PRD: nowy punkt z powodem osobnego skilla.

## Acceptance criteria

- [ ] **Deferred** nie wymienia już przenoszenia plików i przełączania workspace na osobne repo; wymienia to, co nadal jest poza zakresem.
- [ ] Każda decyzja z listy **Decisions** ma odbicie w tekście w tym, co widzi użytkownik lub inne narzędzie; żadna nie jest zmieniona. PRD nie opisuje wewnętrznego działania skryptu (zapis skrótów, kolejność usuwania w `clean`, skąd setup czyta skill).
- [ ] PRD opisuje zmiany w **Detection** i **Later run** oraz wyjątek dla ostatniego projektu.
- [ ] Żadne inne zdanie PRD nie mówi, że setup nie potrafi przełączyć workspace albo że pliki przenosi się tylko ręcznie.
- [ ] Poza migracją zmieniają się tylko: jedna tabela zamiast wywiadu dla starego pełnego configu (D14), wiersze ignore zapisywane przed rejestrem, jeden ekran startowy przy projekcie do przeniesienia (D30), kontrola zaczętej migracji (D28), wyjątek w **No leak**, opcja `--delivered` w `pr-state` i setup przy pustym `seh.generatedFrom`. Reszta zachowania pojedynczego projektu i obu wariantów workspace zostaje.
- [ ] Zdania są konkretne: warunek, skutek, komunikat.

## Verification

Przegląd diffu; `grep -n -i "moves and deletes nothing\|switching an existing\|by hand\|left out of the list" docs/prd.md`.

## Files

`docs/prd.md`.

## Depends on

01 `done`.
