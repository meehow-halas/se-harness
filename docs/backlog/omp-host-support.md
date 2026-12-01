---
title: "OMP (oh-my-pi) jako piąty host"
type: feature
date: 2026-12-01
source: rozmowa o wsparciu OMP na poziomie pozostałych hostów; analiza wykonalności
tags: [hosts, setit-se, install, adapters]
---

## Context
OMP (`omp`, fork agenta pi, https://github.com/can1357/oh-my-pi, v19.4.0 z 2026-11-30, MIT, aktywnie rozwijany) nie jest dziś hostem seh: brak wiersza w `references/hosts.json`, brak wzmianek w PRD i kodzie. Wg PRD (`docs/prd.md:3`) nowy host = wiersz w `hosts.json` + adaptery formatu (wzorzec: Codex, decyzja 22, `docs/prd.md:956`). Nowe zachowanie = bump **minor** (wymaga akceptacji).

Źródło faktów o OMP: dokumentacja z 2026-12-01 (lista na końcu). Fakty oznaczone **[niezweryfikowane]** trzeba potwierdzić na działającym `omp` przed planem.

## Problem / goal
Po `seh install` + `/_setit-se` użytkownik OMP ma te same skille, agentów, rule packi, lekcje, brainstorm i sprawdzanie aktualizacji co na Claude Code / Cursor / OpenCode / Codex, bez zapisu poza repo.

## Konwencje OMP (projektowe, w repo)

| Obszar | OMP | Uwagi |
|---|---|---|
| Skille | `.omp/skills/<name>/SKILL.md` (jeden poziom) | Czyta też `.claude/skills`, `.opencode/skills`, `.codex/skills`, `.agents/skills`, `.agent/skills` |
| Ukrycie skilla przed modelem | frontmatter `disable-model-invocation: true` (lub `hide: true`); alternatywa `skills.manualSkills` w configu | Jak Cursor/OpenCode |
| Wywołanie skilla | tylko `/skill:<name>` (gdy `skills.enableSkillCommands`, domyślna wartość nieudokumentowana); nie ma gołego `/<name>` | Podobnie jak OpenCode: skill ≠ komenda |
| Komendy slash | `.omp/commands/<name>.md` (priorytet 100) > `.claude/commands` (80) > `.opencode/commands` (55); `.omp/prompts/**` to osobny, ostatni w kolejności system | `$ARGUMENTS` udokumentowane dla `.omp/prompts`; dla `.omp/commands` **[niezweryfikowane]** |
| Agenci | `.omp/agents/<name>.md`, markdown + YAML: `name`, `description` (wymagane), `model`, `tools` (CSV lub lista), `thinking-level`, `spawns`, … | `.claude/agents` i `.codex/agents` celowo pomijane (brak duplikatów). Brak pola `readonly`: tylko allowlista `tools` |
| Nazwy narzędzi | małe litery: `read`, `grep`, `glob`, `bash`, `edit`, `write`, `lsp`, `task`, … | Szablony seh mają `Read, Glob, Grep, Bash` |
| Model | `provider/model-id[:level]`, np. `anthropic/claude-sonnet-5-5`; alias roli `@review`; brak `model` → model sesji rodzica | Format jak OpenCode |
| Reguły | `.omp/rules/*.{md,mdc}` (+ `.agents/rules`); frontmatter `description`, `globs`, `alwaysApply` (+ TTSR: `condition`, `scope`, …) | `.claude/rules` i `.cursor/rules` nie są czytane |
| Semantyka reguł | `alwaysApply: true` → treść w system prompcie zawsze; z `description` → tylko lista `nazwa (globs): opis`, treść czytana na żądanie (`rule://`); bez `description`/`alwaysApply`/TTSR → reguła niedostępna | `globs` jest **doradcze**, nic nie wstrzykuje po dotknięciu pliku |
| Pliki kontekstu | `AGENTS.md` (w górę do roota repo), `CLAUDE.md`, `.claude/CLAUDE.md`, `.omp/AGENTS.md`, `.omp/RULES.md` | Dedup `AGENTS.md` ↔ symlink `CLAUDE.md` **[niezweryfikowane]** |
| Hook startu sesji | rozszerzenie `.omp/extensions/<name>.ts` (lub `<dir>/index.ts`), `export default function (pi) { pi.on("session_start", (e, ctx) => ctx.ui.notify(msg, "info")) }`; Bun importuje TS bez builda | `pi.exec` istnieje, sygnatura **[niezweryfikowana]**; można użyć `node:child_process` jak plugin OpenCode |
| Zaufanie | brak pytania o zaufanie projektu; rozszerzenia ładowane zawsze, bez sandboxa | Inaczej niż Codex: hook zadziała od razu |
| `.claude/settings.json` | nieczytany (provider claude: tylko MCP, `CLAUDE.md`, skille, komendy) | Brak podwójnego hooka |
| Config projektu | `.omp/config.yml` (lub `.omp/settings.json`); `disabledProviders`, `skills.*` | |
| Nowa sesja z sesji | brak narzędzia; `ctx.newSession` tylko w komendach rozszerzenia | → `sessionSpawn: "manual"` |

## Proposed solution

### Wiersz `hosts.json` (szkic)
```json
{
  "id": "omp",
  "invokePrefix": "/",
  "skillsDir": ".omp/skills",
  "commandsDir": ".omp/commands",
  "agentsDir": ".omp/agents",
  "rulesDir": ".omp/rules",
  "rulesExt": ".mdc",
  "brainstormDir": ".omp/brainstorm",
  "projectAgentsFile": null,
  "hooksFile": ".omp/extensions/seh-check-update.ts",
  "hooksShape": "omp-extension",
  "hooksHostArg": "omp",
  "sessionSpawn": "manual",
  "agentFormat": "omp-md",
  "modelSuggest": {
    "architect": "anthropic/claude-opus-5-5",
    "implementer": "anthropic/claude-sonnet-5-5",
    "designer": "anthropic/claude-sonnet-5-5",
    "consultant": "anthropic/claude-haiku-5-5",
    "reviewer": "anthropic/claude-sonnet-5-5",
    "brainstorm": "anthropic/claude-sonnet-5-5"
  }
}
```

Uzasadnienie kluczowych wyborów:
- **`commandsDir: .omp/commands`**: wzorzec OpenCode. Daje `/_runit` z linią `Host: omp`. Priorytet 100 bije `.opencode/commands/_runit.md` (55) i `.claude/commands`, więc OMP nie złapie wrappera z `Host: opencode`. Przy `.omp/prompts` przegrałby z komendą OpenCode (zły host). Alternatywa bez komend: `invokePrefix: "/skill:"` (obsłuży to `rewriteInvocations`, `src/cli.js:220`). Wtedy rozpoznanie hosta działa tylko po `skillsDir`, a ten jest niejednoznaczny (patrz Ryzyka).
- **`rulesExt: .mdc`**: format Cursora (`description` + `globs` + `alwaysApply`) to dokładnie to, co OMP parsuje. Istniejąca ścieżka w setit-se (`skills/setit-se/SKILL.md:434`) i `lessons-render` (`scripts/lessons-render.cjs:138`) działa bez nowego kodu. Kształt `.md` + `paths:` byłby w OMP niewidoczny (brak `description`). Lekcje `general` dostają `alwaysApply: true`, więc są zawsze ładowane.
- **`agentFormat: omp-md`** (nowy adapter): markdown jak Claude, ale `tools:` zmapowane na małe litery (`Read`→`read`, `Glob`→`glob`, `Grep`→`grep`, `Bash`→`bash`, `Write`→`write`, `Edit`→`edit`; inne narzędzia z szablonów trzeba zmapować lub pominąć). `model:` pomijany przy pustej wartości (dziedziczenie, jak `codex-toml`). Consultant ma `Bash`, więc allowlista nie da read-only. Read-only zostaje tekstem instrukcji, jak w Codex.
- **`hooksShape: omp-extension`** (nowy adapter): kopia szablonu `references/omp-check-update.ts`, analogicznie do `opencode-plugin` (`src/cli.js:457–480`). Na `session_start` uruchamia `.seh/scripts/check-update --host omp` i pokazuje stdout przez `ctx.ui.notify`. `check-update` dla nieznanego hosta drukuje tekst (`scripts/check-update:200`), więc zmiana w skrypcie nie jest potrzebna.
- **Ukrywanie skilli**: frontmatter `disable-model-invocation: true` jak Cursor/OpenCode. Dziś setit-se rozgałęzia się po `id` (`skills/setit-se/SKILL.md:345,347,392`), wbrew zasadzie z PRD „code reads fields, not ids”. Przy okazji wprowadzić pole (np. `skillHide: "frontmatter"`) albo dopisać `omp` do listy (decyzja).

### Zakres zmian

| Obszar | Zmiana | Wysiłek |
|---|---|---|
| `references/hosts.json` | Wiersz `omp` | S |
| `src/cli.js` | `hooksShape` `omp-extension`: install (kopia pliku), uninstall (usunięcie pliku, gdy to plik seh), walidacja w `loadHosts` (`src/cli.js:142`, które dziś zwalnia z `hooksEvent` tylko `opencode-plugin`) | S–M |
| `references/omp-check-update.ts` (nowy) | Rozszerzenie session_start + test jak `opencode-check-update.test.js` | S |
| Adapter agentów | `omp-md`: mapowanie `tools`, opcjonalny `model`. Helper (np. `references/omp-adapters.cjs` albo uogólnienie `codex-adapters.cjs`) + testy | M |
| `skills/setit-se/SKILL.md` | Generacja agentów `omp-md`, ukrywanie skilli dla omp, komunikat po generacji (`/skill:` vs `/_…`, brak zaufania), opcjonalnie `.omp/config.yml` (patrz decyzje) | M |
| `skills/grillit`, `shipit`, `references/session-fanout.md`, `references/AGENTS.md` | Listy hostów w nawiasach („Codex, Cursor, OpenCode”) i przykłady współdzielonych katalogów: uzupełnić o OMP | S |
| `scripts/lessons-render.cjs` | Bez zmian przy `.mdc`; test z wierszem OMP | S |
| Testy | `src/cli.test.js` (install/uninstall z OMP), adapter, lessons-render | M |
| PRD | Lista hostów (`:3`), ścieżki globalne `~/.omp/` (`:93`, `:139`), tabele generacji (`:652–655`), hook (`:108`), nowa decyzja „OMP piątym hostem” | M |
| `CHANGELOG.md`, `package.json` | Minor | S |

Łącznie: średnia zmiana, bez zmian architektury. Wzorce istnieją (OpenCode: komendy i plugin, Cursor: `.mdc`, Codex: osobny format agenta).

## Open questions (decyzje przed planem)
1. **Duplikaty skilli w OMP.** OMP czyta też `.claude/skills`, `.opencode/skills` i `.agents/skills` (Codex). Kopie seh różnią się między hostami: Claude nie ma `disable-model-invocation`, a Codex ma `$` i `agents/openai.yaml`. Identyczne pliki OMP scala, różne dostają aliasy z przestrzenią nazw. Skutek: kilka wersji każdego skilla, a kopia z `.claude/skills` jest widoczna dla modelu (auto-wywołanie skilli roboczych). Opcje:
   a) setit-se zarządza `.omp/config.yml` (`skills.enableClaudeProject: false`, `enableAgentsProject: false`, wyłączenie skilli OpenCode). Dokładna składnia YAML **[niezweryfikowana]**. Ingeruje w config użytkownika, a wyłącza też jego własne skille z tych katalogów.
   b) `disabledProviders` dla `claude`/`opencode`/`agents` jest zbyt szeroki, bo wycina też MCP i komendy.
   c) `skills.manualSkills: ["_*"]` (glob z prefiksem) ukrywa wszystkie skille seh przed modelem w każdej kopii. Wąskie, ale ukrywa też `learnthelesson`, który ma zostać model-invocable.
   d) Akceptacja duplikatów + notka.
   e) (nowa, po spike'u) `skills.ignoredSkills` z aliasami seh (`claude/<prefix><name>`, `agents/<prefix><name>` dla listy nazw seh). Zweryfikowane: usuwa tylko kopie z innych katalogów, kopia `.omp` (z flagą ukrycia) zostaje.
   f) Dodać `disable-model-invocation: true` także w kopiach Claude Code, żeby były identyczne z OMP i OMP je scalił. Zmienia zachowanie na Claude Code, więc to osobna decyzja. Kopia Codex i tak się różni (`$`).
   Rekomendacja po spike'u: e). Wymaga, żeby setit-se scalał klucz `skills.ignoredSkills` w `.omp/config.yml` (YAML) bez nadpisywania reszty, analogicznie do `.opencode/opencode.json`.
2. **Read-only Consultanta/Architekta**: tylko instrukcja (jak Codex) czy usunąć `bash` z allowlisty, co łamie protokół, który używa `git diff`? Rekomendacja: instrukcja.
3. **`skillHide` jako pole zamiast rozgałęzień po `id`**: refaktor przy okazji czy później?
4. **`modelSuggest`**: konkretne id Anthropic (jak OpenCode) czy aliasy ról OMP (`@slow`, `@default`, `@smol`)? Aliasy zależą od configu użytkownika.
5. ~~`CLAUDE.md` podwójnie~~: spike pokazał, że wchodzi raz. Zamknięte.
6. **Agent `reviewer` przesłania wbudowanego `reviewer` OMP**: zaakceptować i odnotować, czy zmienić nazwy plików dla OMP? Zmiana nazw wymagałaby zmian w skillach, które wołają agentów po nazwie. Rekomendacja: zaakceptować i odnotować.

## Spike na żywym `omp` (2026-12-01, omp 19.4.0)
Repo testowe po prawdziwym `seh install` (2.7.0) + ręcznie dołożone pliki, jakie wygeneruje setit-se dla wiersza `omp`, i kopie skilli dla Claude, OpenCode i Codex. Sprawdzane przez `omp --mode rpc` (lista komend) i `omp -p` (model `anthropic/claude-haiku-5-5`).

| Punkt | Wynik |
|---|---|
| `.omp/commands/_probeit.md` vs `.opencode/commands/_probeit.md` | ✅ Wygrywa `.omp`: model dostaje `Host: \`omp\``. `$ARGUMENTS` podstawione (`alpha beta`). Model wczytuje skill przez `read skill://_probeit` i go wykonuje. |
| `/_setit-se` po samym `seh install` | ⚠️ Bez `.omp/commands/_setit-se.md` OMP bierze wrapper z `.opencode/commands` (`Host: opencode`, zły host). Wiersz z `commandsDir: .omp/commands` to naprawia, bo install pisze komendę do każdego `commandsDir`. |
| `skills.enableSkillCommands` | Domyślnie `true`. Każdy skill jest też dostępny jako `/skill:<name>`. `input.bareSlashCommands` = `false`. |
| Duplikaty skilli | Identyczne kopie (OpenCode = OMP) scalone w jedno `_probeit`. Kopie różne dostają aliasy `claude/_probeit` (`.claude/skills`) i `agents/_probeit` (`.agents/skills`, Codex). |
| Widoczność dla modelu | ❌ Kopia `.omp` z `disable-model-invocation: true` jest ukryta, ale `claude/_probeit`, `agents/_probeit` i `agents/_setit-se` są w katalogu modelu. Skille robocze są więc auto-wywoływalne przez aliasy. |
| Tłumienie duplikatów | ✅ `skills.ignoredSkills: ["claude/_*", "agents/_*"]` w `.omp/config.yml` usuwa tylko aliasy. ✅ `skills.enableClaudeProject: false` + `skills.enableAgentsProject: false` usuwa całe katalogi (szersze). ⚠️ `ignoredSkills: ["_probeit"]` usuwa wszystkie warianty, łącznie z kopią `.omp`. Zagnieżdżenie YAML `skills.*` potwierdzone. |
| Reguły | ✅ `.mdc` z `description` + `globs` jest na liście w prompcie (nazwa, globs, opis, bez treści). ✅ `alwaysApply: true` (lekcja `general`) daje treść w prompcie. ❌ `.md` z samym `paths:` jest niewidoczne. Potwierdza `rulesExt: ".mdc"`. |
| `AGENTS.md` + symlink `CLAUDE.md` | ✅ Wstrzyknięty raz (dedup działa). Decyzja 5 odpada. |
| Rozszerzenie `.omp/extensions/seh-check-update.ts` | ✅ `session_start` odpala się przy starcie, `node:child_process` uruchamia `check-update --host omp`, `ctx.ui.notify` dociera do UI. Bez builda i bez pytania o zaufanie. |
| Subagent `.omp/agents/consultant.md` | ✅ Model mapuje „launch the Consultant agent as a subagent” na `task` z `agent: consultant`. Allowlista `tools: read, glob, grep, bash` działa (OMP dodaje `wait`). Brak `model` → model sesji. |
| `.claude/agents` | ✅ Ignorowane (agent testowy niewidoczny). |
| Kolizja nazw | ⚠️ OMP ma wbudowanego agenta `reviewer`. Plik seh `.omp/agents/reviewer.md` go przesłoni (projekt > bundled wg dokumentacji). Dla seh OK, ale użytkownik traci wbudowanego `reviewer` w tym repo. Do odnotowania lub decyzji. |

Niesprawdzone w spike'u: `model: anthropic/claude-sonnet-5-5` we frontmatterze agenta (format z dokumentacji); komunikat `check-update`, gdy jest nowsza wersja (skrypt wspólny, w teście nic nie wypisał); jakość „doradczego” scope packów `.mdc` w realnej pracy; pełne przejście `/_runit` (wymaga wygenerowanego setupu).

## Risks
- Stabilność OMP: szybkie wydania (v19.2 → v19.4 w kilka dni). Konwencje (`.omp/commands` vs `prompts`, provider toggles) mogą się zmienić. Zapisać datę weryfikacji w PRD, jak przy lekcjach.
- Brak trust promptu: rozszerzenie seh wykonuje się od razu w każdym klonie. Dla seh to zaleta, ale warto to odnotować w setit-se.
- Rozpoznanie hosta bez komendy (`/skill:_runit`): `skillsDir` jest niejednoznaczny (OMP widzi 4–5 katalogów). Obecny tekst w grillit („Use the row for the tool you are running in”, `skills/grillit/SKILL.md:50`) to pokrywa, ale zależy od modelu.
- Scope reguł doradczy: packi działają słabiej niż w Claude Code (podobnie jak Codex).
- Pisanie do `.omp/config.yml` (jeśli decyzja 1a lub 5): nowy plik zarządzany przez seh. Merge kluczy jak `.opencode/opencode.json`, bez nadpisywania; YAML zamiast JSON, czyli potrzebny parser lub zapis w `.omp/settings.json` (OMP czyta oba **[niezweryfikowane]**, który wygrywa).

## Related files
- `references/hosts.json`: wiersze hostów
- `src/cli.js:89-152` (`loadHosts`, walidacja), `:220` (`rewriteInvocations`), `:457-530` (hooki, plugin OpenCode)
- `references/opencode-check-update.js`: wzorzec rozszerzenia
- `references/codex-adapters.cjs`: wzorzec adaptera agentów
- `references/host-command.md`: wrapper komendy z `Host:`
- `skills/setit-se/SKILL.md:325-473`: generacja per host
- `scripts/lessons-render.cjs:134-147`: render `.mdc`
- `scripts/check-update:200`: wyjście per host
- `skills/grillit/SKILL.md:50`: rozpoznanie hosta
- `docs/prd.md:3,93,108,139,652-655,956`

## Sources
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/README.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/skills.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/context-files.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/config-usage.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/task-agent-discovery.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/hooks.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/extensions.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/extension-loading.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/rulebook-matching-pipeline.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/packages/coding-agent/src/discovery/claude.ts
- https://omp.sh/docs/slash, /docs/prompt-templates, /docs/ttsr, /docs/subagent-authoring, /docs/roles, /docs/settings
- https://github.com/can1357/oh-my-pi/releases

## History
- 2026-12-01: created (analiza wykonalności)
- 2026-12-01: spike na omp 19.4.0, wyniki w sekcji „Spike”
