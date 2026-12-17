# Host probe: hooks for the run gate

Date: 2026-12-16. Probes ran in a throwaway scratch project (`<proj>`), with project settings only (`--setting-sources project`) and model Haiku.

| Host | Version | Class | Note |
|------|---------|-------|------|
| Claude Code (CLI) | 2.1.347 | `full` | desktop app and child sessions unverified |
| Cursor (`cursor-agent`) | 2026.12.15-99da7c2 | `unverified` | not run |
| OpenCode | 2.3.0 | `unverified` | not run |
| OMP | 19.4.9 | `unverified` | not run |
| Codex (`codex-cli` inside `ChatGPT.app`) | 0.178.0-alpha.5 | `unverified` | not run |

The user agreed to probe Claude Code only, and not to start child sessions.

## Claude Code

Probe: `.claude/settings.json` with command hooks `SessionStart`, `UserPromptSubmit`, `Stop`, `SubagentStop`; a skill `.claude/skills/_runit/`. Each hook appends its stdin to a file. Base command:

```
claude -p --model haiku --setting-sources project "<prompt>"
```

Captures drop `transcript_path`, `cwd`, `effort`, `context_window`; `…` marks a cut.

### 1. Prompt event and raw text

`UserPromptSubmit`. The raw typed line arrives in `prompt`, before the skill is expanded, with all lines.

```json
{"session_id":"3548ef83-…","prompt_id":"e636cfc6-…","permission_mode":"default","hook_event_name":"UserPromptSubmit","prompt":"/_runit KEY-1\nMode: autonomous"}
```

The same event also fires when a background task ends, with a prompt that starts with `<task-notification>`. It is not a user's prompt.

```json
{"session_id":"d59a3b6c-…","hook_event_name":"UserPromptSubmit","prompt":"<task-notification>\n<task-id>b67ezgecf</task-id>\n…<status>completed</status>…"}
```

### 2. Added context

Yes. The hook printed:

```json
{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"PROBE-CTX: the run id is ZEBRA-7."}}
```

The agent answered `SKILL-RAN, ZEBRA-7`.

### 3. End of turn

`Stop`. Subagents fire `SubagentStop` instead, with `agent_id` and `agent_type`, and the parent's `session_id`. An interactive session also fired one `SubagentStop` with an empty `agent_type` although the agent launched none.

```json
{"session_id":"21df5b8b-…","hook_event_name":"Stop","stop_hook_active":false,"last_assistant_message":"DONE","background_tasks":[],"session_crons":[]}
{"session_id":"21df5b8b-…","hook_event_name":"SubagentStop","agent_id":"a435a65e14e469620","agent_type":"general-purpose","last_assistant_message":"OK", …}
```

### 4. Making the agent continue

The `Stop` hook prints `{"decision":"block","reason":"PROBE-REASON 1: reply with the single word CONTINUED1 and stop."}`. The agent did it, and the next `Stop` had `stop_hook_active: true`:

```json
{"hook_event_name":"Stop","stop_hook_active":true,"last_assistant_message":"CONTINUED1", …}
```

`{"systemMessage":"…"}` from a `Stop` hook is shown to the user (interactive: `Stop says: PROBE-WARNING-VISIBLE`).

### 5. Limit

8 consecutive blocks. The hook ran 9 times, then:

```json
{"type":"system","subtype":"informational","content":"A hook blocked the turn from ending 9 consecutive times—overriding and ending turn. … Set CLAUDE_CODE_STOP_HOOK_BLOCK_CAP to raise this limit.","level":"warning"}
```

The run ended with `subtype: success`, so the override is not an error to the caller. The probe made no tool calls between blocks.

### 6. Session id

`session_id` is the same in the prompt and stop events, and stays after `--resume <id>`:

```json
{"session_id":"3548ef83-…","hook_event_name":"SessionStart","source":"resume", …}
{"session_id":"3548ef83-…","hook_event_name":"UserPromptSubmit","prompt":"say again"}
```

### 7. Background work and interrupt

`Stop` lists running background work:

```json
{"hook_event_name":"Stop","last_assistant_message":"STARTED","background_tasks":[{"id":"b67ezgecf","type":"shell","status":"running","description":"Sleep 45 seconds in background","command":"sleep 45"}],"session_crons":[]}
```

A user interrupt (Esc during a foreground `sleep 60`) fired no `Stop`: only the prompt event was captured.

### 8. Modes

- Print mode: all of the above.
- Interactive (tmux): arm, context, block, continue, `systemMessage`, interrupt.
- Desktop app: **unverified**. A probe needs a session started there; not agreed.

### 9. Trust

A new folder asks once, in interactive mode: `Is this a project you created or one you trust? … This folder configures hooks that can run commands without asking, declared in .claude/settings.json`. No hook ran before the answer. Print mode showed no dialog and ran the hooks.

### 10. Sessions started by another session

`start_session` (Claude desktop app, 2026-12-17, with the user's consent): the event fires, but the prompt is **wrapped**, so the raw first line is not the command. Capture (trimmed):

```json
{"session_id":"63bd5ab3-…","permission_mode":"acceptEdits","hook_event_name":"UserPromptSubmit","prompt":"Background (from the session that started this one):\n<background>\n\nTask:\n/_runit 002-mul\nMode: autonomous\nConversation language: English\nFan-out child: yes\n\nShared notes folder for this group of sessions …"}
```

`session-spawn` through sehd: **unverified**, not attempted.

### Rerun

The probe of (1), (2) and (4) was run again with the same command: same event fields, `stop_hook_active` `false` then `true`, same reply.

## Cursor, OpenCode, OMP, Codex

All ten questions: **unverified**. No session was started on these hosts, because the user agreed to probe Claude Code only. Attempted: presence and version only, read from install paths without running the host:

```
$ ls -l $(which cursor-agent opencode omp)
…/.local/share/cursor-agent/versions/2026.12.15-99da7c2/cursor-agent
../Cellar/opencode-v2/2.3.0/bin/opencode
../Cellar/omp/19.4.9/bin/omp
$ cat /Applications/ChatGPT.app/Contents/Resources/codex-cli/codex-package.json
{ … "version": "0.178.0-alpha.5", "variant": "codex", "entrypoint": "bin/codex" … }
```

Stage 04 builds no adapter for them until they are probed.
