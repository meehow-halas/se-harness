# Brief: 01 Log checkpoints

Goal: change the log-write cadence and note length in the seh agents and PRD, as in `docs/log-checkpoints/01-log-checkpoints.md`. Read that spec first; it is the contract.

Context:
- Current rule: every log row is one write, never batched (`agents/*.md` *Log entries on the tracker*; `docs/prd.md:441`).
- New rule: checkpoint kinds (start row, `target:`, user `Q<n>:`, `repro:`) are one write each, immediately. All other kinds go into one consolidated entry at end of run. Note: at most 3 short lines, no headings, no tables, `path:line` for facts.
- Keep the `<agent> · <entry kind>` layout and the start-row gate in `agents/implementer.md` step 2.

Paths: `agents/architect.md`, `agents/designer.md`, `agents/implementer.md`, `agents/reviewer.md`, `docs/prd.md`, `references/log.log.md`, `CHANGELOG.md`, `package.json`.

Do not change: `docs/archive/**`, root `README.md`, `docs/backlog/**`, any other shipped behaviour, the table guard in `scripts/`.

Constraints: no commits, no pushes; no `.env`; no new dependencies. Do not bump `package.json` or write `CHANGELOG.md` until the user approves the version level (ask once; wait).

Definition of done: all acceptance criteria in the spec checked against the files with `path:line` evidence; `npm test` run with real output quoted; version step done only after approval.
