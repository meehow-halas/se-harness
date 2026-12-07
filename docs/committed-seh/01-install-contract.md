# 01 Kontrakt, install, migracja `.gitignore`

## Goal
PRD opisuje `.seh/` jako commitowane. `seh install` przestaje ignorować `.seh/`, ignoruje tylko pliki per klon i migruje istniejące `.gitignore`.

## Scope
In:
- `docs/prd.md`: **What `seh install` writes** (`:116`), **Local user settings** (`:778`), **Binding user flow** (świeży klon: bez `seh install`), nowa decyzja w liście decyzji (dlaczego vendorowane: przypięta wersja, działający klon, brak ping-ponga).
- `src/cli.js` `GITIGNORE_ENTRIES`: bez `.seh/`; dodać `.seh/local/` (O1).
- Migracja (D4, O4): istniejący `.gitignore` z linią `.seh/` w uznanych formach → linia usunięta, reszta pliku bajt w bajt. Komunikat: dodaj `.seh/` do commita.
- Install usuwa stary cache `.seh/update-check.json`, jeśli został (przenosiny w O1).
- `scripts/check-update`: cache w `.seh/local/update-check.json` (tworzy katalog); komunikat o update mówi o PR zespołowym (D3).
- Testy obok jednostki: `src/cli.test.js`, `scripts/check-update.test.js`.
- `CHANGELOG.md`: wpis `3.0.0` (O3: `3.0.0` bez tagu; przy istniejącym tagu `4.0.0` po zgodzie usera). Przed edycją `git fetch --tags origin`.

Out:
- Guard i znacznik agentów (etap 02).
- Workspace (D7).

## Acceptance criteria
- [ ] Install w repo bez `.gitignore`: plik zawiera wpisy credentials, local config, agentów i `.seh/local/`; nie zawiera `.seh/`.
- [ ] Install w repo z `.gitignore` zawierającym `/.seh/` i obce linie: `/.seh/` usunięte, obce linie i ich kolejność bez zmian, `.seh/local/` dodane raz.
- [ ] Drugi install nie dubluje wpisów i nie zmienia pliku.
- [ ] `git status` po install w repo z commitowanym `.seh/` tej samej wersji: brak zmian w `.seh/` (cache poza indeksem po uruchomieniu `check-update`).
- [ ] `git check-ignore` na `.seh/local/update-check.json` i `.seh/local/agents-version`: ignorowane; na `.seh/VERSION` i `.seh/scripts/config`: nie.
- [ ] Linia `.seh` dopisana przez usera w innej formie (np. `.seh/**`) nie jest ruszana; install drukuje ostrzeżenie.
- [ ] PRD spójne: grep `\.seh/` w kontekście `.gitignore` nie mówi już, że `.seh/` jest ignorowane.
- [ ] `check-update` zapisuje cache w `.seh/local/` (także gdy katalog nie istnieje); fail-open bez zmian.
- [ ] Wpis w `CHANGELOG.md` pod `3.0.0` (albo `4.0.0` po zgodzie, jeśli tag istnieje).
- [ ] `npm test` zielony.

## Verification
`node --test src/cli.test.js scripts/check-update.test.js`, potem `npm test`.

## Files
`docs/prd.md`, `src/cli.js`, `src/cli.test.js`, `scripts/check-update`, `scripts/check-update.test.js`, `package.json`, `CHANGELOG.md`

## Depends on
—
