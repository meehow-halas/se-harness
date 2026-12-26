# 04. Skill `moveit` i setup

## Goal

`/<prefix>moveit`, wywołany z setupu albo wprost, przeprowadza migrację do osobnego repo seh z dwiema zgodami i sam wie, od czego zacząć po przerwaniu.

## Scope

In: `skills/moveit/SKILL.md`, integracja w `skills/setit/SKILL.md`, dopisanie `moveit` do list skilli (`src/cli.js`, `references/omp-adapters.cjs`, **Work skills**, **`invokePrefix`**), `CHANGELOG.md`.
Out: zmiany w `move-artifacts` poza poprawką błędu; powrót do projektu (05); przewodnik (06).

## Decisions

Q1, Q4–Q8; D2–D8, D10–D14, D16, D18, D19, D22, D23, D27–D31; F9, F10, F15, F16.

## Detailed plan

### Skill `moveit`

1. **Wejście.** Katalog główny przyszłego lub istniejącego osobnego repo seh, z zainstalowanym seh. Bez rejestru i bez wywołania z setupu: odsyła do `/<prefix>setit` (wyjątek dla powrotu ostatniego projektu dodaje etap 05). Wywołany w projekcie: nie samo `BLOCKED`, lecz gotowe komendy z prawdziwymi ścieżkami, bez ich uruchamiania:
   - katalog wyżej jest już repo seh: przejść tam i uruchomić `/<prefix>moveit`;
   - inaczej: jeden blok do wklejenia, a pod nim jedno zdanie: zamknij tę sesję, wklej blok w terminalu, otwórz asystenta w nowym katalogu i uruchom `/<prefix>setit`. Przeniesienie zachowuje ignorowane pliki, świeży klon nie. Wiersz z `repair` tylko wtedy, gdy projekt ma worktree; wymienia nowe ścieżki każdego z nich, bo bez ścieżek nie działa (F15):

     ```bash
     mkdir <katalog wyżej>/app-seh &&
     mv <katalog wyżej>/app <katalog wyżej>/app-seh/app &&
     git -C <katalog wyżej>/app-seh/app worktree repair .git/seh-worktrees/<task> &&
     cd <katalog wyżej>/app-seh && npx github:meehow-halas/se-harness install
     ```

     Ścieżki w cudzysłowie, gdy mają spacje. Gdy `<projekt>-seh` już istnieje, skill proponuje inną wolną nazwę.
   **Kierunek** (D22) skill ustala sam, w tej kolejności, i podaje w pytaniu startowym:

   | Stan | Co robi |
   |------|---------|
   | jest zapis zaczętej migracji w `.seh/local/move/` | wznawia ją w zapisanym kierunku |
   | `plan` podaje `join` albo `pull` | krok 9 |
   | projekt jest w rejestrze z `artifacts` | powrót do projektu (etap 05) |
   | projektu nie ma w rejestrze, ma `harness.config.json` | **Add a project** w setupie, który wywołuje `moveit` i dopisuje rejestr oraz config; tak wraca też projekt wyłączony |

   Bez nazwy projektu: jedna zaczęta migracja jest wznawiana, przy kilku lub żadnej skill pyta o projekt. Żeby porzucić zaczętą migrację, skill wypisuje jej kopie i zapis w `.seh/local/move/` do usunięcia; sam ich nie usuwa.
2. **Zgoda na migrację.** Jedno pytanie z jednozdaniowym opisem i przypomnieniem: zespół domknął i wypchnął taski, inne sesje seh w tych projektach są zamknięte. Wywołanie z setupu po „tak” (także na ekranie startowym, D30) nie pyta drugi raz.
3. **Plan.** `git fetch` w repo seh, gdy ma `origin`, potem dla każdego projektu `git fetch` i `plan`, a `unknown` sprawdzić w trackerze (skrypt trackera uruchomiony w katalogu projektu, bez `--project`) albo zapytać użytkownika, podając powód (także brak dostępu do `gh`); potwierdzone przekazać do `copy` jako `--closed <task>`. Przeszkody ze wszystkich projektów pokazać razem, każdą z komendą naprawy, przed pierwszą kopią.
   - **Istniejący workspace:** przeszkoda w dowolnym projekcie zatrzymuje całość (D4).
   - **Nowe projekty:** gdy przeszkody ma tylko część z nich, jedno pytanie: przenieść teraz pozostałe czy zatrzymać wszystko (D16). Projekt z przeszkodą jest wtedy wyłączony, jak w kroku 6, i nic się w nim ani z niego nie kopiuje. Gdy przeszkody mają wszystkie: stop bez pytania.
4. **Kopiowanie**, bez osobnego pytania (D10): wiersze ignore w roocie, `copy` dla każdego projektu. Po każdym projekcie jeden wiersz postępu, tak samo po `clean`: `app: skopiowane 41, dalej: usuwanie`.
5. **Klucze lokalne.** Z `harness.config.local.json` trafiają do pliku lokalnego w roocie albo do `harness.config.project.local.json` (modele tylko do roota). Różne wartości z kilku projektów idą do plików projektów; różne modele to jedno pytanie.
6. **Jeden ekran przed usuwaniem**, na projekt:

   ```text
   app → projects/app
     skopiowane i sprawdzone: 41 plików (specy 12, logi 12, prompty 12, lekcje 4, config)
     PRD: docs/prd.md → projects/app/docs/prd.md (można zostawić w app)
     do usunięcia z app: te 41 i PRD, wygenerowane 61, wcześniejsza wersja seh 0
     zostają: CHANGELOG.md, 3 niepewne: <ścieżki z powodem>
     tylko w repo seh, bez historii w git projektu: 2 pliki
     credentials: przeniesione, ignorowane w obu repo (commit ich nie zapisze)
     linki do kodu, które przestaną działać: 3
     .seh/ i haki usunie: npx github:meehow-halas/se-harness#v<wersja z app/.seh/VERSION> uninstall
     AGENTS.md: <diff>
   Przed usunięciem warto zapisać kopie: git -C <repo seh> add projects/app && git -C <repo seh> commit -m "…"
   ```

   Treść w języku rozmowy. Pełna lista na życzenie. Jedno pytanie dla wszystkich projektów: usunąć, zmienić coś (na przykład zostawić PRD w projekcie albo `generated-old`) czy zatrzymać. Wierszy z zerem i niedotyczących projektu ekran nie pokazuje.
   - **Komenda CLI** (F16): skąd zainstalowano seh, nie jest zapisane, więc ekran pokazuje komendę z wersją projektu, a użytkownik może w odpowiedzi podać inną. Gdy komenda się nie uda: jej wyjście, komenda do ręcznego uruchomienia i stop; `plan` podaje potem `next: uninstall`.
   - **PRD** ma zawsze własny wiersz, nigdy nie jest wliczone w liczbę plików. Domyślnie jest przenoszone; po zmianie kopia w repo seh znika i zostaje plik projektu (`clean --keep-prd`).
   - **Zmiany po kopiowaniu** (D18): `changed` → ponowne `copy` bez pytania i ekran od nowa. `stale` → wiersz na ekranie z radą, by usunąć starą kopię z repo seh, bo zarchiwizowany task wyglądałby tam na otwarty; skill usuwa ją tylko na wyraźną odpowiedź.
   - **Commit przed usunięciem** to rada, nie warunek: skill podaje komendę i nie commituje sam (D7). Gdy są pliki „tylko w repo seh”, rada stoi zaraz pod ich liczbą i mówi, że to ich jedyna kopia. Użytkownik może zrobić commit i dopiero potem odpowiedzieć.
   - **Wyłączenie projektu** (D16): przy dodawaniu nowych projektów odpowiedź może wskazać te, których teraz nie ruszać. Taki projekt nie wchodzi do rejestru, jego pliki, kopie i wiersze ignore zostają, a `/<prefix>moveit <nazwa>` wznowi go później przez **Add a project**. Przy przełączaniu istniejącego workspace tej opcji nie ma (D4), a skill mówi dlaczego. Gdy projekt jest jeden, wyłączenie to to samo co „zatrzymać”.
7. **Po zgodzie**, na projekt: usunięcie rozdzielonego `harness.config.local.json`, `clean`, zapis `AGENTS.md` / `CLAUDE.md` (D6), `seh uninstall` komendą z ekranu, gdy projekt ma `.seh/`. Bez zgody: kopie zostają, rejestr nie jest zmieniany, skill mówi, że `/<prefix>moveit` wznowi od tego miejsca.
8. **Wznowienie.** Skill zawsze zaczyna od `plan` i idzie od `next:`, bez pytania o to, na co już jest zgoda w tej sesji. W nowej sesji zgoda na usuwanie jest potrzebna ponownie.
9. **`next: join`** (D12): jedno zdanie, że zespół już przeniósł projekt, lista resztek i jedna zgoda. Potem `copy`, klucze lokalne, `clean`. `next: pull`: komenda pull i stop. Najpierw jednak `git fetch` w repo seh: gdy to ono jest za swoim upstreamem, skill każe pobrać najpierw repo seh, bo zespół mógł właśnie oddać projekt.
10. **Koniec**, po powrocie do setupu:
    - commit źródłowy, pliki `unsure` i `left`;
    - gotowe komendy commitów, osobno dla repo seh (pierwsze, bo trzyma jedyne kopie) i dla każdego projektu. Dla projektu dwa warianty, bez pytania (D27): najpierw branch i PR (`git switch -c <branch>`, commit, push, PR), potem commit wprost na bazie, gdy zespół tak pracuje. Przy branchu ostrzeżenie: do merge PR nie przełączać checkoutu projektu na bazę ani starszy branch, bo `.seh/` wróci i zablokuje cały workspace, a nowe taski zaczynać po merge. Po merge: `git fetch origin <baza>:<baza> && git switch <baza>`;
    - wiadomość do wklejenia zespołowi, do wysłania po merge w projekcie: pobrać repo seh, pobrać projekt, umieścić go w katalogu z rejestru, uruchomić `/<prefix>setit` w roocie; branche sprzed migracji przynoszą `.seh/` z powrotem i blokują workspace, więc najpierw wziąć zmiany z brancha bazowego;
    - trzy wiersze w `.gitignore` projektu można usunąć, gdy wszyscy dołączyli.

### Setup

1. **Detection:** kandydat z własnym `.seh/` jest na liście z dopiskiem, że wymaga przeniesienia. Dla wariantu „pliki w projektach” nadal odpada z ostrzeżeniem.
2. **Set up:** wiersze ignore (dziś krok 5) przechodzą przed zapis rejestru. Po nich, przed rejestrem: projekty z `harness.config.json`, z własnym `.seh/` lub bez → propozycja `/<prefix>moveit` (czytany z `.seh/skills/moveit/SKILL.md`). Odmowa: projekt z `.seh/` nie wchodzi do rejestru, a jego wiersze ignore znikają; projekt z samymi plikami wchodzi, jak dziś po „go on without them”. Projekt z plikami seh, ale bez `harness.config.json`: tylko lista plików, jak dziś (D23); gdy ma `.seh/`, setup radzi `seh uninstall`. Wcześniej sprawdzić, że `projects/` nie nachodzi na katalog projektu.
   **Ekran startowy** (D30): gdy root nie ma jeszcze rejestru, a któryś projekt jest do przeniesienia, jedno pytanie zastępuje kroki 1 i 3 z **Set up** oraz zgodę na migrację:

   ```text
   Nowe repo seh: <root>
     git init: tak
     seh commituje i pushuje swoje pliki: tak / tak
     przeniesienie plików seh: app, web
   ```

   Do tego przypomnienie z kroku 2 skilla. Wymagane wyraźne „tak” albo zmiana wierszy w tej samej odpowiedzi. Wiersza `git init` nie ma, gdy root jest już repo git. `plan` nadal idzie przed `git init` (F10).
3. **First run → Leftovers** korzysta z tego samego kroku, także przy **Add a project**.
4. **Istniejący workspace** (prośba o przełączenie na osobne repo), w tej kolejności: `plan` wszystkich projektów → `git init` po zgodzie → wiersze ignore → `copy` → zgoda → `clean` → klucz `artifacts` → **First run** ze starymi configami. Przełączenie przerwane (rejestr bez `artifacts`, a w `projects/<nazwa>/` leży config) jest wznawiane. Przełączenie w drugą stronę: nadal odmowa, ze wskazaniem powrotu projekt po projekcie.
5. **Zaczęta migracja (D28):** gdy w `.seh/local/move/` roota jest zapis, setup w każdym wejściu (z rejestrem i bez) najpierw proponuje dokończyć ją przez `/<prefix>moveit <nazwa>`, przed kontrolą rejestru i przed pytaniami pierwszego przebiegu dla tego projektu. Wyłączony projekt (D16) nie zatrzymuje setupu: wystarcza jeden wiersz o nim.
   **Later run**, tylko przy osobnym repo seh, przed kontrolą rejestru: projekt z rejestru, w którym leży `.seh/` albo `harness.config.local.json` → propozycja `/<prefix>moveit` zamiast błędu rejestru.
6. **Old full config, szybka ścieżka (D14).** Gdy każdy stary config ma komplet odpowiedzi, a wartości wspólne się nie różnią: jedna tabela „klucz → wartość → plik” dla całości i jedno pytanie: przyjąć czy zmienić wskazane klucze. Pytania padają tylko o brakujące klucze i wartości, które różnią się między projektami. Modele z kompletną mapą są w tabeli, bez **per-host confirm**. Reguły „Nothing is lost” i „Only differences” obowiązują bez zmian.
7. `moveit` w listach kopiowanych i sprzątanych skilli.

## Acceptance criteria

- [ ] Od „tak” w setupie do końca migracji jednego projektu bez różnic i braków padają najwyżej trzy pytania: start, usuwanie, tabela configu. Pytania spoza migracji (commit i push repo seh, PRD, tracker) się nie liczą.
- [ ] Nowy workspace z jednym projektem, który ma pełny config, tracker i PRD: od `/<prefix>setit` do końca najwyżej 6 pytań (D20). Pusta odpowiedź na ekranie startowym nie uruchamia `git init`.
- [ ] Ekran przed usuwaniem ma osobny wiersz PRD i komendę commitu repo seh; skill sam nie commituje.
- [ ] Wyłączenie jednego z nowych projektów nie zatrzymuje pozostałych, a w nim nic nie znika; przy przełączaniu istniejącego workspace opcja nie jest proponowana.
- [ ] Otwarty task w jednym z nowych projektów pozwala przenieść pozostałe po jednym pytaniu; w istniejącym workspace zatrzymuje całość bez kopii.
- [ ] Każdy stan z tabeli kierunku prowadzi do jednej ścieżki; projekt wyłączony daje się później przenieść przez `/<prefix>moveit <nazwa>`.
- [ ] Skill wywołany w projekcie podaje jeden blok z rzeczywistymi ścieżkami, także z worktree taska.
- [ ] Przerwanie po każdym kroku 3–7: ponowne `/<prefix>moveit` lub `/<prefix>setit` kończy migrację bez ręcznej naprawy.
- [ ] Setup opisuje trzy wejścia (nowy projekt z `.seh/`, istniejący workspace, klon po migracji zespołu) i odmowę; sam niczego nie przenosi ani nie usuwa.
- [ ] Nie ma kroku, w którym wymagany jest wiersz ignore, rejestr lub git, których wcześniejszy krok nie zapewnił.
- [ ] Podsumowanie zawiera komendy commitów dla obu repo, dla projektu w obu wariantach z ostrzeżeniem z D27, i wiadomość dla zespołu.
- [ ] Setup z zapisem zaczętej migracji odsyła do `moveit`, zanim zada pytanie o ten projekt.
- [ ] `moveit` jest na każdej liście skilli, na której są pozostałe skille robocze.
- [ ] `CHANGELOG.md` 4.0.0 opisuje skill i zmianę setupu.

## Verification

1. `node --test src/cli.test.js references/omp-adapters.test.js`
2. Przegląd `moveit` i `setit` ze świeżym kontekstem: przejście trzech wejść krok po kroku, z liczeniem pytań i przerwaniem po każdym kroku; szukanie miejsc, gdzie rejestr lub config zostają w stanie `BLOCKED` bez instrukcji.

## Files

`skills/moveit/SKILL.md`, `skills/setit/SKILL.md`, `src/cli.js`, `src/cli.test.js`, `references/omp-adapters.cjs`, `references/omp-adapters.test.js`, `CHANGELOG.md`.

## Depends on

03 `done`.
