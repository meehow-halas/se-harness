Repo: /Users/michal.halas@stxnext.pl/projects/se-harness. Read `CLAUDE.md` first; its rules on tests, versioning and the PRD apply.

Goal: with the `worktree` git operation off, a commit, push or PR the user asks for runs on the branch that is checked out, whatever its name.

Context: in a consumer repo with `agents.baseBranch: dev` and every `agents.git` operation `false`, the user worked on their own branch and asked for a commit. `commit-task <task> --user-request "..."` refused: `BLOCKED: checkout is feature/x, not task branch <task>`. This happened in four sessions; in the last one the agent bypassed the scripts with raw git. The name check makes sense only when seh itself creates the task branch, that is with `worktree` on.

Do not:
- change behaviour with `worktree` on, or what `commit-task` does on `agents.baseBranch`;
- edit `start-task`, `pr-state`, `merge-pr`, `update-from-base`, `return-to-base`, the root `README.md`, or `docs/backlog/`;
- commit, push, open a PR, touch `.env` files, add dependencies, or bump the version;
- weaken or delete tests, except the one replaced in step 4 of the spec.

Status protocol:
- Status is the `Status` cell of row 01 in `docs/commit-current-branch/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

Definition of done: every acceptance criterion below is met with evidence, and all three verification commands were run with their real output quoted.

Decisions:
- Q1: the backlog's "create-task" means `commit-task`.
- Q2: the fix covers `commit-task`, `push-task` and `open-pr`.
- Q3: on `agents.baseBranch` nothing changes: `commit-task` creates the task branch.

Full spec:

# 01 Use the current branch in commit-task, push-task, open-pr

Goal: Przy wyłączonej operacji `worktree` prośba usera o commit, push lub PR działa na branchu, na którym jest checkout, niezależnie od jego nazwy.

Scope in:
- `scripts/lib.sh` (`resolve_task_branch`, w razie potrzeby podpowiedzi), `scripts/commit-task`, `scripts/push-task`, `scripts/open-pr` z nagłówkami
- `scripts/git-ops.test.js`
- Opisy zachowania: `docs/prd.md`, `agents/reviewer.md`, `references/AGENTS.md`, `references/harness.config.md`, `docs/guide/setup.md`
- `CHANGELOG.md`

Scope out:
- Zachowanie przy włączonym `worktree` (kontrola nazwy brancha zostaje)
- Commit na `agents.baseBranch` (Q3: nadal tworzy branch taska)
- `start-task`, `pr-state`, `merge-pr`, `update-from-base`, `return-to-base`
- Backlog 015 (worktree tworzony mimo wyłączenia)
- `README.md` w katalogu głównym, commit, push, PR

Decisions: Q1, Q2, Q3

## Detailed plan

Dziś: `scripts/commit-task:69` bierze branch z `resolve_task_branch` (`scripts/lib.sh:558`), a `scripts/commit-task:83` wywołuje `require_on_task`, który odmawia na każdym branchu innym niż `<task>` lub `<task>-N`. `push-task:40` i `open-pr:77` używają tego samego `resolve_task_branch`.

Docelowy wybór brancha w tych trzech skryptach:

| `worktree` | Worktree seh taska | Checkout | Branch |
|------------|--------------------|----------|--------|
| on | dowolnie | dowolny | jak dziś |
| off | istnieje | dowolny | branch tego worktree, jak dziś |
| off | brak | inny niż `agents.baseBranch` | bieżący branch, bez sprawdzania nazwy, także gdy istnieje lokalny branch `<task>` |
| off | brak | `agents.baseBranch` | jak dziś: `commit-task` tworzy branch taska; `push-task` i `open-pr` używają `<task>` |
| off | brak | detached HEAD | `commit-task`: `BLOCKED: detached HEAD` jak dziś; `push-task` i `open-pr`: jak dziś |

1. Zmień `resolve_task_branch` według tabeli. `open-pr` z `--target` podmienia `SEH_BASE_BRANCH` na target (`use_target`), więc porównanie tylko z tą zmienną nie wykryje checkoutu na `agents.baseBranch`. Head PR nigdy nie może być ani `agents.baseBranch`, ani targetem.
2. `push-task` nigdy nie wypycha `agents.baseBranch`.
3. Bramka `git_op_gate` zostaje przed wyborem brancha: bez `--user-request` wyłączona operacja nadal daje `UNCHANGED`.
4. Test `worktree off: a requested commit on another branch is BLOCKED` w `scripts/git-ops.test.js` opisuje stary kontrakt. Zastąp go testem nowego; pozostałe testy zostają bez osłabiania.
5. Popraw opisy: PRD (wyjątek w "Explicit user request (git operations)" oraz wiersze `commit-task`, `push-task`, `open-pr`), `agents/reviewer.md` (zdanie "On any other branch it is `BLOCKED:`"), `references/AGENTS.md`, `references/harness.config.md`, `docs/guide/setup.md`.
6. Dodaj linię w `CHANGELOG.md` (patrz Version).

## Acceptance criteria
- [ ] `worktree` off, checkout na branchu `mine`, brak worktree taska: `commit-task <task> --user-request <words> <path>` daje `OK`, `branch: mine`, nowy commit na `mine` tylko z podanymi plikami, bez nowego brancha i bez zmiany checkoutu.
- [ ] To samo działa, gdy istnieje lokalny branch `<task>`; branch `<task>` się nie przesuwa.
- [ ] Następnie `push-task <task> --user-request <words>` wypycha `mine` na `origin`, a `<task>` i branch bazowy na `origin` się nie zmieniają.
- [ ] Następnie `open-pr <task> --user-request <words>` wywołuje `gh pr create` z `--head mine` i `--base` z configu; z `--target <branch>` base to target.
- [ ] `worktree` off, checkout na `agents.baseBranch`: `commit-task` nadal tworzy `<task>` (lub `<task>-N`), a `push-task` i `open-pr` (także z `--target`) nie używają brancha bazowego jako brancha taska.
- [ ] `worktree` off, istnieje worktree seh taska, checkout główny na `mine`: `push-task` i `open-pr` używają brancha z worktree, a `commit-task` z checkoutu głównego daje `BLOCKED:` i niczego nie commituje.
- [ ] `worktree` on, checkout na innym branchu: `commit-task` nadal daje `BLOCKED: checkout is <x>, not task branch <task>`.
- [ ] `worktree` off, detached HEAD: `commit-task --user-request` daje `BLOCKED:` i niczego nie commituje.
- [ ] Bez `--user-request` wyłączone operacje nadal dają `UNCHANGED` bez zmian w refach i bez wywołań `gh`.
- [ ] PRD, `agents/reviewer.md`, `references/AGENTS.md`, `references/harness.config.md` i `docs/guide/setup.md` opisują nowe zachowanie; nie zostało zdanie, że na innym branchu jest `BLOCKED:`.
- [ ] `CHANGELOG.md` ma linię o tej zmianie, zgodnie z sekcją Version.

## Verification
1. `node --test scripts/git-ops.test.js`
2. `node --test scripts/commit-task.test.js scripts/push-task.test.js scripts/open-pr.test.js scripts/git-disabled.test.js scripts/lib.test.js scripts/workspace.test.js`
3. `npm test` (zmiana w `lib.sh` dotyczy wszystkich skryptów)

Nowe testy muszą nie przechodzić na kodzie sprzed zmiany. Branch bazowy w fixture nie może być `dev`.

## Version
Zmiana w katalogach wysyłanych (`scripts/`, `agents/`, `references/`). Najpierw `git fetch --tags origin`. Gdy `v3.2.0` nie jest otagowane: dopisz linię do sekcji `### Fixed` wpisu 3.2.0 (dodaj sekcję), bez bumpu. Gdy jest otagowane: nie podbijaj wersji, zgłoś to; poziom zatwierdza user.

## Files / materials
- `scripts/lib.sh:156`, `:558`, `:569`, `:577`; `scripts/commit-task:68-84`; `scripts/push-task:35-45`; `scripts/open-pr:64-82`
- `scripts/git-ops.test.js` (helpery `launchFixture`, `setOps`, `state`, `gh`)
- `docs/prd.md:743-746`, `:776-778`; `agents/reviewer.md:153`; `references/AGENTS.md:96`; `references/harness.config.md` (opis `agents.git`); `docs/guide/setup.md:268`
- Źródło: `docs/archive/backlog/014-create-task-branch-check-git-off.md`

Depends on: none
