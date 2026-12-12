# 01 Close backlog 013 and archive it

Goal: Potwierdzić, że w produkcie seh nie ma pytania o bump, dopisać wpis do historii backlogu i przenieść plik do archiwum.

Scope in:
- `docs/backlog/013-implementer-version-bump-owner.md` (wpis History, przeniesienie)
- `docs/archive/backlog/013-implementer-version-bump-owner.md` (nowy plik po przeniesieniu)

Scope out:
- `agents/`, `skills/`, `references/`, `scripts/`, `src/`, `docs/prd.md` (bez zmian)
- `package.json`, `CHANGELOG.md` (bez bumpu, Q1)
- Commit i push (tylko na prośbę usera)
- `docs/README.md` (nie indeksuje backlogu)

Decisions: Q1

Acceptance criteria:
- [ ] `grep -rn -i "bump" agents skills references docs/prd.md` nie zwraca wzmianki o pytaniu do usera (wynik zapisany w raporcie).
- [ ] W `docs/backlog/013-implementer-version-bump-owner.md` jest wpis w History: `2026-12-12: zamknięte, nie błąd produktu (bump tylko w CLAUDE.md repo)`.
- [ ] Plik istnieje w `docs/archive/backlog/013-implementer-version-bump-owner.md`, a w `docs/backlog/` już nie.
- [ ] `git status` pokazuje tylko te dwa pliki (plus zmiany tego planu w `docs/implementer-bump-owner/`).
- [ ] Brak zmian w `package.json` i `CHANGELOG.md`.

Verification: powyższe polecenia `grep`, `ls docs/backlog docs/archive/backlog`, `git status --short`. Quote the real output.

Files / materials:
- `docs/backlog/013-implementer-version-bump-owner.md`
- `docs/archive/backlog/` (już istnieje, utworzony przy archiwizacji 012)

Depends on: none
