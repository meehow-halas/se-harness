# 01 Log checkpoints

## Goal
Agents write four kinds of log entry immediately (start, target, user decision, reproduction) and everything else as one consolidated, short entry per run. Each note is short and concrete.

## Scope
In:
- `agents/architect.md`, `agents/designer.md`, `agents/implementer.md`, `agents/reviewer.md`: the *Log entries on the tracker* section (cadence and note length) and the log-row rules in the files-tracker sections.
- `docs/prd.md` Log section (`### Log (`*.log.md`)`, around line 439): the "one write, never batched" sentence and the note rules.
- `references/log.log.md`: note shape comment, if it states the cadence.
- Tests covering any text or behaviour that the rule change touches (search first; add only if a test would fail on the broken rule).
- `CHANGELOG.md` entry and `package.json` version bump, after approval of the level.

Out:
- Rewriting entries already on a tracker or in files.
- New config keys, new `jira`/`ado` verbs, table guard changes.
- Root `README.md` (CLAUDE.md: do not sync it).
- `docs/archive/tracker-formatting/` (history; not edited).

## Decisions
- Q1: Checkpoint kinds written immediately, one write each: `start` row, `target:` row, user `Q<n>:` decisions, `repro:` rows. (user choice B)
- Q2: Other kinds (`C<id>:` accepted/stale, skipped `should-fix`, `design:`, `D<n>:`, run summary) go into one entry at the end of the agent's run. (user choice B)
- Q3: Reverses archived tracker-formatting Q2 for non-checkpoint kinds only.
- Q4: Applies to tracker and files logs alike.
- Q5: Note: at most 3 short lines, no headings, no tables, facts as `path:line`, no restated spec or reasoning.
- Q6: Checkpoints stay immediate so the Implementer start-row gate (`agents/implementer.md`, step 2) and `target:` readers work mid-run.

## Detailed plan
1. In each of the four agents, replace "One log row is one write … Never batch several rows into one write" with: checkpoint kinds = one write each, immediately; all other kinds = one consolidated entry written at the end of the run. Keep the `<agent> · <entry kind>` layout.
2. Add the note-length rule (Q5) once per agent, in the same section.
3. Keep the start-row gate and `target:` wording so their readers still match. Update only the cadence sentences.
4. `docs/prd.md` Log section: same cadence and length rule; keep the entry-kind list.
5. `references/log.log.md`: align any comment about cadence.
6. Search tests for the old wording; update or add a test only where a plausible regression (batched checkpoint, per-decision summary) would pass.
7. `CHANGELOG.md`: entry under the approved version; `package.json` bumped to the same version.

## Acceptance criteria
- [ ] Each of the four agent files states: checkpoint kinds are one write each, immediate; other kinds are one consolidated entry at end of run.
- [ ] Each agent file states the note-length rule (max 3 short lines, no headings or tables).
- [ ] `docs/prd.md` Log section no longer says "never batched" for non-checkpoint kinds and states the same cadence and length rule.
- [ ] Start row, `target:`, `Q<n>:` and `repro:` are named as immediate in every agent file that writes them.
- [ ] The Implementer step 2 start-row gate text is unchanged in meaning.
- [ ] `npm test` passes (real output quoted). No test deleted or weakened.
- [ ] `CHANGELOG.md` entry and `package.json` version match the approved level; `seh install` ships nothing new (no test files copied).
- [ ] Version level approved by the user (minor, README Q7) before the bump.

## Verification
- `npm test` (narrowest first if a single test file covers the text).
- Agent check against the criteria above, read-only, fresh context.

## Files / materials
- `agents/architect.md`, `agents/designer.md`, `agents/implementer.md`, `agents/reviewer.md`
- `docs/prd.md`, `references/log.log.md`, `CHANGELOG.md`, `package.json`

## Version
Minor, approved by the user (README Q7). Bump `package.json` and add a CHANGELOG `Changed` entry under the same version. Patch is not allowed: the cadence change alters behaviour.

## Depends on
none
