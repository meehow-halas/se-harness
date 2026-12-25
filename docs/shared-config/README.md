# Wspólny config zespołu w workspace z osobnym repo seh

Goal: w trybie `artifacts` wspólne wartości są zapisane raz, w `<root>/harness.config.json`, a projekt trzyma tylko swoje w `harness.config.project.json`. Pojedynczy projekt i workspace bez `artifacts` działają jak dziś.

Planning: complete

Source: rozmowa 2026-12-25 (pomysł z prac nad se-harness-desktop)

## Target layout

```text
<root>/harness.config.json                                   wspólny config zespołu, w git
<root>/<artifacts.dir>/<projekt>/harness.config.project.json   własne ustawienia projektu, w git
<root>/harness.config.local.json                             ustawienia usera dla wszystkich projektów, poza gitem
<root>/<artifacts.dir>/<projekt>/harness.config.project.local.json   ustawienia usera dla jednego projektu, poza gitem
```

Łączenie: wspólny → projekt → lokalny → lokalny projektu, późniejszy wygrywa. Oba pliki lokalne są opcjonalne.

## Findings

Stan 2026-12-25 po `git fetch origin --tags`: branch `dev`, najnowszy tag `v3.6.0`, `origin/main` ma 3.6.0, `package.json` na `dev` 3.7.0. **3.7.0 nie jest wydane**: zmiana wchodzi do tego samego wpisu, bez migracji wersji.

| # | Obszar | Dziś | Skutek |
|---|--------|------|--------|
| F1 | Root jako projekt | `config.cjs get <root> …` uruchomione wprost zwraca wartości z `harness.config.json` w roocie (sprawdzone na atrapie). Skrypty z `lib-project.sh` odpowiadają `BLOCKED: no project selected`, bo wybór projektu jest przed odczytem | `load` i `home` muszą same odmawiać dla roota workspace. Dotyczy też `run-gate.cjs` (`stepOf`), które woła `load` bez `lib-project.sh` |
| F2 | Odczyt z pominięciem łączenia | `lib.sh` (`_extract_base_branch`, `read_report_change`), `ado-json.js` i `jira-json.js` (poza `curl-config`) czytają surowy plik z `config_path` | Bez zmiany nie zobaczą wspólnego trackera ani `reportChange`. To główne ryzyko tej zmiany |
| F3 | Katalog artefaktów | `config` bez `--project` uruchomione w katalogu artefaktów daje dziś `BLOCKED: no project selected` (sprawdzone) | Kryterium „działa z katalogu artefaktów” wymaga rozpoznania projektu po tym katalogu |
| F4 | `fanout-plan` | Projekt bez configu blokuje tylko wywołanie, które zawiera jego klucz (sprawdzone) | Zachowanie zostaje; zmienia się nazwa pliku i komunikat |
| F5 | Reguły ról | `/_learnthelesson` dopisuje regułę do pliku projektu, a listy się zastępują | Bez wyjątku pierwsza lekcja wyłączyłaby wspólne reguły roli (Q2) |
| F6 | `agents.designer` | Klucz usunięty wcześniej (`CHANGELOG.md`), nieczytany; został w przewodniku | Nie wchodzi do podziału. Stary wpis jest ignorowany jak dziś |
| F7 | Klucze spoza propozycji | `jiraOffer`, `agents.brainstorm.members` | Dopisane do podziału |
| F8 | `commit-artifacts` | Odmawia `harness.config.json` z roota (sprawdzone) | Trzeba dopuścić dokładnie ten plik |

## Podział kluczy

Klucz w złym pliku: `BLOCKED: <plik>: <klucz> …` z nazwą właściwego pliku.

| Klucz | Miejsce | Uwagi |
|-------|---------|-------|
| `seh.generatedFrom`, `seh.generatedPrefix` | tylko wspólny | jeden komplet wygenerowanych plików |
| `agents.harnesses` | tylko wspólny | |
| `agents.roles.<role>.model` | tylko wspólny | lokalny może nadpisać |
| `agents.brainstorm.model` | tylko wspólny | lokalny może nadpisać |
| `jiraOffer` | tylko wspólny | propozycja trackera pada raz dla zespołu |
| `product` | tylko projekt | |
| `packsIgnored` | tylko projekt | |
| `agents.baseBranch` | tylko projekt | `""` / `null` = git wyłączony, jak dziś |
| `agents.testCommand` | tylko projekt | |
| `agents.docs` | tylko projekt | |
| `agents.brainstorm.members` | tylko projekt | pliki person są osobne dla projektu |
| `agents.contentLanguage` | wspólny, projekt nadpisuje | |
| `agents.statuses` | wspólny, projekt nadpisuje | łączone po kluczu |
| `agents.git` | wspólny, projekt nadpisuje | łączone po kluczu; lokalny może nadpisać |
| `agents.reportChange` | wspólny, projekt nadpisuje | |
| `agents.lessons.enabled` | wspólny, projekt nadpisuje | lokalny może nadpisać |
| `agents.commitTrailer` | wspólny, projekt nadpisuje | `""` = brak; lokalny może nadpisać |
| `agents.brainstorm.consult` | wspólny, projekt nadpisuje | lokalny może nadpisać |
| `agents.roles.<role>.rules`, `checklist` | wspólny + projekt | dodawane, nie zastępowane (Q2) |
| `agents.tracker` (cały blok) | wspólny, projekt nadpisuje | według `kind` (Q1); `user` może nadpisać lokalny |
| klucz nieznany | dowolny z dwóch | przechodzi jak dziś; plik zespołu nie ma zamkniętej listy |

Pliki lokalne mają zamknięte listy; każdy inny klucz to `BLOCKED`:

| Klucz | `harness.config.local.json` | `harness.config.project.local.json` |
|-------|------|------|
| `agents.git`, `agents.lessons.enabled`, `agents.brainstorm.consult`, `agents.commitTrailer` | tak | tak |
| `agents.tracker.user` | tak, gdy jest tracker | tak, gdy jest tracker |
| `agents.roles.<role>.model`, `agents.brainstorm.model` | tak | nie: wartości wspólne dla workspace |

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [PRD](01-prd.md) | agent | done | przegląd diffu `docs/prd.md` |
| 02 | [Skrypty](02-scripts.md) | agent | planned | testy zmienionych skryptów |
| 03 | [Setup](03-setup.md) | agent | planned | próbny setup; przegląd `setit-se` ze świeżym kontekstem |
| 04 | [Skille, agenci, przewodnik](04-skills-docs.md) | agent | planned | `npm test`; przegląd odwołań do `harness.config.json` |

## Decisions

- Q1: tracker łączony według `kind`: ten sam albo brak `kind` w projekcie = łączenie głębokie; inny = tracker projektu zastępuje wspólny w całości; `"tracker": null` w projekcie = brak trackera (użytkownik, 2026-12-25). Odrzucone: zawsze w całości; tylko w projekcie.
- Q2: `rules` i `checklist` ról się dodają, najpierw wspólne (użytkownik, 2026-12-25). Skutek: wspólnej reguły nie da się wyłączyć w jednym projekcie. Odrzucone: zastępowanie; tylko w projekcie.
- Q3: stary, pełny `harness.config.json` w katalogu artefaktów: skrypty `BLOCKED` dla tego projektu, a `/_setit-se` bierze jego wartości jako podpowiedzi do zwykłych pytań, a po jednym „tak” zapisuje nowe pliki, usuwa stary i sprawdza wynik (użytkownik, 2026-12-25). Odrzucone: sama instrukcja; osobna procedura podziału z własnymi regułami porównywania.
- Q4: pierwszy setup pyta o wartości wspólne raz, a w każdym projekcie o jego własne oraz jednym pytaniem z tabelą o wyjątki. Tracker jest pytany po wygenerowaniu plików, bo `meta` wymaga tokenu projektu: raz wspólny, potem w każdym kolejnym projekcie ten sam, inny albo żaden (użytkownik, 2026-12-25). Odrzucone: wszystko na projekt; bez wyjątków.
- Q5: usuwania potrzebuje tylko tracker. Pozostałe klucze mają jawną wartość pustą: `commitTrailer` `""`, przełączniki `false`, `statuses` ma stały zestaw pięciu kluczy. Ogólnego „`null` usuwa” nie ma, bo `null` już coś znaczy w `tracker.statuses.*` i `baseBranch` (użytkownik, 2026-12-25). Odrzucone: `null` usuwa wszędzie.
- Q6: wartość, która nie jest obiektem, w miejscu obiektu z niższej warstwy to `BLOCKED` z nazwą klucza i pliku; wyjątek: `agents.tracker: null`. Dziś taki wpis po cichu skasowałby cały blok (użytkownik, 2026-12-25). Odrzucone: zastąpienie bloku; zignorowanie wpisu.
- Q7: brak pliku wspólnego blokuje każdy projekt, brak pliku projektu tylko ten projekt; komunikat nazywa brakujący plik (użytkownik, 2026-12-25). Odrzucone: opcjonalny plik projektu; opcjonalny plik wspólny.
- Q8: root workspace nigdy nie jest projektem: odmawia sam `config.cjs`, nie tylko `lib-project.sh` (użytkownik, 2026-12-25; F1). Odrzucone: ochrona tylko w skryptach shell.
- Q9: skrypty uruchomione w katalogu artefaktów projektu wybierają ten projekt bez `--project` (użytkownik, 2026-12-25; F3). Inny `--project` niż ten katalog to `BLOCKED`, jak dziś w repo projektu. Dotyczy wszystkich skryptów projektu. Odrzucone: tylko `config`; wymagany `--project`.
- Q10: R8/R10: wersja jest porównywana raz, z `seh.generatedFrom` w pliku wspólnym; niezgodność zatrzymuje wszystkie projekty. Brak pliku projektu zatrzymuje tylko ten projekt (użytkownik, 2026-12-25). Odrzucone: dodatkowa wersja w pliku projektu.
- Q11: `commit-artifacts` przyjmuje `harness.config.json` z roota przy dowolnym `--project`, jak dziś root `AGENTS.md`; poza nim i plikami lekcji nadal odmawia plików z roota (użytkownik, 2026-12-25). Odrzucone: osobna opcja `--shared`; commit przez użytkownika.
- Q12: późniejszy zapis klucza ze wspólną wartością domyślną pyta: wszystkie projekty, ten projekt, tylko ja albo tylko ja w tym projekcie (dwie ostatnie, gdy lista danego pliku lokalnego na to pozwala). Klucze jednego miejsca nie pytają (użytkownik, 2026-12-25). Zalecana odpowiedź: ten projekt, gdy użytkownik go nazwał, inaczej wszystkie; dla `agents.git` i modeli „tylko ja”. Odrzucone: pytanie tylko w razie niejasności; domyślnie wspólny.
- Q13: `harness.config.project.local.json` w katalogu artefaktów to czwarta, ostatnia warstwa, tylko w trybie `artifacts`. Zmienia ustalenie „plik lokalny jest jeden”: login Jiry i wyłączony push mogą być inne w każdym projekcie. Setup tworzy go przy pierwszym takim wyborze; `commit-artifacts` zawsze go odmawia (użytkownik, 2026-12-25). Odrzucone: sekcja `projects.<nazwa>` w pliku lokalnym w roocie.
- Q14: łączenie opisuje jeden plik przypadków `test/config-cases.json`; testy seh go uruchamiają, a sehd może użyć jego kopii (użytkownik, 2026-12-25).
- Q15: przed wydaniem jedno przejście `/_setit-se` na atrapach, bez prawdziwych tokenów (użytkownik, 2026-12-25). Dotyczy tylko setupu; nie zmienia braku testów manualnych w `separate-artifacts`.
- Q16: wycofane (użytkownik, 2026-12-25). Było: lokalny `agents.tracker.user` tylko przy `jira`. Niepotrzebne: `ado` nie używa tego pola.
- Q17: testy krótkie: łączenie sprawdza jeden test w jednym procesie, najwyżej 5 nowych testów na atrapie git, `npm test` raz, na końcu planu (użytkownik, 2026-12-25: testy mają być zwięzłe; limity: rekomendacja).
- Q18: seh nie wystawia API dla sehd. Kontraktem są pliki i ich format; odczyt, łączenie i zapis w sehd to jego własny kod. seh daje opis w PRD, `test/config-cases.json` i wpis w `CHANGELOG.md` przy zmianie formatu. Powód: seh działa bez sehd, a sehd nie uruchamia skryptów z repo bez zgody użytkownika (użytkownik, 2026-12-25). Odrzucone: API lub osobna komenda dla sehd.
- Q19: skrypt składa config raz na uruchomienie i trzyma JSON w nieeksportowanej zmiennej shella; pomocnicy node dostają go tylko w swoim wywołaniu. Złożenie trwa ok. 116 ms, odczyt gotowego JSON ok. 24 ms (atrapa z 2 projektami) (użytkownik, 2026-12-25). Odrzucone: plik tymczasowy (ok. 20 nadpisywanych `trap` w `jira` i `ado`, a `exec` pomija sprzątanie); stały plik w `.seh/local/` (nieaktualna kopia, równoległe sesje).
- Q20: plik config w złym miejscu daje `BLOCKED` z właściwą ścieżką, nie jest ignorowany; tylko w trybie `artifacts` (użytkownik, 2026-12-25).
- Q21: usunięcie trackera: dla jednego projektu `"tracker": null`; dla wszystkich znika blok wspólny i wpisy trackera w projektach (użytkownik, 2026-12-25).
- Q22: mapowanie trackera dopisane w trakcie pracy idzie do pliku projektu bez pytania; wyjątek od Q12 (użytkownik, 2026-12-25).
- Q23: po wspólnym trackerze pytany jest każdy inny projekt z rejestru. „Ten sam” zapisuje `"tracker": {}` albo różnice, więc brak wpisu = jeszcze nie pytany (użytkownik, 2026-12-25). Odrzucone: poznawanie po tokenie; brak obsługi przerwanego setupu.
- Q24: przenoszenie starego configu jest automatyczne. Klucz, o który setup nie pyta, idzie do pliku projektu (tylko „tylko wspólny” do wspólnego); stary config bez trackera daje `null` (użytkownik, 2026-12-25). Odrzucone: przenoszenie do wspólnego tego, czego tam brak; instrukcja ręczna.
- Q25: wspólny plik dostaje domyślne ze szkieletu (`statuses`, `brainstorm.consult`), a przy migracji projekt nie zapisuje wartości równych wspólnym (użytkownik, 2026-12-25). Odrzucone: kopiowanie wszystkich starych wartości do każdego projektu.

## Assumptions

- Zgoda na 3.7.0 (minor) z planu `separate-artifacts` obejmuje tę zmianę, bo to ten sam niewydany wpis. Gdy 3.7.0 zostanie otagowane przed etapem 02: stop, propozycja wersji i migracji.
- Plan zatwierdzony 2026-12-25; wdrożenie nie zaczyna się bez osobnej zgody użytkownika. Pliki `.brief.md` kopiują treść etapów: po zmianie etapu wygenerować jego brief od nowa.
- se-harness-desktop ma już 3.7.0 z niewydanej wersji (jego commit `2c41ed5`). Numer się nie zmieni, więc po ponownej instalacji trzeba tam wymusić generowanie: `seh.generatedFrom` = `""`, potem `/_setit-se`.
- Pliki `.claude/worktrees/` to inne checkouty tego repo; plan ich nie rusza.

## Out of scope

- Workspace bez `artifacts` i pojedynczy projekt.
- Pusta lista projektów (nadal `BLOCKED`).
- Wspólne credentials; plik lokalny w repo projektu.
- Wspólne `agents.docs` i `packsIgnored`; skrypt zapisujący config.
- Zmiany w repo se-harness-desktop.
- Stare wzmianki o `agents.designer.enabled` w przewodniku.

## Kontrakt dla sehd

sehd czyta pliki sam. Po etapie 01 normą jest PRD; ta sekcja to skrót.

**Wykrywanie.** Najpierw szukaj `seh.workspace.json` z kluczem `artifacts`, dopiero potem `harness.config.json`. Root z tym kluczem nigdy nie jest projektem, choć ma `harness.config.json`: to plik wspólny. Projekty bierz z rejestru.

**Kiedy.** Tylko gdy `<root>/seh.workspace.json` ma klucz `artifacts`. `artifacts.dir` domyślnie `projects`. Bez klucza obowiązuje dotychczasowy, jeden plik na projekt.

**Pliki.** Układ z **Target layout**. Projekt w rejestrze o nazwie `<nazwa>` ma pliki w `<artifacts.dir>/<nazwa>/`, nie w swoim repo.

**Łączenie**, w tej kolejności:

1. Zacznij od pliku wspólnego. `agents.tracker: null` jest tu tym samym co brak klucza.
2. Nałóż plik projektu:
   - obiekty łączą się po kluczach; tablice i pozostałe wartości zastępują;
   - `agents.roles.<role>.rules` i `checklist`: gdy mają je oba pliki, wynik to lista: wspólne, potem projektu (tekst liczy się jako lista z jednym elementem);
   - `agents.tracker`: `null` usuwa klucz z wyniku; inny `kind` zastępuje cały blok; ten sam `kind` albo jego brak w projekcie łączy po kluczach. Blok wspólny bez `kind`, ale z `url` i `user`, to `jira`.
3. Nałóż `harness.config.local.json`, potem `harness.config.project.local.json`. Każdy ma zamkniętą listę kluczy (**Podział kluczy**). `agents.tracker.user` pomiń, gdy po kroku 2 nie ma trackera.
4. Gdy warstwa ustawia `agents.git`, a niższe go nie mają, brakujące operacje są `true`. Bez `agents.git` w żadnym pliku wszystkie cztery są `true`. Operacja działa tylko, gdy ona i wszystkie wcześniejsze są `true` (`worktree`, `commit`, `push`, `pr`).

**Usuwanie.** Tylko `agents.tracker: null` w pliku projektu. `null` w innych miejscach jest zwykłą wartością; `null` albo skalar w miejscu obiektu z niższej warstwy to błąd.

**Podział kluczy.** Tabela **Podział kluczy**. Klucz w złym pliku to błąd: we wspólnym dotyczy wszystkich projektów, w pliku projektu tylko jego. Nieznany klucz nie jest błędem.

**Braki i błędy.**

| Sytuacja | Zasięg |
|----------|--------|
| brak albo nieczytelny JSON pliku wspólnego | wszystkie projekty |
| brak albo nieczytelny JSON pliku projektu | tylko ten projekt; pozostałe działają |
| stary `harness.config.json` w katalogu artefaktów | tylko ten projekt; nie czytać go i pokazać, że potrzebny jest `/_setit-se` |
| brak pliku lokalnego (jednego lub obu) | normalny stan |
| błąd w `harness.config.local.json` | wszystkie projekty |
| błąd w `harness.config.project.local.json` | tylko ten projekt |
| `harness.config.local.json` w repo projektu albo w katalogu artefaktów | tylko ten projekt |
| `harness.config.project.json` albo `harness.config.project.local.json` w repo projektu | tylko ten projekt |
| `harness.config.project.json` albo `harness.config.project.local.json` w roocie | wszystkie projekty |

**Zgodność.** `test/config-cases.json` w repo seh zawiera przypadki „warstwy → wynik albo błąd (plik, klucz)”. sehd powinien przechodzić te same.

**Zmiany formatu.** Zmiana nazw, położenia, kluczy lub łączenia plików ma w `CHANGELOG.md` wpis zaczynający się od `File format:`.

**Zapis** (gdy sehd zapisuje): klucz jednego miejsca do jego pliku; klucz ze wspólną wartością domyślną do pliku wybranego przez użytkownika. Nigdy nie zapisywać złożonego configu do żadnego z plików.
