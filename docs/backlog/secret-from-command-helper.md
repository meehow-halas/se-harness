---
title: "Sekret trackera przez komendę (keychain, menedżer haseł)"
type: feature
date: 2026-11-30
source: rozmowa o przechowywaniu tokenu Jira w systemowym magazynie sekretów zamiast w pliku JSON
tags: [security, credentials, jira, ado]
---

## Context
Zaparkowane: wymaga nowego klucza konfiguracji (minor bump) i decyzji o zakresie.

## Problem / goal
`jiraToken` / `adoPat` leżą jawnym tekstem w `harness.credentials.local.json`, osobno w każdym repo. Ryzyko wycieku przez backup, sync do chmury, grep; rotacja = edycja N plików.

## Proposed solution
- Opcjonalne klucze `jiraTokenCommand` / `adoPatCommand` w tym samym pliku credentials; seh uruchamia komendę, token = stdout (trim).
- Przykłady: `security find-generic-password -s seh-jira -w`, `op read op://...`, `pass jira`.
- Brak klucza → fallback na `jiraToken` / `adoPat` (zachowanie jak dziś). Token dalej tylko w pliku konfiguracyjnym curla `0600`, nigdy w argv/stdout.

## Rejected alternatives
- Wbudowana integracja z keychainem per platforma: macOS `security`, Linux `secret-tool` (wymaga libsecret + D-Bus, nie działa w SSH/devcontainer/CI), Windows osobno. Duży koszt, mała dodatkowa korzyść.

## Open questions
- Uruchamianie przez `sh -c` czy bez powłoki?
- Timeout i komunikat `BLOCKED:` przy błędzie lub pustym wyniku komendy.
- Czy `setit-se` ma proponować ten wariant przy Add/Change trackera.

## Risks
- Nie chroni przed agentem z Bash: element keychaina zwykle czytelny bez promptu. Wymuszenie promptu (`-T ""`) psuje tryby autonomous/critical.
- Nowy klucz konfiguracji → minor bump, zmiana PRD.

## Related files
- `scripts/jira-json.js:188`: odczyt `jiraToken` w `curl-config`
- `scripts/ado-json.js:212`: odczyt `adoPat` w `curl-config`
- `scripts/lib-jira.sh:53`: ścieżka credentials i `BLOCKED` przy braku tokenu
- `scripts/lib-ado.sh:53`: to samo dla ADO

## History
- 2026-11-30: created
