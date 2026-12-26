# Migracja między trybami seh i zmiana nazwy `setit-se` → `setit`

Goal: osobny skill przenosi pliki seh między projektem a osobnym repo seh, w obie strony, a setup go proponuje, gdy znajdzie pliki do przeniesienia. Przy okazji skill `setit-se` dostaje nazwę `setit`.

Planning: complete

Source: docs/backlog/012-migrate-between-seh-modes.md

## Findings

Stan 2026-12-26, branch `dev`, `package.json` 3.7.0, na `origin` brak taga `v3.7.0`.

| # | Obszar | Dziś | Skutek |
|---|--------|------|--------|
| F1 | PRD, **Deferred** | „switching an existing workspace or moving a project’s seh files for the user” jest poza zakresem (`docs/prd.md:1523`) | Etap PRD musi to stamtąd wyjąć |
| F2 | Projekt z własnym `.seh/` | Setup pomija go jako kandydata, a `scripts/workspace.cjs` odrzuca rejestr z takim wpisem | To typowy start migracji; `.seh/` musi zniknąć z projektu przed wpisem do rejestru |
| F3 | Powrót | Ten sam błąd rejestru zatrzymałby cały workspace | Projekt trzeba wyjąć z rejestru, zanim dostanie własne `.seh/` |
| F4 | Podział configu | Setup umie rozbić pełny config na wspólny i projektowy (**Old full config**, `skills/setit-se/SKILL.md:745`) | Nowy skill tego nie powiela. Odwrotnego kierunku nie ma |
| F5 | Zmiana nazwy | `seh install` usuwa stary katalog setupu tylko po zmianie prefiksu, a `uninstall` zna tylko bieżącą nazwę (`src/cli.js`) | Oba muszą usuwać też `<prefix>setit-se` |
| F6 | Sprzątanie | `seh uninstall` zostawia wygenerowanych agentów, skille i reguły | Potrzebne osobne sprzątanie rozpoznanych plików |
| F7 | Projekt wyjęty z rejestru | Leżąc nadal w katalogu workspace działa samodzielnie, ale pusty lub błędny rejestr nad nim daje mu `BLOCKED` (`scripts/config.cjs`, `locate`) | Przy powrocie ostatniego projektu `seh.workspace.json` musi zniknąć, a nie zostać pusty |
| F8 | Squash merge | `merge-pr` robi `--squash` i zostawia branch, więc jego commity nigdy nie są w bazie (sprawdzone na atrapie). `pr-state` drukuje `delivered:` tylko w workspace z `artifacts` | Sam test „commity spoza bazy” uznaje zamknięty task za otwarty; `pr-state` musi podać `delivered:` także w pojedynczym projekcie |
| F9 | Klony zespołu | `git pull` nie usuwa ignorowanych plików. Samo `.seh/local/` daje `BLOCKED` także innym projektom (sprawdzone na atrapie), a `harness.config.local.json` swojemu projektowi | Potrzebne sprzątanie klonu, który pobrał już wykonaną migrację |
| F10 | `git init` w istniejącym workspace | Bez klucza `artifacts` root przestaje być workspace i `--project` daje `BLOCKED`; skrypt uruchomiony w katalogu projektu działa dalej (sprawdzone na atrapie) | Kontrole tasków uruchamiać w katalogu projektu, bez `--project`, a `plan` zrobić przed `git init` |
| F11 | `.gitignore` projektu | `seh uninstall` go nie rusza; po czystej instalacji zostają 33 wiersze (sprawdzone) | Wiersze agentów usuwa migracja; trzy wiersze ochronne muszą zostać, dopóki w klonach zespołu leżą credentials |
| F12 | Czas testów | `artifacts.test.js` 136 s, `config.test.js` 18 s, `cli.test.js` 10 s, `omp-adapters.test.js` 2 s, `pr-state.test.js` 33 s | Cały `artifacts.test.js` tylko w `npm test` na końcu; wcześniej pojedyncze grupy przez `--test-name-pattern` |
| F13 | Task w toku | `start-task` przenosi niezacommitowany spec do worktree i usuwa go z checkoutu (`scripts/lib.sh:155`, sprawdzone na atrapie) | Taski trzeba zbierać także z worktree i branchy, nie tylko ze speców w checkoucie |
| F14 | Branch docelowy (**Target branch**) | `pr-state` podaje `merged` także dla PR do innego brancha niż bazowy; pliki taska leżą wtedy na tamtym branchu | Sam `merged` nie znaczy, że task jest zamknięty |
| F15 | Przeniesienie katalogu projektu | `git worktree repair` bez ścieżek nie naprawia worktree z `.git/seh-worktrees/`; z podaną nową ścieżką naprawia (sprawdzone na atrapie) | Komenda musi wymieniać worktree z nazwy |
| F16 | Źródło instalacji | `.seh/` zapisuje wersję i prefiks, a nie to, skąd zainstalowano seh | Skill pokazuje komendę CLI na ekranie, a użytkownik może ją zmienić |
| F17 | Wywołania `gh` | Jedno `pr-state` to dwa `gh pr list`, a `merge-pr` zostawia branche | Przy 40 starych branchach 80 wywołań na każdy `plan`; listę PR pobierać raz |

## Open questions

Brak. Plan zatwierdzony przez użytkownika 2026-12-26.

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Zmiana nazwy na `setit`](01-rename.md) | agent | planned | `src/cli.test.js`, `references/omp-adapters.test.js`, `scripts/jira.test.js`, `scripts/ado.test.js`, jeden test z `scripts/artifacts.test.js`; przegląd pozostałych wystąpień |
| 02 | [PRD: zakres i kontrakt migracji](02-prd.md) | agent | planned | przegląd diffu `docs/prd.md` |
| 03 | [Skrypt `move-artifacts` do repo seh](03-move-script.md) | agent | planned | `scripts/move-artifacts.test.js`, `scripts/pr-state.test.js`, grupa `pr-state` z `scripts/artifacts.test.js` |
| 04 | [Skill `moveit` i setup](04-moveit-setup.md) | agent | planned | `src/cli.test.js`, `references/omp-adapters.test.js`; przegląd skilli ze świeżym kontekstem |
| 05 | [Osobne repo seh → projekt](05-to-project.md) | agent | planned | `scripts/move-artifacts.test.js`; przegląd skilli ze świeżym kontekstem |
| 06 | [Przewodnik i próba całości](06-guide-trial.md) | agent | planned | próba na atrapach w obie strony; `npm test` |

## Decisions

- Q1: migrację robi osobny skill, a setup go proponuje po znalezieniu plików seh w projekcie (użytkownik, 2026-12-26). Odrzucone: migracja wewnątrz setupu, bo dokłada mu kolejny zakres.
- Q2: `setit-se` zmienia nazwę na `setit` (użytkownik, 2026-12-26).
- Q3: plan obejmuje obie strony migracji, bez odkładania powrotu (użytkownik, 2026-12-26).
- Q4: powrót daje samodzielny projekt: własne `.seh/`, config i pliki, a wpis znika z rejestru; pozostałe projekty działają dalej (użytkownik, 2026-12-26). Odrzucone: powrót całego workspace do plików w projektach (root jest repo git, a ten wariant tego zabrania); oba do wyboru.
- Q5: otwarty task (w toku, z branchem, worktree lub PR) zatrzymuje migrację: `BLOCKED` z listą; `todo` bez brancha przechodzi (użytkownik, 2026-12-26). Odrzucone: ostrzeżenie i przejście dalej; wyciąganie plików z branchy.
- Q6: skill kopiuje, sprawdza wynik, pokazuje listę plików do usunięcia i usuwa je po osobnej zgodzie; tylko pliki rozpoznane jako seh, niepewne wypisuje i zostawia; commit w repo projektu robi użytkownik (użytkownik, 2026-12-26). Odrzucone: usuwanie ręczne (`.seh/` w projekcie blokuje rejestr); rozszerzenie `seh uninstall`.
- Q7: przenoszone są same pliki, bez historii git; podsumowanie podaje commit źródłowy (użytkownik, 2026-12-26). Odrzucone: przepisywanie historii do drugiego repo.
- Q8: nowy skill nazywa się `moveit` (użytkownik, 2026-12-26). Odrzucone: `migrateit`, `switchit`.
- Q9: wersja 4.0.0; niewydany wpis 3.7.0 w `CHANGELOG.md` i `package.json` zmienia numer, bez drugiego wpisu (użytkownik, 2026-12-26). Odrzucone: zostać przy 3.7.0; najpierw wydać 3.7.0.
- Q10: zgoda na dwie zmiany w głównym `README.md`: nowa nazwa setupu w 7 wierszach (etap 01) i jeden wiersz o `moveit` w tabeli zadań (etap 06) (użytkownik, 2026-12-26). Innych zmian zgoda nie obejmuje.

Rozstrzygnięcia projektowe agenta, zatwierdzone razem z planem:

- D1: przenoszenie i rozpoznawanie plików robi skrypt `.seh/scripts/move-artifacts` (`plan`, `copy`, `clean`, przy powrocie też `finish`), a skill prowadzi rozmowę i zgody. Powód: skrypt da się pokryć testami.
- D2: podział pełnego configu zostaje w setupie (**Old full config**); składanie configu przy powrocie robi skrypt z istniejącego `compose` w `scripts/config.cjs`.
- D3: haki i `.seh/` w projekcie usuwa `seh uninstall`, uruchamiany po zgodzie na końcu sprzątania. Skrypt nie powiela jego logiki.
- D4: przełączenie workspace obejmuje wszystkie projekty naraz, bo klucz `artifacts` dotyczy całego rejestru. Otwarty task w jednym projekcie zatrzymuje całość.
- D5: `CHANGELOG.md` projektu nie jest przenoszony ani scalany. Przy powrocie plik z repo seh trafia do projektu tylko wtedy, gdy projekt nie ma własnego; inaczej zostaje w repo seh i skill o tym mówi.
- D6: `AGENTS.md` i `CLAUDE.md` projektu nie są usuwane. Skill pokazuje diff usuwający część seh i zapisuje go po zgodzie. `CLAUDE.md` będący dowiązaniem do `AGENTS.md` to jeden plik; gdy po wycięciu nic nie zostaje, skill proponuje usunąć oba.
- D7: skill niczego nie commituje, w żadnym repo.
- D8: `setit` czyta `moveit` z `.seh/skills/moveit/SKILL.md`, jak dziś czyta `scopeit`, bo przy pierwszym setupie host nie widzi jeszcze nowego skilla.

Dodane po przeglądzie draftu (użytkownik kazał nanieść, 2026-12-26):

- D9: branch z commitami spoza bazy sprawdza `pr-state --delivered`. Zmergowany do bazy (D25) i dostarczony = zamknięty. Bez PR: przy statusie `done` to `unknown` i pyta skill, inaczej task jest otwarty. Błąd `gh` też daje `unknown`, a nie stop (użytkownik, 2026-12-26).
- D10: zgody są dwie: na migrację (wywołanie z setupu już nią jest) i na usuwanie. `copy` niczego nie usuwa, więc nie pyta osobno. Zgoda na usuwanie obejmuje jeden ekran: listę plików i diff `AGENTS.md`. Q6 bez zmian.
- D11: `clean` usuwa w stałej kolejności, a plik, z którego czyta konfigurację, jako ostatni. `plan` podaje `next:`, więc przerwana migracja rusza od właściwego kroku po samym `/<prefix>moveit`.
- D12: klon, który pobrał już wykonaną migrację, w dowolną stronę, ma osobny tryb: przeniesienie plików lokalnych i usunięcie resztek po jednej zgodzie.
- D13: w `.gitignore` projektu po migracji zostają `.seh/local/`, `harness.credentials.local.json` i `harness.config.local.json`. Odrzucone: usunięcie wszystkich wierszy, bo token w klonie innej osoby przestałby być ignorowany.
- D14: gdy stary config ma już odpowiedzi, setup pokazuje jedną tabelę i jedno pytanie zamiast wywiadu.
- D15: przy powrocie `harness.config.local.json` powstaje dopiero po usunięciu wpisu z rejestru. Odrzucone: zapis w `copy`, bo daje projektowi `BLOCKED` i wymaga cofania kopii.
- D16: na ekranie przed usuwaniem PRD ma osobny wiersz, jest rada, by najpierw zacommitować repo seh, a przy dodawaniu nowych projektów można wyłączyć wybrane, także przy kontroli tasków, gdy przeszkodę ma tylko część z nich (użytkownik, 2026-12-26). `copy` nadal nie pyta osobno (D10).
- D17: powrót pyta dwa razy, a zgoda na usuwanie obejmuje wyjęcie z rejestru. Ze scalonego `AGENTS.md` znika sekcja `## seh workspace project`, a wiersz projektu w `.gitignore` repo seh zostaje (użytkownik, 2026-12-26). Odrzucone: usuwanie tego wiersza z samym ostrzeżeniem.
- D18: `copy` zapisuje skróty kopii w `.seh/local/move/`, więc po zmianie w źródle odświeża nietkniętą kopię zamiast zgłaszać konflikt z samym sobą (użytkownik, 2026-12-26). Odrzucone: nadpisywanie każdej różnicy, bo zgubiłoby zmiany zrobione w repo seh.
- D19: przenoszone są pliki rozpoznane po wzorcu nazwy, nie całe katalogi; reszta jest niepewna i zostaje (użytkownik, 2026-12-26). Wynika z Q6.
- D20: limit pytań: 3 w stronę repo seh (start, usuwanie, tabela configu), 2 przy powrocie, 1 przy dołączeniu klonu. Dodatkowe tylko, gdy czegoś nie da się ustalić, wartości się różnią, trzeba wybrać projekt albo wyłączyć go z powodu przeszkody. Próba w etapie 06 to sprawdza (użytkownik, 2026-12-26). Razem z pytaniami setupu nowy workspace z jednym projektem, który ma pełny config, tracker i PRD, to najwyżej 6 pytań: lista i wariant, start (D30), usuwanie, tabela configu, `AGENTS.md` w roocie i `AGENTS.md` projektu.
- D21: `seh install`, który usuwa starą nazwę setupu, mówi, jak brzmi nowa (użytkownik, 2026-12-26). Odrzucone: alias starej komendy.
- D22: kierunek migracji wynika ze stanu projektu, a zaczęta migracja zapisuje go razem z katalogiem projektu. Skill nie pyta, w którą stronę, tylko mówi to w pytaniu startowym (użytkownik, 2026-12-26).
- D23: `moveit` obejmuje tylko projekty z `harness.config.json`. Pliki seh bez configu setup wypisuje jak dziś, bo nie wiadomo, jaki jest branch bazowy i statusy (użytkownik, 2026-12-26).

Dodane po ostatnim przeglądzie (użytkownik kazał nanieść, 2026-12-26):

- D24: taski zbierane są z checkoutu, ze wszystkich worktree i z branchy z commitami spoza bazy (F13).
- D25: task zmergowany do innego brancha niż bazowy jest zamknięty dopiero, gdy ten branch trafił do bazy (F14).
- D26: `pr-state --delivered` przyjmuje wiele tasków i pobiera listę PR raz (F17). Bez opcji nadal jeden task i to samo wyjście.
- D27: skill podaje dwa warianty zapisania zmian w projekcie: branch i PR albo commit wprost na bazie. Do merge PR nie wolno wracać checkoutem projektu na bazę, bo `.seh/` wróci i zablokuje workspace.
- D28: setup przed wszystkim innym sprawdza zapis zaczętej migracji i odsyła do `/<prefix>moveit`, żeby przerwany powrót nie skończył się pytaniami pierwszego przebiegu.
- D29: repo seh za swoim upstreamem zatrzymuje migrację w obie strony.
- D30: przy nowym repo seh jeden ekran startowy obejmuje `git init`, commit i push repo seh oraz zgodę na migrację. Wymaga wyraźnego „tak”; pusta odpowiedź nią nie jest. Odrzucone: trzy osobne pytania.
- D31: credentials nie są zgłaszane jako niezacommitowane, tylko w osobnym wierszu, bo commit ich nie zapisze. Względne linki, które po przeniesieniu przestaną działać, są wypisywane, a treść plików się nie zmienia.
- D32: brief odsyła do specyfikacji zamiast ją kopiować. Odrzucone: kopia, bo może się rozjechać ze specyfikacją.
- D33: zmiany z etapów nie są pushowane ani tagowane, dopóki wszystkie etapy nie są `done` i potwierdzone przez użytkownika. Każda komenda `seh` przy wdrażaniu i w próbie idzie z lokalnego repo: `node <repo>/src/cli.js install|uninstall`. Komendy z GitHuba są tylko tekstem dla użytkownika końcowego; próba sprawdza ich treść, a nie pobieranie (użytkownik, 2026-12-26).

## Assumptions

- `v3.7.0` nie zostanie otagowane przed etapem 01. Jeśli zostanie: stop i nowy wpis 4.0.0 zamiast zmiany numeru.
- Migrację wykonuje jedna osoba. Niewypchniętych branchy i worktree innych osób skrypt nie widzi, więc skill każe najpierw uzgodnić to z zespołem. Klony innych osób obsługuje D12.
- Instalacja działa dziś tylko z GitHuba; pakietu w npm nie ma i nie wiadomo, kiedy będzie (użytkownik, 2026-12-26). Skill podaje więc `npx github:meehow-halas/se-harness#v<wersja>`. Wersja bez taga (niewydana) wymaga komendy od użytkownika (F16). Istniejące wzmianki o `npx se-harness` w produkcie zostają.
- Projekt leży w katalogu repo seh. Skill podaje komendy, ale sam nie przenosi ani nie klonuje repo projektu.

## Out of scope

- Przenoszenie historii git; commity, push i PR.
- Powrót całego workspace do plików w projektach; oba warianty w jednym workspace.
- Zmiana wariantu pojedynczego projektu na workspace z plikami w projektach.
- Klonowanie repo projektów, submoduły.
- Zmiany w repo se-harness-desktop i w `.claude/worktrees/`.
