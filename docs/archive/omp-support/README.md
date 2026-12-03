# OMP support

Goal: add OMP (oh-my-pi, `omp`) as a fifth host: a row in `references/hosts.json` plus format adapters, the same product and templates, no second tree. After `seh install` + `/<prefix>setit-se`, an OMP user gets the same skills, agents, rule packs, lessons, brainstorm files and update check as the other hosts, with no machine-wide writes.

Planning: complete

Source: docs/backlog/omp-host-support.md (removed; in git history)

## Findings

OMP docs read 2026-12-01; spike on omp 19.4.0 the same day (probe repo after a real `seh install` 2.7.0, files a generated OMP setup would hold added by hand). Details and sources: `docs/backlog/omp-host-support.md` (removed; in git history).

| # | Area | OMP | Impact |
|---|------|-----|--------|
| O1 | Skills | `.omp/skills/<name>/SKILL.md`; also reads `.claude/skills`, `.opencode/skills`, `.codex/skills`, `.agents/skills`. Identical copies merge; differing ones get aliases `claude/<name>`, `agents/<name>` (spike) | `skillsDir: ".omp/skills"`; duplicates handled by Q1 |
| O2 | Hide from model | `disable-model-invocation: true` hides the `.omp` copy (spike) | Same frontmatter as Cursor / OpenCode |
| O3 | Commands | `.omp/commands/<name>.md` beats `.opencode/commands` and `.claude/commands`; `$ARGUMENTS` substituted; `Host: omp` reaches the model; the skill loads via `skill://` (spike). Skills are also `/skill:<name>` (`skills.enableSkillCommands` default `true`) | `commandsDir: ".omp/commands"`, `invokePrefix: "/"`. Without the row, `/<prefix>setit-se` resolves to the OpenCode wrapper (`Host: opencode`) |
| O4 | Agents | `.omp/agents/<name>.md`, markdown + YAML; `tools` lowercase allowlist works (`read, glob, grep, bash`); no `model` = session model; `.claude/agents` ignored; launched via `task` (spike). No `readonly` field | New `agentFormat: "omp-md"` adapter |
| O5 | Name clash | OMP bundles a `reviewer` agent; a project `.omp/agents/reviewer.md` overrides it (docs) | Q5 |
| O6 | Rules | `.omp/rules/*.{md,mdc}`; `.mdc` with `description` + `globs` is listed (body on demand); `alwaysApply: true` body is injected; `.md` with only `paths:` is invisible (spike). `globs` is advisory | `rulesExt: ".mdc"`; existing Cursor shape and `lessons-render` work as is |
| O7 | Context | `AGENTS.md` + `CLAUDE.md` symlink injected once (spike) | `projectAgentsFile: null`, nothing to do |
| O8 | Hook | `.omp/extensions/<name>.ts` default-export factory; `session_start` fires, `node:child_process` runs `check-update`, `ctx.ui.notify` shows output; no build, no trust prompt (spike) | New `hooksShape: "omp-extension"` copying a template, like `opencode-plugin` |
| O9 | Project config | `.omp/settings.json` is read and merged with `.omp/config.yml` (also when that file sets other `skills.*` keys) (spike) | seh writes JSON, no YAML dependency |
| O10 | Sessions | No in-session session spawn | `sessionSpawn: "manual"` |

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [PRD](01-prd.md) | agent | planned | PRD diff review; only `docs/prd.md` changed |
| 02 | [Host row and CLI](02-host-row-cli.md) | agent | planned | `node --test references/omp-check-update.test.js`; `node --test src/cli.test.js`; `npm test` |
| 03 | [Setup adapters](03-setup-adapters.md) | agent | planned | `node --test references/omp-adapters.test.js`; `node --test scripts/lessons-render.test.js`; `npm test` |
| 04 | [Runtime wording and docs](04-wording-docs.md) | agent | planned | `npm test`; host-mention grep review |
| 05 | [Release and manual test](05-release-manual-test.md) | mixed | planned | `npm test`; scripted `omp` checks; user confirms setup, extension, work skill on OMP |

## Decisions

- Q1: duplicate skills are suppressed by `/<prefix>setit-se` merging `skills.ignoredSkills` in `.omp/settings.json` with the seh-owned aliases (`claude/<prefix><name>`, `agents/<prefix><name>` for the seh skill names). The `.omp` copy stays; user skills are untouched. JSON, not YAML: no new dependency. (rejected: disabling `.claude`/`.agents` project skills, flag on Claude Code copies, accept duplicates)
- Q2: hiding work skills becomes field-driven: `skillHide: "frontmatter"` on the `cursor`, `opencode` and `omp` rows (next to Codex `"openai-yaml"`); setit-se reads the field instead of the id list (`skills/setit-se/SKILL.md:392`). Same output for Cursor and OpenCode. (rejected: adding `omp` to the id list)
- Q3: OMP agent `tools` are the template list mapped to OMP names (lowercase); Consultant read-only stays instruction text plus the absence of `edit`/`write`, as on Codex; the PRD says so. (rejected: dropping `bash`, breaks the review protocol)
- Q4: `modelSuggest` on the `omp` row equals OpenCode's: architect `anthropic/claude-opus-5-5`, consultant `anthropic/claude-haiku-5-5`, implementer, designer, reviewer, brainstorm `anthropic/claude-sonnet-5-5`. (rejected: OMP role aliases `@slow`/`@smol`, no model)
- Q5: the seh `reviewer` agent overrides OMP's bundled `reviewer` in a seh repo; accepted and stated in the PRD, the guide and the setit-se notice. (rejected: a host-specific agent name)
- Q6: root `README.md` gets OMP additions only (host lists and host-specific notes), last, as with Codex (user, 2026-12-01). (rejected: PRD and guide only)
- Q7: five stages, as in the Codex plan: PRD → host row + CLI → setup adapters → wording + docs → release + manual test. (rejected: three stages, one stage)
- Q8: version per project rules (`AGENTS.md` Versioning): if the newest `CHANGELOG.md` entry (2.7.0 at planning time) is still untagged, OMP goes under it with no bump; otherwise propose minor 2.8.0 and wait for consent.

## Assumptions

- The extension ships as `.omp/extensions/seh-check-update.js` (ESM JS, testable with `node --test`); OMP accepts `*.js` extensions (docs). The spike used `.ts`.
- OMP agent `model` stays required (non-empty) like other markdown hosts; empty is not offered.
- `WebFetch` maps to the OMP URL-reading tool; the exact name is verified in stage 03 before coding.
- If a user's `.omp/config.yml` also sets `skills.ignoredSkills`, the higher-precedence layer replaces the array; not handled beyond a note in the guide.
- Uninstall leaves the `skills.ignoredSkills` entries (setup-owned, like the OpenCode `instructions` glob).

## Out of scope

- Moving Cursor `readonly` and OpenCode agent edits from id checks to fields.
- OMP role aliases (`@slow`, `@smol`) as models; `.omp/config.yml` (YAML) writes.
- Session fan-out through OMP (`sessionSpawn: start_session`): OMP has no in-session spawn.
- OMP TTSR rules (`condition`, `scope`).
