# 05 Work skills and agents

## Goal

Work skills and agents run tasks in workspace projects: pick the project, pass it in the launch, run scripts and checks in that project, handle `<project>/<basename>` and cross-repo `depends`, and fan out across repos.

## Scope

In:
- `skills/{planit,designit,doit,checkit,runit,shipit,scopeit,grillit,learnthelesson}/SKILL.md` as needed.
- `agents/{architect,designer,implementer,consultant,reviewer}.md`.
- `references/session-fanout.md`, and `references/orchestration.md` if `docs/orchestration-contract/` has shipped it.

Out:
- `skills/setit-se` (stage 04). Scripts (stage 03).

## Decisions

Q4, Q5 (README); PRD (stage 02).

## Detailed plan

1. Guard: in a workspace root, work skills read `seh.workspace.json`; the setup / version guard runs per selected project.
2. Project selection (Q4): from the request and the registry; ambiguous → one question (`autonomous`: `BLOCKED:`). Existing tasks by `<project>/<basename>`.
3. Launch payload gains `Project: <name>` and `Project dir: <abs>`; agents run `.seh/scripts/` (root path) with the project dir as cwd, read that project's `harness.config.json`, write task files in that repo. Put this in the orchestration contract when it exists, not in each skill.
4. Architect: cross-project request → one task per project with `depends: [<project>/<basename>]` (Q5); never writes into a project the user did not name or accept.
5. Implementer / Reviewer: `depends` gate via the stage 03 helper; checks run in the project dir.
6. `scopeit`, `learnthelesson`: write to the selected project's PRD / lessons.
7. `shipit` and `session-fanout.md`: keys across projects; each child session starts in the root with `Project:` in its brief.
8. Single-project wording unchanged where no workspace file exists.

## Acceptance criteria

- [ ] Every work skill selects or receives the project in a workspace and is unchanged without one.
- [ ] Launch payload carries the project; agents use the project dir for scripts, config and task files.
- [ ] Architect splits cross-project requests with cross-repo `depends`.
- [ ] `shipit` / fan-out handles keys across projects.
- [ ] Fresh-context review: single-project path reads as before; workspace path has no gap.
- [ ] `npm test` passes.

## Verification

- `npm test`; fresh-context review reported.

## Files

- Skills, agents and references listed in Scope In.

## Depends on

04 `done`; `docs/orchestration-contract/` released (same skill files).
