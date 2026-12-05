# Orchestration contract

Goal: one shared contract for the main session that orchestrates seh agents (`references/orchestration.md`, installed as `.seh/references/orchestration.md`). Work skills reference it instead of repeating the rules: launch payload, passing mode and language, stopping on `BLOCKED:` / `Q<n>`, checking state in the store after a subagent report, not duplicating an agent procedure. No sixth agent (PRD decision 10).

Planning: complete

Source: conversation 2026-12-03 (orchestrator role for the main agent)

## Stages

| NN | Stage | Executor | Status | Verification |
|----|-------|----------|--------|--------------|
| 01 | [Audit](01-audit.md) | mixed | done (2026-12-03) | `git status` scope; spot-check `path:line`; user approves wordings and version level |
| 02 | [Contract file and PRD](02-contract-prd.md) | agent | done (2026-12-03) | `node --test src/cli.test.js`; `npm test`; PRD diff review |
| 03 | [Skills use the contract](03-skills.md) | agent | done (2026-12-03; R8 expanded and grillit moved to the full contract, approved by user) | `npm test`; `git diff --stat`; fresh-context rule-loss review (self-review only) |
| 04 | [Release](04-release.md) | agent | done (2026-12-03: version 2.7.1, CHANGELOG, guide; `npm test` 739/739) | `npm test`; changelog vs Findings review |

Scope of the release: patch 2.7.1. The tag is for the user, after merge to `main`.

## Decisions

- Q1: drifts found by the audit are unified in this plan (the contract holds one version of each rule). Version: patch for fixes; minor only if a new rule appears, then the user approves the level first. (rejected: pure refactor with drifts only reported; adding new rules)
- Q2: full contract in the skills that launch agents: `runit`, `doit`, `checkit`, `shipit`, `planit`, `designit`. The reply-language rule comes from the contract in the other work skills too: `grillit`, `scopeit`, `learnthelesson`. `setit-se` is out (install-owned, own cycle). (rejected: orchestrating skills only; all skills incl. `setit-se`)
- Q3: no ordering against `docs/worktree-run/`: the user dropped that plan (2026-12-03).
- Q4: four stages: audit (with user approval) → contract + PRD → skills → release. (rejected: three stages; one stage)
- Q5 (2026-12-03, user): audit wordings R1–R9, X1–X4 approved as written in `## Findings`, incl. the R4 Reviewer-as-subagent clause; version level patch. Stage 02 may start.

## Assumptions

- `references/` is copied whole by `seh install` (`src/cli.js:13`), so the new file needs no CLI change, only a test.
- The audit may show a rule is skill-specific; such rules stay in their skill.

## Findings

Audit of the in-scope skills, read 2026-12-03. Paths are `skills/<name>/SKILL.md` unless shown. `Same` = same behaviour (wording may differ). `Differs` = the session does something different per copy.

### Rules

| R | Rule | Skills (path:line) | Same / Differs | Difference | Proposed wording | Behaviour change? |
|---|------|--------------------|----------------|------------|------------------|-------------------|
| R1 | Reply language and `Conversation language:` | runit:62, doit:52, checkit:54, planit:52, designit:58, shipit:68, scopeit:12, learnthelesson:10. Launch lines: runit:117,139,203; doit:137; checkit:122; planit:78; designit:80; shipit:129,161. grillit: no reply rule | Differs | grillit has no reply rule at all. runit/doit say "reply only in that language" when the launch names it; checkit/planit/designit say "that name decides"; shipit has no launch-name clause. Launch lines send "language of the user's message in this session"; reply rule says "latest message": they differ after a mid-session language switch. grillit:182 makes `Conversation language:` optional ("when you know it"), all others "always" | Reply in the language of the user's latest message, every message, including the final report and end-of-turn summary. If the launch names `Conversation language: <name>`, reply only in that language and never switch. Pass `Conversation language: <name>` (the language of the user's latest message) to every agent, always. | Yes: grillit gains the rule; grillit persona/Architect launches gain the line |
| R2 | Mode from intent; same `Mode:` to every agent | runit:54, doit:50, checkit:52, planit:50, designit:56, shipit:66; grillit:184 ("Pass `Mode:` from intent (default interactive)") | Differs | Only shipit:66 maps "critical" from user words. runit, doit, checkit, planit, designit never pick `critical` from user words (they fall to `interactive`). grillit has no intent mapping, so "don't ask me" does not become `autonomous` there | Mode from intent: `autonomous` if the user asked, in any language, for work without questions (e.g. "don't ask me"); `critical` if the user named critical or asked to be asked only about critical decisions; otherwise `interactive`. A launch line may name the mode. Pass the same `Mode:` to every agent in the run; never fall back to `interactive` after `autonomous` was asked. | Yes: five skills gain critical-by-intent; grillit gains autonomous-by-intent |
| R3 | Launch payload: which lines go to which agent | runit:115-117, 139, 197-206; doit:132-138; checkit:116-122; planit:72-78; designit:75-81; grillit:182-184; shipit:124-131 (child prompt) | Differs | (a) `User approval:` is passed to Architect by planit:77 but not by runit:115-117. (b) `User acceptance:` is passed to Reviewer by checkit:122; runit:165 and the payload list (197-206) have no acceptance line. (c) grillit:184 Architect launch has no `Conversation language:`. (d) Target line: runit:205 "only with a target"; checkit:120 "only when the task has a logged target" | One list for every agent launch: `Mode:`; task key; `Conversation language: <name>` (always); `Worktree: <abs>` (Implementer and Reviewer only); `Target branch: <branch>` (only with a target); `Design: <path>` (Architect, only when the user named one); `User approval: <words>` (Architect for an existing-spec overwrite, Designer); `User acceptance: <words>` (Reviewer); `User write request: <words>` (only under R7). Nothing else. | Yes: runit gains approval/acceptance lines; grillit gains language line |
| R4 | Follow the live agent file; inline vs subagent | runit:115 (Architect), :139 (Designer, subagent), :147 (Implementer inline, Consultant subagent); doit:122 (Implementer inline); planit:70 (Architect, mode not stated), :88-90 (Designer, subagent); checkit:107 (Reviewer, mode not stated); designit:75 (Designer, mode not stated); grillit:184 (Architect, mode not stated). Reference: docs/prd.md:442, :466; references/AGENTS.md:32 | Differs | Inline vs subagent is stated only for Implementer and Designer. Architect, Reviewer, Consultant launches are unstated in four copies. docs/prd.md:466 says the session "launches it as a subagent" and also "runs inline", which contradicts itself | Follow the live `<agentsDir>/<role>.md` for this host (a copy, not a symlink); do not duplicate its procedure. Implementer runs inline in the launching session. Architect, Designer, Reviewer and Consultant run as subagents; the launching session launches Consultant after each Implementer phase. | Clarifies existing behaviour; Reviewer-as-subagent is an assumption (see Version) |
| R5 | Stop on `BLOCKED:` / `Q<n>` from an agent | runit:121, :141, :155, :167 (stop pipeline, report); planit:82, :90 (report and stop); designit:83 (report and stop); checkit:125 (only "does not stop siblings"); doit:142 (BLOCKED stops that task; no `Q<n>` rule); shipit:152 (children, siblings only); grillit: none | Differs | doit: an Implementer `Q<n>` has no stop rule, so the session can continue past an open question. checkit and doit never say their own pipeline stops. grillit has no rule | If an agent ends with `BLOCKED:` or a question `Q<n>`, stop this key's pipeline, relay the line, and do not answer for the user. Other keys in the same run keep going. | Yes: doit (`Q<n>`), checkit, grillit |
| R6 | Read state from the store after an agent finishes | runit:153 (Implementer status), planit:86 (spec from its store), doit:130 (status must be `implemented`), shipit:145-146 (`pr-state`); checkit:99 (status read before launch only); runit:165-171 (no status read after Reviewer); designit:85-87 (report without store read) | Differs | runit's Reviewer stage, checkit's report and designit's report take the agent's word, not the store | When an agent reports done, read its status and artifacts from their store (file or `get`) before reporting; the agent's report alone is not proof. A value other than the expected one stops that key: `BLOCKED: status <value> after <stage> — <what the user must do>`. | Yes: runit, checkit, designit gain the read |
| R7 | Explicit user request (`--user-request`) | runit:193-195, doit:116-118, checkit:101-103, planit:64-66, shipit:62. designit, grillit, scopeit, learnthelesson: no tracker or git step | Same | Wording only: planit names Architect or Designer, the others name one agent | When the user asks in this session (or the launch carries it) for a disabled tracker action or git operation, pass `User write request: <the user's words, verbatim>` to the agent whose step does that write. Never paraphrase, never infer, never for the skill's own steps. | No |
| R8 | Guard (VERSION, config, live agents) | runit:24-50, doit:20-46, checkit:22-47, shipit:22-47, planit:20-45, designit:20-51, grillit:24-55, scopeit:22, learnthelesson:22-52 | Differs | grillit lacks the live-agent check although it launches Architect (grillit:184) and has its own host check (:50-53). designit:42 adds a "Designer disabled" stop (skill-specific). Agent lists differ (runit lists four agents, doit one): wording only. scopeit:24 and learnthelesson:24 say "first failing check stops": wording only | Before any work, in order: `.seh/` or `.seh/VERSION` missing → `BLOCKED: seh install …`; `harness.config.json` missing → `BLOCKED: setup is incomplete …`; `.seh/VERSION` ≠ `seh.generatedFrom` → `BLOCKED: generated files …`. Then, if the skill launches an agent: that agent's live file missing from this host's `agentsDir` → `BLOCKED: live agents are missing — run /<prefix>setit-se`. The first failing check stops the run. | Yes: grillit gains the live-agent check |
| R9 | Fan-out child line `Fan-out child: yes` | runit:64-66, doit:56, checkit:60, planit:56 | Same | Wording only. planit:56 adds a design-file stop (skill-specific). shipit:124-131 is the parent side (the child prompt) | If the prompt has `Fan-out child: yes`, run only the one key here and skip the multi-key procedure, including `start-task` and `start_session` for other keys. Otherwise follow `references/session-fanout.md`. | No |

### Extra rules (in two or more skills)

| X | Rule | Skills (path:line) | Same / Differs | Difference | Proposed wording | Behaviour change? |
|---|------|--------------------|----------------|------------|------------------|-------------------|
| X1 | End with the next step as an offer, do not start it | planit:94-102, designit:89-93, doit:148-149, checkit:133-137. runit:187 ends "This skill is finished" | Same | Wording only | End with the next step as an offer (`/<prefix><skill>`). Do not start it. | No |
| X2 | Approval words copied verbatim | planit:77, designit:81, checkit:122, runit:139 | Differs | runit does not forward approval to Architect (see R3a) | Pass `User approval:` or `User acceptance:` only with the user's own words, copied verbatim. Never paraphrase or infer approval. | Yes: runit Architect |
| X3 | Helper `BLOCKED:` is not worked around with raw git/gh | runit:18, doit:18, checkit:20, shipit:20. planit, designit, grillit, scopeit, learnthelesson use no git | Same | Wording only | If a `.seh/scripts/` helper refuses, copy its `BLOCKED:` line, stop that path, and do not work around it with raw `git`, `gh`, or `curl`. | No |
| X4 | Read `harness.config.json` at run time; do not guess values | runit:10, doit:10, planit:10, designit:10, grillit:10, scopeit:10, checkit:12, shipit:12, learnthelesson:12 | Same | Header line in every work skill | Keep as is. | No |

### Skill-specific rules (stay in the skill, not in the contract)

| Skill | Rule | Lines | Why it stays |
|-------|------|-------|--------------|
| runit | Designer stage 1b conditions (`ui: true`, Designer enabled, no UX section) | :135-137 | Depends on spec flags; only runit runs this pipeline stage |
| runit | Dependency gate after Architect | :123-133 | Pipeline order of one task |
| runit | Max three Reviewer rounds; same ❌ twice ends the loop | :175-179 | Fix-loop policy of the pipeline |
| runit | Auto-merge only in a fan-out child | :189-191 | Merge policy of the full path |
| runit | Do not pause between stages | :20 | Pipeline behaviour |
| doit | Already implemented/in review/done stop; Reviewer not launched | :100-104, :144 | Single-stage skill |
| checkit | Status gate: only `implemented` or `in review` | :99 | Review-entry rule of checkit |
| checkit | Does not update a task branch from base | :56 | Reviewer-only conflict handling |
| shipit | Child prompt: exactly five lines | :124-131 | Parent-only fan-out prompt |
| shipit | Wave logic with `pr-state`; run report; `open-target-pr` | :145-146, :187-195 | Auto-merge flow only |
| shipit | `Auto-merge: yes` only in shipit children | :211 | Merge policy |
| planit | Brainstorm round: stop and ask `grillit` | :80 | Architect-to-grillit handoff; runit has the same rule at runit:22 but for its own pipeline |
| designit | "Designer disabled" stop | :42 | Designer is this skill's only job |
| designit | Learn UX conventions mode | :62 | Second entry point of the Designer |
| grillit | Persona launch, per-host brainstorm model, PART A to Architect | :182-186 | Brainstorm round only |
| scopeit | One question at a time; TBD rule; PRD create/update | :12, :58 | PRD interview; no agents |
| learnthelesson | Lessons written in English; rule files only via script; lessons-disabled stop | :10, :46-52, :157 | Lesson store only |

Outside scope, for stage 02: `agents/architect.md:20`, `agents/implementer.md:20`, `agents/designer.md:30` word the conversation-language rule differently (Architect: "when it names none, use the user's messages"; Implementer: "that name wins"). The agent files are not audited here. `docs/prd.md` has no reply-language rule; stage 02 adds it.

### Version level

Proposed: **patch**.

Reason: every proposed wording in R1-R9 and X1-X4 already holds in at least one existing copy (e.g. critical-by-intent in shipit:66, `Q<n>` stop in runit:121, status read in planit:86, live-agent guard in runit:46), and no wording adds a config key. The contract file is a new reference, not a config key, and the skills change only in their wording.

Open point: R4 names Reviewer and Architect as subagents. No copy states the Reviewer's launch mode. If the user rejects that clause, drop it; the level stays patch.

### Approval

- [x] User approves the wordings R1-R9, X1-X4 (and the skill-specific list), as written, including the R4 Reviewer-as-subagent clause (user, 2026-12-03).
- [x] User approves the version level: patch (user, 2026-12-03).
