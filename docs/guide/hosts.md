# Hosts

[← README](../../README.md) · Contracts in full: [`docs/prd.md`](../prd.md)

A **host** is the coding assistant you run SE Harness in. This version: **Claude Code**, **Cursor Agent**, **OpenCode**, **Codex**, and **OMP** (oh-my-pi, `omp`). A later host is a row in `hosts.json` plus a format adapter, not a second product.

`seh install` and `/_setit-se` always write **every** row in `.seh/references/hosts.json`. They do not ask which hosts to use. Live skills, agents, rules, and brainstorm files are **copies** (not symlinks to `.seh/agents/`) under `.claude/`, `.cursor/`, `.opencode/`, `.omp/`, `.agents/`, and `.codex/` (rules as `.md` vs `.mdc`). In a session, use the copy that host loaded. Work skills (`/_planit`, `/_scopeit`, …) are written by `/_setit-se`, and `/_scopeit` is also invoked as `$_scopeit` on Codex and gets a host command on OpenCode and OMP like the others. Skill bodies match; live agent `model:` is that host’s string only. Live agent files are not committed: they carry each developer's [models](setup.md#local-user-settings).

OpenCode differences:

- A skill is not a slash command there, so every skill also gets a thin command file `.opencode/commands/_<name>.md` that loads the skill.
- Rules go to `.opencode/rules/*.md`; that glob is merged into `.opencode/opencode.json` `instructions` (project-root `opencode.json` is not touched).
- Live agents drop `name` and `tools` and get `mode: subagent`; the consultant and the critic also get `permissions` that deny `edit`.
- The session-start update check is a plugin, `.opencode/plugins/seh-check-update.js`.

Codex differences:

- Skills live in `.agents/skills` (shared with other tools; uninstall removes only SE Harness entries). A skill is invoked as `$_setit-se` (or picked in `/skills`), not `/_setit-se`. Codex has no project command directory, so there is no command file and nothing is written under `~/.codex/`.
- Live agents are TOML, `.codex/agents/<name>.toml`. `model` is written only when one is set; otherwise the session model is inherited. A Codex subagent inherits the parent sandbox, so Consultant and Critic read-only is an instruction, not enforced.
- Work skills get `agents/openai.yaml` with `allow_implicit_invocation: false`, so the model does not start them on its own. The exception is `$_learnthelesson`, which [triggers on intent](lessons.md#when-it-triggers) on every host.
- Rules go to `.codex/rules/*.md`; `$_setit-se` keeps one SE Harness section in `AGENTS.md` that points at them. Path scoping is soft (instruction only).
- The session-start update check is a `.codex/hooks.json` `SessionStart` hook. Codex loads it only in a **trusted project**.
- **Approve the hook:** after `seh install`, opening the project in Codex shows a notification that hooks need review. Open `/hooks` and accept the SE Harness `SessionStart` hook, otherwise the update check never runs.
- Sessions per key are not started automatically; one ready-to-paste request is printed per key.

OMP differences:

- Skills live in `.omp/skills`. OMP also reads `.claude/skills`, `.opencode/skills` and `.agents/skills`, so a skill can show up more than once. `/_setit-se` adds `claude/_<name>` and `agents/_<name>` entries for every SE Harness skill to `skills.ignoredSkills` in `.omp/settings.json`, which hides those aliases. Your other keys and entries stay as they are; uninstall leaves these entries in place.
- A skill is invoked as `/_<name>`, and also as `/skill:_<name>`. Work skills are not started by the model on their own (`disable-model-invocation`); `/_learnthelesson` still triggers on intent. Each skill also gets a host command `.omp/commands/_<name>.md` that loads it.
- Live agents are `.omp/agents/<name>.md` with `name`, `description`, `model` and `tools` in OMP tool names. OMP has no read-only setting: Consultant and Critic get no `edit` or `write` tool and an instruction to stay read-only. That is an instruction, not enforced.
- An agent is called with `/<role> <task>`, for example `/architect compare two queue designs`: `/_setit-se` writes `.omp/commands/<role>.md` for all six agents, which launches that agent as a subagent with your text. OMP splits command arguments before substituting them: quotes around a word or a quoted phrase are dropped and repeated spaces become one. `@architect` means a file there. A file of that name that you wrote is left alone. Checked with omp 19.8.6.
- The SE Harness `reviewer` agent overrides OMP's bundled `reviewer` in this repo. This is accepted.
- Rules go to `.omp/rules/*.mdc`. Rules with `alwaysApply: true` are always loaded. `globs` is advisory: the rule is listed with its description and its body is read when needed.
- The session-start update check is an extension, `.omp/extensions/seh-check-update.js`. It runs on session start and shows the notice; OMP loads project extensions without a trust prompt.
- Brainstorm files live in `.omp/brainstorm/`.
- Checked with omp 19.4.0 on 2026-12-01.

## Calling an agent directly

A direct call skips the skill pipeline and its gates; `/_planit`, `/_doit` and `/_checkit` give the full path.

| Host | Call (here: the architect) |
|------|----------------------------|
| Claude Code | `@` and pick from the list, or `@agent-architect` |
| Cursor | `/architect` |
| OpenCode | `@architect` |
| OMP | `/architect <task>` |
| Codex | in words, for example "use the architect agent" |

One session per key (multi-key `/_planit`, `/_doit`, `/_checkit`, `/_runit`, and every `/_shipit`) starts automatically in the Claude Code desktop app and in seh-desktop (see below), with git enabled. Cursor, OpenCode, OMP, and Codex print one ready-to-paste request per key, keeping your wording about not asking questions (for example "don't ask me"). With git disabled, several keys run one after another in the current session on every host.

### Fan-out inside seh-desktop

When the session runs in seh-desktop with orchestration on, the fan-out skills start each key's session through seh-desktop (`sehd`) first. Nothing to set up: the session has `SEHD_SOCKET` set, and that is the only condition.

- The child sessions run on the same harness as your session. You do not choose one.
- If seh-desktop refuses a start, the skill tells you the reason and prints the ready-to-paste request for each key instead. Nothing is started for that wave.
- A started child that finishes its turn (idle) wakes the session that started it, so the next wave continues by itself. The wake is a short message that names the child.
- A child that asks you a question (`needs_input`) gives no wake. Answer it in that child; when the child goes idle again, the wake comes and the wave continues.
- Without `SEHD_SOCKET` (Claude Code CLI, Cursor, and the other hosts) the behaviour above is unchanged.

## Lessons

[Project lessons](lessons.md) are rendered from `docs/lessons/` into every host's rules directory:

| Host | Rule file | Loaded |
|------|-----------|--------|
| Claude Code | `.claude/rules/lesson-<group>-<topic>.md` | With `paths`: when a matching file is read or edited. Without: at launch |
| Cursor | `.cursor/rules/lesson-<group>-<topic>.mdc` | With paths: by `globs`. Without: always (`alwaysApply: true`) |
| OpenCode | `.opencode/rules/lesson-<group>-<topic>.md` | Through the `.opencode/opencode.json` `instructions` glob, together with `AGENTS.md`; path scoping does not limit loading |
| OMP | `.omp/rules/lesson-<group>-<topic>.mdc` | With paths: listed with the description, `globs` advisory. Without: always (`alwaysApply: true`) |
| Codex | `.codex/rules/lesson-<group>-<topic>.md` | Through pointers in the SE Harness section of `AGENTS.md`; path scoping is soft (instruction only) |

## Models per host

`agents.roles.<role>.model` is a map keyed by host `id`, not one string per role (in a [separate seh repo](setup.md#config-files) it is in the shared config file; your root local file may override it):

```text
"architect": { "model": { "claude-code": "opus", "cursor": "cursor-grok-4.6-medium", "opencode": "anthropic/claude-opus-5-5" } }
```

First-run suggestions come from that host row’s `modelSuggest`. SE Harness does not translate a Claude alias into a Cursor id.

## Harnesses in use

On the first run `/_setit-se` asks one multiselect first: which hosts you use (`agents.harnesses`). It is preselected with the hosts whose skills, agents or hook files already exist, plus Claude Code. Models are asked only for the selected hosts. An unselected host gets its role models from `modelSuggest` without a question, and its files are still generated and kept, so adding it later is a change of selection. The selection changes on a later run only when you ask for it.

| Host | Architect | Designer | Critic | Implementer | Consultant | Reviewer |
|------|-----------|----------|--------|-------------|------------|----------|
| Claude Code | `opus` | `sonnet` | `sonnet` | `sonnet` | `haiku` | `sonnet` |
| Cursor | `cursor-grok-4.6-medium` | `cursor-grok-4.6-medium` | `cursor-grok-4.6-medium` | `cursor-grok-4.6-medium` | `composer-2.5` | `cursor-grok-4.6-medium` |
| OpenCode | `anthropic/claude-opus-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-haiku-5-5` | `anthropic/claude-sonnet-5-5` |
| OMP | `anthropic/claude-opus-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-haiku-5-5` | `anthropic/claude-sonnet-5-5` |
| Codex | `gpt-6-sol` | `gpt-6.1-sol` | `gpt-6.1-sol` | `gpt-6.1-sol` | `gpt-6-luna` | `gpt-6.1-sol` |

Codex model ids are unverified per account. Choose "no change" to omit `model` and inherit the session model.

A later `/_setit-se` model change is one cell `(role, host)` and rewrites `model:` only in that host’s `agentsDir`. If `model` is still a string, or a host `id` is missing, setup finishes the map first (prefill a legacy string on every host, then confirm per host) before it stamps live files.

Brainstorm uses the same map shape on `agents.brainstorm.model`. `/_grillit` asks one model per host on the first member (not `/_setit-se`): that string is for every persona turn **and** the facilitator. No per-persona model.
