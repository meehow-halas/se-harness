# 06. Przewodnik i próba całości

## Goal

Użytkownik ma opis migracji w obie strony, a cały przebieg został raz sprawdzony na atrapach.

## Scope

In: `docs/guide/setup.md`, `docs/guide/workflow.md` i inne strony przewodnika z listą skilli, `docs/README.md` gdy trzeba, `manual-test.md` w katalogu planu, jeden wiersz w tabeli zadań w `README.md` w katalogu głównym (Q10), poprawki błędów znalezionych w próbie.
Out: inne zmiany w `README.md` w katalogu głównym, nowe funkcje.

## Decisions

Q3–Q10; D3–D7, D10–D31, D33.

## Detailed plan

1. `docs/guide/setup.md`: sekcja „Move a project's files by hand” staje się opisem `/<prefix>moveit`: przed migracją, trzy przejścia, co zostaje, co commituje użytkownik, co robi reszta zespołu (pull obu repo, `/<prefix>setit` w roocie, który proponuje dokończenie w ich klonie), jak ułożyć katalogi przed startem, jak wznowić, jak zapisać zmiany przy chronionym branchu bazowym i czemu nie wracać na niego przed merge (D27). Poprawić zdania o braku przełączania w **Limits in this mode** i o ręcznym usuwaniu plików.
   Ostrzeżenie, że tryb osobnego repo nie był sprawdzony w całości na żadnym hoście, zostaje: próba na atrapach tego nie dowodzi.
2. Listy skilli w przewodniku: `moveit`. W `README.md` w katalogu głównym jeden wiersz w tabeli zadań: przeniesienie plików seh między projektem a osobnym repo → `/_moveit`.
3. `docs/mode-migration/manual-test.md`: scenariusze z atrapami, oczekiwane pliki i komunikaty.
4. Próba w katalogu tymczasowym. Wszystkie komendy `seh`, także `uninstall` przy sprzątaniu i `install` przy powrocie, przez `node <repo>/src/cli.js` (D33), bez prawdziwych tokenów i bez sieciowego `npx`; agent przechodzi skille z ustalonymi odpowiedziami. Commity, push i pull w repo atrap (z lokalnym `origin`) są tu potrzebne; zakaz commitów dotyczy tego repo:
   1. tam i z powrotem. Start od `/<prefix>moveit` w projekcie: podane komendy wykonać dokładnie tak, jak je wypisał. Projekt `app` ma własne `.seh/`, zamknięty task z czystym worktree, zmergowany do bazy zwykłym merge (żeby kontrola nie potrzebowała `gh`), zmieniony model, Jirę i własnego agenta użytkownika; jego taski mają `status:` w pliku, bo bez tokenu trackera doszłoby pytanie o ich stan. Nowy projekt `web` z otwartym taskiem trzeba przenieść do tego samego nowego katalogu co `app` (podane komendy przenoszą tylko `app`): zostaje wyłączony (D16), nic się w nim nie zmienia i nie wchodzi do rejestru, a `app` przechodzi. Potem `app` wraca jako ostatni projekt rejestru;
   2. workspace z dwoma projektami → osobne repo, bez otwartych tasków (pokrywają je testy z 03 i `web` w scenariuszu 1); migracja jest przerwana po `copy`, w przerwie zmienia się jeden plik w projekcie, a wznowienie odświeża jego kopię (D18);
   3. drugi klon projektu ze scenariusza 1, zrobiony przed migracją: pull i dołączenie, sprawdzone przed powrotem projektu, a po powrocie dołączenie w drugą stronę.
   `meta` wymaga tokenu, więc kończy się oczekiwanym `BLOCKED`; tak zapisać w raporcie.
5. Poprawki z próby w granicach specyfikacji 03–05; większe odstępstwo do raportu.

## Acceptance criteria

- [x] Przewodnik nie mówi już, że pliki przenosi się tylko ręcznie albo że workspace nie da się przełączyć, i wymienia ograniczenia, które zostały.
- [x] Trzy scenariusze przeszły; raport ma listy plików przed i po, liczbę pytań w każdym scenariuszu oraz odchylenia od oczekiwań.
- [x] Liczba pytań samego `moveit` i tabeli configu (D20) nie przekracza: 3 w stronę repo seh, 2 przy powrocie, 1 przy dołączeniu; w scenariuszu 1 jedno więcej za wyłączenie `web`. Razem z setupem najwyżej 7 w scenariuszu 1 w stronę repo seh (6 z D20 i wyłączenie `web`); raport wymienia każde pytanie.
- [x] Blok podany w projekcie na starcie scenariusza 1 działa bez poprawek, poza źródłem komend `seh` (próba bez sieci używa `node <repo>/src/cli.js`), a worktree z `app` działa po przeniesieniu.
- [x] W wyłączonym `web` nie ma żadnej zmiany, a w repo seh nie ma jego kopii ani wpisu.
- [x] Diff `README.md` w katalogu głównym względem etapu 01 to jeden wiersz.
- [x] Po scenariuszu 1 wartości configu są równe początkowym, poza `seh.*`.
- [x] Kod projektów w atrapach jest bajt w bajt taki sam jak przed próbą.
- [x] `npm test` przechodzi; raport cytuje wynik.
- [x] `CHANGELOG.md` 4.0.0 jest zgodny z tym, co powstało.

## Verification

1. Próba z punktu 4.
2. `npm test`, raz, na końcu.

## Files

`docs/guide/*`, `README.md`, `docs/mode-migration/manual-test.md`, `CHANGELOG.md`, pliki z 03–05 przy poprawkach.

## Depends on

05 `done`.
