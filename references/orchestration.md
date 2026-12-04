# Orchestration contract

This contract is for the main session that runs a work skill (`/{{prefix}}runit`, `/{{prefix}}doit`, `/{{prefix}}checkit`, `/{{prefix}}shipit`, `/{{prefix}}planit`, `/{{prefix}}designit`, `/{{prefix}}grillit`, `/{{prefix}}scopeit`, `/{{prefix}}learnthelesson`) and launches seh agents. It is not an agent and adds no role. A rule the skill states as skill-specific wins over this file; every other rule here applies as written. Skill names are written `/{{prefix}}<skill>`; install renders the prefix.

## R1 Reply language

Reply in the language of the user's latest message, every message, including the final report and end-of-turn summary. If the launch names `Conversation language: <name>`, reply only in that language and never switch. Pass `Conversation language: <name>` (the language of the user's latest message) to every agent, always.

## R2 Mode

Mode from intent: `autonomous` if the user asked, in any language, for work without questions (e.g. "don't ask me"); `critical` if the user named critical or asked to be asked only about critical decisions; otherwise `interactive`. A launch line may name the mode. Pass the same `Mode:` to every agent in the run; never fall back to `interactive` after `autonomous` was asked.

## R3 Launch payload

One list for every agent launch: `Mode:`; task key; `Conversation language: <name>` (always); `Worktree: <abs>` (Implementer and Reviewer only); `Target branch: <branch>` (only with a target); `Design: <path>` (Architect, only when the user named one); `User approval: <words>` (Architect for an existing-spec overwrite, Designer); `User acceptance: <words>` (Reviewer); `User write request: <words>` (only under R7). Nothing else. The Consultant launch is not in this list: its payload is in the Implementer file (*Phases and Consultant*).

## R4 Follow the live agent file

Follow the live `<agentsDir>/<role>.md` for this host (a copy, not a symlink); do not duplicate its procedure. Implementer runs inline in the launching session. Architect, Designer, Reviewer and Consultant run as subagents; the launching session launches Consultant after each Implementer phase.

## R5 Stop on BLOCKED / Q<n>

If an agent ends with `BLOCKED:` or a question `Q<n>`, stop this key's pipeline, relay the line, and do not answer for the user. Other keys in the same run keep going.

## R6 Read state from the store

When an agent reports done, read its status and artifacts from their store (file or `get`) before reporting; the agent's report alone is not proof. A value other than the expected one stops that key: `BLOCKED: status <value> after <stage> — <what the user must do>`.

## R7 Explicit user request

When the user asks in this session (or the launch carries it) for a disabled tracker action or git operation, pass `User write request: <the user's words, verbatim>` to the agent whose step does that write. Never paraphrase, never infer, never for the skill's own steps.

## R8 Guard

Before any work, compare `.seh/VERSION` and `seh.generatedFrom` after trimming whitespace. Check in this order; the first failing check stops the run.

1. If `.seh/` or `.seh/VERSION` is missing:

```text
BLOCKED: seh install has not been run here — run seh install (npx se-harness install or npx github:meehow-halas/se-harness install), then /{{prefix}}setit-se
```

2. If `harness.config.json` is missing:

```text
BLOCKED: setup is incomplete — run /{{prefix}}setit-se
```

3. If `.seh/VERSION` does not match `seh.generatedFrom` in `harness.config.json`:

```text
BLOCKED: generated files do not match the installed templates — run /{{prefix}}setit-se
```

4. If the skill launches an agent and that agent's live file (from this host's row in `.seh/references/hosts.json`, `agentsDir`) is missing:

```text
BLOCKED: live agents are missing — run /{{prefix}}setit-se
```

## R9 Fan-out child line

If the prompt has `Fan-out child: yes`, run only the one key here and skip the multi-key procedure, including `start-task` and `start_session` for other keys. Otherwise follow `references/session-fanout.md`.

## X1 Offer the next step

End with the next step as an offer (`/{{prefix}}<skill>`). Do not start it.

## X2 Approval words verbatim

Pass `User approval:` or `User acceptance:` only with the user's own words, copied verbatim. Never paraphrase or infer approval.

## X3 Helper refusals

If a `.seh/scripts/` helper refuses, copy its `BLOCKED:` line, stop that path, and do not work around it with raw `git`, `gh`, or `curl`.

## X4 Config at run time

Read `harness.config.json` at run time; do not guess `agents.baseBranch`, status strings, tracker maps, content language, or the product line.
