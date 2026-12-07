# 01 Kontrakt, install, migracja `.gitignore`

## Goal
`seh install` przestaje ignorować `.seh/`. Ignoruje tylko pliki per użytkownik i per klon, a istniejący `.gitignore` migruje sam.

## Scope
In:
- `docs/prd.md`: sekcje **What `seh install` writes** (`:116`), **Local user settings** (`:778`), **Binding user flow** (świeży klon działa bez `seh install`); nowa decyzja w liście decyzji: dlaczego vendorowane (przypięta wersja, działający klon, brak ping-ponga). Źródło: Q1, Q2, Q3.
- `src/cli.js`, `GITIGNORE_ENTRIES` (`:29`) i zestaw `alreadyPresent` (`:31-32`): usunąć `.seh/`, dodać `.seh/local/` (Q1, Q8).
- Migracja (Q4, Q10): istniejący `.gitignore` z linią `.seh/` w formach `.seh`, `.seh/`, `/.seh`, `/.seh/` → linia usunięta, reszta pliku bajt w bajt. Komunikat: dodaj `.seh/` do commita. Linie obce zostają w tej samej kolejności.
- Install usuwa stary cache `.seh/update-check.json`, jeśli został (Q8).
- `scripts/check-update`: cache w `.seh/local/update-check.json` (tworzy katalog, `:33` do zmiany); komunikat o update mówi, że zmiana idzie przez PR zespołowy (Q3). Fail-open bez zmian.
- Testy obok jednostki: `src/cli.test.js`, `scripts/check-update.test.js`.
- `CHANGELOG.md`: wpis pod `3.0.0` (Q9). Przed decyzją: `git fetch --tags origin` i `git tag -l 'v3*'`.

Out:
- Guard i znacznik agentów (etap 02, Q5).
- Workspace (Q7). `seh uninstall` nie rusza `.gitignore` (Q4).

## Decisions
Q1, Q2, Q3, Q4, Q8, Q9, Q10.

## Acceptance criteria
- [ ] Install w repo bez `.gitignore`: plik zawiera wpisy credentials, local config, agentów i `.seh/local/`; nie zawiera `.seh/`.
- [ ] Install w repo z `.gitignore` zawierającym `/.seh/` i obce linie: `/.seh/` usunięte, obce linie i ich kolejność bez zmian, `.seh/local/` dodane raz.
- [ ] Każda z czterech form (`.seh`, `.seh/`, `/.seh`, `/.seh/`) jest usuwana; forma dopisana przez usera (np. `.seh/**`) nie jest ruszana, a install drukuje ostrzeżenie.
- [ ] Drugi install nie dubluje wpisów i nie zmienia pliku.
- [ ] `git status` po install w repo z commitowanym `.seh/` tej samej wersji: brak zmian w `.seh/` (cache poza indeksem po uruchomieniu `check-update`).
- [ ] `git check-ignore` na `.seh/local/update-check.json` i `.seh/local/agents-version`: ignorowane; na `.seh/VERSION` i `.seh/scripts/config`: nie.
- [ ] Stary `.seh/update-check.json` usunięty przez install; cache zapisany w `.seh/local/` także gdy katalog nie istnieje.
- [ ] PRD spójne: w `docs/prd.md` nie ma zdania, że `.seh/` jest ignorowane.
- [ ] Wpis w `CHANGELOG.md` pod `3.0.0` (albo `4.0.0`, jeśli tag istnieje i user zgodził się, Q9).
- [ ] `npm test` zielony.

## Verification
`node --test src/cli.test.js scripts/check-update.test.js`, potem `npm test`. Wynik realny, z outputem.

## Files
`docs/prd.md`, `src/cli.js`, `src/cli.test.js`, `scripts/check-update`, `scripts/check-update.test.js`, `CHANGELOG.md`. `package.json` tylko gdy Q9 wymaga zmiany numeru.

## Depends on
—
