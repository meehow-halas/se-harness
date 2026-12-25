# 06. Skille i agenci

## Goal

Pełny przepływ, od planit do shipit, pisze pliki seh w katalogu artefaktów i zapisuje je w repo seh, a do projektu trafia tylko kod.

## Scope

In: `references/orchestration.md`, `references/session-fanout.md`, `agents/`, skille robocze.
Out: setup (05), nowe skille i role.

## Decisions

Q1, Q3, Q4, Q7, Q8 z `README.md`; PRD.

## Detailed plan

1. **R10**: przy `artifacts` ścieżki seh wskazują katalog artefaktów, a kod i testy katalog projektu lub worktree. Każde uruchomienie agenta dostaje `Artifacts dir: <abs>` obok `Project:` i `Project dir:`. Reguła jest w jednym miejscu, agenci tylko do niej odsyłają.
2. **Architekt, Designer, Critic, Consultant**: pliki taska i designy z `Artifacts dir`, nigdy z worktree.
3. **Implementer**: kod w worktree, log i status w katalogu artefaktów. Po `implemented` woła `commit-artifacts`.
4. **Reviewer**: kolejność z PRD. `commit-task` dostaje tylko kod i pliki wersji, a pliki taska i ścieżki z `close-task` trafiają do `commit-artifacts`. Raport z ❌ też jest zapisywany. Treść PR: krótki opis zmiany i klucz taska.
5. **Skille**: planit, designit, scopeit, grillit, testit, learnthelesson i shipit (raport) wołają `commit-artifacts` po swoim zapisie. `BLOCKED:` z niego nie cofa pracy: raport podaje powód i sposób ponowienia.
6. **Fan-out**: bez zmian w planowaniu. Dzieci dzielą checkout repo seh i pracują tylko na plikach swojego taska. Bramka `depends` przez `dep-state`.
7. **shipit** nie wymaga `commit` ani `push` repo seh; wyłączone operacje wymienia w raporcie.

## Acceptance criteria

- [x] Każde miejsce, które nazywa `docs/…`, config albo changelog, ma w nowym trybie jednoznaczny katalog.
- [x] Żaden tekst nie każe podać `commit-task` pliku seh w tym trybie.
- [x] Każdy zapis artefaktów ma dokładnie jedno wskazane miejsce wywołania `commit-artifacts`.
- [x] `done` pojawia się po ostatniej włączonej operacji git projektu; nieudany PR zostawia task w `in review`.
- [x] Agent uruchomiony bez `Artifacts dir:` w tym trybie zatrzymuje się z `BLOCKED:`.
- [x] Świeży recenzent potwierdza, że pojedynczy projekt i dzisiejszy workspace mają niezmienione zachowanie.
- [x] `npm test` przechodzi.

## Verification

1. `npm test`
2. `grep -rnE 'docs/(features|prompt|feature-log|designs|lessons|tests|run-reports|brainstorm)|CHANGELOG' agents skills references`: każde trafienie zgodne z R10.
3. Przegląd diffu ze świeżym kontekstem.

## Files

`references/{orchestration.md,session-fanout.md,AGENTS.md}`, `agents/*.md`, `skills/{planit,designit,doit,checkit,runit,shipit,scopeit,grillit,testit,learnthelesson,startit}/SKILL.md`, `CHANGELOG.md`.

## Depends on

05 `done`.
