# Brief: OMP support, stage
You are executing one stage of the plan in `docs/omp-support/` of the se-harness repo (`seh`, npm `se-harness`). OMP = oh-my-pi coding agent (`omp`, 19.4.0 verified 2026-12-01).

Context to read first:
- `AGENTS.md` / `CLAUDE.md` (project rules: tests, versioning, no README edits except Q6, no commits).
- `docs/omp-support/README.md` (Findings O1–O10, Decisions Q1–Q8, Assumptions).
- `docs/backlog/omp-host-support.md` (analysis and spike results).
- `docs/prd.md` (normative; after stage 01 it describes OMP).

Constraints:
- Change only the files the spec names. No commits, pushes, PRs. Do not touch `.env`. No new npm dependencies. No machine-wide writes (`~/.omp/`, `~/.claude/` …).
- Tests per AGENTS.md "Tests": assert observable behaviour (exit status, OK/UNCHANGED/BLOCKED, files, argv), vary inputs (non-default prefix), no source scans.
- Run the narrowest tests first, then `npm test`; report real output.
- Definition of done: every acceptance criterion below met, with evidence (path:line, command output).

Full spec:

# 02 Host row and CLI

## Goal

`seh install` / `seh uninstall` handle OMP: the `omp` row in `references/hosts.json`, the `omp-extension` hook shape, and the OMP install-owned files (`.omp/skills/<prefix>setit-se`, `.omp/commands/<prefix>setit-se.md`, `.omp/extensions/seh-check-update.js`).

## Scope

In:
- `references/hosts.json`: new `omp` row; `skillHide: "frontmatter"` added to `cursor` and `opencode` rows (Q2; no setup behaviour change yet, stage 03 reads it); `skillDedupe: "omp-settings"` on `omp`.
- `src/cli.js`: `loadHosts` validation (`omp-extension` needs no `hooksEvent`, like `opencode-plugin`); install / uninstall for `omp-extension`.
- `references/omp-check-update.js`: new extension template.
- Tests: `src/cli.test.js`, `references/omp-check-update.test.js`.

Out:
- `skills/setit-se` and adapters (stage 03), wording (stage 04), `CHANGELOG.md` / version (stage 05).
- `scripts/check-update` (its default branch already prints plain text for `--host omp`).

## Decisions

Q1, Q2, Q4 (README).

## Detailed plan

1. Row (append after `codex`):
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
     "hooksFile": ".omp/extensions/seh-check-update.js",
     "hooksShape": "omp-extension",
     "hooksHostArg": "omp",
     "sessionSpawn": "manual",
     "agentFormat": "omp-md",
     "skillHide": "frontmatter",
     "skillDedupe": "omp-settings",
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
2. `references/omp-check-update.js`: ESM, `export default function (pi) { pi.on("session_start", async (_e, ctx) => …) }`. Find the project root by walking up from `ctx.cwd` to a dir with `.seh/scripts/check-update` (as `references/opencode-check-update.js`); run `sh <script> --host omp` via `node:child_process` `execFile` with a timeout; on non-empty trimmed stdout call `ctx.ui.notify(stdout, "info")`; on empty output, missing script, error or timeout do nothing and never throw. Export the pure parts (root lookup, notice runner) for tests if needed without breaking the default export.
3. `src/cli.js`: `omp-extension` copies the template to `hooksFile` (create dirs); reinstall overwrites only a file seh wrote (recognise by content equal to the template or a marker comment in it; otherwise leave it and say so, mirroring the OpenCode plugin rules); uninstall deletes it when it is seh's file and removes the now-empty `.omp/extensions` dir only if seh created it and it is empty. Missing template → same error style as `references/opencode-check-update.js` missing. Unknown `hooksShape` still errors.
4. Install already loops rows: `.omp/skills/<prefix>setit-se` and `.omp/commands/<prefix>setit-se.md` (with `Host: \`omp\``) must appear without host-specific code. Confirm by test.
5. `seh install` must not copy `*.test.js` into `.seh/` (existing rule; the new test sits in `references/`).

## Acceptance criteria

- [ ] `references/hosts.json` has the `omp` row above; `cursor` and `opencode` rows have `"skillHide": "frontmatter"`; other fields of existing rows unchanged.
- [ ] After `seh install` with a non-default prefix (e.g. `--prefix x_`): `.omp/skills/x_setit-se/SKILL.md`, `.omp/commands/x_setit-se.md` containing `Host: \`omp\`` and `$ARGUMENTS`, and `.omp/extensions/seh-check-update.js` exist; `.opencode/commands/x_setit-se.md` still has `Host: \`opencode\``.
- [ ] Re-running install is idempotent (no duplicate, same bytes); a user-modified extension file is not overwritten.
- [ ] `seh uninstall` removes the three OMP install-owned paths, keeps a user file in `.omp/extensions/`, keeps `.omp/` content seh did not write.
- [ ] `loadHosts` accepts `omp-extension` without `hooksEvent` and still rejects an unknown shape.
- [ ] Extension template test: with a fake `check-update` that prints text → `notify` called once with it and level `info`; prints nothing / exits non-zero / script missing → `notify` not called and no throw; root found from a nested cwd; `--host omp` passed (assert argv).
- [ ] No `*.test.js` under `.seh/` after install.

## Verification

- `node --test references/omp-check-update.test.js`
- `node --test src/cli.test.js`
- then `npm test`

## Files

- `references/hosts.json`, `references/omp-check-update.js` (new), `references/omp-check-update.test.js` (new)
- `src/cli.js` (`loadHosts` ~`:105`–`:152`, hooks ~`:451`–`:530`), `src/cli.test.js`
- Patterns: `references/opencode-check-update.js`, `references/opencode-check-update.test.js`, OpenCode plugin tests in `src/cli.test.js` (~`:96`–`:190`)
- Version / CHANGELOG: stage 05.

## Depends on

01 (`done`).
