# Session fan-out through seh-desktop (sehd): manual test

Run date: 2026-12-06 (user confirmed scenarios 1–5).

Needs seh-desktop with orchestration on, a project with git (`origin` remote, `gh` logged in, `agents.baseBranch` set) and a tracker in files. Commands use the default prefix `_`; with another prefix, use that. Run the scenarios in order. Each is independent of the others except that 2 needs a merge you do yourself.

## 1. No `SEHD_SOCKET` (Claude Code Desktop or CLI): `/_shipit` with two keys

Prepare two specced tasks `01` and `02` with no dependency.

Steps:
1. Open the project in Claude Code Desktop or the CLI (not seh-desktop). Check `echo $SEHD_SOCKET` is empty.
2. Run `/_shipit 01 02`.

Expected:
- The skill runs `session-spawn detect` and gets `UNCHANGED` with `spawn: host`.
- Start happens as before: in Claude Code Desktop, one child session per key (`start_session`); in the CLI, one command block per key is printed (`sessionSpawn: manual`).
- No `sehd` call is made; no `[sehd]` line appears in the chat.

## 2. seh-desktop, Claude Code orchestrator: `/_shipit 01 02 03` (03 depends on 02)

Prepare specced tasks `01`, `02`, `03`; `03` has `depends: [02]`.

Steps:
1. Open the project in seh-desktop with a Claude Code session as orchestrator. Check `echo $SEHD_SOCKET` and `echo $SEHD_TOKEN` are set.
2. Run `/_shipit 01 02 03` and confirm the go-ahead.
3. Wait for the parent turn to end.
4. Run `sehd session list` in a terminal.
5. When `02`'s PR is merged, the wake message `[sehd] <child> (<id>) is idle. See sehd session list.` reaches the parent.

Expected:
- `01` and `02` start with `sehd session start --name 01` and `--name 02`; `sehd session list` shows both with `name` 01 and 02.
- The parent turn ends after starting them; `03` is not started yet.
- After `02` is merged and its child goes idle, the wake arrives in the parent; the parent reads `session-spawn list` and starts `03` with `--name 03`.
- The run report is written to `docs/run-reports/` once nothing is ready or running.

## 3. seh-desktop, Cursor session: start refused

Prepare two specced tasks `01` and `02`. Use a Cursor session in seh-desktop (orchestrator not supported by sehd).

Steps:
1. Open the project in seh-desktop with a Cursor session. Check `SEHD_SOCKET` is set.
2. Run `/_shipit 01 02`.

Expected:
- The first `sehd session start` is refused; its reason (first stderr line) is shown in the chat.
- The skill prints one ready-to-paste command block per key (`manual`), with the reason above them.
- `sehd session list` shows no new session from this run; nothing is started.
- The run stops after the blocks; a rerun starts from the same state.

## 4. Child in `needs_input`: no wake; the wave continues after the answer

Prepare specced tasks `01` and `02` with no dependency, and a child that asks a question. Start as in scenario 2 (`/_shipit 01 02`).

Steps:
1. While `01` is running, let its child reach a question: `sehd session list` shows `status` `needs_input` for `01`.
2. Wait 1 minute. Note whether the parent receives a wake for `01`.
3. Answer the question in the `01` session.
4. Wait for `01` to finish its turn (`idle`).

Expected:
- While `01` is `needs_input`, the parent gets no `[sehd]` wake (the app sends none for `needs_input`).
- After you answer and `01` goes `idle` (`session-spawn get <id>` shows `phase=finished`), the `[sehd] 01 (<id>) is idle` wake reaches the parent.
- The parent then reads the state and continues the wave (starts or waits for the next key as planned); the run does not stall.

## 5. Multi-key `/_runit A B` in seh-desktop Claude Code: two children started by sehd

Prepare two specced tasks `A` and `B` with no dependency.

Steps:
1. Open the project in seh-desktop with a Claude Code session. Check `SEHD_SOCKET` is set.
2. Run `/_runit A B`.
3. Run `sehd session list` in a terminal.

Expected:
- Two children are started by sehd: `sehd session start --name A` and `--name B`, each with the `/_runit <KEY>` prompt (`Fan-out child: yes`).
- `sehd session list` shows two sessions named `A` and `B`, both from this run.
- The parent does not run `A` or `B` itself; its turn ends after starting them.
