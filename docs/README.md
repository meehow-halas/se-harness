# docs/

Five kinds of things live here. Only the PRD is normative.

## Normative

| Path | What |
|------|------|
| [prd.md](prd.md) | Product requirements. Wins over every other doc here. |

## User guide

| Path | What |
|------|------|
| [guide/](guide/) | Reference split out of the root `README.md`: setup (single project and both workspace variants), git worktrees, skills and agents, trackers, brainstorm, hosts, run gate, project lessons, example runs. Describes the PRD; the PRD wins. |

## Active work

| Path | What | Status |
|------|------|--------|
| `<slug>/` | A feature plan being executed (`docs/<slug>/`). Moved to `archive/` when every stage is `done`. | `Planning: complete` |

## Not approved, for later

| Path | What | Status |
|------|------|--------|
| [backlog/](backlog/) | Parked ideas (`/_parkit`), no scope, no structure. Not tickets. | ideas |

## Archive

[archive/](archive/) holds history only (not a source of norms). Stage prompts were removed (in git history).

- Plans: [workspace-git](archive/workspace-git/README.md) (git of a separate seh repo under `agents.artifactsGit`; a workspace project may have no git repo, 5.1.0), [spec-gates](archive/spec-gates/README.md) (a task names its own gates; `agents.testCommand` removed, 5.0.0), [red-tests](archive/red-tests/README.md) (a red check is fixed or proven on the base instead of stopping the run, 4.0.0), [project-rules-mirror](archive/project-rules-mirror/README.md) (project rules mirrored into the workspace root of a separate seh repo, 4.0.0), [mode-migration](archive/mode-migration/README.md) (`/<prefix>moveit` moves seh files between a project and a separate seh repo, `setit-se` renamed to `setit`, 4.0.0; [manual test](archive/mode-migration/manual-test.md) on mocks, no host, 2026-12-26), [shared-config](archive/shared-config/README.md) (one shared team config for the projects of a separate seh repo, 3.7.0), [separate-artifacts](archive/separate-artifacts/README.md) (seh files of a workspace in their own repo, 3.7.0), [change-round](archive/change-round/README.md) (a correction after `implemented` is built as a change round, 3.7.0), [critic-agent](archive/critic-agent/README.md) (`critic` role, fresh-eyes critique of a UX design, 3.1.0), [committed-seh](archive/committed-seh/README.md) (`.seh/` committed in the consumer repo, pinned per repo), [implementation-plan](archive/implementation-plan/README.md) (v1 build log), [azure-dev-ops](archive/azure-dev-ops/README.md), [tracker-read-only-mode](archive/tracker-read-only-mode/README.md), [optional-git](archive/optional-git/README.md), [codex-support](archive/codex-support/README.md), [parallel-ship](archive/parallel-ship/README.md) (pre-1.3.1 skill names), [skill-name-swap](archive/skill-name-swap/README.md), [runit-fanout-missing-spec](archive/runit-fanout-missing-spec/README.md), [designer-agent](archive/designer-agent/README.md), [report-change](archive/report-change/README.md), [designit](archive/designit/README.md), [designer-conventions](archive/designer-conventions/README.md), [scopeit](archive/scopeit/README.md), [language-and-intent](archive/language-and-intent/README.md) (English docs, language-neutral mode detection, 1.7.1), [dotnet-packs](archive/dotnet-packs/README.md) (csharp, aspnetcore, efcore packs, 1.7.0), [setup-permissions](archive/setup-permissions/README.md) (changelog question, git operations, tracker write actions, 2.0.0), [target-branch](archive/target-branch/README.md) (runs against a dedicated branch instead of `agents.baseBranch`, 2.5.0), [tracker-formatting](archive/tracker-formatting/README.md) (plain-text tracker log, natively formatted spec and prompt, 2.7.0), [learn-the-lesson](archive/learn-the-lesson/README.md) (`/<prefix>learnthelesson`, project lessons for agents), [omp-support](archive/omp-support/README.md) (OMP as a fifth host, 2.7.0), [orchestration-contract](archive/orchestration-contract/README.md) (one contract for the session that runs a work skill, `references/orchestration.md`, 2.7.1), [docs-as-code](archive/docs-as-code/README.md) (MkDocs and Docusaurus projects, docs rule packs, 2.8.0), [bug-reproduction](archive/bug-reproduction/README.md) (bugs reproduced and root cause logged before the fix, 2.9.0), [workspace](archive/workspace/README.md) (one install for several projects, each its own git repo, 2.9.0), [local-config-override](archive/local-config-override/README.md) (user settings in `harness.config.local.json`, 2.9.0), [multi-role-team-support](archive/multi-role-team-support/README.md) (`/<prefix>testit`, `/<prefix>startit`, plain language for non-developer roles, 2.10.0), [log-checkpoints](archive/log-checkpoints/README.md) (checkpoint log rows written immediately, the rest as one consolidated short entry, 2.11.0), [desktop-session-fanout](archive/desktop-session-fanout/README.md) (fan-out children started through sehd in seh-desktop, `scripts/session-spawn`), [implementer-bump-owner](archive/implementer-bump-owner/README.md) (backlog 013 closed, not a product issue; no change in shipped dirs), [implementer-close-out](archive/implementer-close-out/README.md) (close-out step, Reviewer challenge, should-fix applied by default, 3.2.0), [design-belongs-to-task](archive/design-belongs-to-task/README.md) (UI changes go into the task's spec, design files archived with their tasks, 3.3.0; written after the work), [close-out-gaps](archive/close-out-gaps/README.md) (phase plan `phases:` in the log, fate of each Consultant id, evidence for a skipped `should-fix`, 3.3.0), [agent-commands](archive/agent-commands/README.md) (`/<role> <task>` calls an agent on OMP, 3.6.0).
- Manual end-to-end scenarios sit with their plan as `manual-test.md`: [designer-agent](archive/designer-agent/manual-test.md), [tracker-read-only-mode](archive/tracker-read-only-mode/manual-test.md), [docs-as-code](archive/docs-as-code/manual-test.md) (run 2026-12-03), [workspace](archive/workspace/manual-test.md) (scripts run 2026-12-04; host scenarios accepted without a recorded run), [local-config-override](archive/local-config-override/manual-test.md) (accepted 2026-12-05; only script scenarios 3 and 4 recorded), [fanout-decisions](archive/fanout-decisions/manual-test.md) (last run 2026-11-14), [desktop-session-fanout](archive/desktop-session-fanout/manual-test.md) (run 2026-12-06, all five scenarios confirmed). [run-gate](archive/run-gate/manual-test.md) (run 2026-12-17, Claude Code on Haiku and scripted). Not re-run automatically; a new plan touching that feature may reuse them.
- Task files archived by the Reviewer on acceptance (`agents/reviewer.md` step 3a): [plan-archive-on-done](archive/plan-archive-on-done/README.md) (`features/`, `prompt/`, `feature-log/` moved to `archive/`, 3.0.0).
- Decision records (not plans): [fanout-decisions](archive/fanout-decisions/README.md), why session fan-out works the way it does (behaviour is in `references/session-fanout.md`).
