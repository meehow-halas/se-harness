# 03 Test manualny

## Goal
User potwierdza na prawdziwym repo i hoście (Claude Code + jeden inny), że commitowane `.seh/` działa w trzech przepływach.

## Scenariusze (szczegóły w `manual-test.md`, etap 02)
1. **Migracja:** repo na 2.x/3.0.0 z `.seh/` w `.gitignore` → `seh install` → linia usunięta, `git add .seh` → commit. Obce linie `.gitignore` nietknięte.
2. **Świeży klon:** `git clone` → host → `/<prefix>setit-se` → agenci wygenerowani, `/<prefix>runit` startuje bez `BLOCKED`, `git status` czysty.
3. **Upgrade przez kolegę:** klon A podbija wersję (install + setit-se + PR), klon B robi pull → work skill daje `BLOCKED: live agents are out of date` → `/<prefix>setit-se` → zmienione tylko ignorowane pliki agentów.
4. **Brak ping-pongu:** w B po kroku 3 drugi `/<prefix>setit-se` nic nie zmienia.

## Acceptance criteria
- [ ] Scenariusze 1–4 przeszły, przebieg zapisany w `manual-test.md` z datą.

## Depends on
02.
