"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

const {
  argvLogArgv,
  assertBlocked,
  assertOk,
  assertUnchanged,
  git,
  initGitRepo,
  pathHidingCommand,
  runScript,
  startTask,
  withTempDir,
  writeGhPrStub,
  writeHarnessConfig,
} = require("../test/helpers");

function withGh(cwd, stubOpts) {
  const bin = path.join(cwd, ".bin");
  const { logFile } = writeGhPrStub(bin, stubOpts);
  return {
    logFile,
    env: { PATH: `${bin}${path.delimiter}${process.env.PATH}` },
  };
}

function pr(over) {
  return {
    number: 7,
    state: "OPEN",
    url: "https://example.com/pr/7",
    mergeable: "MERGEABLE",
    headRefName: "ABC-1",
    baseRefName: "dev",
    ...over,
  };
}

const merges = (log) => log.filter((a) => a[0] === "pr" && a[1] === "merge");

describe("merge-pr", () => {
  test("git disabled: UNCHANGED, no gh call", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      writeHarnessConfig(cwd, "");
      const { env, logFile } = withGh(cwd, { prs: [pr()] });
      const result = runScript("merge-pr", ["ABC-1"], { cwd, env });
      const parsed = assertUnchanged(result);
      assert.equal(parsed.fields.git, "disabled");
      assert.deepEqual(argvLogArgv(logFile), []);
    });
  });

  test("BLOCKED when gh is not on PATH", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      const result = runScript("merge-pr", ["ABC-1"], {
        cwd,
        env: { PATH: pathHidingCommand(cwd, "gh") },
      });
      assertBlocked(result, /gh is not available/);
    });
  });

  test("open mergeable PR: runs exactly gh pr merge <number> --squash", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      const { env, logFile } = withGh(cwd, { prs: [pr({ number: 42, url: "https://example.com/pr/42" })] });
      const result = runScript("merge-pr", ["ABC-1"], { cwd, env });
      assertOk(result, {
        branch: "ABC-1",
        base: "dev",
        url: "https://example.com/pr/42",
        state: "merged",
      });
      assert.deepEqual(merges(argvLogArgv(logFile)), [["pr", "merge", "42", "--squash"]]);
    });
  });

  test("uses the configured base and ignores a PR into another base", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: "release-x" });
      assertOk(startTask(cwd, "ABC-1"));
      const { env, logFile } = withGh(cwd, {
        prs: [
          pr({ number: 3, baseRefName: "dev", url: "https://example.com/pr/3" }),
          pr({ number: 9, baseRefName: "release-x", url: "https://example.com/pr/9" }),
        ],
      });
      const result = runScript("merge-pr", ["ABC-1"], { cwd, env });
      assertOk(result, { base: "release-x", url: "https://example.com/pr/9" });
      const log = argvLogArgv(logFile);
      const list = log.find((a) => a[1] === "list");
      assert.equal(list[list.indexOf("--base") + 1], "release-x");
      assert.deepEqual(merges(log), [["pr", "merge", "9", "--squash"]]);
    });
  });

  test("PR only into another base: BLOCKED naming open-pr, no merge", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: "release-x" });
      assertOk(startTask(cwd, "ABC-1"));
      const { env, logFile } = withGh(cwd, { prs: [pr({ baseRefName: "dev" })] });
      const result = runScript("merge-pr", ["ABC-1"], { cwd, env });
      assertBlocked(result, /open-pr/);
      assert.deepEqual(merges(argvLogArgv(logFile)), []);
    });
  });

  test("CONFLICTING PR: BLOCKED naming update-from-base, no merge", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      const { env, logFile } = withGh(cwd, { prs: [pr({ mergeable: "CONFLICTING" })] });
      const result = runScript("merge-pr", ["ABC-1"], { cwd, env });
      assertBlocked(result, /update-from-base/);
      assert.deepEqual(merges(argvLogArgv(logFile)), []);
    });
  });

  test("already merged: UNCHANGED state merged, no merge call", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      const { env, logFile } = withGh(cwd, {
        prs: [pr({ state: "MERGED", url: "https://example.com/pr/5" })],
      });
      const result = runScript("merge-pr", ["ABC-1"], { cwd, env });
      assertUnchanged(result, { state: "merged", url: "https://example.com/pr/5" });
      assert.deepEqual(merges(argvLogArgv(logFile)), []);
    });
  });

  test("closed-only PR counts as no PR", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      const { env } = withGh(cwd, { prs: [pr({ state: "CLOSED" })] });
      assertBlocked(runScript("merge-pr", ["ABC-1"], { cwd, env }), /open-pr/);
    });
  });

  test("no PR: BLOCKED naming open-pr", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      const { env, logFile } = withGh(cwd, { prs: [] });
      const result = runScript("merge-pr", ["ABC-1"], { cwd, env });
      assertBlocked(result, /open-pr/);
      assert.deepEqual(merges(argvLogArgv(logFile)), []);
    });
  });

  test("gh pr merge fails: BLOCKED with the gh error, non-zero", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      const { env } = withGh(cwd, { prs: [pr()], mergeFails: true });
      const result = runScript("merge-pr", ["ABC-1"], { cwd, env });
      assertBlocked(result, /merge failed.*not mergeable/);
    });
  });

  test("resolves <task>-N when the worktree is on <task>-2", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      const wt = path.join(cwd, ".git", "seh-worktrees", "ABC-1");
      git(wt, ["checkout", "-b", "ABC-1-2"]);
      const { env, logFile } = withGh(cwd, {
        prs: [
          pr({ number: 1, state: "MERGED", headRefName: "ABC-1" }),
          pr({ number: 8, headRefName: "ABC-1-2", url: "https://example.com/pr/8" }),
        ],
      });
      const result = runScript("merge-pr", ["ABC-1"], { cwd, env });
      assertOk(result, { branch: "ABC-1-2", url: "https://example.com/pr/8" });
      assert.deepEqual(merges(argvLogArgv(logFile)), [["pr", "merge", "8", "--squash"]]);
    });
  });

  test("refuses the base branch as task", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: "release-x" });
      const { env, logFile } = withGh(cwd, { prs: [] });
      assertBlocked(runScript("merge-pr", ["release-x"], { cwd, env }), /base branch/);
      assert.deepEqual(argvLogArgv(logFile), []);
    });
  });

  test("never uses forbidden flags or git writes", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      const before = git(cwd, ["rev-parse", "HEAD"]).stdout;
      const { env, logFile } = withGh(cwd, { prs: [pr()] });
      assertOk(runScript("merge-pr", ["ABC-1"], { cwd, env }));
      const flat = argvLogArgv(logFile).flat();
      for (const bad of ["--auto", "--admin", "--delete-branch", "--rebase", "--merge"]) {
        assert.equal(flat.includes(bad), false, bad);
      }
      assert.equal(git(cwd, ["rev-parse", "HEAD"]).stdout, before);
    });
  });
});

describe("merge-pr --target", () => {
  const T = require("../test/helpers");
  const run = (prs, check) =>
    withTempDir((cwd) => {
      T.initTargetRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      const { env, logFile } = withGh(cwd, { prs });
      check(runScript("merge-pr", ["ABC-1", "--target", T.TARGET], { cwd, env }), argvLogArgv(logFile));
    });

  test("merges the PR into the target", () => {
    const prs = [pr({ number: 3, baseRefName: T.BASE }), pr({ number: 4, baseRefName: T.TARGET })];
    run(prs, (result, log) => {
      assertOk(result, { base: T.TARGET, state: "merged" });
      const list = log.find((a) => a[1] === "list");
      assert.equal(list[list.indexOf("--base") + 1], T.TARGET);
      assert.deepEqual(merges(log), [["pr", "merge", "4", "--squash"]]);
    });
  });

  test("refuses a PR into another base and names --target in the hint", () => {
    run([pr({ baseRefName: T.BASE })], (result, log) => {
      assertBlocked(result, /run open-pr ABC-1 --target collect\/refunds-7 first/);
      assert.deepEqual(merges(log), []);
    });
  });

  test("conflict hint carries --target", () => {
    run([pr({ baseRefName: T.TARGET, mergeable: "CONFLICTING" })], (result) => {
      assertBlocked(result, /run update-from-base ABC-1 --target collect\/refunds-7,/);
    });
  });
});

describe("merge-pr with a failure on the base", () => {
  const { PHASES, accepted, closeOut, setup } = require("../test/task-store");
  const { writeFile } = require("../test/helpers");
  const KEY = "031-refunds";
  const OLD = "suite-old-9x";

  // A done task whose tests are red on the base too, as set-status leaves it.
  function held(cwd) {
    const s = setup(cwd, "file", { command: "if [ -f failing ]; then cat failing; exit 7; fi" });
    writeFile(cwd, "failing", `${OLD}\n`);
    git(cwd, ["add", "failing"]);
    git(cwd, ["commit", "-q", "-m", "red base"]);
    assertOk(startTask(cwd, KEY));
    assertOk(s.run(["in progress"]));
    s.log(PHASES, closeOut());
    assertBlocked(s.gate(), /G1 is red/);
    assertOk(s.run(["implemented", "--pre-existing", OLD]));
    assertOk(s.run(["in review"]));
    s.log(PHASES, closeOut(), accepted);
    assertOk(s.close());
    assertOk(s.run(["done", "--pre-existing", OLD]));
    return s;
  }

  const merge = (cwd, over) => {
    const { env, logFile } = withGh(cwd, {
      prs: [pr({ headRefName: KEY, baseRefName: "trunk-q", ...over })],
    });
    const result = runScript("merge-pr", [KEY], { cwd, env });
    return { result, merged: merges(argvLogArgv(logFile)) };
  };

  test("BLOCKED and no gh pr merge, also from the task worktree", () => {
    withTempDir((cwd) => {
      const s = held(cwd);
      for (const at of [cwd, s.work()]) {
        const { result, merged } = merge(at);
        assertBlocked(result, /031-refunds has test failures that exist on trunk-q — review and merge its PR yourself/);
        assert.deepEqual(merged, []);
      }
    });
  });

  test("an already merged PR stays UNCHANGED", () => {
    withTempDir((cwd) => {
      held(cwd);
      assertUnchanged(merge(cwd, { state: "MERGED" }).result, { state: "merged" });
    });
  });

  test("a receipt without the failure merges; an unreadable one does not", () => {
    withTempDir((cwd) => {
      const s = held(cwd);
      const { gates, ...rest } = s.receipt();
      assert.ok(gates.G1.proof);
      writeFile(cwd, `.seh/local/receipts/${KEY}.json`, JSON.stringify(rest));
      const { result, merged } = merge(cwd);
      assertOk(result, { state: "merged" });
      assert.equal(merged.length, 1);
      writeFile(cwd, `.seh/local/receipts/${KEY}.json`, "{broken");
      const broken = merge(cwd);
      assertBlocked(broken.result, /unreadable/);
    });
  });

  test("a task with an unmet gate is BLOCKED and no gh pr merge", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "file");
      assertOk(startTask(cwd, KEY));
      assertOk(s.run(["in progress"]));
      s.log(PHASES, closeOut());
      assertOk(runScript("gate", ["unmet", KEY, "G1", "--reason", "no device"], { cwd }));
      assertOk(s.run(["implemented"]), { gates: "G1 unmet" });
      const { result, merged } = merge(cwd);
      assertBlocked(result, /031-refunds has an unmet gate: G1 — review and merge its PR yourself/);
      assert.deepEqual(merged, []);
    });
  });

  test("in a workspace the receipt of the root is read", () => {
    const { withWorkspace } = require("../test/workspace");
    withWorkspace(({ root }) => {
      writeFile(root, ".seh/local/receipts/api/ABC-1.json", '{"preExisting":{"names":["x"]}}');
      assertOk(runScript("start-task", ["api/ABC-1"], { cwd: root }));
      const { env, logFile } = withGh(root, { prs: [pr({ baseRefName: "trunk-a" })] });
      const result = runScript("merge-pr", ["api/ABC-1"], { cwd: root, env });
      assertBlocked(result, /has test failures that exist on/);
      assert.deepEqual(merges(argvLogArgv(logFile)), []);
    });
  });
});
