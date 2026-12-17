# Host probe: hooks for the run gate

Date: 2026-12-16 (Claude Code) and 2026-12-17 (Codex, Cursor, OpenCode, OMP). Probes ran in a throwaway scratch project (`<proj>`), with project settings only (`--setting-sources project`) and model Haiku.

| Host | Version | Class | Note |
|------|---------|-------|------|
| Claude Code (CLI) | 2.1.347 | `full` | desktop app typed prompt unverified; `session-spawn` unverified |
| Cursor (`cursor-agent`) | 2026.12.15-99da7c2 | `partial` | interactive only; host limit 5; no hook in print mode |
| OpenCode | 2.3.0 | `full` | `opencode run`; idle hook is experimental; TUI not driven |
| OMP | 19.4.9 | `partial` | interactive only; print mode cannot continue |
| Codex (`codex-cli` inside `ChatGPT.app`) | 0.178.0-alpha.5 | `full` | hooks must be reviewed first; no host limit |

Claude Code was probed on 2026-12-16. The user then agreed (2026-12-17) to one test session and to probing the other four hosts, which were run on 2026-12-17.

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

## Codex

Probe (2026-12-17): `.codex/hooks.json` with `SessionStart`, `UserPromptSubmit`, `Stop`; skill `.agents/skills/_runit/`; `codex-cli` 0.178.0-alpha.5 from `ChatGPT.app`; model `gpt-6-luna`. Print mode: `codex exec --json`. Interactive: TUI in tmux.

1. `UserPromptSubmit`. The raw typed text arrives in `prompt`, all lines kept, `$` invocation: `{"session_id":"01a2837d-…","turn_id":"…","cwd":"<proj>","hook_event_name":"UserPromptSubmit","model":"gpt-6-luna","permission_mode":"default","prompt":"$_runit KEY-1\nMode: autonomous"}`.
2. Yes. `{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"PROBE-CTX: the run id is ZEBRA-7."}}` → the agent answered `SKILL-RAN ZEBRA-7`.
3. `Stop`: `{"session_id":"…","turn_id":"…","hook_event_name":"Stop","stop_hook_active":false,"last_assistant_message":"SKILL-RAN ZEBRA-7"}`. Subagents: not probed.
4. Yes. `{"decision":"block","reason":"PROBE-REASON 1: …"}`; the TUI shows `Blocked by hook` and the reason; the agent replied `CONTINUED1`; the next `Stop` has `stop_hook_active: true`.
5. No host limit: 41 `Stop` events in one turn (the probe stopped blocking at 40). The limit has to come from `run-gate`.
6. `session_id` is the same in both events and after `codex exec resume <id>` (`SessionStart` `source: "resume"`).
7. `Stop` input has no field for background work (a running `sleep` shows `1 background terminal running` in the TUI). An interrupt (Esc) fires no `Stop`.
8. Interactive and `codex exec`, both after the hooks were trusted. Desktop app: unverified.
9. Hooks of a project run only after a review: the first start shows `Hooks need review — 3 hooks are new or changed` with `Review hooks / Trust all and continue / Continue without trusting`. Until then `codex exec` runs no hook (no output, no error). A project needs to be trusted (`codex exec --trust` or the TUI prompt).
10. Not applicable: Codex has no way to start a session from another session (`sessionSpawn: manual`).

Class: **full** (interactive and `codex exec`), with two limits: no host limit on blocks, and no background-work field.

## Cursor

Probe: `.cursor/hooks.json` with `beforeSubmitPrompt`, `stop`, `sessionStart`; `cursor-agent` 2026.12.15-99da7c2; model `composer-2.5`. Print: `cursor-agent -p --trust --force`. Interactive: TUI in tmux.

1. `beforeSubmitPrompt`, interactive only. The prompt text is raw: `{"conversation_id":"5352fe9e-…","generation_id":"…","model":"composer-2.5","prompt":"/_runit KEY-1","attachments":[],"session_id":"5352fe9e-…","hook_event_name":"beforeSubmitPrompt","workspace_roots":["<proj>"], …}`. A second line typed with Ctrl+J reached the hook as a space (`/_runit KEY-1 Mode: autonomous`), so a `Mode:` line is not seen as a line there.
2. Yes: `{"continue":true,"additional_context":"PROBE-CTX: the run id is ZEBRA-7."}` → the agent answered `SKILL-RAN ZEBRA-7`.
3. `stop`: `{"conversation_id":"…","status":"completed","loop_count":0,"session_id":"…","hook_event_name":"stop","workspace_roots":["<proj>"], …}`. No last message. Subagents: not probed.
4. Yes: `{"followup_message":"PROBE-REASON 1: …"}` starts a new turn with that text.
5. Yes, the host stops after 5 continuations: `loop_count` 0 to 4, then the turn ends.
6. `session_id` equals `conversation_id` in both events. Resume: not probed.
7. No background field. An interrupt fires `stop` with `status: "aborted"` (then `status: "error"`), so the hook must allow when `status` is not `completed`.
8. **Print mode fires neither `beforeSubmitPrompt` nor `stop`** (only `sessionStart`): no guard in `cursor-agent -p`. Interactive works. The Cursor IDE: unverified.
9. `--trust` (print) or the workspace trust of the TUI. No hook review step.
10. Not applicable (`sessionSpawn: manual`).

Class: **partial**. Arms and blocks in the interactive agent, limited to 5 blocks by the host. Missing: print mode, background work, IDE (unverified).

## OpenCode

Probe: a project plugin `.opencode/plugins/probe.js` (default export `{ id, setup(ctx) }`, the form the existing update plugin uses); OpenCode 2.3.0 (`opencode-v2`); free model `opencode/deepseek-v4.1-flash-free`; `opencode run`. The docs page for the plugin API was not reachable (the pages it links to returned 404), so the API was read from `ctx` and from the events a run emits.

1. `ctx.session.hook("prompt", fn)` gets `{"sessionID":"ses_…","messageID":"msg_…","prompt":{"text":"<raw text>","files":[]},"delivery":"steer"}`. Also the event `session.inbox.enqueued` carries `item.payload.text`.
2. Yes: `await ctx.session.instructions.entry.put({sessionID, key, value})` inside the hook; the agent answered `ZEBRA-7` in the same turn.
3. `ctx.session.hook("experimental.idle", fn)` gets `{"sessionID":"ses_…","background":[]}`; the event `session.execution.succeeded` ends a run. The name says `experimental`. Subagent sessions: not probed (the goal feature of OpenCode ignores idle while `background` has a `subagent`).
4. Yes: `await ctx.session.synthetic({sessionID, text, metadata})` starts a new step with that text; the agent replied `CONTINUED1`.
5. No host limit: 24 continuations in one run.
6. `sessionID` is the same in both hooks. Resume: not probed.
7. `background` lists running subagents, images and shell jobs (`kind`). `ctx.session.interrupt` fires no idle hook.
8. `opencode run` (print). The TUI could not be driven in tmux (`-m` is not a TUI flag); unverified. Desktop app: unverified.
9. A project plugin loads with no prompt.
10. Not applicable (`sessionSpawn: manual`).

Class: **full** for `opencode run`; the idle hook is experimental and the TUI was not driven.

## OMP

Probe: a project extension `.omp/extensions/probe.js` (default export `(pi) => …`); omp 19.4.9; `anthropic/claude-haiku-5-5`. Print: `omp -p`. Interactive: TUI in tmux.

1. `input` (interactive) and `before_agent_start` (both modes): `{"type":"before_agent_start","reason":"prompt","prompt":"<raw text>", …}`. No session id in the event; `ctx.sessionManager.getSessionId()` gives it.
2. Yes: `before_agent_start` may return `{"message":{"customType":"…","content":"PROBE-CTX: …","display":false}}` → the agent answered `ZEBRA-7`.
3. `agent_end`; `turn_end` fires per turn.
4. Yes in interactive: `pi.sendUserMessage(text)` after `agent_end` starts a new turn (`CONTINUED1` … `CONTINUED14`). In print mode it fails: `Extension sendUserMessage failed: Prompt dropped before provider dispatch.`
5. No host limit: 14 continuations.
6. `ctx.sessionManager.getSessionId()` is the same in every hook. Resume: not probed.
7. `ctx.getAsyncJobSnapshot().running` lists background jobs. An interrupt (Esc) fires `agent_end` with the last assistant message `stopReason: "aborted"`; a normal end has `stopReason: "stop"`, so the hook must allow when it is not `stop`.
8. Interactive: full. Print: arms, cannot continue.
9. Project extensions load with no trust prompt.
10. Not applicable (`sessionSpawn: manual`).

Class: **partial**. Arms and blocks in the interactive TUI; `omp -p` cannot continue.

Stage 04 builds adapters for Codex, OpenCode, OMP and Cursor, each with the limits above.
