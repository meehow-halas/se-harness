# 03. Skrypt `move-artifacts` do repo seh

## Goal

Skrypt `move-artifacts` rozpoznaje, kopiuje i usuwa pliki seh projektu tak, że przerwanie w dowolnym miejscu niczego nie gubi i da się wznowić.

## Scope

In: `scripts/move-artifacts` z pomocnikiem `.cjs` i testami, opcja `--delivered` w `scripts/pr-state`, `CHANGELOG.md`.
Out: skill i setup (04), powrót do projektu (05), przewodnik (06).

## Decisions

Q5–Q7; D1, D3, D5, D7, D9, D11–D13, D18, D19, D22–D26, D29, D31; F8–F11, F13, F14, F17.

## Detailed plan

`move-artifacts <plan|copy|clean> <źródło> <cel> [--to seh-repo|project]`. Oba katalogi są podane wprost, bo rejestr odrzuca projekt z `.seh/`. W tym etapie tylko `--to seh-repo` (domyślne). Kontrakt wyjścia jak w innych skryptach: `OK` / `UNCHANGED` / `BLOCKED: <co> — <co zrobić>`.

`agents.baseBranch` i `agents.statuses` skrypt czyta wprost z `harness.config.json` źródła, a gdy go już nie ma, z kopii w celu. Gdy w źródle nie ma go, a zostały pliki do przeniesienia i `clean` nie zaczął usuwać: `BLOCKED` z radą, by przywrócić go z celu, bo `pr-state` bez niego nie działa (tasków wtedy nie sprawdza). Nie ma go w żadnym z tych miejsc i nie jest to klon po migracji: `BLOCKED: <projekt> has no harness.config.json` (D23). Inne skrypty (`pr-state`) uruchamia w katalogu projektu, bez `--project` (F10).

### `plan` (tylko odczyt)

Pierwszy wiersz podsumowuje liczbę plików w każdej grupie. Dalej po jednej pozycji w wierszu:

- `open: <task> <powód>` i `unknown: <task> <powód>`: patrz **Otwarte taski**.
- `move: <ścieżka>`: plik rozpoznany jako seh, patrz **Pliki do przeniesienia**.
- `config-local: harness.config.local.json`: klucze do rozdzielenia przez skill.
- `generated: <ścieżka>`, `generated-old: <ścieżka>`, `unsure: <ścieżka> <powód>`: patrz **Pliki wygenerowane**; `unsure` także z **Plików do przeniesienia**.
- `left: <ścieżka>`: `CHANGELOG.md`, `AGENTS.md`, `CLAUDE.md`.
- `conflict: <ścieżka>`: w celu jest plik o innej treści, którego nie zostawił `copy` albo ktoś go potem zmienił; `same: <ścieżka>`: już skopiowany.
- `changed: <ścieżka>`: plik źródłowy zmienił się po `copy`, a kopia jest nietknięta; `copy` ją odświeży.
- `stale: <ścieżka>`: kopia pliku, który zniknął ze źródła przed `clean` (na przykład spec przeniesiony do archiwum). Skrypt jej nie usuwa.
- `uncommitted: <ścieżka>`: plik do przeniesienia, którego obecnej treści nie ma w git projektu. To ostrzeżenie: po `clean` jedyna kopia leży w repo seh. Nie obejmuje credentials.
- `credentials: <ścieżka>`: credentials do przeniesienia; ignorowane w obu repo, więc commit ich nie zapisze (D31). Zastępuje dla nich `move`, a `copy` i `clean` traktują je tak samo jak `move`.
- `link: <plik> <cel>`: względny link z przenoszonego pliku do pliku, który zostaje w projekcie; po przeniesieniu przestanie działać. Tylko informacja, treści skrypt nie zmienia.
- `source: <commit>`.
- `next: copy|clean|uninstall|setup|join|pull`: następny krok. `uninstall`: zostało tylko `.seh/`; `setup`: w projekcie nic już nie zostało.

### `BLOCKED`

W `plan` i `copy`: otwarty task; checkout nie na `agents.baseBranch`; branch za upstreamem (lokalna wiedza, `fetch` robi skill); repo seh za swoim upstreamem, gdy cel jest już w repo git z upstreamem (D29): `BLOCKED: the seh repo is behind <upstream> — pull it, then retry`; `conflict`; dowiązanie symboliczne wychodzące poza źródło; dowiązanie w celu, przez które ścieżka pliku wychodzi poza cel. W samym `copy` dodatkowo: nierozstrzygnięty `unknown` (rozstrzyga `--closed <task>`); cel nie ignoruje `harness.credentials.local.json`, a jest co przenieść.

`plan` wypisuje wszystkie przeszkody naraz, każdą z tym, co zrobić, a dopiero na końcu kończy się błędem. Projekt bez git: tylko kontrola statusów.

### Pliki do przeniesienia

Tylko pliki rozpoznane po ścieżce i nazwie (Q6). W `docs/archive/` te same wzorce dla `features`, `prompt`, `feature-log` i `designs`.

| Miejsce | Wzorzec |
|---------|---------|
| katalog główny | `harness.config.json`, `harness.credentials.local.json` |
| `docs/features/`, `docs/prompt/`, `docs/feature-log/` | `*.feature.md`, `*.prompt.md`, `*.log.md` |
| `docs/designs/` | `*.design.md`, `ux-conventions.md` |
| `docs/tests/` | `*.test.md` z frontmatterem `id:` |
| `docs/lessons/` | `LESSONS.md`, `<grupa>/<temat>.md` z frontmatterem `group:` i `topic:` |
| `docs/run-reports/` | `<RRRR-MM-DD-GGMM>-shipit.md` |
| `docs/brainstorm/` | `<slug>-<RRRR-MM-DD>.md` |
| `docs/prd.md` | sam plik, chyba że podano `--keep-prd`. Gdy w źródle nie ma już `harness.config.json`: `left`, bo użytkownik je zostawił, i nie wpływa na `next:` |

- Plik z tych katalogów, do którego prowadzi względny link z przenoszonego pliku (na przykład obrazek w designie), też jest `move`.
- Każdy inny plik w tych katalogach: `unsure` z powodem „nie wygląda na plik seh”. Zostaje w projekcie.
- Dowiązanie symboliczne do pliku, który jest przenoszony: kopiowane jako dowiązanie, a `clean` porównuje jego cel. Do pliku, który zostaje w projekcie: `unsure`. Poza projekt: `BLOCKED`.

### Otwarte taski

Taski skrypt zbiera z trzech miejsc (D24), bo spec taska w toku zwykle nie leży w checkoucie (F13): ze speców w checkoucie, z każdego worktree (`git worktree list`), a z lokalnych i zdalnych branchy z commitami spoza bazy ze speców, których baza nie ma albo ma z inną treścią, oraz z nazwy brancha, gdy pasuje do znanego taska. Branche bez plików seh i bez znanego taska pomija. Prompt lub log (w checkoucie, na bazie albo zmieniony na branchu) też czyni taska znanym (w trackerze spec może nie istnieć); gdy taki task nie ma speca ani własnego brancha, idzie do `pr-state`, a przy `none` jest `unknown`. Ignorowany spec w worktree podlega regule 1, a merge PR ją znosi; o PR pyta także, gdy task nie ma brancha z commitami spoza bazy, a gdy `pr-state` zawiedzie, task jest `unknown`. Ignorowany prompt lub log w worktree czyni taska znanym. Task bez speca, którego prompt lub log leży na bazie w archiwum, przy `none` jest `unknown` (mógł być zmergowany ręcznie). Task bez własnego brancha, którego spec (także w archiwum, inny status niż `todo`) zmienił inny branch, a baza nie ma go w archiwum, też idzie do tego samego `pr-state` i podlega wierszom z tabeli; przy `none` zakończony spec (w archiwum albo `done`) daje `unknown`, inny `open`.

1. Spec poza archiwum ze statusem innym niż `todo` i `done` (nazwy z `agents.statuses`): `open`. Bez `status:`: `unknown`, skill sprawdza tracker.
2. Worktree z niezacommitowanymi zmianami, na branchu taska albo z niezacommitowanymi plikami seh: `open`, z jego ścieżką.
3. Lokalny lub zdalny branch taska (`<basename>`, `<basename>-N`) z commitami spoza bazy: jedno `pr-state <task>... --delivered` dla wszystkich takich tasków naraz (D26).

| `pr-state` | Wynik |
|------------|-------|
| `state: open` | `open` |
| `merged`, `base:` inny niż `agents.baseBranch` | patrz **Merge do innego brancha**; wiersze niżej dotyczą merge do bazy |
| `merged`, lokalny branch i `delivered: yes` | zamknięty |
| `merged`, lokalny branch i `delivered: no` | `open` |
| `merged`, tylko branch zdalny | zamknięty |
| `none`, spec `done` | `unknown` (mógł być zmergowany ręcznie) |
| `none`, inny status | `open` |
| `BLOCKED:` (brak `gh`, konta albo sieci) | `unknown` z powodem z `pr-state` |

**Merge do innego brancha** (D25). Task liczy się jak zmergowany do bazy, gdy jego `merge_commit` jest w bazie albo PR z tamtego brancha do bazy został zmergowany po nim. Inaczej `open` z powodem `merged into <branch>, not in <baseBranch>`. Gdy tamtego brancha nie ma już lokalnie ani na `origin`: `unknown`.

`todo` bez brancha i worktree przechodzi. Status `done` nie wystarcza sam: przy osobnym repo seh jest widoczny przed merge PR.

`pr-state --delivered` drukuje `delivered:` dla zmergowanego PR także poza workspace z `artifacts`, według tej samej reguły. Z opcją przyjmuje wiele tasków: jedno `OK`, potem blok na task zaczynający się od `task:`. Brak lub błąd `gh` to z opcją `BLOCKED:` także przy wyłączonym `pr` (D9). Listę PR pobiera raz; osobno pyta o branch tylko wtedy, gdy lista doszła do limitu, a taska w niej nie ma. Task zmergowany do innego brancha dostaje też `base_merged: yes|no` według reguły z D25, z tej samej listy. Bez opcji: jeden task, wyjście bez zmian.

### `copy`

Kopiuje pozycje `move`, zachowuje uprawnienia, porównuje bajty i niczego nie usuwa. Wszystko już w celu: `UNCHANGED`.

Zapisuje skróty skopiowanych plików w `.seh/local/move/<nazwa>.json` w roocie repo seh, każdy zaraz po skopiowaniu (D18), a na początku kierunek i katalog projektu (D22). `plan` i `copy` w przeciwnym kierunku niż zapisany: `BLOCKED` z nazwą zaczętego. Ponowne `copy`:

| Źródło | Kopia w celu | Wynik |
|--------|--------------|-------|
| zmienione | zgodna z zapisanym skrótem | odświeżona |
| zmienione | inna niż zapisany skrót albo brak zapisu | `conflict` |
| zniknęło przed `clean` | dowolna | `stale`, bez zmian |

`clean` przed pierwszym usunięciem zaznacza w tym pliku, że zaczął: brakujące odtąd pliki źródłowe to jego praca, nie `stale`. Warunki i kontrolę tasków `plan` i `copy` pomijają dopiero po pierwszym usunięciu. Po skończeniu usuwa plik.

Treści credentials ani ich skrótu skrypt nigdy nie wypisuje.

### `clean`

1. Najpierw sprawdza całość: każdy plik `move` ma w celu te same bajty. Różnica: `BLOCKED` z nazwą i radą, by powtórzyć `copy`, przed jakimkolwiek usunięciem.
2. Usuwa w tej kolejności: `generated` (z `--with-old` też `generated-old`) → dokumenty i credentials → wiersze agentów seh w `.gitignore` → `harness.config.json`. Każdy krok pomija to, czego już nie ma. `.seh/` zostaje dla `seh uninstall` (D3).
3. Usuwa puste katalogi po sobie. Zostawia `unsure`, `left` i trzy wiersze ochronne w `.gitignore` (D13).
4. Z `--keep-prd` zostawia `docs/prd.md` w projekcie i usuwa z celu jego kopię o tych samych bajtach.
5. Gdy leży `harness.config.local.json`: `BLOCKED`; skill najpierw rozdziela jego klucze i usuwa plik.

`clean` działa przed podziałem configu przez setup, więc stary `harness.config.json` ma w celu wierną kopię.

### Pliki wygenerowane

Rozpoznawane na podstawie `.seh/` źródła, wiersz po wierszu z `hosts.json`:

- agenci: treść po frontmatterze równa szablonowi z `.seh/agents/`, dla `codex-toml` i `omp-md` równa wynikowi adaptera → `generated`. Inna treść: gdy `.seh/VERSION` ≠ `.seh/local/agents-version` (albo tego pliku nie ma) i plik odwołuje się do `.seh/` → `generated-old`; inaczej `unsure` z powodem „zmieniony ręcznie albo nie od seh”;
- skille `<prefix><nazwa>` z listy seh (także `seh.generatedPrefix`), pliki komend z wierszem `Host:`, komendy agentów `<commandsDir>/<rola>.md` rozpoznane przez `omp-adapters.cjs agent-command --target`, reguły `seh-*` i `lesson-*`, pliki person z `brainstormDir` wymienione w configu;
- sekcja `<!-- seh:rules:start -->`…`<!-- seh:rules:end -->` w `AGENTS.md` (usuwana sama sekcja), glob seh w `.opencode/opencode.json` i aliasy seh w `.omp/settings.json` (reszta tych plików zostaje).

Bez `.seh/` w źródle (workspace z plikami w projektach) tych pozycji nie ma.

### Klon po migracji zespołu (D12)

Rozpoznanie: w celu jest `harness.config.project.json`, a nie ma `harness.config.json`. `baseBranch` pochodzi z pliku w celu.

- W projekcie są jeszcze śledzone pliki seh: `next: pull` i `BLOCKED: <projekt> still has tracked seh files — pull <baseBranch>, or switch back to the branch of the move until its PR is merged`. Drugi przypadek to osoba, która sama przeniosła pliki i wróciła na bazę przed merge (D27).
- Zostały tylko ignorowane pliki: `next: join`. `copy` przenosi `harness.credentials.local.json`, gdy cel go nie ma; inny plik w celu to `conflict`. `clean` usuwa skopiowane credentials, agentów z ignorowanych ścieżek seh odwołujących się do `.seh/` oraz `.seh/local/`. Skille i reguły zniknęły z pullem.
- Otwartych tasków nie sprawdza.

## Acceptance criteria

- [x] Projekt z pełnym zestawem plików seh i kodem: po `copy` i `clean` cel ma te same bajty, w projekcie zostaje kod, `.seh/`, `left` i `unsure`.
- [x] Każdy rodzaj otwartego taska (status, branch lokalny, branch zdalny, worktree, commit po merge, merge do brancha, który nie trafił do bazy) daje `BLOCKED` i brak zmian. `todo` bez brancha i task po squash merge z pozostawionym branchem przechodzą. Fixture używa innych nazw statusów niż domyślne.
- [x] Task, którego spec jest tylko w worktree albo tylko na branchu, jest zgłoszony. Task zmergowany do innego brancha przechodzi, gdy ten branch trafił do bazy przez squash merge.
- [x] `plan` z wieloma branchami tasków wywołuje `gh pr list` raz.
- [x] Repo seh za swoim upstreamem daje `BLOCKED` bez zapisu.
- [x] Credentials nie są w `uncommitted`; link z przenoszonego pliku do kodu jest w `link`.
- [x] Konflikt w celu, zły branch bazowy (inny niż `dev` w fixture) i nieignorowane credentials dają `BLOCKED` bez zapisu; dwie przeszkody naraz są obie wypisane.
- [x] Zmiana pliku źródłowego między `copy` a `clean` daje `BLOCKED` i nic nie znika; ponowne `copy` odświeża kopię i `clean` przechodzi. Kopia zmieniona w repo seh daje `conflict` i zostaje nietknięta.
- [x] Spec zarchiwizowany między `copy` a `clean` jest zgłoszony jako `stale`; po przerwanym `clean` nic nie jest `stale`.
- [x] Cudze pliki w `docs/features/`, `docs/designs/` i `docs/lessons/` zostają i są w `unsure`; obrazek podlinkowany w designie jest przeniesiony.
- [x] Po `clean --keep-prd` i usunięciu `.seh/` `plan` podaje `next: setup`, a PRD jest w `left`.
- [x] Projekt bez `harness.config.json` i `copy` w kierunku przeciwnym do zaczętego dają `BLOCKED` bez zapisu.
- [x] Błąd `gh` daje `unknown` z powodem, a `copy --closed <task>` przechodzi.
- [x] `clean` przerwany po każdym z kroków z punktu 2 da się dokończyć, a `plan` podaje wtedy właściwe `next:`. Powtórzone `copy` i `clean` dają `UNCHANGED`.
- [x] Własny agent `reviewer.md`, obcy skill, obca reguła, własna komenda agenta oraz własne wpisy w `.gitignore`, `opencode.json` i `.omp/settings.json` zostają.
- [x] Agenci z wcześniejszej wersji seh trafiają do `generated-old` i znikają tylko z `--with-old`.
- [x] Klon z samym `.seh/local/`, starymi agentami i credentials: po `copy` i `clean` rejestr z tym projektem jest poprawny, a token jest w katalogu artefaktów.
- [x] Wartość tokenu nie pojawia się na wyjściu żadnej komendy.
- [x] `pr-state` bez `--delivered` drukuje to samo co przed zmianą.
- [x] `seh install` nie kopiuje testów skryptu. `CHANGELOG.md` 4.0.0 opisuje skrypt i opcję `pr-state`.
- [x] `scripts/move-artifacts.test.js` trwa poniżej 20 s; raport podaje czas.

## Verification

Uruchomić równolegle:

1. `node --test scripts/move-artifacts.test.js`
2. `node --test scripts/pr-state.test.js` (dochodzi jeden test: kilka tasków z `--delivered`, jeden zmergowany do innego brancha)
3. `node --test --test-name-pattern="artifacts: pr-state" scripts/artifacts.test.js` (reguła `delivered:` przy osobnym repo seh)

Testy skryptu (9, każdy uruchamia prawdziwą komendę; `gh` to jedyna atrapa zewnętrzna). Jedno repo wzorcowe powstaje raz i jest kopiowane, a testy działają równolegle (`concurrency`). Nowe przypadki to wiersze istniejących tabel, nie nowe testy:

1. pełny przebieg, bajt w bajt, z `credentials:` i `link:` na wyjściu `plan`
2. tabela otwartych i zamkniętych tasków: wszystkie w jednym repo, jedno wywołanie `plan`, jedno `gh pr list`
3. tabela blokad bez zapisu, także repo seh za upstreamem
4. `clean` po zmianie pliku niczego nie usuwa
5. przerwany `clean`, wznowienie, `UNCHANGED`
6. pliki użytkownika, dowiązania i `generated-old`
7. klon po migracji zespołu
8. token nie pojawia się na wyjściu `plan`, `copy` i `clean`, także przy `conflict` w credentials
9. odświeżenie kopii, `conflict` i `stale` po zmianach między `copy` a `clean`

## Files

`scripts/move-artifacts`, `scripts/move-artifacts.cjs`, `scripts/move-artifacts.test.js`, `scripts/pr-state`, `scripts/pr-state.test.js`, `CHANGELOG.md`.

## Depends on

02 `done`.
