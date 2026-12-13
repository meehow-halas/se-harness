# 03 Guide and README
Goal: The user guide and the README describe the new behaviour wherever they describe the old one. The user asked for this explicitly ("update the readme and guide if they need it").

## Scope
In:
- `docs/guide/workflow.md`: Implementer, Consultant and Reviewer sections (known hits: "may apply or skip", "treat Consultant `should-fix` as ❌", "Leftover Consultant `should-fix` is not ❌"); add the close-out step, the open-item categories, and the Reviewer as challenger.
- `docs/guide/lessons.md`: verification recipes as a lesson (group `general`), with an example.
- `README.md`: only sentences that became untrue (agent descriptions, flow diagram). The user allowed README edits for this plan.

Out:
- Rewriting beyond what changed. PRD (stages 01–02). The `docs/README.md` archive row (written when the plan is archived).

## Acceptance criteria
- [ ] `docs/guide/workflow.md` contradicts nothing in stages 01–02 (should-fix, Reviewer scope, the end of a run at `implemented`) and describes the close-out and the open-item categories.
- [ ] `docs/guide/lessons.md` describes verification recipes as a lesson.
- [ ] `README.md` changed only in sentences that became untrue; if none, unchanged, and the report says so.
- [ ] `grep -rn "may apply or skip" docs/guide README.md` returns nothing.

## Verification
- The grep above. An independent agent compares guide and README with `docs/prd.md` (the PRD wins) and lists contradictions.

## Files
`docs/guide/workflow.md`, `docs/guide/lessons.md`, maybe `README.md`. Docs only: no version bump of its own (CLAUDE.md Versioning 1).

## Depends on
02 (`done`).
