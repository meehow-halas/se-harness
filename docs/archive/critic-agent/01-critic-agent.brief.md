# Brief: stage 01 — critic agent, config and role tests

Repo: /Users/michal.halas@stxnext.pl/projects/se-harness. Read `CLAUDE.md` first: tests rules, versioning rules (no version bump in this stage), do not commit, do not touch `.env`, do not edit `README.md`.

## Goal
Add the `critic` role as an installable agent with a model per host, and cover it in the adapter tests.

## Context
- `agents/*.md` are product sources; `seh install` copies them. Follow the frontmatter style of `agents/consultant.md`.
- `references/hosts.json` rows carry `modelSuggest` per role; `references/harness.config.json` carries `agents.roles.<role>.model` keyed by host id; `references/harness.config.md:13` describes that shape.
- `skills/setit-se/SKILL.md` lists the five roles in several places (around lines 68, 78, 90); change them to six.
- Adapter tests: `references/codex-adapters.test.js:98` and `references/omp-adapters.test.js:12,18,94`.

## Spec (copy of the stage spec)
- `agents/critic.md`: frontmatter `name: critic`; `description`: critiques a UX design file or a UX section of a UI spec, positive and negative, without Designer context; `model: sonnet`; `tools: Read, Glob, Grep`. Body: inputs (`Design file: <path>`, or `Spec key: <key>` with a quoted `Spec UX section:` block, `Conversation language`, `Project`/`Project dir`); reads the file, PRD (`agents.docs`), cited UI code; does not read Designer log, conversation or decisions. Output: verdict `ready` or `revise`; positives (≥1, `path:line`); negatives marked `must` (blocks ready) / `should` / `nit`, with evidence; one line "could a person without context build this from the file alone? yes/no, why". Writes nothing. Report in `agents.contentLanguage`.
- Config: `agents.roles.critic.model` map keyed by host id in `references/harness.config.json` and documented in `references/harness.config.md`. `references/hosts.json`: each host row gets `critic` in `modelSuggest` (sonnet-class model of that host).
- Tests: both adapter test files include `critic`; OMP test asserts critic has no `edit`/`write` tool.

## Do not change
Designer, designit, planit, PRD, CHANGELOG, `package.json` version, Consultant and other roles' behaviour.

## Acceptance criteria
- [ ] `agents/critic.md` exists, `name: critic`, `model: sonnet`, tools without Edit/Write.
- [ ] `references/harness.config.json` and `harness.config.md` list `critic` under `agents.roles`.
- [ ] Every host row in `references/hosts.json` has `critic`.
- [ ] `skills/setit-se/SKILL.md` lists six roles where it listed five, including Codex/OMP generation, repair and regeneration (README G1).
- [ ] Critic gets the same host read-only treatment as Consultant: Cursor `readonly`, OpenCode `permissions`, Codex `--read-only` (README G2).
- [ ] Both adapter test files include `critic`; OMP test asserts no edit/write tool for critic.

## Verification
Narrowest first: `node --test references/omp-adapters.test.js references/codex-adapters.test.js` (or the test command in `package.json` if different). Then `npm test`. Quote real output.

## Status protocol
Status is the `Status` cell of row `01` in `docs/critic-agent/README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Later sessions and the user read this table; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check.
- Your report: changed files, tests run with real output, each criterion met/not met with `path:line` evidence.
