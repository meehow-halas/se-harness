# Feature log

This table is the shape of the log file. On Jira / Azure DevOps each row is one plain-text entry: `<agent> · <action>`, the note below it, no date.

Files tracker path: `docs/feature-log/<basename>.log.md`. Example basename: `001-feature-example-name`. Append-only. No second approvals file.

Bug reproduction: `repro: …` (`type: bug`). User decisions: `Q<n>: …`. Designer decisions: `D<n>: …`. Consultant items: `C<phase>.<n>: …`. Debt: `C<id>: accepted — <reason>`. Stale: `C<id>: stale`.

| date | agent | action | note |
|------|-------|--------|------|
| YYYY-MM-DD | architect | spec | First spec and prompt. |
| YYYY-MM-DD | architect | user decision | Q1: … |
| YYYY-MM-DD | architect | design | design: docs/designs/<slug>.design.md |
| YYYY-MM-DD | designer | ux decision | D1: … |
| YYYY-MM-DD | implementer | reproduction | repro: <command or steps> — <observed failure>; cause: <path:line, why> |
| YYYY-MM-DD | implementer | phase | C1.1: … |
| YYYY-MM-DD | implementer | reproduction | repro: fixed — <command or steps>, <result> |
