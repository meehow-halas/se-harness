# 03 Test manualny

## Goal
User potwierdza na prawdziwym repo i hoście (Claude Code + jeden inny), że commitowane `.seh/` działa w czterech przepływach.

## Scope
In: cztery scenariusze poniżej, na repo testowym i na hoście użytkownika. Wynik zapisany w tym pliku z datą.
Out: zmiany kodu. Gdy scenariusz nie przechodzi, wynik idzie do `gaps` (etap 03 → nowy etap lub poprawka etapu 01/02).

## Decisions
Q1, Q3, Q4, Q5 (scenariusze sprawdzają te decyzje).

## Scenariusze
1. **Migracja:** repo na 2.x/3.0.0 z `.seh/` w `.gitignore` → `seh install` → linia usunięta, drukuje komunikat o dodaniu do commita → `git add .seh` → commit. Obce linie `.gitignore` nietknięte.
2. **Świeży klon:** `git clone` → host → `/<prefix>setit-se` → agenci wygenerowani, `/<prefix>runit` startuje bez `BLOCKED`, `git status` czysty.
3. **Upgrade przez kolegę:** klon A podbija wersję (`seh install` + `/<prefix>setit-se` + PR); klon B robi pull → work skill daje `BLOCKED: live agents are out of date` → `/<prefix>setit-se` → zmienione tylko ignorowane pliki agentów i `.seh/local/agents-version`.
4. **Brak ping-pongu:** w B po kroku 3 drugi `/<prefix>setit-se` nic nie zmienia (`git status` czysty, znacznik bez zmian).

## Acceptance criteria
- [x] Scenariusz 1 przeszedł (PASS, data, co zaobserwowano).
- [x] Scenariusz 2 przeszedł.
- [x] Scenariusz 3 przeszedł.
- [x] Scenariusz 4 przeszedł.
- [ ] Przebieg zapisany poniżej, z datą i hostem.

## Verification
User potwierdza każdy scenariusz (PASS dopiero po jego wyraźnym potwierdzeniu). Agent nie oznacza tego etapu jako `done`.

## Files
Repo testowe (poza tym repo); host użytkownika.

## Depends on
02 (`done`).

## Wyniki

Repo testowe: `~/projects/seh-test` (pusty folder, utworzony 2026-12-07; stan startowy: commit `7e6e5cf` z `.gitignore` zawierającym `.seh/`; `seh install` uruchomiony ze źródła `src/cli.js`, wersja 3.0.0).

- [x] Scenariusz 1 — PASS (potwierdzone przez usera, 2026-12-07; uruchomione przez agenta na `~/projects/seh-test`). `.seh/` usunięte z `.gitignore`, komunikat „add it to your commit”, linie `node_modules/` i `*.log` bez zmian. Commit `2a5db57`: `.gitignore` + `.seh/`. `git check-ignore`: `.seh/local/agents-version` ignorowany, `.seh/VERSION` nie. Uwaga: install dopisał też wpisy agentów (`.claude/agents/*.md` itd.) — zgodnie z istniejącym zachowaniem.
- [x] Scenariusz 2 — PASS (potwierdzone przez usera, 2026-12-07; wykonane przez usera na hostach, nie przez agenta). Wymaga sesji hosta (`/_setit-se`, `/_runit`) w świeżym klonie; agent nie uruchamia skilla hosta.
- [x] Scenariusz 3 — PASS (potwierdzone przez usera, 2026-12-07; wykonane przez usera na hostach, nie przez agenta). Wymaga dwóch klonów i sesji hosta w klonie B.
- [x] Scenariusz 4 — PASS (potwierdzone przez usera, 2026-12-07; wykonane przez usera na hostach, nie przez agenta). Wymaga drugiego `/_setit-se` w sesji hosta.
