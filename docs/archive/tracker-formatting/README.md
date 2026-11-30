# Tracker formatting
Goal: Jira / Azure DevOps show readable content from seh: one plain-text log entry per write, natively formatted spec and prompt. Markdown stays for the files tracker.
Planning: complete
Source: user report that log comments on Jira arrive as raw markdown tables, several rows in one comment.

## Stages
| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Tracker formatting](01-tracker-formatting.md) | agent | done | `npm test`; manual check on a tracker item |

## Decisions
- Q1: minor release, 2.7.0 (guard is new behaviour).
- Q2: one log row, one write.
- Q3: no date in a tracker entry; agent and entry kind / whose decision only.
- Q4: log entries and comments are plain text.
- Q5: markdown table in `comment` / `set log` is `BLOCKED:`.
- Q6: spec and prompt converted in the scripts.
- Q7: entry layout is `<agent> · <entry kind>` with the note below.
- Q8: a log mapped to a field uses the same layout, entries separated by a blank line.
- Q9: dates of rows moved from a log file are dropped.
- Q10: own converter, no new npm dependency.

## Assumptions
- Jira limits do not require batching (not verified).

## Closing notes (2026-11-30)
- Verification: independent check of the criteria; its findings on criterion 3 (code block starting a list item, bold / italic left raw) and the smaller converter ones were fixed. `npm test`: 704/704. The fixes were covered by tests, not re-checked by a second reviewer.
- Azure DevOps `history`: still sent as plain text, so criterion 3 does not cover that mapping. Microsoft docs do not say whether the field renders HTML; one PATCH on a scratch work item would settle it.
- Not run: the manual check on a real Jira / Azure DevOps item (see the stage's Verification).
- Known limit: a log move that fails midway cannot simply be rerun (field mapping: conflict `BLOCKED:`; comment mapping: already sent rows repeat).
- Known limit: the table guard also stops a separator line in an indented or quoted code block; a lone table row without a separator passes.
