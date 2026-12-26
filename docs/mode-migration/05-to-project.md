# 05. Osobne repo seh → projekt

## Goal

`/<prefix>moveit` w osobnym repo seh oddaje wybrany projekt jako samodzielny: z własnym `.seh/`, configiem i plikami, a pozostałe projekty działają dalej przez cały czas.

## Scope

In: `move-artifacts … --to project` z komendą `finish`, ścieżka powrotna w `skills/moveit/SKILL.md`, dokończenie po powrocie w `skills/setit/SKILL.md`, `CHANGELOG.md`.
Out: powrót całego workspace do plików w projektach; usuwanie samego repo seh.

## Decisions

Q3–Q7; D1, D2, D5–D7, D9–D12, D15, D17–D19, D22, D24–D29; F3, F7, F16.

## Detailed plan

### Skrypt

1. `plan <katalog artefaktów> <projekt> --to project`: te same pozycje, wzorce plików, zapis skrótów i `BLOCKED` co w 03. Branche i worktree tasków sprawdza w repo projektu, specy w katalogu artefaktów. Zamiast `uncommitted:` jest `BLOCKED`, gdy pliki projektu w repo seh mają niezacommitowane zmiany (poza ignorowanymi): po sprzątaniu ma je dać się odzyskać z git. Repo seh za swoim upstreamem też jest `BLOCKED` (D29), bo do projektu trafiłyby stare specy. `next:` to `copy|clean|registry|finish|install|setup|join|pull`.
2. `copy` dodatkowo:
   - `harness.config.json` = `compose` z pliku wspólnego i pliku projektu, bez warstw lokalnych, z pustymi `seh.generatedFrom` i `seh.generatedPrefix`; bez `agents.tracker`, gdy projekt ma `null`; z `jiraOffer` ze wspólnego;
   - wiersze `harness.credentials.local.json` i `harness.config.local.json` w `.gitignore` projektu, zanim powstaną te pliki;
   - `CHANGELOG.md` tylko gdy projekt go nie ma (D5).
   Istniejący w projekcie `harness.config.json` o innej treści to `conflict`. Pliku lokalnego `copy` nie zapisuje (D15).
3. `clean` najpierw porównuje całość: skopiowane pliki po bajtach, a config po ponownym złożeniu. Usuwa z katalogu artefaktów dokumenty i credentials, a `harness.config.project.json` jako ostatni. `harness.config.project.local.json` zostaje dla `finish`; plik wspólny i lokalny w roocie zostają. `AGENTS.md` z katalogu artefaktów pomija (`left`); usuwa go skill po zapisaniu scalonego w projekcie.
4. `finish` zapisuje w projekcie `harness.config.local.json` = plik lokalny z roota z nałożonym `harness.config.project.local.json`, tylko gdy któryś istnieje, i usuwa ten drugi oraz zapis w `.seh/local/move/`, który przy powrocie trwa do tego kroku. `agents.tracker.user` pominięty bez trackera. Dopóki projekt jest w rejestrze: `BLOCKED`, bo plik lokalny zablokowałby jego skrypty.
5. `plan` wypisuje `mentions: <plik>`, gdy treść zawiera ścieżkę `<artifacts.dir>/<nazwa>/`; niczego w treści nie zmienia.
6. **Klon po powrocie wykonanym przez zespół (D12).** Rozpoznanie: projektu nie ma w rejestrze (albo rejestru nie ma), w katalogu artefaktów nie ma `harness.config.project.json`, a zostały ignorowane `harness.credentials.local.json` lub `harness.config.project.local.json`. Gdy projekt podano z nazwy, wystarczy `harness.config.local.json` w roocie, a brak pliku lokalnego w projekcie.
   - W projekcie nie ma `harness.config.json`: `next: pull` i `BLOCKED: <projekt> has no seh files yet — pull its base branch`.
   - Jest `harness.config.json` i `.seh/VERSION`: `next: join`. `copy` przenosi credentials, `clean` usuwa ich kopię z katalogu artefaktów po porównaniu bajtów, `finish` składa plik lokalny jak w punkcie 4. Inny plik już w projekcie to `conflict`. Otwartych tasków, brancha i commitów repo seh nie sprawdza, śledzonych plików nie rusza.

### Skill

1. Uruchamiany w roocie osobnego repo; pyta, który projekt, gdy nie został podany. Kierunek według tabeli z 04. Wznawia od `next:`; gdy wpisu w rejestrze już nie ma, katalog projektu bierze z zapisu migracji, a bez zapisu pyta.
   Gdy nie ma już rejestru, katalogiem artefaktów jest `projects/<nazwa>`; gdy go tam nie ma, skill pyta.
2. Zgoda na migrację, `git fetch` w repo seh i w projekcie, `plan`, `copy`, jak w 04 (D10).
3. Jeden ekran jak w 04: co skopiowano, co zniknie z repo seh (razem ze starym `AGENTS.md`), scalony `AGENTS.md` (własny plik projektu z plikiem z katalogu artefaktów, według reguł pierwszego przebiegu setupu, bez sekcji `## seh workspace project`, która po powrocie jest nieprawdziwa), pliki z `mentions:` oraz zdanie, że projekt zostanie wyjęty z rejestru i zniknie z reguł w roocie, i komenda `npx github:meehow-halas/se-harness#v<wersja z .seh/VERSION roota> install --prefix <prefiks>`, którą użytkownik może zmienić (F16). Jedno pytanie; obejmuje też potwierdzenie z **Remove a project**. Bez zgody: kopie i rejestr zostają, projekt działa dalej w repo seh, `/<prefix>moveit` wznowi.
4. Po zgodzie: zapis `AGENTS.md` w projekcie, usunięcie `AGENTS.md` z katalogu artefaktów, `clean`, **Remove a project** z setupu bez jego pytania (wpis w rejestrze, wiersz w `.ignore`, wiersz w tabeli `## Workspace`, reguły projektu w roocie). Wiersz projektu w `.gitignore` repo seh zostaje: bez niego `git add -A` dodałby katalog projektu do repo seh. Samodzielne **Remove a project** w setupie działa jak dziś. Ostatni projekt: `seh.workspace.json` jest usuwany (F7), a skill mówi, że repo seh zostaje jako historia i co można w nim usunąć ręcznie.
5. Dopiero po zniknięciu wpisu: `finish`, potem `seh install` w projekcie komendą z ekranu, z tym samym prefiksem (F3).
6. Koniec: użytkownik otwiera katalog projektu i uruchamia tam `/<prefix>setit`. Gotowe komendy commitów dla obu repo, dla projektu w dwóch wariantach jak w 04 (D27); tu powrót na bazę przed merge niczego nie blokuje, ale projekt nie ma na niej jeszcze plików seh. Wiadomość dla zespołu, do wysłania po merge w projekcie: najpierw pobrać repo seh, potem projekt, bo w odwrotnej kolejności `.seh/` w projekcie blokuje cały workspace; potem każdy uruchamia `/<prefix>moveit <nazwa>` w roocie repo seh, a na końcu `/<prefix>setit` w projekcie. Wiersz projektu w `.gitignore` repo seh można usunąć, gdy wszyscy wynieśli katalog projektu.
7. **`next: join`**: jedno zdanie, że zespół już oddał projekt, lista plików lokalnych i jedna zgoda. Potem `copy`, `clean`, `finish`, bez zmian w rejestrze i bez `seh install`. `next: pull`: komenda pull i stop. Skill proponuje ten tryb sam, gdy w katalogu artefaktów leżą takie resztki.

### Setup w roocie przy przerwanym powrocie

Po `clean`, a przed usunięciem wpisu, projekt jest w rejestrze bez pliku configu. Kontrola zaczętej migracji z 04 (D28) musi iść przed regułą „a project without a project file”, bo ta zaczęłaby pytania pierwszego przebiegu. Gdy oddany był ostatni projekt i rejestru już nie ma, zapis też wystarcza.

### Setup w projekcie po powrocie

Config jest, `seh.generatedFrom` jest puste: pełne generowanie bez komunikatu o zmianach nazw, krok 5 pierwszego przebiegu (`AGENTS.md` / `CLAUDE.md`) tylko gdy scalonego pliku brakuje, kontrola `meta` trackera, potem zwykły **Later run**. Pytania z odpowiedzią w configu nie wracają.

## Acceptance criteria

- [ ] Złożony config przed migracją (`config --project`) i `config` w projekcie po niej są równe, poza `seh.*`, dla projektu z nadpisaniami, plikami lokalnymi w obu miejscach i regułami ról z obu warstw.
- [ ] Wartości lokalne użytkownika nie trafiają do `harness.config.json`.
- [ ] Credentials i plik lokalny są ignorowane przez git projektu od chwili powstania.
- [ ] Projekt z własnym `CHANGELOG.md` zachowuje go bez zmian, a plik z repo seh zostaje i jest zgłoszony.
- [ ] Niezacommitowane pliki projektu w repo seh, repo seh za upstreamem, otwarty task, konflikt albo `finish` przed usunięciem wpisu dają `BLOCKED` bez zmian.
- [ ] Skrypty drugiego projektu działają po każdym kroku powrotu pierwszego, a oddany projekt po `seh install` działa samodzielnie, leżąc nadal w katalogu workspace.
- [ ] Po oddaniu ostatniego projektu nie ma `seh.workspace.json`, a projekt nie dostaje `BLOCKED` z rejestru.
- [ ] `/<prefix>setit` w roocie po przerwaniu na dowolnym kroku powrotu odsyła do `/<prefix>moveit` i nie pyta o config oddawanego projektu.
- [ ] Scalony `AGENTS.md` w projekcie nie ma sekcji `## seh workspace project`, a starego nie ma w repo seh. Setup nie pyta o ten plik drugi raz.
- [ ] Dołączenie wywołane z nazwą projektu przenosi wartości także wtedy, gdy są tylko w pliku lokalnym w roocie.
- [ ] Od startu do końca powrotu padają dwa pytania (plus wybór projektu, gdy go nie podano); **Remove a project** nie pyta drugi raz.
- [ ] Po powrocie `git add -A` w repo seh nie dodaje katalogu projektu.
- [ ] Klon po powrocie wykonanym przez zespół: po dołączeniu credentials i plik lokalny są w projekcie i są ignorowane, w katalogu artefaktów ich nie ma, śledzone pliki obu repo się nie zmieniły. Działa też, gdy oddany projekt był ostatni.
- [ ] Setup rozpoznaje projekt po powrocie i nie pyta o wartości, które są w configu.
- [ ] `CHANGELOG.md` 4.0.0 opisuje powrót.
- [ ] `scripts/move-artifacts.test.js` nadal trwa poniżej 15 s; raport podaje czas.

## Verification

1. `node --test scripts/move-artifacts.test.js`. Dochodzą 4 testy: config równy przed i po z podziałem na plik zespołu i lokalny; tabela blokad powrotu; oddanie jednego z dwóch projektów, potem ostatniego, ze sprawdzeniem drugiego projektu po każdym kroku; klon po powrocie wykonanym przez zespół. Warianty składania configu (tracker `null`, inny `kind`) pokrywa `test/config-cases.json`, nie powtarzać ich tutaj.
2. Tylko gdy zmienił się `scripts/config.cjs`, równolegle: `node --test scripts/config.test.js` i `node --test --test-name-pattern="artifacts: config" scripts/artifacts.test.js`.
3. Przegląd ścieżki powrotnej ze świeżym kontekstem, z przerwaniem po każdym kroku.

## Files

`scripts/move-artifacts`, `scripts/move-artifacts.cjs`, `scripts/move-artifacts.test.js`, `scripts/config.cjs` (tylko gdy trzeba wyeksportować istniejącą funkcję), `skills/moveit/SKILL.md`, `skills/setit/SKILL.md`, `CHANGELOG.md`.

## Depends on

04 `done`.
