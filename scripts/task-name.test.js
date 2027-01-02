"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const {
  addBareOrigin,
  assertBlocked,
  assertOk,
  cloneFrom,
  git,
  initGitRepo,
  runScript,
  withTempDir,
  writeFile,
} = require("../test/helpers");

function configure(cwd, { kind = "jira", base = "trunk" } = {}) {
  writeFile(cwd, "harness.config.json", JSON.stringify({ agents: { baseBranch: base, tracker: { kind, write: {} } } }));
}

function project(cwd, over) {
  initGitRepo(cwd, { baseBranch: "trunk" });
  configure(cwd, over);
}

const spec = (tracker) => `---\nid: ${tracker}\ntracker: ${tracker}\n---\n`;

function commit(cwd, rel, body) {
  writeFile(cwd, rel, body);
  git(cwd, ["add", rel]);
  git(cwd, ["commit", "-m", rel]);
}

let n = 0;
function ask(cwd, key, title, extra = []) {
  const args = [key, ...extra];
  if (title !== undefined) {
    const file = path.join(cwd, ".git", `title-${n++}`);
    const at = fs.existsSync(path.dirname(file)) ? file : path.join(cwd, `title-${n}`);
    fs.writeFileSync(at, `${title}\n`);
    args.push("--title-file", at);
  }
  return runScript("task-name", args, { cwd });
}

const named = (result, basename, existing) => assertOk(result, { basename, existing });

describe("task-name", () => {
  test("a new key gets a slug from the title; without a title no basename", () => {
    withTempDir((cwd) => {
      project(cwd);
      named(ask(cwd, "QX-1234", "Dodaj eksport raportów do CSV"), "QX-1234-dodaj-eksport-raportow-do-csv", "no");
      named(ask(cwd, "QX-7", "Łódź: źródło"), "QX-7-lodz-zrodlo", "no");
      const none = ask(cwd, "QX-1234");
      assertOk(none, { existing: "no" });
      assert.doesNotMatch(none.stdout, /basename:/);
    });
  });

  test("the slug is at most 40 characters of whole words and never ends in digits", () => {
    withTempDir((cwd) => {
      project(cwd);
      named(
        ask(cwd, "QX-1", "alpha bravo charlie delta echo foxtrot golf hotel"),
        "QX-1-alpha-bravo-charlie-delta-echo-foxtrot",
        "no"
      );
      named(ask(cwd, "QX-1", "Migrate to version 2"), "QX-1-migrate-to-version", "no");
      named(ask(cwd, "QX-1", "a".repeat(60)), `QX-1-${"a".repeat(40)}`, "no");
      named(ask(cwd, "QX-1", "2026 !!"), "QX-1", "no");
    });
  });

  test("the title is data: shell syntax runs nothing", () => {
    withTempDir((cwd) => {
      project(cwd);
      named(ask(cwd, "QX-1", '"; touch pwned; $(touch pwned2)'), "QX-1-touch-pwned-touch-pwned2", "no");
      assert.equal(fs.existsSync(path.join(cwd, "pwned")), false);
      assert.equal(fs.existsSync(path.join(cwd, "pwned2")), false);
    });
  });

  test("an ADO id and AB-<id> get the same AB- name, which next-task does not count", () => {
    withTempDir((cwd) => {
      project(cwd, { kind: "ado" });
      named(ask(cwd, "1234", "Fix login"), "AB-1234-fix-login", "no");
      named(ask(cwd, "AB-1234", "Fix login"), "AB-1234-fix-login", "no");
      writeFile(cwd, "docs/features/AB-1234-fix-login.feature.md", spec("1234"));
      git(cwd, ["branch", "AB-1234-fix-login"]);
      assertOk(runScript("next-task", [], { cwd }), { number: "001" });
    });
  });

  test("a local spec names the task, whatever the title says now", () => {
    withTempDir((cwd) => {
      project(cwd);
      writeFile(cwd, "docs/features/QX-5-old-title.feature.md", spec("QX-5"));
      named(ask(cwd, "QX-5", "New title"), "QX-5-old-title", "yes");
      named(ask(cwd, "QX-5-old-title"), "QX-5-old-title", "yes");
    });
  });

  test("an old task named by the key keeps its name; two names are BLOCKED", () => {
    withTempDir((cwd) => {
      project(cwd);
      writeFile(cwd, "docs/features/QX-5.feature.md", spec("QX-5"));
      named(ask(cwd, "QX-5", "Title"), "QX-5", "yes");
      writeFile(cwd, "docs/features/QX-6-a.feature.md", spec("QX-6"));
      writeFile(cwd, "docs/features/QX-6-b.feature.md", spec("QX-6"));
      assertBlocked(ask(cwd, "QX-6"), /QX-6-a, QX-6-b/);
    });
  });

  test("a spec that is only in a task worktree is found", () => {
    withTempDir((cwd) => {
      project(cwd);
      const wt = path.join(cwd, ".git", "seh-worktrees", "QX-5-name");
      git(cwd, ["worktree", "add", "-b", "QX-5-name", wt]);
      writeFile(wt, "docs/features/QX-5-name.feature.md", spec("QX-5"));
      named(ask(cwd, "QX-5", "Other"), "QX-5-name", "yes");
    });
  });

  test("specs on the fetched base and target branches are found without a pull", () => {
    withTempDir((cwd) => {
      project(cwd);
      addBareOrigin(cwd);
      git(cwd, ["push", "origin", "trunk", "trunk:release/q1"]);
      const other = `${cwd}-other`;
      cloneFrom(`${cwd}-bare.git`, other);
      try {
        git(other, ["checkout", "trunk"]);
        commit(other, "docs/archive/features/QX-8-merged.feature.md", spec("QX-8"));
        git(other, ["push", "origin", "trunk"]);
        git(other, ["checkout", "-b", "release/q1", "origin/release/q1"]);
        commit(other, "docs/features/QX-9-on-target.feature.md", spec("QX-9"));
        git(other, ["push", "origin", "release/q1"]);
      } finally {
        fs.rmSync(other, { recursive: true, force: true });
      }
      named(ask(cwd, "QX-8", "Renamed"), "QX-8-merged", "yes");
      named(ask(cwd, "QX-9", "Renamed", ["--target", "release/q1"]), "QX-9-on-target", "yes");
    });
  });

  test("a task branch names the task only when it holds its spec", () => {
    withTempDir((cwd) => {
      project(cwd, { kind: "jira" });
      git(cwd, ["branch", "QX-1234-fix-typo"]);
      git(cwd, ["branch", "QX-12345"]);
      named(ask(cwd, "QX-1234", "Real title"), "QX-1234-real-title", "no");
      git(cwd, ["checkout", "-b", "QX-1234-kept-2"]);
      commit(cwd, "docs/features/QX-1234-kept.feature.md", spec("QX-1234"));
      git(cwd, ["checkout", "trunk"]);
      named(ask(cwd, "QX-1234", "Real title"), "QX-1234-kept", "yes");
    });
  });

  test("an old key branch is kept; a files branch is not an ADO item", () => {
    withTempDir((cwd) => {
      project(cwd, { kind: "ado" });
      git(cwd, ["branch", "101-foo"]);
      named(ask(cwd, "101", "Item"), "AB-101-item", "no");
      git(cwd, ["branch", "101-2"]);
      named(ask(cwd, "101", "Item"), "101", "yes");
    });
  });

  test("git disabled: the specs still name the task, branches are not read", () => {
    withTempDir((cwd) => {
      project(cwd, { base: "" });
      git(cwd, ["branch", "QX-3"]);
      named(ask(cwd, "QX-3", "Title"), "QX-3-title", "no");
      writeFile(cwd, "docs/features/QX-3-kept.feature.md", spec("QX-3"));
      named(ask(cwd, "QX-3", "Title"), "QX-3-kept", "yes");
    });
  });
});

describe("lookup by key in the other scripts", () => {
  const slugTask = "QX-5-do-it";

  function inWorktree(cwd, tracker) {
    writeFile(
      cwd,
      "harness.config.json",
      JSON.stringify({
        agents: {
          baseBranch: "trunk",
          statuses: { todo: "New", "in progress": "Doing", implemented: "Built", "in review": "Checking", done: "Over" },
          tracker,
        },
      })
    );
    git(cwd, ["add", "harness.config.json"]);
    git(cwd, ["commit", "-m", "config"]);
    const wt = path.join(cwd, ".git", "seh-worktrees", slugTask);
    git(cwd, ["worktree", "add", "-b", slugTask, wt]);
    writeFile(wt, `docs/features/${slugTask}.feature.md`, "---\nid: QX-5\nstatus: New\ntracker: QX-5\n---\n");
    writeFile(wt, `docs/prompt/${slugTask}.prompt.md`, "prompt\n");
    return wt;
  }

  test("set-status by key writes the spec in the task worktree", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: "trunk" });
      const wt = inWorktree(cwd);
      assertOk(runScript("set-status", ["QX-5", "in progress"], { cwd }));
      assert.match(fs.readFileSync(path.join(wt, "docs", "features", `${slugTask}.feature.md`), "utf8"), /status: Doing/);
    });
  });

  test("start-task by key makes no second branch", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: "trunk" });
      inWorktree(cwd, { kind: "jira", write: {} });
      assertBlocked(runScript("start-task", ["QX-5"], { cwd }), new RegExp(slugTask));
      assert.equal(git(cwd, ["for-each-ref", "refs/heads/QX-5"]).stdout, "");
    });
  });

  test("a slug name without its spec is not an unbound task", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: "trunk" });
      configure(cwd);
      assertBlocked(runScript("set-status", ["QX-5-gone", "in progress"], { cwd }), /has no spec here/);
    });
  });

  for (const [script, kind, key, name] of [
    ["jira", "jira", "QX-5", "QX-5-do-it"],
    ["ado", "ado", "1234", "AB-1234-do-it"],
  ]) {
    test(`${script}: the local parts of a slug task are read by its key`, () => {
      const json = path.join(__dirname, `${script}-json.js`);
      const { spawnSync } = require("child_process");
      withTempDir((cwd) => {
        writeFile(cwd, "harness.config.json", JSON.stringify({ agents: { tracker: { kind, write: {} } } }));
        writeFile(cwd, `docs/features/${name}.feature.md`, `---\ntracker: ${key}\nstatus: Local\n---\nbody\n`);
        writeFile(cwd, `docs/prompt/${name}.prompt.md`, "local prompt\n");
        writeFile(cwd, "comments.json", "{}");
        writeFile(cwd, "item.json", JSON.stringify({ key, id: Number(key), fields: {} }));
        const cfg = path.join(cwd, "harness.config.json");
        const run = (...args) => spawnSync(process.execPath, [json, ...args], { cwd, encoding: "utf8" });
        const got = run("format-get", cfg, path.join(cwd, "item.json"), path.join(cwd, "comments.json"), key);
        assert.match(got.stdout, /status: Local/, got.stderr);
        assert.match(got.stdout, /local prompt/);
        assert.equal(run("resolve-key", cfg, name).stdout.trim(), key);
        const unknown = kind === "ado" ? "AB-9-gone" : "QX-9-gone";
        assert.notEqual(run("resolve-key", cfg, unknown).status, 0);
      });
    });
  }

  test("git disabled still reads the task worktrees", () => {
    withTempDir((cwd) => {
      project(cwd, { base: "" });
      const wt = path.join(cwd, ".git", "seh-worktrees", slugTask);
      git(cwd, ["worktree", "add", "-b", slugTask, wt]);
      writeFile(wt, `docs/features/${slugTask}.feature.md`, spec("QX-5"));
      named(ask(cwd, "QX-5", "Other"), slugTask, "yes");
    });
  });

  test("set-status by key finds a task whose spec is only on its branch", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: "trunk" });
      configure(cwd);
      git(cwd, ["checkout", "-b", slugTask]);
      commit(cwd, `docs/features/${slugTask}.feature.md`, spec("QX-5"));
      git(cwd, ["checkout", "trunk"]);
      assert.match(runScript("set-status", ["QX-5", "in progress"], { cwd }).stdout, new RegExp(slugTask));
    });
  });
});
