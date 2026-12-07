# 01 Critic agent, config and role tests
Goal: The `critic` role exists as an installable agent with a model per host, and the adapter tests cover it.

## Scope
In: `agents/critic.md` (new); `agents.roles.critic` in `references/harness.config.json` and `references/harness.config.md`; `critic` model per host in `references/hosts.json`; `skills/setit-se/SKILL.md` role lists, per-host generation (Codex, OMP), repair and regeneration (six roles), host read-only for critic like Consultant (Cursor `readonly`, OpenCode `permissions`, Codex `--read-only`); `references/codex-adapters.test.js` and `references/omp-adapters.test.js` role lists.
Out: Designer behaviour, skills `designit` / `planit`, PRD, CHANGELOG, version (all in stage 02).

## Decisions
- Q1, Q2 from README.

## Spec
`agents/critic.md`:
- Frontmatter: `name: critic`; `description`: critiques a UX design file or a UX section of a UI spec, positive and negative, without Designer context; `model: sonnet`; `tools: Read, Glob, Grep`.
- Inputs: a launch names `Design file: <path>`, or `Spec key: <key>` with a `Spec UX section:` block quoted by the skill (README Q5), `Conversation language`, and `Project`/`Project dir` when present. Reads the file, the PRD (`agents.docs`), and the UI code it cites. Does not read the Designer's log, conversation, or decisions.
- Output report: verdict `ready` or `revise`; positives (at least one, each with evidence `path:line`); negatives, each marked `must` (blocks `ready`), `should`, or `nit`, with evidence; one line: "could a person without context build this from the file alone? yes/no, why".
- Writes nothing. No git, no tracker, no edits to any file.
- Reply and report in `agents.contentLanguage`.

Config and hosts:
- `agents.roles.critic.model` is a map keyed by host `id`, same shape as the other roles (`references/harness.config.md:13`).
- `references/hosts.json`: each host row gets `"critic"` in `modelSuggest`, using that host's model for a sonnet-class role.

Tests:
- Both adapter test files include `critic` in their role lists.
- `omp-adapters.test.js`: the `critic` agent has no `edit` or `write` tool (same as Consultant's check).

## Acceptance criteria
- [ ] `agents/critic.md` exists, frontmatter `name: critic`, `model: sonnet`, `tools` without Edit or Write.
- [ ] `references/harness.config.json` and `harness.config.md` list `critic` under `agents.roles`.
- [ ] Every host row in `references/hosts.json` has a `critic` model.
- [ ] `skills/setit-se/SKILL.md` lists six roles where it listed five, including Codex/OMP generation, repair and regeneration (README G1).
- [ ] Critic gets the same host read-only treatment as Consultant (README G2).
- [ ] Both adapter test files include `critic`; the OMP test asserts no edit or write tool for critic.
- [ ] Test run output quoted in the report.

## Verification
Narrowest first: `node --test references/omp-adapters.test.js references/codex-adapters.test.js` (or the project's test command if it differs; check `package.json`). Then `npm test`. Quote the real output.

## Files
`agents/critic.md` (new), `references/harness.config.json`, `references/harness.config.md`, `references/hosts.json`, `skills/setit-se/SKILL.md`, `references/codex-adapters.test.js`, `references/omp-adapters.test.js`.

Depends on: none.
