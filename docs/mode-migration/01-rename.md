# 01. Zmiana nazwy `setit-se` → `setit`

## Goal

Skill setupu nazywa się `setit` w paczce, instalacji i wszystkich komunikatach, a aktualizacja nie zostawia starego `<prefix>setit-se`.

## Scope

In: `skills/setit-se/` → `skills/setit/`, wszystkie aktualne odwołania w `agents/`, `skills/`, `references/`, `scripts/`, `src/`, `test/`, `docs/prd.md`, `docs/guide/`, `docs/backlog/`, `AGENTS.md`, `README.md` w katalogu głównym (tylko nazwa, Q10); sprzątanie starej nazwy w `install`, `uninstall` i w skillu; wersja 4.0.0.
Out: `docs/archive/`, wpisy `CHANGELOG.md` dla 3.6.0 i starszych, `.claude/worktrees/`; jakakolwiek zmiana zachowania setupu; migracja (03–05).

## Decisions

Q2, Q9, Q10; D21.

## Detailed plan

1. `git mv skills/setit-se skills/setit`; `name:` we frontmatterze i nagłówek.
2. `src/cli.js`: `SETUP_SKILL = "setit"`, wpis w `INVOKE_SKILLS`, tekst `--prefix` w pomocy. Nowa lista poprzednich nazw (`setit-se`): `install` i `uninstall` usuwają `<prefix><stara nazwa>` ze wszystkich `skillsDir` i odpowiadający plik z `commandsDir`. Przy `install` dotyczy to prefiksu zapisanego i nowego. Katalogów spoza listy nie ruszać. Gdy `install` coś takiego usunął, drukuje jeden wiersz: `seh install: /<stary prefix>setit-se is now /<prefix>setit` (D21). Powód: do następnego setupu wygenerowane wcześniej skille i agenci nadal każą uruchomić starą komendę.
3. `references/omp-adapters.cjs`: lista skilli z `setit`; aliasy `claude/<prefix>setit-se` i `agents/<prefix>setit-se`, które seh sam dopisał do `.omp/settings.json`, znikają przy scalaniu. Wpisy użytkownika zostają.
4. `skills/setit/SKILL.md`: listy nazw w **Work skills** i **`invokePrefix`**; sprzątanie starego prefiksu obejmuje `setit` i `setit-se`; komunikat o zmianach nazw w **Later run** dostaje `/<prefix>setit-se` → `/<prefix>setit` i nadal mówi, że `AGENTS.md` może zawierać starą nazwę. W komunikacie z `BLOCKED` w **Entry** nowa nazwa.
5. Pozostałe odwołania w plikach ze **Scope**. Bez aliasu starej komendy.
6. Wersja: najpierw `git fetch origin --tags`; gdy `v3.7.0` istnieje, stop. Inaczej `package.json` (i `package-lock.json`, jeśli jest) 4.0.0, nagłówek wpisu `CHANGELOG.md` 3.7.0 → 4.0.0. W tym wpisie stara nazwa setupu zmienia się na nową, a do **Changed** trafia: komenda `/<prefix>setit-se` to teraz `/<prefix>setit`, `seh install` usuwa starą, po aktualizacji uruchomić `/<prefix>setit`.
7. `README.md` w katalogu głównym: 7 wierszy ze starą nazwą dostaje nową, razem z kotwicą linku `setup.md#_setit-se`, gdy zmienił się nagłówek w przewodniku. Zgoda użytkownika: Q10. Innych zmian w tym pliku nie robić.

## Acceptance criteria

- [x] `seh install` w pustym projekcie tworzy `<prefix>setit` na każdym hoście i nie tworzy `<prefix>setit-se`.
- [x] `seh install` na projekcie ze starym `<prefix>setit-se` (skill i plik komendy) usuwa go, także przy jednoczesnej zmianie prefiksu; obcy skill obok zostaje. Wyjście ma wtedy wiersz ze starą i nową komendą, z właściwymi prefiksami; przy czystej instalacji i przy kolejnym `install` go nie ma.
- [x] `seh uninstall` usuwa oba warianty nazwy.
- [x] Codex dostaje `$<prefix>setit` w treści skilla.
- [x] Scalanie `.omp/settings.json` usuwa stare aliasy setupu i zachowuje wpis użytkownika.
- [x] `git grep -n "setit-se"` poza `docs/archive/`, `docs/mode-migration/` i starymi wpisami `CHANGELOG.md` zwraca tylko miejsca, które świadomie opisują starą nazwę; raport wymienia każde.
- [x] `package.json` i `CHANGELOG.md` mają 4.0.0, bez drugiego wpisu.
- [x] `README.md` w katalogu głównym ma nową nazwę we wszystkich 7 wierszach, a jego diff nie ma innych zmian; link do sekcji setupu działa.

## Verification

Uruchomić równolegle:

1. `node --test src/cli.test.js references/omp-adapters.test.js`
2. Testy skryptów, których komunikaty się zmieniły: `node --test scripts/jira.test.js scripts/ado.test.js`
3. Jedyny test w `artifacts.test.js`, który sprawdza nazwę (całość trwa 136 s i idzie w `npm test` w etapie 06): `node --test --test-name-pattern="a missing, old or misplaced file" scripts/artifacts.test.js`

## Files

`skills/setit/`, `src/cli.js`, `src/cli.test.js`, `references/*`, `agents/*`, `scripts/*`, `skills/*/SKILL.md`, `test/helpers.js`, `test/set-status-store.js`, `docs/prd.md`, `docs/guide/*`, `docs/backlog/*`, `AGENTS.md`, `README.md`, `package.json`, `CHANGELOG.md`.

## Depends on

brak.
