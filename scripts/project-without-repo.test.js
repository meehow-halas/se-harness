"use strict";

// A workspace project without a git repo of its own: git is switched by its
// agents.baseBranch, as in a single project.

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const {
  addBareOrigin,
  assertBlocked,
  assertOk,
  assertUnchanged,
  git,
  runScript,
  writeFile,
} = require("../test/helpers");
const { PLAIN_LAYOUTS, SEH_BASE, initProject, register, withPlainProjects, withWorkspace } = require("../test/workspace");

const TASK = "001-login";
const STATUSES = { todo: "queued", "in progress": "building", implemented: "built", "in review": "checking", done: "shipped" };
const AGENTS = { api: { statuses: STATUSES }, web: { statuses: STATUSES } };
const SPEC = `docs/features/${TASK}.feature.md`;
const PROMPT = `docs/prompt/${TASK}.prompt.md`;
const LOG = `docs/feature-log/${TASK}.log.md`;
const DESIGN = "docs/designs/login.design.md";
const BOTH_REPO = PLAIN_LAYOUTS["a root that is a repo, with artifacts"];

const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const exists = (dir, rel) => fs.existsSync(path.join(dir, rel));
const spec = (status) => `---\nid: x\ntitle: T\nstatus: ${status}\n---\n\nbody\n`;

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

// Every path under <dir>, to show what a script added or removed.
function tree(dir, prefix = "") {
  return fs.readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(prefix, e.name);
    return e.isDirectory() ? [rel, ...tree(dir, rel)] : [rel];
  }).sort();
}

// The refs, HEAD, index, worktrees and seh state of a repo and of its origin.
function gitState(dir, origin) {
  const out = (args, at = dir) => git(at, args).stdout;
  return [
    out(["for-each-ref"]),
    out(["symbolic-ref", "HEAD"]),
    out(["rev-parse", "HEAD"]),
    out(["ls-files", "-s"]),
    out(["worktree", "list"]),
    out(["config", "--local", "--list"]),
    fs.readdirSync(path.join(dir, ".git")).filter((n) => n.startsWith("seh-")).join(),
    origin ? out(["for-each-ref"], origin) : "",
  ].join("\n--\n");
}

describe("a project without a repo: one task from number to archive", () => {
  for (const [layout, shape] of Object.entries(PLAIN_LAYOUTS)) {
    test(layout, () => {
      withPlainProjects(shape, ({ root, api, web, art }) => {
        const run = (name, args, cwd = root) => runScript(name, args, { cwd });
        const at = ["--project", "api"];
        const inside = path.join(api, "src");
        fs.mkdirSync(inside);
        const webBefore = git(web, ["for-each-ref"]).stdout;

        assertOk(run("next-task", at), { number: "001", git: "disabled" });
        writeTask(art.api);
        assertOk(run("next-task", [], inside), { number: "002" });
        assertUnchanged(run("start-task", [...at, TASK]), { git: "disabled", worktree: api });
        assertUnchanged(run("commit-task", [TASK, "--message", "m", "--", "x"], inside), { git: "disabled" });
        assertOk(run("fanout-plan", ["--skill", "doit", "--keys", `api/${TASK}`]), { mode: "sequential" });

        writeFile(api, "src/login.js", "code\n");
        assertOk(run("set-status", [TASK, "in progress"], inside));
        log(art.api, PLAN, CLOSE_OUT);
        assertOk(run("gate", ["run", TASK, "G1", "--command", "test -f src/login.js"], inside));
        assertOk(run("set-status", [TASK, "implemented"], inside), { gates: "G1 met" });
        assertOk(run("set-status", [...at, TASK, "in review"]));
        log(art.api, PLAN, CLOSE_OUT, ACCEPTED);
        const closed = assertOk(run("close-task", [`api/${TASK}`, "--text", "add login"]));
        assert.equal(path.dirname(closed.fields.receipt), path.join(root, ".seh", "local", "receipts", "api"));
        assertOk(run("set-status", [...at, TASK, "done"]));
        assertOk(run("dep-state", [`api/${TASK}`]), { satisfied: "yes" });

        for (const rel of [SPEC, PROMPT, LOG, DESIGN]) {
          assert.equal(exists(art.api, rel), false, rel);
          assert.equal(exists(art.api, rel.replace("docs/", "docs/archive/")), true, rel);
        }
        assert.match(read(art.api, "CHANGELOG.md"), /001-login .*: add login/);
        assert.equal(exists(api, ".seh"), false);
        assert.equal(exists(api, ".git"), false);
        assert.equal(git(web, ["for-each-ref"]).stdout, webBefore);
        if (shape.artifacts) {
          assert.deepEqual(tree(api), ["AGENTS.md", "CHANGELOG.md", "README.md", "src", "src/login.js"]);
          assert.equal(read(api, "CHANGELOG.md"), "# api releases\n");
        }
      }, { agents: AGENTS });
    });
  }
});

describe("a project without a repo under a root that is one", () => {
  test("no project script touches the git of the root", () => {
    withPlainProjects(BOTH_REPO, ({ root, api, art, config }) => {
      writeTask(art.api);
      git(root, ["add", "-A"]);
      git(root, ["commit", "-q", "-m", "task"]);
      const origin = addBareOrigin(root);
      git(root, ["fetch", "-q", "origin"]);
      // The base of the project is a branch the seh repo has.
      config("api", { baseBranch: SEH_BASE, statuses: STATUSES });
      writeFile(api, "x.txt", "x\n");
      const before = gitState(root, origin);
      const ask = ["--user-request", "do it"];

      for (const [name, args] of [
        ["start-task", [TASK]],
        ["commit-task", [TASK, "--message", "m", ...ask, "--", "x.txt"]],
        ["push-task", [TASK, ...ask]],
        ["open-pr", [TASK, ...ask]],
        ["open-target-pr", ["feature/x"]],
        ["start-target", ["feature/x"]],
        ["return-to-base", []],
        ["update-from-base", [TASK]],
        ["merge-pr", [TASK]],
        ["pr-state", [TASK]],
        ["dep-state", [`api/${TASK}`, "--target", "feature/x"]],
      ]) {
        const at = name === "dep-state" ? [] : ["--project", "api"];
        for (const [cwd, argv] of [[root, [...at, ...args]], [api, args]]) {
          if (name === "dep-state" && cwd === api) continue;
          assertBlocked(runScript(name, argv, { cwd }), /this directory is not a git repository/);
        }
      }

      assertOk(runScript("next-task", [], { cwd: api }), { git: "disabled" });
      assertOk(runScript("fanout-plan", ["--skill", "doit", "--keys", `api/${TASK}`], { cwd: root }), { mode: "sequential" });
      assertOk(runScript("fanout-plan", ["--skill", "doit", "--keys", TASK], { cwd: api }), { mode: "sequential" });
      assertOk(runScript("dep-state", [`api/${TASK}`], { cwd: root }), { satisfied: "no" });
      assert.equal(runScript("config", ["get", "agents.baseBranch"], { cwd: api }).stdout.trim(), SEH_BASE);
      assertOk(runScript("set-status", [TASK, "in progress"], { cwd: api }));
      log(art.api, PLAN, CLOSE_OUT, ACCEPTED);
      assertOk(runScript("close-task", [TASK, "--text", "t"], { cwd: api }));

      // The scripts that act on seh files, a tracker and the rules: none needs git.
      const hosts = fs.readFileSync(path.join(__dirname, "..", "references", "hosts.json"), "utf8");
      writeFile(root, ".seh/references/hosts.json", hosts);
      writeFile(api, ".claude/rules/style.md", "# Style\n");
      assertOk(runScript("rules-mirror", [], { cwd: root }));

      writeFile(art.api, DESIGN, `---\ntasks: [${TASK}]\n---\n\ndesign\n`);
      assertOk(runScript("archive-design", [TASK, DESIGN], { cwd: api }));

      const bin = path.join(root, ".bin");
      writeFile(bin, "curl", '#!/bin/sh\necho call >> "$0.log"\nwhile [ $# -gt 0 ]; do [ "$1" = -o ] && out=$2; shift; done\nprintf \'{}\' > "$out"\nprintf 200\n');
      fs.chmodSync(path.join(bin, "curl"), 0o755);
      const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
      for (const [kind, key, tracker, token] of [
        ["jira", "QX-1", { url: "https://j.test", user: "u@x.test", projectKey: "QX" }, "jiraToken"],
        ["ado", "12", { organizationUrl: "https://dev.azure.com/o", project: "P" }, "adoPat"],
      ]) {
        config("api", { baseBranch: SEH_BASE, statuses: STATUSES, tracker: { kind, write: {}, ...tracker } });
        writeFile(art.api, "harness.credentials.local.json", JSON.stringify({ [token]: "t" }));
        fs.rmSync(`${path.join(bin, "curl")}.log`, { force: true });
        assertOk(runScript(kind, ["get", key], { cwd: api, env }));
        assert.equal(exists(bin, "curl.log"), true, kind);
      }
      assert.equal(gitState(root, origin), before);
    }, { agents: AGENTS });
  });

  test("dep-state reads the checkout when the base cannot be fetched", () => {
    withPlainProjects(PLAIN_LAYOUTS["a root that is no repo, without artifacts"], ({ root, art, config }) => {
      config("api", { baseBranch: SEH_BASE, statuses: STATUSES });
      writeTask(art.api);
      assertOk(runScript("dep-state", [`api/${TASK}`], { cwd: root }), { satisfied: "no" });
    }, { agents: AGENTS });
  });

  test("the other projects work in full", () => {
    withPlainProjects(BOTH_REPO, ({ root, web, config }) => {
      config("api", { baseBranch: SEH_BASE });
      const wt = assertOk(runScript("start-task", [`web/${TASK}`], { cwd: root })).fields.worktree;
      assert.equal(wt, path.join(web, ".git", "seh-worktrees", TASK));
    });
  });
});

describe("a project without a repo: selection and registry", () => {
  for (const [layout, shape] of Object.entries(PLAIN_LAYOUTS)) {
    test(`${layout}: a subdirectory of the second project selects the second`, () => {
      withPlainProjects(shape, ({ root, api, web, art }) => {
        const deep = path.join(web, "a", "b");
        fs.mkdirSync(deep, { recursive: true });
        writeFile(art.web, "docs/features/040-w.feature.md", "x\n");
        writeFile(art.api, "docs/features/007-a.feature.md", "x\n");
        assertOk(runScript("next-task", [], { cwd: deep }), { number: "041" });
        assert.equal(runScript("config", ["get", "agents.baseBranch"], { cwd: deep }).stdout.trim(), "");
        assertBlocked(runScript("next-task", ["--project", "api"], { cwd: deep }), /acting project is web/);
        assertBlocked(runScript("next-task", [], { cwd: root }), /no project selected/);

        const r = spawnSync("node", [path.join(__dirname, "workspace.cjs"), "projects", root], { encoding: "utf8" });
        const rows = r.stdout.trimEnd().split("\n").map((l) => l.split("\t"));
        assert.deepEqual(rows.map((c) => [c[0], c[1], c[2]]), [["api", api, ""], ["web", web, ""]]);
      }, { plain: ["api", "web"] });
    });
  }

  test("a repo inside a project without one is its own, unregistered", () => {
    withPlainProjects(BOTH_REPO, ({ api }) => {
      const nested = path.join(api, "vendor", "lib");
      initProject(nested, "solo");
      assertOk(runScript("start-task", [TASK], { cwd: nested }), { base: "solo" });
    });
  });

  test("a subdirectory of another project's repo, and the root itself, stay refused", () => {
    withWorkspace(({ root, web }) => {
      fs.mkdirSync(path.join(web, "sub"));
      for (const [projects, expected] of [
        [{ web: "apps/web", sub: "apps/web/sub" }, /entry sub: apps\/web\/sub is not the top level of a git repo/],
        [{ all: "." }, /entry all: \. is the workspace root/],
      ]) {
        register(root, projects);
        assertBlocked(runScript("config", ["--project", Object.keys(projects)[0]], { cwd: root }), expected);
      }
    });
  });

  test("a directory with a .git that is no repo is refused", () => {
    withPlainProjects(BOTH_REPO, ({ root, api }) => {
      fs.mkdirSync(path.join(api, ".git"));
      assertBlocked(runScript("config", ["--project", "api"], { cwd: root }), /entry api: api is not the top level/);
    });
  });
});

describe("a project without a repo: mirrored rules", () => {
  for (const rootRepo of [true, false]) {
    test(`rules are found without git and node_modules and build output are left out, root ${rootRepo ? "is" : "is not"} a repo`, () => {
      withPlainProjects({ artifacts: true, rootRepo }, ({ root, api }) => {
        const hosts = fs.readFileSync(path.join(__dirname, "..", "references", "hosts.json"), "utf8");
        writeFile(root, ".seh/references/hosts.json", hosts);
        writeFile(api, ".claude/rules/top.md", "# Top\n");
        writeFile(api, "pkg/.claude/rules/deep.md", "# Deep\n");
        writeFile(api, "node_modules/dep/.claude/rules/bad.md", "# Bad\n");
        writeFile(api, "dist/.claude/rules/built.md", "# Built\n");
        writeFile(api, "lib/.gitkeep", "");
        assertOk(runScript("rules-mirror", [], { cwd: root }));
        const mirrors = fs.readdirSync(path.join(root, ".claude/rules")).filter((f) => f.startsWith("mirror-api-")).sort();
        assert.deepEqual(mirrors, ["mirror-api-pkg-deep.md", "mirror-api-top.md"]);
        assert.equal(exists(api, ".seh"), false);
      });
    });
  }
});
