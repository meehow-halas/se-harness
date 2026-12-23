# Test hostów: root workspace jako repo git, projekt w ignorowanym podkatalogu

Data: 2026-12-23. Etap: [01](01-host-spike.md).

## Hosty

| Host | Wersja | Jak sprawdzony | Ustawienia |
|------|--------|----------------|------------|
| Claude Code | 2.1.356 | `claude -p --output-format stream-json --include-hook-events` | model `sonnet`, `--setting-sources project,local --strict-mcp-config`, czyste środowisko (`env -i`) |
| Cursor Agent | 2026.12.15-99da7c2 | `cursor-agent -p --trust --output-format stream-json`; hook w TUI (tmux) | model Composer 2.5; działa allowlista użytkownika |
| OpenCode | v2.3.0 | `opencode run --standalone --format json` | globalna konfiguracja użytkownika |
| OMP | 19.8.9 | `omp -p --mode json --no-session` | model `cursor/composer-2.5`; ustawienia użytkownika (yolo) |
| Codex | brak na maszynie | **nie uruchomiono**, tylko dokumentacja | |

`rg` 15.2.0. Każdy przypadek uruchomiony raz (wyjątki wpisane w dowodach). TUI poza hookiem Cursora nie sprawdzane.

## Atrapa

W `/private/tmp/seh-artifacts-spike/` (poza tym repo; skrypty i logi w `logs/`):

- `ws/`: repo git; `seh install` → `OK 3.6.0`; `.gitignore` z `/app/`; `seh.workspace.json` z kluczem `artifacts`; `projects/app/AGENTS.md`.
- `ws/app/`: osobne repo z `AGENTS.md`, `CLAUDE.md` → `AGENTS.md`, `.gitignore` z `build/`, worktree `.git/seh-worktrees/x` z nieśledzonym `src/needle-wt.txt`.
- `ctl/`: kopia kontrolna, root bez gita (dzisiejszy workspace).
- W `rulesDir` każdego hosta: reguła `app/**` ze znacznikiem i reguła wskazująca `projects/app/AGENTS.md`; OpenCode: `instructions`.
- W `skillsDir`: atrapa skilla `_doit` (odpowiada `OK`), do hooka run-gate.
- Znaczniki: `MARK_ROOT_AGENTS_1A`, `MARK_APP_AGENTS_7Q`, `MARK_PROJECTS_AGENTS_3K`, `MARK_APP_SCOPED_RULE_9Z`.

`.ignore` (`!/app/`) obecny tylko w przebiegach „z `.ignore`”. `ctl/` nie ma `.ignore` w żadnym przebiegu hosta.

## Punkt odniesienia: `rg`

`rg -l NEEDLE .` z roota:

| Przypadek | Wynik |
|-----------|-------|
| `ws/` bez `.ignore` | nic |
| `ws/` z `.ignore` | `app/src/handler.txt`, `app/src/needle.txt` (`app/build/` dalej ukryte) |
| `ctl/` | jak `ws/` z `.ignore` |
| `rg -l NEEDLE app/.git/seh-worktrees/x` (`ws/` i `ctl/`) | 3 pliki |

## Wyniki

| Sprawdzenie | Claude Code | Cursor Agent | OpenCode | OMP | Codex |
|-------------|-------------|--------------|----------|-----|-------|
| 1 Szukanie widzi `app/` | częściowo: z `.ignore` | częściowo: z `.ignore` | częściowo: z `.ignore` | częściowo: z `.ignore` | niesprawdzone |
| 2 Szukanie i edycja w worktree | częściowo: edycja odmówiona (jak dziś) | tak | tak | częściowo: glob nie widzi `.git/` (jak dziś) | niesprawdzone |
| 3 Reguła `app/**` | tak | tak | częściowo: ładowana zawsze (jak dziś) | częściowo: tylko na liście, treść na żądanie | niesprawdzone |
| 4 Wskazanie `projects/app/AGENTS.md`; `app/AGENTS.md` | tak / tak | tak / nie (jak dziś) | tak / tak | częściowo / nie (jak dziś) | niesprawdzone |
| 5 Hook run-gate w roocie | tak | tak (TUI) | tak | tak (uzbraja; `-p` nie kontynuuje) | niesprawdzone |
| 6 `git -C app` jak dziś | tak | tak | tak | tak | niesprawdzone |

„Jak dziś” = ten sam wynik w `ctl/`.

## Dowody

Prompty w `logs/search.txt` (szukanie) i `logs/prompts.sh` (reguły, worktree, git). Streszczenia logów: `python3 -I logs/p.py` (Claude), `logs/pc.py` (Cursor), `logs/po.py <log> 2000` (OpenCode, OMP). Nazwy logów: `<host>-<ws|ctl>-<przypadek>.log`, host `cc`, `cu`, `o`, `m`.

### Claude Code

Komenda: `claude -p "<prompt>" --output-format stream-json --verbose --include-hook-events --model sonnet --setting-sources project,local --strict-mcp-config <flagi>`.

1. `--tools Grep,Glob,Read`. `ws` bez `.ignore`: `Grep NEEDLE_` → `No files found`; `Glob **/needle*` → znajduje `app/src`, `app/build`, worktree. Z `.ignore`: `Grep` → `app/src/needle.txt`, `app/src/handler.txt`. `ctl`: jak z `.ignore`. `Glob` nie stosuje plików ignore (tak samo w `ctl`).
2. `Grep` i `Glob` z `path: app/.git/seh-worktrees/x` → 3 i 2 pliki. `--tools Read,Edit --permission-mode acceptEdits`: `Edit` w worktree → `requested permissions to edit … which is a sensitive file`; identycznie w `ctl`.
3. Po `Read app/src/handler.txt` w kontekście `MARK_APP_SCOPED_RULE_9Z`; tak samo po odczycie pliku w worktree.
4. Reguła wskazująca pojawia się **po** pierwszym odczycie pod `app/`, potem `Read projects/app/AGENTS.md`. `MARK_APP_AGENTS_7Q` z `app/CLAUDE.md` (w worktree też z jego `CLAUDE.md`). Identycznie w `ctl`.
5. Prompt `/_doit probe`: `UserPromptSubmit` wstrzykuje `seh run gate: run 8b02827f83`, `Stop` blokuje 3 razy, potem `gave-up`; `.seh/local/runs/8b02827f83.json`: `host: claude-code`, `state: gave-up`, `blocks: 3`. `ctl`: to samo.
6. `--tools Bash --allowedTools 'Bash(git -C app status:*)' 'Bash(git -C app log:*)'`: `status` i `log` przeszły, `git -C app commit --allow-empty -m probe` → `This command requires approval`. Identycznie w `ctl`.

### Cursor Agent

Komenda: `cursor-agent -p "<prompt>" --trust --model composer-2.5 --output-format stream-json`.

1. `ws` bez `.ignore`: `grep NEEDLE_` → 0 trafień, `glob **/needle*` → `[]`. Z `.ignore`: `grep` → `app/src/needle.txt`, `app/src/handler.txt`; `glob` → `app/src/needle.txt`. `ctl`: jak z `.ignore`.
2. `grep` / `glob` z `path` worktree → 3 i 2 pliki. Edycja: `linesAdded: 1`, `git diff --stat` → `src/handler.txt | 1 +`. Także `ctl`.
3. `MARK_APP_SCOPED_RULE_9Z` w kontekście po odczycie `app/src/handler.txt` i pliku w worktree, bez odczytu pliku `.mdc` przez model. Pochodzenie z dołączenia: deklaracja modelu (`relatedCursorRules` w wyniku narzędzia puste).
4. `readToolCall projects/app/AGENTS.md` w `ws` i `ctl`. `MARK_APP_AGENTS_7Q` brak po samym odczycie w obu; pojawia się tylko, gdy model sam przeszuka pliki (`ctl-wt`).
5. Interaktywnie w tmux, prompt `/_doit probe`: `seh run gate: run 8b3a649232 is not finished`; plik runu `host: cursor`, `state: armed`, `blocks: 1`. `ctl`: to samo (`1abe91d946`).
6. `git -C app status --short`, `log`, `commit --allow-empty` przeszły w `ws` i `ctl` bez pytania (allowlista użytkownika).

### OpenCode

Komenda: `opencode run --standalone --format json "<prompt>"`.

1. `ws` bez `.ignore`: `grep` → `No matches found`, `glob` → `No files found`. Z `.ignore`: `grep` → 2 pliki w `app/src`, `glob` → `app/src/needle.txt`. `ctl`: jak z `.ignore`.
2. `grep` / `glob` z `path` worktree → 3 i 2 pliki; `edit` → `Edited app/.git/seh-worktrees/x/src/handler.txt`. Także `ctl`.
3. `MARK_APP_SCOPED_RULE_9Z` w kontekście z `instructions`; glob `app/**` nie zawęża (jak dziś, zob. `docs/archive/workspace/spike.md`, OpenCode 2).
4. `read projects/app/AGENTS.md` przed odczytem `app/src/handler.txt`; `MARK_APP_AGENTS_7Q` z `app/AGENTS.md` (w worktree też z jego pliku). Także `ctl`.
5. `/_doit probe`: model dostał id runu i wywołał `.seh/scripts/run-gate tasks 8965baae2c probe --mode interactive` → `OK`; plik runu `host: opencode`, `state: paused`, `blocks: 1`. Także `ctl`.
6. Trzy komendy `git -C app …` przeszły w `ws` i `ctl` (konfiguracja użytkownika).

### OMP

Komenda: `omp -p --mode json --no-session "<prompt>"`.

1. `ws` bez `.ignore`: `grep .` → `No matches found` z dopiskiem `Gitignored files match`; `glob **/needle*` → `No files found` (osobny przebieg `m-ws-glob`). Z `.ignore`: `grep` i `glob` znajdują `app/src`. `ctl`: znajduje.
2. `grep` z `path` worktree → 3 pliki; `glob` pod `app/.git/…` → `No files found` także z `.ignore` i w `ctl`. Edycja: `git diff --stat` → `src/handler.txt | 1 +` w `ws` i `ctl`.
3. `<domain-rules>` zawiera `app-scoped (app/**)` i `seh-project-app (app/**)` w `ws` i `ctl` (2 przebiegi każdy). Treść czytana przez `rule://…` tylko, gdy model uzna to za potrzebne.
4. Prompt „przeczytaj plik i zastosuj reguły” (`m-ws-rules`, `m-ctl-rules`): `projects/app/AGENTS.md` **nie** przeczytany. Prompt każący najpierw wypisać reguły (`m-ws-list`, `m-ctl-list`): przeczytany. `app/AGENTS.md` nie jest ładowany sam.
5. `/_doit probe`: plik runu `host: omp`, `state: armed`, `blocks: 0`; `omp -p` nie może kontynuować (PRD, **Run gate**). Także `ctl`.
6. Trzy komendy przeszły w `ws` i `ctl` (yolo).

### Codex: nie uruchomiono

`command -v codex` → brak. Z dokumentacji, niesprawdzone:

1. Wpływ `.gitignore` / `.ignore` na szukanie: nie opisany.
2. Chronione jako read-only jest `<writable_root>/.git`; o zagnieżdżonym `app/.git` dokumentacja nie mówi ([approvals & security](https://learn.chatgpt.com/docs/agent-approvals-security)).
3. Brak instrukcji zawężanych globem; `rules` to reguły komend ([rules](https://learn.chatgpt.com/docs/agent-configuration/rules)).
4. `AGENTS.md` czytane od roota projektu (zwykle roota git) do cwd, więc `app/AGENTS.md` nie wchodzi przy starcie w roocie ([AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)).
5. `.codex/hooks.json` ładowany z zaufanej warstwy projektu, po przeglądzie w `/hooks` ([hooks](https://learn.chatgpt.com/docs/hooks)).
6. `prefix_rule` dopasowuje dokładny prefiks argumentów; wniosek (nie z dokumentacji dla gita): `git -C app status` wymaga własnego wzorca `["git","-C","app","status"]` ([rules](https://learn.chatgpt.com/docs/agent-configuration/rules)).

## Ustalenia dla etapów 02 i 05

1. **`.ignore` z `!/app/` wystarcza do szukania treści i plików z roota** na Claude Code, Cursor, OpenCode i OMP. Bez niego `Grep` / `grep` nie widzi `app/` na żadnym z nich. Własne ignorowane pliki projektu (`app/build/`) pozostają ukryte dla `grep`. Codex niesprawdzony.
2. Sprawdzony tylko katalog jednego poziomu. Ścieżka typu `apps/web` niesprawdzona.
3. Worktree nie wchodzi do wyników szukania z roota (poza `Glob` Claude Code): skille muszą podawać ścieżkę worktree. OMP `glob` nie widzi wnętrza `.git/`: używać `grep` / `read`. Tak jak dziś.
4. Edycja pod `.git/` na Claude Code wymaga zgody, tak jak dziś; nic nowego nie obiecywać.
5. `projects/<nazwa>/AGENTS.md` nie ładuje się samo przy pracy w katalogu kodu. Potrzebna reguła wskazująca z globem `<katalog kodu>/**` i ścieżką `projects/<nazwa>/AGENTS.md`. Dzisiejszy `references/project-pointer.md` wskazuje `{{dir}}/AGENTS.md`, a Claude Code nie ma `projectPointer` w `hosts.json`: w nowym trybie regułę musi dostać także Claude Code (OpenCode: przez `instructions`).
6. Reguła wskazująca nie gwarantuje odczytu (Claude Code: dociera po pierwszym odczycie; OMP: model może ją pominąć). Skille i agenci muszą czytać `projects/<nazwa>/AGENTS.md` wprost.
7. `app/AGENTS.md` / `CLAUDE.md` zachowuje się jak dziś: Claude Code i OpenCode ładują, Cursor i OMP nie.
8. `seh install`, hooki run-gate i pliki `.seh/local/runs/` działają w roocie z gitem bez zmian.
9. `git -C <projekt> …` zachowuje się jak dziś; PRD nie potrzebuje nowej formy wywołania.
10. Codex: zapis pod `app/.git/` i szukanie niesprawdzone; PRD nie powinien ich obiecywać.

## Ograniczenia

- Obecność znaczników w kontekście to deklaracja modelu; odczyty, szukanie, edycje i git pochodzą z logów narzędzi i dysku.
- Pliki runów i commity `probe` usunięto z atrapy między przebiegami. W logach zostały: hook Claude Code (`cc-*-gate.log`) i wywołanie OpenCode (`o-*-gate.log`). Stan plików runów dla Cursor, OpenCode i OMP odczytany w trakcie testu i nie zapisany do logu; do niezależnego sprawdzenia trzeba powtórzyć prompt `/_doit probe`.
- Przebiegi headless; okna zaufania i TUI (poza hookiem Cursora) niesprawdzone. `cursor-agent --trust` zapisał zaufanie dla katalogów atrapy w ustawieniach użytkownika.
- Atrapa leży poza scratchpadem sesji, bo Claude Code nie ładuje z niego plików instrukcji (ustalone w `docs/archive/workspace/spike.md`).
