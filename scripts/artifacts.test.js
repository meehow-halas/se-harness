"use strict";

// Workspace with artifacts: seh files live in the seh repo (the root), the
// project repos hold only code.

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const {
  assertBlocked,
  assertOk,
  assertUnchanged,
  git,
  runScript,
  writeFile,
  writeGhPrStub,
} = require("../test/helpers");
const { ARTIFACTS, BASES, DIRS, withArtifacts, writeConfig } = require("../test/workspace");

const TASK = "001-login";
const STATUSES = { todo: "queued", "in progress": "building", implemented: "built", "in review": "checking", done: "shipped" };
const AGENTS = { api: { statuses: STATUSES, testCommand: "test -f src.js" } };
const SPEC = `docs/features/${TASK}.feature.md`;
const PROMPT = `docs/prompt/${TASK}.prompt.md`;
const LOG = `docs/feature-log/${TASK}.log.md`;
const DESIGN = "docs/designs/login.design.md";
const archived = (rel) => rel.replace("docs/", "docs/archive/");

const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const exists = (dir, rel) => fs.existsSync(path.join(dir, rel));

const spec = (status, extra = "") => `---\nid: x\ntitle: T\nstatus: ${status}\n${extra}---\n\nbody\n`;

function log(dir, ...rows) {
  writeFile(
    dir,
    LOG,
    ["# Feature log", "", "| date | agent | action | note |", "|---|---|---|---|",
      ...rows.map((r) => `| 2026-01-02 | ${r[0]} | ${r[1]} | ${r[2]} |`), ""].join("\n")
  );
}
const CLOSE_OUT = ["implementer", "implemented", "summary<br>C1: continue"];
const PLAN = ["implementer", "phase plan", `phases: 1 model<br>design: ${DESIGN}`];
const ACCEPTED = ["reviewer", "review", "review: accepted"];

function writeTask(art, status = "todo") {
  writeFile(art, SPEC, spec(STATUSES[status]));
  writeFile(art, PROMPT, "# prompt\n");
  writeFile(art, DESIGN, `---\ntasks: [${TASK}]\n---\n\ndesign\n`);
}

const commitAll = (dir) => {
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", "seh files"]);
};

// Relative paths of every file under <dir>, links included, .git left out.
function tree(dir, prefix = "") {
  return fs.readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(prefix, e.name);
    if (e.name === ".git") return [];
    return e.isDirectory() ? tree(dir, rel) : [rel];
  }).sort();
}

const CLEAN = ["AGENTS.md", "CHANGELOG.md", "README.md"];

describe("artifacts: one task from start to return", () => {
  test("no seh file or link reaches the project; only that project's artifacts change", () => {
    withArtifacts(({ root, api, web, art }) => {
      writeTask(art.api);
      commitAll(root);
      const run = (name, args, cwd = root) => runScript(name, args, { cwd });

      const wt = assertOk(run("start-task", ["--project", "api", TASK]), { base: BASES.api }).fields.worktree;
      const at = ["--worktree", wt, `api/${TASK}`];
      assert.deepEqual(tree(wt), CLEAN);
      assert.deepEqual(tree(api), CLEAN);

      writeFile(wt, "src.js", "code\n");
      assertOk(run("set-status", [...at, "in progress"]));
      log(art.api, PLAN, CLOSE_OUT);
      // From inside the worktree, with no flags.
      assertOk(run("set-status", [TASK, "implemented"], wt), { tests: "passed" });
      assertOk(run("set-status", [...at, "in review"]));
      log(art.api, PLAN, CLOSE_OUT, ACCEPTED);
      const closed = assertOk(run("close-task", [...at, "--text", "add login"]));
      assert.match(closed.fields.receipt, new RegExp(`^${root}/\\.seh/local/receipts/api/`));
      assertOk(run("set-status", [...at, "done"]));
      assert.deepEqual(tree(wt), [...CLEAN, "src.js"].sort());

      assertOk(run("commit-task", [...at, "--message", "add login", "--", "src.js"]));
      assert.equal(git(wt, ["status", "--porcelain", "--untracked-files=all"]).stdout, "");
      assertOk(run("return-to-base", ["--project", "api", "--worktree", wt]));

      assert.equal(exists(wt, "."), false);
      assert.deepEqual(tree(api), CLEAN);
      assert.equal(git(api, ["log", "--all", "--format=", "--name-only", `${BASES.api}..${TASK}`]).stdout.trim(), "src.js");
      assert.equal(git(api, ["status", "--porcelain", "--untracked-files=all"]).stdout, "");
      assert.equal(read(api, "CHANGELOG.md"), "# api releases\n");
      assert.equal(read(api, "AGENTS.md"), "# api rules\n");

      for (const rel of [SPEC, PROMPT, LOG, DESIGN]) {
        assert.equal(exists(art.api, rel), false, rel);
        assert.equal(exists(art.api, archived(rel)), true, rel);
      }
      assert.match(read(art.api, archived(SPEC)), /^status: shipped$/m);
      assert.match(read(art.api, "CHANGELOG.md"), /001-login .*: add login/);
      const changed = git(root, ["status", "--porcelain", "--untracked-files=all"]).stdout;
      for (const line of changed.trim().split("\n")) assert.match(line, new RegExp(` ${ARTIFACTS}/api/|^.. \\.seh/`), line);
      assert.deepEqual(tree(art.web), ["harness.config.json"]);
      assert.deepEqual(tree(web), CLEAN);
    }, AGENTS);
  });

  test("with commit disabled return-to-base keeps a dirty worktree and removes a clean one", () => {
    withArtifacts(({ root, api }) => {
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root })).fields.worktree;
      writeFile(wt, "src.js", "code\n");
      assertUnchanged(runScript("return-to-base", [], { cwd: wt }), { worktree: wt });
      fs.rmSync(path.join(wt, "src.js"));
      assertOk(runScript("return-to-base", [], { cwd: wt }), { worktree: "removed" });
      assert.deepEqual(tree(api), CLEAN);
    }, { api: { git: { worktree: true, commit: false, push: false, pr: false } } });
  });
});

describe("artifacts: config", () => {
  test("the root, the project and its worktree read the same values, the root local file included", () => {
    withArtifacts(({ root, api }) => {
      writeFile(root, "harness.config.local.json", JSON.stringify({ agents: { commitTrailer: "Local: yes" } }));
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root })).fields.worktree;
      const show = (args, cwd) => {
        const r = runScript("config", args, { cwd });
        assert.equal(r.status, 0, r.stdout);
        return JSON.parse(r.stdout);
      };
      const fromRoot = show(["--project", "api"], root);
      assert.equal(fromRoot.agents.baseBranch, BASES.api);
      assert.equal(fromRoot.agents.commitTrailer, "Local: yes");
      assert.deepEqual(show([], api), fromRoot);
      assert.deepEqual(show([], wt), fromRoot);
      const where = runScript("config", ["where", "agents.baseBranch"], { cwd: wt });
      assert.equal(where.stdout.trim(), path.join(root, ARTIFACTS, "api", "harness.config.json"));
    });
  });

  for (const where of ["project", "artifacts"]) {
    test(`a local file in the ${where} dir is refused`, () => {
      withArtifacts(({ api, art }) => {
        writeFile(where === "project" ? api : art.api, "harness.config.local.json", "{}");
        assertBlocked(runScript("config", [], { cwd: api }), /a workspace project has no local file/);
      });
    });
  }
});

describe("artifacts: commit-task", () => {
  test("refuses a path in the artifacts dir or outside the repo and stages nothing", () => {
    withArtifacts(({ root, api, art }) => {
      writeTask(art.api);
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root })).fields.worktree;
      writeFile(wt, "src.js", "code\n");
      for (const bad of [path.join(art.api, SPEC), path.relative(wt, path.join(art.api, SPEC)), path.join(api, "README.md")]) {
        assertBlocked(
          runScript("commit-task", [TASK, "--", "src.js", bad], { cwd: wt }),
          /is not in the project repository/
        );
        assert.equal(git(wt, ["diff", "--cached", "--name-only"]).stdout, "");
      }
    });
  });

  test("does not add the project's changed CHANGELOG.md", () => {
    withArtifacts(({ root }) => {
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root })).fields.worktree;
      writeFile(wt, "src.js", "code\n");
      writeFile(wt, "CHANGELOG.md", "# hand edit\n");
      assertOk(runScript("commit-task", [TASK, "--", "src.js"], { cwd: wt }));
      assert.equal(git(wt, ["show", "--name-only", "--format=", "HEAD"]).stdout.trim(), "src.js");
    });
  });
});

describe("artifacts: dep-state", () => {
  const KEY = "002-pay";
  const pr = (state) => ({
    number: 4,
    state,
    url: "https://example.com/pr/4",
    mergedAt: state === "MERGED" ? "2026-01-02T00:00:00Z" : null,
    mergeCommit: null,
    headRefName: KEY,
    baseRefName: BASES.web,
  });

  function ask(prs, agents, extra = {}) {
    let result;
    withArtifacts(({ root, api, art }) => {
      writeFile(art.web, `docs/features/${KEY}.feature.md`, spec(extra.status || "shipped"));
      const bin = path.join(root, ".bin");
      writeGhPrStub(bin, { prs });
      const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GH_TOKEN: "t" };
      // From another project, and from that project itself.
      const from = runScript("dep-state", [`web/${KEY}`], { cwd: extra.same ? path.join(root, DIRS.web) : api, env });
      result = assertOk(from).fields;
    }, { web: { statuses: STATUSES, ...agents } });
    return result;
  }

  for (const same of [false, true]) {
    test(`done waits for the merge (${same ? "same" : "other"} project)`, () => {
      assert.deepEqual(ask([pr("OPEN")], {}, { same }), { task: `web/${KEY}`, status: "shipped", satisfied: "no" });
      assert.equal(ask([pr("MERGED")], {}, { same }).satisfied, "yes");
    });
  }

  test("a PR merged into another branch does not pass", () => {
    assert.equal(ask([{ ...pr("MERGED"), baseRefName: "elsewhere" }]).satisfied, "no");
  });

  test("a merged PR does not pass a task that is not done", () => {
    assert.equal(ask([pr("MERGED")], {}, { status: "checking" }).satisfied, "no");
  });

  test("with the pr operation or git off, done alone passes", () => {
    const off = { git: { worktree: true, commit: true, push: true, pr: false } };
    assert.equal(ask([], off).satisfied, "yes");
    assert.equal(ask([], { baseBranch: "" }).satisfied, "yes");
  });
});

describe("artifacts: pr-state", () => {
  test("delivered only when the newest task branch is in the merged head and its worktree is clean", () => {
    withArtifacts(({ root, api }) => {
      const run = (name, args, env) => runScript(name, args, { cwd: root, env });
      const wt = assertOk(run("start-task", ["--project", "api", TASK])).fields.worktree;
      const head = () => git(wt, ["rev-parse", "HEAD"]).stdout.trim();
      const change = (name) => {
        writeFile(wt, name, "code\n");
        git(wt, ["add", name]);
        git(wt, ["commit", "-q", "-m", name]);
      };
      const bin = path.join(root, "bin");
      const state = (headRefOid, headRefName = TASK) => {
        writeGhPrStub(bin, {
          prs: [{ number: 1, state: "MERGED", url: "u", headRefName, headRefOid, baseRefName: BASES.api }],
        });
        const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
        return assertOk(run("pr-state", ["--project", "api", TASK], env), { state: "merged" }).fields;
      };

      change("a.js");
      const merged = head();
      assert.equal(state(merged).delivered, "yes");
      writeFile(wt, "fix.js", "not committed\n");
      assert.equal(state(merged).delivered, "no");
      change("fix.js");
      assert.equal(state(merged).delivered, "no");
      assert.equal(state(head()).delivered, "yes");
      assert.equal(state(head()).head_commit, undefined);
      // New work of a reopened key; the merged PR is the old one.
      git(api, ["branch", `${TASK}-2`, BASES.api]);
      git(wt, ["checkout", "-q", `${TASK}-2`]);
      change("again.js");
      assert.equal(state(git(api, ["rev-parse", TASK]).stdout.trim()).delivered, "no");
    });
  });
});

describe("artifacts: other scripts", () => {
  test("next-task counts the artifacts dir and project branches; the counter stays in the project", () => {
    withArtifacts(({ root, api, art }) => {
      writeFile(art.api, "docs/features/006-a.feature.md", spec("x"));
      writeFile(art.web, "docs/features/090-w.feature.md", spec("x"));
      assertOk(runScript("next-task", ["--project", "api"], { cwd: root }), { number: "007" });
      git(api, ["branch", "011-b"]);
      assertOk(runScript("next-task", [], { cwd: api }), { number: "012" });
      assert.equal(read(api, ".git/seh-next-task"), "12\n");
      assert.deepEqual(tree(api), CLEAN);
    });
  });

  test("record-change writes the artifacts changelog, from the root and from an artifacts dir", () => {
    withArtifacts(({ root, api, art }) => {
      assertOk(runScript("record-change", ["--project", "api", "003-c", "--text", "one"], { cwd: root }));
      assertOk(runScript("record-change", ["--project", "api", "004-d", "--text", "two"], { cwd: art.web }));
      assert.match(read(art.api, "CHANGELOG.md"), /two[\s\S]*one/);
      assert.equal(exists(art.web, "CHANGELOG.md"), false);
      assert.equal(read(api, "CHANGELOG.md"), "# api releases\n");
      assertBlocked(runScript("record-change", ["005-e", "--text", "t"], { cwd: art.api }), /no project selected/);
    });
  });

  test("lessons-render reads the artifacts dirs and scopes to the project dirs", () => {
    withArtifacts(({ root, web, art }) => {
      writeFile(root, ".seh/references/hosts.json", fs.readFileSync(path.join(__dirname, "..", "references", "hosts.json"), "utf8"));
      writeFile(art.web, "docs/lessons/general/style.md", "---\ngroup: general\ntopic: style\n---\n\n# Style\n");
      assertOk(runScript("lessons-render", [], { cwd: root }));
      const rule = read(root, ".claude/rules/lesson-web-general-style.md");
      assert.match(rule, new RegExp(`"${DIRS.web}/\\*\\*"`));
      assert.deepEqual(tree(web), CLEAN);
      assertBlocked(runScript("lessons-render", [], { cwd: web }), /all projects/);
    });
  });

  test("fanout-plan reads each project's config from its artifacts dir, from the root", () => {
    withArtifacts(({ root }) => {
      const r = runScript("fanout-plan", ["--skill", "doit", "--keys", "api/1,web/2"], { cwd: root });
      assertOk(r, { mode: "parallel", ready: "api/1", sequential: "web" });
    }, { web: { git: { worktree: false, commit: true, push: true, pr: true } } });
  });

  test("jira reads config, credentials and the local spec from the artifacts dir", () => {
    withArtifacts(({ root, api, art }) => {
      writeConfig(art.api, {
        baseBranch: BASES.api,
        tracker: {
          url: "https://jira.example.test",
          user: "u@example.test",
          projectKey: "QX",
          write: { create: true, spec: false, prompt: false, log: false, status: true },
          fields: { spec: "description", prompt: "description", log: "comment" },
          fetchFields: [],
          statuses: {},
        },
      });
      writeFile(art.api, "harness.credentials.local.json", '{"jiraToken":"t"}\n');
      writeFile(art.api, SPEC, spec("queued", "tracker: QX-77\n"));
      // A credentials file in the project must not stand in for the missing one.
      const bin = path.join(root, ".bin");
      writeFile(bin, "curl", `#!/bin/sh\nfor a in "$@"; do printf '%s\\n' "$a"; done >> ${JSON.stringify(path.join(bin, "argv"))}\nexit 1\n`);
      fs.chmodSync(path.join(bin, "curl"), 0o755);
      const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
      assertBlocked(runScript("jira", ["get", TASK], { cwd: api, env }), /request failed/);
      assert.match(read(bin, "argv"), /\/issue\/QX-77/);
      fs.rmSync(path.join(art.api, "harness.credentials.local.json"));
      writeFile(api, "harness.credentials.local.json", '{"jiraToken":"t"}\n');
      assertBlocked(runScript("jira", ["get", TASK], { cwd: api, env }), /token is missing/);
    });
  });

  test("run-gate reads an open change from the log in the artifacts dir", () => {
    withArtifacts(({ root, art }) => {
      writeFile(root, ".seh/PREFIX", "_\n");
      writeFile(root, ".seh/references/hosts.json", fs.readFileSync(path.join(__dirname, "..", "references", "hosts.json"), "utf8"));
      writeTask(art.api, "implemented");
      const env = { ...process.env };
      delete env.CLAUDE_PROJECT_DIR;
      const gate = (args, input) =>
        spawnSync("sh", [path.join(__dirname, "run-gate"), ...args], { cwd: root, env, input, encoding: "utf8" }).stdout;
      const hook = (event, extra) => gate([event, "--host", "claude-code"], JSON.stringify({ session_id: "s", cwd: root, ...extra }));
      const armed = hook("prompt", { prompt: `/_runit api/${TASK}` });
      const run = /run ([0-9a-f]{10}) /.exec(armed)[1];
      assert.match(gate(["tasks", run, `api/${TASK}`], ""), /^OK/);
      const end = () => JSON.parse(hook("check", { background_tasks: [], session_crons: [] })).reason;
      assert.match(end(), /next stage: reviewer/);
      log(art.api, ["architect", "spec change", "spec change: more"]);
      assert.match(end(), /next stage: implementer/);
    }, AGENTS);
  });
});

describe("artifacts: the registry", () => {
  const blocked = (registry, message) => {
    withArtifacts(({ root }) => {
      writeFile(root, "seh.workspace.json", JSON.stringify({ projects: DIRS, ...registry }));
      assertBlocked(runScript("config", ["--project", "api"], { cwd: root }), message);
    });
  };

  for (const [name, artifacts, message] of [
    ["not an object", [], /seh\.workspace\.json artifacts: must be an object/],
    ["an unknown key", { folder: "x" }, /artifacts\.folder: unknown key/],
    ["an absolute dir", { dir: "/tmp/x" }, /artifacts\.dir: must be relative to the root, without \.\./],
    ["a dir with ..", { dir: "a/../b" }, /artifacts\.dir: must be relative/],
    ["an empty dir", { dir: "" }, /artifacts\.dir: must be relative/],
    ["a project dir", { dir: "api" }, /artifacts\.dir: overlaps project api/],
    ["a dir holding a project", { dir: "apps" }, /artifacts\.dir: overlaps project web/],
    ["a dir inside a project", { dir: "apps/web/notes" }, /artifacts\.dir: overlaps project web/],
    ["the root", { dir: "." }, /artifacts\.dir: overlaps project/],
    ["a string commit", { commit: "yes" }, /artifacts\.commit: must be true or false/],
    ["a number push", { push: 1 }, /artifacts\.push: must be true or false/],
    ["push without commit", { commit: false, push: true }, /artifacts\.push: needs commit/],
  ]) {
    test(`${name} is BLOCKED with the field`, () => blocked({ artifacts }, message));
  }

  test("commit false alone, and a missing dir, are accepted", () => {
    withArtifacts(({ root }) => {
      writeFile(root, "seh.workspace.json", JSON.stringify({ artifacts: { commit: false }, projects: DIRS }));
      writeConfig(path.join(root, "projects", "api"), { baseBranch: "from-default-dir" });
      const r = runScript("config", ["get", "agents.baseBranch", "--project", "api"], { cwd: root });
      assert.equal(r.stdout.trim(), "from-default-dir", r.stdout);
    });
  });

  test("artifacts in a root that is not a git repo is BLOCKED", () => {
    withArtifacts(({ root }) => {
      fs.rmSync(path.join(root, ".git"), { recursive: true });
      assertBlocked(
        runScript("config", ["--project", "api"], { cwd: root }),
        /seh\.workspace\.json artifacts: the root is not a git repo/
      );
    });
  });

  test("a git root without artifacts is no workspace", () => {
    withArtifacts(({ root, api }) => {
      writeFile(root, "seh.workspace.json", JSON.stringify({ projects: DIRS }));
      assertBlocked(runScript("config", ["--project", "api"], { cwd: root }), /need a workspace/);
      // The project is then a single project: its config is its own.
      assertBlocked(runScript("config", [], { cwd: api }), /harness\.config\.json is missing/);
    });
  });
});
