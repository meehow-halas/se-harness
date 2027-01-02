"use strict";

// A title-slug tracker task called by its key: the scripts must find the spec,
// the receipt and the worktree of the slug name.

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const {
  assertBlocked,
  assertOk,
  git,
  initGitRepo,
  pathHidingCommand,
  runScript,
  startWorktree,
  withTempDir,
  writeFile,
} = require("../test/helpers");
const { PHASES, STATUSES, accepted, closeOut, setup } = require("../test/task-store");
const { BASES, withArtifacts, withWorkspace, writeConfig, writeProjectConfig } = require("../test/workspace");

const KEY = "QX-57";
const NAME = `${KEY}-add-refunds`;
const TRACKER = { kind: "jira", write: {} };

const receipts = (root, project = "") => path.join(root, ".seh", "local", "receipts", project);
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");

// A slug task whose uncommitted files start-task moved into its worktree.
function moved(cwd, agents = {}) {
  const s = setup(cwd, "file", { key: KEY, agents: { tracker: TRACKER, ...agents } });
  startWorktree(cwd, s.task);
  assert.equal(fs.existsSync(path.join(cwd, s.spec)), false, "the spec must be in the worktree only");
  return s;
}

describe("by key: set-status, gate and close-task", () => {
  test("a task whose spec is only in its worktree goes to done, with the receipt of the basename", () => {
    withTempDir((cwd) => {
      const s = moved(cwd);
      assertOk(s.run(["in progress"]), { task: NAME });
      s.log(PHASES, closeOut());
      assertOk(s.gate());
      assertOk(s.run(["implemented"]));
      assert.equal(s.status(), STATUSES.implemented);
      assertOk(s.run(["in review"]));
      s.log(PHASES, closeOut(), accepted);
      assertOk(s.close(), { task: NAME });
      assertOk(s.run(["done"]));
      assert.equal(s.status(), STATUSES.done);
      assert.match(read(s.work(), "CHANGELOG.md"), new RegExp(`- ${NAME} \\(`));
      assert.equal(fs.existsSync(path.join(s.work(), "docs/archive/features", `${NAME}.feature.md`)), true);
      assert.deepEqual(fs.readdirSync(receipts(cwd)), [`${NAME}.json`]);
    });
  });
});

describe("by key: run-gate", () => {
  function run(cwd, args, input) {
    const env = { ...process.env };
    delete env.CLAUDE_PROJECT_DIR;
    const r = spawnSync("sh", [path.join(__dirname, "run-gate"), ...args], { cwd, env, input, encoding: "utf8" });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return r.stdout;
  }
  const hook = (cwd, event, extra) =>
    run(cwd, [event, "--host", "claude-code"], JSON.stringify({ session_id: "s", cwd, ...extra }));
  const end = (cwd) => hook(cwd, "check", { background_tasks: [], session_crons: [] });
  function arm(cwd, key) {
    writeFile(cwd, ".seh/PREFIX", "_\n");
    writeFile(cwd, ".seh/references/hosts.json", read(__dirname, "../references/hosts.json"));
    const id = /run ([0-9a-f]{10}) /.exec(hook(cwd, "prompt", { prompt: `/_doit ${key}` }))[1];
    assert.match(run(cwd, ["tasks", id, key]), /^OK/);
    return id;
  }

  test("a run registered by the key stops only when the evidence of the slug task is complete", () => {
    withTempDir((cwd) => {
      const s = moved(cwd);
      const id = arm(cwd, KEY);
      assertOk(s.run(["in progress", "--run", id]));
      assert.equal(JSON.parse(end(cwd)).decision, "block");
      s.log(PHASES, closeOut());
      assertOk(s.gate());
      assertOk(s.run(["implemented", "--run", id]));
      assert.equal(end(cwd), "");
    });
  });
});

describe("by key: git switched off", () => {
  for (const [label, options] of [
    ["git disabled", { git: false }],
    ["the worktree operation off", { agents: { git: { worktree: false, commit: false, push: false, pr: false } } }],
  ]) {
    test(`${label}: the slug spec of the checkout is written`, () => {
      withTempDir((cwd) => {
        const s = setup(cwd, "file", { ...options, key: KEY, agents: { tracker: TRACKER, ...options.agents } });
        assertOk(s.run(["in progress"]), { task: NAME });
        assert.equal(s.status(), STATUSES["in progress"]);
        s.log(PHASES, closeOut());
        assertOk(s.gate());
        assertOk(s.run(["implemented"]));
        assert.deepEqual(fs.readdirSync(receipts(cwd)), [`${NAME}.json`]);
      });
    });
  }
});

describe("by key: workspace", () => {
  const agents = { statuses: STATUSES, tracker: TRACKER };
  const specText = `---\nid: ${KEY}\nstatus: ${STATUSES.todo}\ntracker: ${KEY}\n---\n`;
  const SPEC = `docs/features/${NAME}.feature.md`;
  const writeTask = (dir) => {
    writeFile(dir, SPEC, specText);
    writeFile(dir, `docs/prompt/${NAME}.prompt.md`, "prompt\n");
  };

  // Both ways to name the project, from the root.
  function lookups(root, specDir) {
    const call = (name, args) => runScript(name, args, { cwd: root });
    assertOk(call("task-name", ["--project", "api", KEY]), { basename: NAME });
    assertOk(call("task-name", [`api/${KEY}`]), { basename: NAME });
    assertOk(call("set-status", ["--project", "api", KEY, "in progress"]), { task: NAME });
    assert.match(read(specDir, SPEC), new RegExp(`^status: ${STATUSES["in progress"]}$`, "m"));
    assert.match(call("gate", ["list", `api/${KEY}`]).stdout, new RegExp(`^task: ${NAME}$`, "m"));
    assert.deepEqual(fs.readdirSync(receipts(root, "api")), [`${NAME}.json`]);
  }

  test("files in the projects: the spec is only in a task worktree of the project", () => {
    withWorkspace(({ root, api }) => {
      writeConfig(api, { baseBranch: BASES.api, ...agents });
      const wt = path.join(api, ".git", "seh-worktrees", NAME);
      git(api, ["worktree", "add", "-q", "-b", NAME, wt]);
      writeTask(wt);
      lookups(root, wt);
    });
  });

  test("a separate artifacts repo: the spec is in the artifacts dir", () => {
    withArtifacts(({ root, art }) => {
      writeProjectConfig(art.api, { baseBranch: BASES.api, ...agents });
      writeTask(art.api);
      lookups(root, art.api);
    });
  });
});

describe("by key: reads and start-task", () => {
  test("ado get AB-<id> reads the local parts of the slug task", () => {
    withTempDir((cwd) => {
      const name = "AB-74-do-it";
      writeFile(cwd, "harness.config.json", JSON.stringify({ agents: { tracker: { kind: "ado", write: {} } } }));
      writeFile(cwd, `docs/features/${name}.feature.md`, "---\ntracker: 74\nstatus: Local\n---\nbody\n");
      writeFile(cwd, `docs/prompt/${name}.prompt.md`, "local prompt\n");
      writeFile(cwd, "comments.json", "{}");
      writeFile(cwd, "item.json", JSON.stringify({ id: 74, fields: {} }));
      const args = ["format-get", "harness.config.json", "item.json", "comments.json", "AB-74"];
      const got = spawnSync(process.execPath, [path.join(__dirname, "ado-json.js"), ...args], { cwd, encoding: "utf8" });
      assert.match(got.stdout, /status: Local/, got.stderr);
      assert.match(got.stdout, /local prompt/);
    });
  });

  for (const [label, tracker, blocked] of [["with a tracker", TRACKER, true], ["without one", undefined, false]]) {
    test(`start-task without node, ${label}`, () => {
      withTempDir((cwd) => {
        initGitRepo(cwd, { baseBranch: "trunk", config: false });
        writeFile(cwd, "harness.config.json", JSON.stringify({ agents: { baseBranch: "trunk", tracker } }));
        const bin = pathHidingCommand(cwd, "node");
        const result = runScript("start-task", [KEY], { cwd, env: { PATH: bin } });
        if (blocked) assertBlocked(result, /node is not available/);
        else assertOk(result, { branch: KEY });
      });
    });
  }
});
