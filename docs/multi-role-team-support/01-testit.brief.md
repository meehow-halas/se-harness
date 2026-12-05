# Brief: 01 Skill QA `testit`

Executor: agent. Repo: se-harness (npm `se-harness`, binary `seh`). Przeczytaj `AGENTS.md`/`CLAUDE.md` w roocie: PRD (`docs/prd.md`) jest normą, reguły testów, wersjonowania i CHANGELOG obowiązują.

## Kontekst
- Plan: `docs/multi-role-team-support/README.md` (decyzje Q1–Q8).
- Skille źródłowe: `skills/<name>/SKILL.md` bez prefiksu; `seh install` kopiuje do `.seh/`, `setit-se` generuje live skille z prefiksem.
- Wzór skilla bez gita/trackera, zapisującego plik w repo: `skills/designit/SKILL.md` (+ `references/design.design.md`). Wzór wejścia z kluczem: `skills/checkit/SKILL.md`.
- Lista nazw work skills: `src/cli.js:218` (`INVOKE_SKILLS`) i każde miejsce z `grep -rn learnthelesson src references skills/setit-se`.

## Nie zmieniaj
- `README.md`, agentów (`agents/`), packów, skryptów w `scripts/` (chyba że spec mówi inaczej).
- Nie usuwaj ani nie osłabiaj testów.

## Ograniczenia
- Bez commitów, pushy, PR. Bez `.env`. Bez nowych zależności i akcji zewnętrznych.
- Bump wersji (minor) tylko po zgodzie usera; bez zgody przygotuj zmianę i zostaw kryterium otwarte.
- Testy: najwęższy najpierw, potem `npm test`; raportuj faktyczny wynik.

## Definition of done
Wszystkie kryteria akceptacji ze specu spełnione i sprawdzalne (`path:line`, wynik testów).

---

## Spec (kopia)


## Goal
QA ma w seh własną ścieżkę: z zadania ze specem dostaje scenariusze testów manualnych, wpisuje wyniki, a przy niezaliczonym scenariuszu dostaje ofertę zgłoszenia błędu.

## Scope
In:
- Nowy work skill `skills/testit/SKILL.md`.
- Nowy artefakt `docs/tests/<KEY>.test.md` + szablon `references/test.test.md`.
- PRD: tabela **Skills**, sekcja `### /<prefix>testit`, **Artifact contract** (`### Test (*.test.md)`), lista guardu work skills.
- Rejestracja nazwy wszędzie, gdzie jest lista work skills (`src/cli.js:218` `INVOKE_SKILLS`, `skills/setit-se/SKILL.md` lista kopiowania, cleanup, `invokePrefix`, `commandsDir`; `references/omp-adapters.cjs`; `references/orchestration.md`; `references/AGENTS.md`; inne trafienia `grep -rn learnthelesson`).
- Minor bump `package.json` (proponowany 2.10.0) po zgodzie usera + wpis `CHANGELOG.md`.
- `docs/guide/workflow.md`: krótki opis `testit`.

Out:
- Plan testów w trackerze (Jira/ADO), nowy klucz configu, automatyczne uruchamianie testów, startowanie `runit` przez `testit`.
- Zmiany w agentach (Architect, Implementer, Reviewer…). `testit` nie jest nową rolą agenta (PRD **Non-goals**: zestaw agentów zamknięty).
- `README.md`.

## Decisions
- Q5, Q6, Q7, Q8 (README).

## Detailed plan
- Wejście: jeden klucz zadania (jak `checkit`). Spec czytany z trackera przez istniejące ścieżki (files/Jira/ADO; workspace: `<project>/<basename>`). Brak specu → `BLOCKED:` z ofertą `planit`.
- Tryb z intencji:
  - **Utwórz**: brak pliku → scenariusze z **Acceptance criteria** (także `UX:`); dla `type: bug` scenariusz z kroków reprodukcji. Każdy scenariusz: id `T<n>`, kryterium źródłowe, kroki, oczekiwany wynik, pole wyniku (`pass` / `fail` / `blocked` / puste) i notatka.
  - **Uzupełnij wyniki**: QA podaje wyniki w rozmowie; skill wpisuje je do pliku.
  - **Aktualizuj**: spec się zmienił → dopisuje/oznacza scenariusze, nie kasuje wyników.
- Przy `fail`: oferuje `/<prefix>runit` z opisem błędu (kroki, oczekiwane, faktyczne, środowisko z pliku testów); nie startuje.
- Nie używa gita, nie zmienia statusu zadania, nie pisze do trackera, specu ani logu.
- Guard work skills: brak `harness.config.json` lub niezgodny `.seh/VERSION` → jak inne work skills.
- Język: reguła Q7 (bez żargonu; termin techniczny z wyjaśnieniem).

## Acceptance criteria
- [ ] `skills/testit/SKILL.md` opisuje tryby Utwórz / Uzupełnij wyniki / Aktualizuj, wejście, `BLOCKED:` bez specu, ofertę `runit` przy `fail`, brak gita/trackera/zmiany statusu.
- [ ] `references/test.test.md` istnieje; PRD **Artifact contract** opisuje `*.test.md` (ścieżka `docs/tests/<KEY>.test.md`, zawsze w repo, frontmatter, pola scenariusza).
- [ ] PRD: wiersz `/<prefix>testit` w tabeli **Skills**, `testit` w liście guardu work skills, sekcja `### /<prefix>testit`.
- [ ] `seh install` kopiuje `skills/testit/` do `.seh/skills/testit/` (test w `src/cli.test.js`, który by padł bez tego).
- [ ] `invokePrefix` przepisuje `/<prefix>testit` (test obejmujący nową nazwę w `src/cli.test.js` lub `references/omp-adapters.test.js`, zależnie od miejsca logiki).
- [ ] Każda lista nazw work skills w `src/`, `references/`, `skills/setit-se/SKILL.md` zawiera `testit` (`grep -rn learnthelesson` vs `grep -rn testit` w tych samych listach).
- [ ] `npm test` zielony.
- [ ] Zgoda usera na minor bump; `package.json` i `CHANGELOG.md` (Added) zaktualizowane.

## Verification
- `node --test src/cli.test.js`, `node --test references/omp-adapters.test.js`, potem `npm test`.
- Agent sprawdzający: kryteria vs pliki (`path:line`).

## Files
`skills/testit/SKILL.md`, `references/test.test.md`, `docs/prd.md`, `src/cli.js`, `src/cli.test.js`, `skills/setit-se/SKILL.md`, `references/omp-adapters.cjs`, `references/omp-adapters.test.js`, `references/orchestration.md`, `references/AGENTS.md`, `docs/guide/workflow.md`, `package.json`, `CHANGELOG.md`.

## Depends on
—
