"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const {
  assertBlocked,
  assertOk,
  assertUnchanged,
  git,
  initGitRepo,
  runScript,
  startWorktree,
  withTempDir,
  writeFile,
} = require("../test/helpers");
const { withWorkspace } = require("../test/workspace");

const has = (dir, rel) => fs.existsSync(path.join(dir, rel));
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const status = (dir) => git(dir, ["status", "--porcelain", "-uall"]).stdout;
const archive = (cwd, ...args) => runScript("archive-design", args, { cwd });

function design(tasks, text = "body") {
  const line = tasks ? `tasks: [${tasks.join(", ")}]\n` : "";
  return `---\nid: x\nstatus: ready\n${line}---\n\n${text}\n`;
}

function repo(cwd) {
  initGitRepo(cwd, { baseBranch: "trunk" });
  commit(cwd, ".gitignore", ".seh\nharness.config.json\n");
}

function noGitProject(cwd) {
  writeFile(cwd, "harness.config.json", JSON.stringify({ agents: { baseBranch: "" } }));
}

function commit(cwd, rel, body) {
  writeFile(cwd, rel, body);
  git(cwd, ["add", rel]);
  git(cwd, ["commit", "-q", "-m", `add ${rel}`]);
}

function commitTask(wt, task, ...paths) {
  assertOk(runScript("commit-task", [task, "--message", "m", "--", ...paths], { cwd: wt }));
}

describe("archive-design", () => {
  test("an uncommitted design moves from the launch checkout into the task's commit", () => {
    withTempDir((cwd) => {
      repo(cwd);
      writeFile(cwd, "docs/designs/cart.design.md", design(["004-cart"], "cart screens"));
      writeFile(cwd, "docs/designs/other.design.md", design(["009-x"]));
      const wt = startWorktree(cwd, "004-cart");
      const { fields } = assertOk(archive(wt, "004-cart", "docs/designs/cart.design.md"), {
        archived: "docs/archive/designs/cart.design.md",
      });
      assert.equal(fields.removed, undefined);
      assert.match(read(wt, fields.archived), /cart screens/);
      assert.equal(has(cwd, "docs/designs/cart.design.md"), false);
      assert.equal(has(cwd, "docs/designs/other.design.md"), true);
      commitTask(wt, "004-cart", fields.archived);
      assert.equal(status(wt), "");
    });
  });

  test("a committed design moves on the task branch and stays on the base until the merge", () => {
    withTempDir((cwd) => {
      repo(cwd);
      const rel = "docs/designs/menu.design.md";
      commit(cwd, rel, design(["005-menu"]));
      const wt = startWorktree(cwd, "005-menu");
      const { fields } = assertOk(archive(wt, "005-menu", rel), { removed: rel });
      assert.equal(has(wt, rel), false);
      assert.equal(has(cwd, rel), true);
      assert.equal(status(cwd), "");
      commitTask(wt, "005-menu", fields.archived, fields.removed);
      assert.equal(status(wt), "");
    });
  });

  for (const [name, prepare] of [
    ["edited after its commit", (cwd, rel) => commit(cwd, rel, design([], "old"))],
    ["staged but never committed", () => {}],
  ]) {
    test(`a design ${name} is archived as it is and the launch checkout ends clean`, () => {
      withTempDir((cwd) => {
        repo(cwd);
        const rel = "docs/designs/menu.design.md";
        prepare(cwd, rel);
        const wt = startWorktree(cwd, "005-menu");
        writeFile(cwd, rel, design(["005-menu"], "latest"));
        git(cwd, ["add", rel]);
        const { fields } = assertOk(archive(wt, "005-menu", rel));
        assert.match(read(wt, fields.archived), /latest/);
        assert.equal(status(cwd), "");
      });
    });
  }

  test("a launch from the user's own linked worktree: its file is archived, not another checkout's", () => {
    withTempDir((cwd) => {
      repo(cwd);
      const rel = "docs/designs/cart.design.md";
      const linked = path.join(fs.realpathSync(cwd), "my side");
      git(cwd, ["worktree", "add", "-q", "-b", "side", linked]);
      writeFile(linked, "harness.config.json", read(cwd, "harness.config.json"));
      writeFile(cwd, rel, design(["009-x"], "someone else's"));
      writeFile(linked, rel, design(["004-cart"], "cart screens"));
      const wt = startWorktree(linked, "004-cart");
      const { fields } = assertOk(archive(wt, "004-cart", rel));
      assert.match(read(wt, fields.archived), /cart screens/);
      assert.equal(has(linked, rel), false);
      assert.match(read(cwd, rel), /someone else's/);
    });
  });

  test("a shared design is kept for an unfinished task and archived by the last one", () => {
    withTempDir((cwd) => {
      repo(cwd);
      const rel = "docs/designs/shop.design.md";
      const spec = "docs/archive/features/001-list.feature.md";
      writeFile(cwd, rel, design(["001-list", "002-pay"]));
      const first = startWorktree(cwd, "001-list");
      const second = startWorktree(cwd, "002-pay");
      assertUnchanged(archive(first, "001-list", rel), { design: "kept", used_by: "002-pay" });
      assert.equal(has(cwd, rel), true);
      assert.equal(has(first, "docs/archive/designs"), false);

      // 001-list finishes: its archived files are on its own branch only.
      writeFile(first, spec, "spec\n");
      commitTask(first, "001-list", spec);
      assertOk(runScript("return-to-base", [], { cwd: first }));
      assertOk(archive(second, "002-pay", rel));
      assert.equal(has(second, "docs/archive/designs/shop.design.md"), true);
      assert.equal(has(cwd, rel), false);
    });
  });

  test("a live worktree without archived files means unfinished, whatever the base holds", () => {
    withTempDir((cwd) => {
      repo(cwd);
      const rel = "docs/designs/shop.design.md";
      const spec = "docs/archive/features/001-list.feature.md";
      commit(cwd, spec, "old round\n");
      writeFile(cwd, rel, design(["001-list", "002-pay"]));
      const reopened = startWorktree(cwd, "001-list");
      fs.unlinkSync(path.join(reopened, spec));
      const second = startWorktree(cwd, "002-pay");
      assertUnchanged(archive(second, "002-pay", rel), { used_by: "001-list" });
      assert.equal(has(cwd, rel), true);
    });
  });

  test("--done counts only for the task it names", () => {
    withTempDir((cwd) => {
      repo(cwd);
      const rel = "docs/designs/shop.design.md";
      writeFile(cwd, rel, design(["QX-1", "QX-2", "QX-3"]));
      const wt = startWorktree(cwd, "QX-1");
      assertUnchanged(archive(wt, "QX-1", rel, "--done", "QX-2"), { used_by: "QX-3" });
      assertOk(archive(wt, "QX-1", rel, "--done", "QX-2", "--done", "QX-3"));
    });
  });

  test("git disabled: the file moves in place, also without a tasks line", () => {
    withTempDir((cwd) => {
      noGitProject(cwd);
      writeFile(cwd, "docs/designs/old.design.md", design(null, "legacy"));
      assertOk(archive(cwd, "003-a", "docs/designs/old.design.md"));
      assert.match(read(cwd, "docs/archive/designs/old.design.md"), /legacy/);
      assert.equal(has(cwd, "docs/designs/old.design.md"), false);
    });
  });

  test("an earlier archived design with the same slug is not overwritten", () => {
    withTempDir((cwd) => {
      noGitProject(cwd);
      writeFile(cwd, "docs/archive/designs/cart.design.md", "first\n");
      writeFile(cwd, "docs/designs/cart.design.md", design(["003-a"], "second"));
      const { fields } = assertOk(archive(cwd, "003-a", "docs/designs/cart.design.md"));
      assert.equal(read(cwd, "docs/archive/designs/cart.design.md"), "first\n");
      assert.match(read(cwd, fields.archived), /second/);
    });
  });

  test("a missing file is UNCHANGED; any other path is BLOCKED and untouched", () => {
    withTempDir((cwd) => {
      noGitProject(cwd);
      writeFile(cwd, "docs/designs/ux-conventions.md", "rules\n");
      writeFile(cwd, "docs/x.design.md", "x\n");
      assertUnchanged(archive(cwd, "003-a", "docs/designs/none.design.md"), { design: "not found" });
      for (const rel of ["docs/designs/ux-conventions.md", "docs/designs/../x.design.md", "docs/x.design.md"]) {
        assertBlocked(archive(cwd, "003-a", rel), /not a design file path/);
      }
      assert.equal(has(cwd, "docs/designs/ux-conventions.md"), true);
      assert.equal(has(cwd, "docs/x.design.md"), true);
    });
  });

  test("workspace: acts in the named project only, with --done before the task", () => {
    withWorkspace(({ root, api, web }) => {
      const rel = "docs/designs/pay.design.md";
      for (const dir of [api, web]) writeFile(dir, rel, design(["007-pay", "008-b"]));
      const wt = assertOk(runScript("start-task", ["web/007-pay"], { cwd: root })).fields.worktree;
      assertOk(archive(root, "--project", "web", "--worktree", wt, "--done", "008-b", "007-pay", rel));
      assert.equal(has(wt, "docs/archive/designs/pay.design.md"), true);
      assert.equal(has(web, rel), false);
      assert.equal(has(api, rel), true);
    });
  });
});
