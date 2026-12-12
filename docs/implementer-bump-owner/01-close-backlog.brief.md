Repo: /Users/michal.halas@stxnext.pl/projects/se-harness. Read `CLAUDE.md` first (do not commit, do not touch `.env`, do not bump the version).

Goal: close backlog 013 as not a product issue, then archive it.

Context: backlog 013 says doit/implementer asks the user about a version bump. Earlier search found no such question in `agents/`, `skills/`, `references/` or `docs/prd.md`. Decision Q1: not a product bug; no agent or skill change.

Do:
1. Run `grep -rn -i "bump" agents skills references docs/prd.md` and record the output. Expected: no question to the user about a bump.
2. Append to the History section of `docs/backlog/013-implementer-version-bump-owner.md`: `- 2026-12-12: zamknięte, nie błąd produktu (bump tylko w CLAUDE.md repo)`.
3. Move it: `mv docs/backlog/013-implementer-version-bump-owner.md docs/archive/backlog/`.
4. Run `ls docs/backlog docs/archive/backlog` and `git status --short`.

Do not: edit `agents/`, `skills/`, `references/`, `scripts/`, `src/`, `docs/prd.md`, `package.json`, `CHANGELOG.md`, `docs/README.md`. Do not commit.

Definition of done: every acceptance criterion in `docs/implementer-bump-owner/01-close-backlog.md` met, with evidence (command output).

Status protocol:
- Status is the `Status` cell of row 01 in `docs/implementer-bump-owner/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Later sessions and the user read this table to know what is finished; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).
