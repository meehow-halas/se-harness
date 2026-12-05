# Log checkpoints
Goal: tracker and file logs keep only the writes that agents must read back mid-run, plus one consolidated, concise entry per run for the rest.
Planning: complete
Source: conversation (2026-12-05): tracker log writes come one per decision; user chose option B and asked for shorter, concrete notes.

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Log checkpoints](01-log-checkpoints.md) | agent | done | `npm test`; agent check of the four agent files, `docs/prd.md`, `references/log.log.md` against the criteria; done and accepted by the user 2026-12-05, `npm test` 790 pass |

## Decisions
- Q1: Checkpoint kinds are written immediately, one write each: `start` row, `target:` row, user decisions `Q<n>:`, `repro:` rows. (user choice B)
- Q2: All other kinds (`C<id>:` accepted/stale, skipped `should-fix`, `design:`, `D<n>:` Designer decisions, the run summary) are consolidated into one entry written at the end of the agent's run. (user choice B)
- Q3: This reverses the archived tracker-formatting Q2 ("one log row, one write, never batched") for non-checkpoint kinds only. (consequence of Q2)
- Q4: The rule applies to the tracker log and the files log alike. (user: "niezależnie od trackera")
- Q5: A note is at most 3 short lines, no headings, no markdown tables, facts as `path:line`, no restated spec or reasoning. (user: logs must be concise and concrete)
- Q6: Checkpoints stay one write each so the Implementer start-row gate (`agents/implementer.md`, step 2) and the `target:` readers keep working mid-run. (consequence of Q1)
- Q7: Version level is minor for the whole change (user). Patch was rejected: the cadence change alters behaviour. (user)

## Assumptions
- `D<n>:` are Designer decisions, not user decisions, so they go to the consolidated entry. The earlier reply said "user decisions Q/D"; this corrects it.
- The consolidation point is the end of one agent run for that task (Implementer: at `implemented`; Reviewer: with the final review; Architect and Designer: at the end of their run).
- Existing shape `<agent> · <entry kind>` / `<note>` stays. Only the cadence and note length change.
