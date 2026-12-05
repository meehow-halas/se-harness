# Brief: 02 Prompty, `setit-se` i generacja z scalonego configu

Repo: `se-harness` (`seh`). Przeczytaj `AGENTS.md`, `docs/prd.md` (zawiera już kontrakt z etapu 01: `harness.config.local.json`, whitelist, `.seh/scripts/config`), `docs/local-config-override/README.md` (Q1–Q8) i spec `docs/local-config-override/02-prompts-and-setup.md` (pełny zakres i kryteria; część tego briefu).

## Cel
Agenci, skille i referencje czytają config wyłącznie przez `.seh/scripts/config` (scalony JSON) lub `.seh/scripts/config get <klucz>`; w workspace z `--project <name>`. `/{{prefix}}setit-se` przy zmianie klucza z whitelisty pyta: projektowo czy lokalnie, i generuje pliki agentów z wartości scalonych. Workspace: lokalne wartości w roocie.

## Kontekst
- Miejsca do zmiany: `grep -rn "harness.config.json" agents skills references brainstorm` (~40 plików). Główne: `agents/*.md:10-12`, `skills/setit-se/SKILL.md` (Role model maps :50-82, Later run :208+, Generation :331-382, Workspace :524-583), `references/session-fanout.md:43`, `references/orchestration.md:43-113`, `references/AGENTS.md`, `references/AGENTS.workspace.md`, `skills/learnthelesson`, `skills/scopeit`, `skills/grillit`, `brainstorm/app-context.md`.
- Pliki agentów seh są w `.gitignore` (etap 01), więc model może być lokalny bez śladu w git.
- Guard (`harness.config.json` istnieje, `.seh/VERSION` = `seh.generatedFrom`) zostaje; `seh.*` jest zespołowe.

## Zadania
1. Zamień instrukcje odczytu configu na `config`; zapisy kluczy zespołowych zostają do `harness.config.json`; przekazuj `BLOCKED:` z `config`.
2. `setit-se`: first run bez pliku lokalnego; later run (także klon) pytanie per klucz z whitelisty (Recommended: lokalnie dla modeli i `agents.git`); plik lokalny tylko z kluczami wybranymi jako lokalne; generacja `model:`/`--model` z wartości scalonej; workspace → root.
3. `docs/local-config-override/manual-test.md`: scenariusze ze spec etapu 03.
4. `CHANGELOG.md`: dopisz do wpisu z etapu 01.

## Nie zmieniaj
- `scripts/`, `src/` (chyba że błąd blokuje kryterium; wtedy zgłoś). `README.md`. Nie osłabiaj testów.

## Ograniczenia
- Bez commitów, pushy, PR, `.env`, nowych zależności, akcji zewnętrznych.
- Styl promptów jak w istniejących plikach (krótko, `{{prefix}}` w tekstach skilli).

## Definition of done
Kryteria `02-prompts-and-setup.md` spełnione; wynik grepa z kryterium 1 z uzasadnieniem pozostałych trafień; `npm test` zielony (realny wynik); lista zmienionych plików.
