# Brief: 01 setit-harness-select

Goal: see `01-setit-harness-select.md` (copied spec below in full).

Context: repo `se-harness`, PRD `docs/prd.md` decision 19 says setit-se writes every row and never asks which hosts. This stage adds an exception for model questions only (Q1–Q5 in `README.md`). Do not change that other behaviour.

Paths: `skills/setit-se/SKILL.md`, `references/harness.config.json`, `references/hosts.json`, `docs/prd.md`, `CHANGELOG.md`, `package.json`.

Do not: change `src/` or install/uninstall; touch `README.md`; delete files of unselected harnesses; commit, push, tag; touch `.env`; add dependencies.

Before editing: ask nothing about the version. Bump to `2.11.0` and the CHANGELOG `[2.11.0]` entry only after the user approves the level (write the entry text, then wait).

Done = all acceptance criteria in the spec checked with evidence, `npm test` output quoted, and a list of changed files.

---
Spec:

Goal: `setit-se` asks multiselect for harnesses first (key `agents.harnesses`); model questions only for selected; unselected get `modelSuggest` without question. Change of selection only on user request.

Scope in: `skills/setit-se/SKILL.md`, `references/harness.config.json`, `references/hosts.json` (check only), `docs/prd.md` (decision 19, setit-se sections), `CHANGELOG.md`, `package.json` (after approval).
Scope out: install/uninstall, generation of files for rows, README.md, tags.

Acceptance criteria:
- [ ] First setit-se asks harnesses before any model question; no model question for unselected.
- [ ] `agents.harnesses` = exactly selected ids.
- [ ] Every `hosts.json` row has a complete role model map (unselected from `modelSuggest`).
- [ ] Unselected gets no model or skip/yes question.
- [ ] Default selection: rows whose skillsDir/agentsDir/hooksFile exists + claude-code.
- [ ] Later run without request: no harness question, `agents.harnesses` unchanged.
- [ ] Requested change: saved; newly selected without map gets per-host confirm; unselected keeps map and files.
- [ ] PRD 19 and setit-se sections describe the exception; no contradicting sentence in SKILL.md or PRD.
- [ ] CHANGELOG `[2.11.0]` and package.json version match, untagged (after approval).
- [ ] `npm test` green, output quoted.

Verification: `npm test`; reviewer pass per criterion with `path:line`; manual scenario: detected `.claude/` and `.cursor/`, select only claude-code → model questions only for claude-code.
