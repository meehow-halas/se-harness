# Brief: 01 Tracker formatting

Execute this stage in the `se-harness` repository. Follow `CLAUDE.md`; `docs/prd.md` is normative and is updated as part of the stage.

Context: agents copy the markdown table of `references/log.log.md` into Jira comments and batch rows; `toAdf` / `toHtml` send markdown as raw text.

Do not change: files tracker behaviour, config keys, entries already on a tracker, `README.md`.

Constraints: no commits or pushes, no `.env` or credential files, no new dependencies, no real tracker requests (tests stub HTTP) without consent. Tests must fail if the promised behaviour breaks.

Definition of done: every acceptance criterion below passes and `npm test` output is reported as it is.

---

# 01 Tracker formatting

## Goal
Jira / Azure DevOps never show raw markdown written by seh. Log entries arrive one at a time as short plain text; spec and prompt arrive natively formatted. The files tracker is unchanged.

## Scope
In:
- `agents/{architect,designer,implementer,reviewer}.md`: tracker log rules.
- `scripts/jira`, `scripts/ado`, `scripts/jira-json.js`, `scripts/ado-json.js`: table guard and markdown conversion.
- Tests, `docs/prd.md`, `references/`, `CHANGELOG.md`, `package.json` (2.7.0).

Out:
- Files tracker (log stays a markdown table, spec and prompt stay markdown).
- Rewriting entries already stored on a tracker.
- New config keys.

## Decisions
- Q1: release is minor (2.7.0).
- Q2: one log row = one write (`comment` or `set <key> log`), never batched, also when moving a log file on binding (row by row, file deleted after the last write succeeds).
- Q3: tracker log entry has no date (the tracker dates it); it names the agent and the kind of entry / whose decision.
- Q4: log entries and other comments (reports, link failures) are plain text.
- Q5: `comment` and `set <key> log` with a markdown table return `BLOCKED:` with no HTTP request.
- Q6: spec and prompt are converted by the scripts (markdown to ADF / HTML on `set`, back to markdown on `get`); agents keep working in markdown.
- Q7: entry layout is `<agent> · <entry kind>` with the note below.
- Q8: a log mapped to a field uses the same layout, entries separated by a blank line.
- Q9: dates of rows moved from a log file are dropped.
- Q10: own converter, no new npm dependency.

## Detailed plan
Entry format on a tracker:

```text
architect · user decision
Q2: lastSeenVersion stored in appConfigRepository…
```

1. Agents: add the rule to the Tracker section of the four agents, including *Move on binding*. `Q<n>:`, `D<n>:`, `C<id>:` and `target:` stay at the start of the note; check every reader of those rows (`target:` is read by Implementer, Reviewer, `runit`, `doit`, `checkit`) and `shipit`'s run counts. The table in `references/log.log.md` is the shape of the log file only.
2. Guard: detect a table separator line outside code fences.
3. Conversion applies to spec and prompt wherever mapped (custom field, `description`, `comment`, ADO `history`). Elements: headings, ordered / unordered / nested lists, checkboxes, code blocks, inline code, bold, italic, tables, links. The spec's frontmatter block must survive the round trip.
4. Anything the converter does not know stays readable text; nothing is dropped.
5. Content stored earlier as raw markdown paragraphs still reads back unchanged.
6. Check what ADO `System.History` really accepts (`scripts/ado-json.js:466` and its test assume plain text) before changing it.

## Acceptance criteria
- [ ] The four agent files require one write per log row, plain text, `<agent> · <entry kind>` plus note, no date; log file moved row by row.
- [ ] `jira` and `ado`: `comment` and `set <key> log` with a markdown table print `BLOCKED:` and make no HTTP request; pipes in ordinary text or code do not block.
- [ ] `set` of spec / prompt sends native ADF (Jira) and HTML (ADO) structure, with no raw `#`, `**` or `|---|` for supported elements.
- [ ] `set` then `get` of a spec built from `references/spec.feature.md` (and a prompt) keeps frontmatter, headings, lists, checkboxes, code and tables.
- [ ] Old plain-paragraph content reads back unchanged; unknown elements keep their text.
- [ ] Files tracker behaviour unchanged.
- [ ] `docs/prd.md` describes the log format, the guard and the conversion.
- [ ] Version 2.7.0 with a `CHANGELOG.md` entry; `npm test` passes.

## Verification
`node --test scripts/jira.test.js scripts/ado.test.js`, then `npm test`. Manual (user): in a tracker project run `seh install`, `/_setit-se`, plan a task with `/_planit`, look at the item.

## Files / materials
- `scripts/jira-json.js:28` `toAdf`, `scripts/jira-json.js:40` `fromAdf`
- `scripts/ado-json.js:139` `toHtml`, `scripts/ado-json.js:153` `htmlToText`
- `agents/*.md` (Tracker section), `references/log.log.md`, `references/AGENTS.md`, `references/harness.config.md`
- `docs/prd.md`: Tracker write actions, Artifact contract, Log, script tables

## Depends on
Nothing.
