# 01. PRD

## Goal

`docs/prd.md` opisuje cztery warstwy configu w trybie `artifacts`, zanim powstanie kod.

## Scope

In: `docs/prd.md`.
Out: skrypty, skille, referencje, przewodnik.

## Decisions

Q1–Q20, tabela **Podział kluczy** i **Kontrakt dla sehd** z `README.md`.

## Detailed plan

1. **Separate artifacts repo** (Layout): układ plików, `harness.config.project.json` w tabeli „Where each file is”, wspólny `harness.config.json` w roocie. Root nadal nie jest projektem.
2. Nowa podsekcja **Shared config**: kolejność czterech warstw, listy kluczy obu plików lokalnych, łączenie, tracker według `kind`, dodawane reguły ról, usuwanie, brakujące pliki, plik w złym miejscu, stary plik. Podział kluczy: zasada (trzy grupy) i link do tabeli w `references/harness.config.md`, bez jej kopii. To norma także dla sehd, z regułą wykrywania (najpierw rejestr z `artifacts`) i zdaniem, że pliki są jedynym kontraktem, bez API (Q18).
3. **Setup** i **`/<prefix>setit-se` (detail)**: co jest pytane raz, a co w projekcie; stary config jako podpowiedzi; zapis później. Zdania „There is no shared or inherited team config” i o modelach pisanych do każdego configu zostają tylko dla wariantu bez `artifacts`.
4. **Work** (Guard), **Scripts** (`config`, `commit-artifacts`, wybór projektu z katalogu artefaktów), **Local user settings** (drugi plik lokalny tylko w tym trybie), **Runtime config and generated files**.
5. **Decisions**: nowa decyzja z powodem i odrzuconymi opcjami; uzupełnienie decyzji 40.
6. **Deferred**: wpis „Shared or inherited config defaults across workspace projects” ograniczony do workspace bez `artifacts`, z powodem (root nie jest repo git).

## Acceptance criteria

- [x] PRD opisuje grupy kluczy i wskazuje tabelę w `references/harness.config.md` jako jedyną; sama tabela powstaje w etapie 02.
- [x] PRD opisuje kolejność, usuwanie trackera, brak każdego z plików i stary plik.
- [x] PRD podaje kolejność wykrywania i to, że root z `artifacts` nigdy nie jest projektem.
- [x] Wpis w Deferred dotyczy tylko workspace bez `artifacts`.
- [x] Opis pojedynczego projektu i workspace bez `artifacts` nie zmienia znaczenia.
- [x] Żadne zdanie PRD nie przeczy nowej podsekcji (przegląd `grep -n 'harness\.config\|generatedFrom\|shared' docs/prd.md`).

## Verification

Przegląd `git diff docs/prd.md` ze świeżym kontekstem względem `README.md`.

## Files

`docs/prd.md`. Wersja i changelog: bez zmian (tylko dokumentacja).

## Depends on

Brak.
