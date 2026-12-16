# Brief: 02 Implementer finishes doable open items before `implemented`

## Goal
Edit `agents/implementer.md` so the Implementer does every open item it can do itself before setting `implemented`, and never ends a run with a question about such an item. Full spec: `docs/reviewer-bumps-version/02-finish-doable-open-items.md` (read it first; it is the source of truth for scope and criteria).

## Context
Problem seen in a real run (`/_doit` session on se-harness-desktop, task 062): the Implementer set `implemented` with two doable items still open (re-run Consultant on a new must-fix; verify the pre-fix baseline). It then ended the turn with "Czy mam je wykonać?". The user had to instruct it to do them. Requested fix: doable items are done, not asked; questions only for user decisions or `BLOCKED:`.

## Paths
- `agents/implementer.md` (Close-out point 3, `Not reasons` list, `No stop between phases`), `CHANGELOG.md` (`[3.4.0]` entry only).

## What not to change
- `agents/reviewer.md`, `AGENTS.md`, `references/AGENTS.md`, `package.json` (already 3.4.0 from stage 01). Do not touch `.seh/`. Do not touch `README.md`. Do not change Consultant caps.

## Constraints
- No commits, no pushes, no PRs. No `.env`. No new dependencies.
- Do not edit `docs/reviewer-bumps-version/` except the Status cell of row 02 in its `README.md`.

## Steps
1. Set the Status cell of row 02 in `docs/reviewer-bumps-version/README.md` to `in progress`.
2. Make the edits listed in the spec's Scope.
3. Extend the existing `[3.4.0]` CHANGELOG entry with a Changed line for this rule. Do not add a second entry.
4. Run `npm test` and keep the real output.
5. Check each acceptance criterion and report it as met or not met, with evidence `path:line` or command output.

## Roles
- Orchestrator: the session that launched you. Sets `done`/`gaps`, runs the independent check, ticks the spec criteria, archives the plan. Your report goes to it.
- Executor (you): sets `in progress`, implements, reports. You never set `done`/`gaps`, never archive, never edit the plan's README beyond the Status cell.
- User: consents to anything the spec marks "user consent", and to any commit or push.

## Status protocol
- Status is the `Status` cell of row NN in `README.md`. Values: `planned` (not started), `in progress` (work running), `gaps` (verification failed), `done` (all criteria PASS). Why: later sessions and the user read this table to know what is finished and what may start; a wrong value blocks the next stage or hides a gap.
- Set `in progress` in that cell as your first action.
- Never set `done` or `gaps`: the orchestrator sets them after an independent check. Your report: changed files, tests run with their real output, each criterion met/not met with evidence (`path:line`).

## Definition of done
All acceptance criteria in the spec are met with evidence, and `npm test` output is quoted in the report.
