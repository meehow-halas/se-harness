"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");

const {
  BASE,
  TARGET,
  addBareOrigin,
  advanceOrigin,
  argvLogArgv,
  assertBlocked,
  assertOk,
  assertUnchanged,
  commitOn,
  currentBranch,
  git,
  initGitRepo,
  revParse,
  runScript,
  withTempDir,
  writeFile,
  writeGitLogger,
  writeHarnessConfig,
} = require("../test/helpers");

const heads = (dir) => git(dir, ["for-each-ref", "--format=%(refname) %(objectname)", "refs/heads"]).stdout;
const hasHead = (dir, branch) => heads(dir).includes(`refs/heads/${branch} `);
const run = (cwd, args, env) => runScript("start-target", args, { cwd, env });

function setup(cwd) {
  initGitRepo(cwd, { baseBranch: BASE });
  return addBareOrigin(cwd);
}

function pushOff(cwd) {
  writeFile(
    cwd,
    "harness.config.json",
    JSON.stringify({ agents: { baseBranch: BASE, git: { worktree: true, commit: true, push: false, pr: false } } })
  );
}

describe("start-target", () => {
  test("creates from the origin base, pushes with upstream, leaves the caller", () => {
    withTempDir((cwd) => {
      const bare = setup(cwd);
      const originBase = advanceOrigin(cwd, BASE, "remote-only.txt");
      git(cwd, ["checkout", "-q", "-b", "elsewhere"]);
      commitOn(cwd, "elsewhere", "noise.txt");
      assertOk(run(cwd, [TARGET]), { branch: TARGET, created: "yes" });
      assert.equal(revParse(bare, `refs/heads/${TARGET}`), originBase);
      assert.equal(revParse(cwd, TARGET), originBase);
      assert.equal(revParse(cwd, `${TARGET}@{upstream}`), originBase);
      assert.equal(currentBranch(cwd), "elsewhere");

      const bin = `${cwd}/.bin`;
      const { logFile } = writeGitLogger(bin);
      const again = run(cwd, [TARGET], { PATH: `${bin}:${process.env.PATH}` });
      assertUnchanged(again, { branch: TARGET, created: "no" });
      assert.equal(argvLogArgv(logFile).some((a) => a[0] === "push"), false);
    });
  });

  test("tracks a branch only origin has", () => {
    withTempDir((cwd) => {
      const bare = setup(cwd);
      git(cwd, ["branch", TARGET]);
      const sha = commitOn(cwd, TARGET, "theirs.txt");
      git(cwd, ["push", "-q", "origin", TARGET]);
      git(cwd, ["branch", "-D", TARGET]);
      git(cwd, ["update-ref", "-d", `refs/remotes/origin/${TARGET}`]);
      assertOk(run(cwd, [TARGET]), { branch: TARGET, created: "no" });
      assert.equal(revParse(cwd, TARGET), sha);
      assert.equal(revParse(cwd, `${TARGET}@{upstream}`), sha);
      assert.equal(revParse(bare, TARGET), sha);
    });
  });

  test("pushes an existing local branch origin lacks, without recreating it", () => {
    withTempDir((cwd) => {
      const bare = setup(cwd);
      git(cwd, ["branch", TARGET]);
      const sha = commitOn(cwd, TARGET, "mine.txt");
      assertOk(run(cwd, [TARGET]), { branch: TARGET, created: "no" });
      assert.equal(revParse(bare, TARGET), sha);
      assert.equal(revParse(cwd, TARGET), sha);
    });
  });

  test("push off: local only, says so, also on the second call", () => {
    withTempDir((cwd) => {
      const bare = setup(cwd);
      pushOff(cwd);
      const first = assertOk(run(cwd, [TARGET]), { created: "yes", git: "push disabled" });
      assert.equal(first.fields.branch, TARGET);
      assertUnchanged(run(cwd, [TARGET]), { created: "no", git: "push disabled" });
      assert.equal(hasHead(cwd, TARGET), true);
      assert.equal(hasHead(bare, TARGET), false);
    });
  });

  test("refuses the base and invalid names, creating nothing", () => {
    withTempDir((cwd) => {
      const bare = setup(cwd);
      git(cwd, ["checkout", "-q", "-b", "prev"]);
      git(cwd, ["checkout", "-q", BASE]);
      const before = heads(cwd) + heads(bare);
      assertBlocked(run(cwd, [BASE]), /equals agents\.baseBranch/);
      for (const bad of ["a..b", "has space", "end.lock", "HEAD", "@{-1}", "x/"]) {
        assertBlocked(run(cwd, [bad]), /is not a valid branch name/);
        assertBlocked(run(cwd, [bad, "--check"]), /is not a valid branch name/);
      }
      assertBlocked(run(cwd, []), /missing target branch name/);
      assert.equal(heads(cwd) + heads(bare), before);
    });
  });

  test("--check: no, then yes for a local-only and a remote-only branch; writes no ref", () => {
    withTempDir((cwd) => {
      const bare = setup(cwd);
      const snapshot = () => git(cwd, ["for-each-ref"]).stdout + heads(bare);
      const check = (name, exists) => {
        const before = snapshot();
        assertOk(run(cwd, [name, "--check"]), { branch: name, exists });
        assert.equal(snapshot(), before);
      };
      check(TARGET, "no");
      git(cwd, ["branch", "only/local"]);
      check("only/local", "yes");
      git(bare, ["branch", "only/remote", BASE]);
      check("only/remote", "yes");
      // A lookalike that merely ends with the name is another branch.
      git(bare, ["branch", `x/${TARGET}`, BASE]);
      check(TARGET, "no");
    });
  });

  test("--check prints origin's tip, else the local one", () => {
    withTempDir((cwd) => {
      setup(cwd);
      const commit = () => assertOk(run(cwd, [TARGET, "--check"])).fields.commit;
      assert.equal(commit(), undefined);
      git(cwd, ["branch", TARGET]);
      const local = commitOn(cwd, TARGET, "local.txt");
      assert.equal(commit(), local);
      git(cwd, ["push", "-q", "origin", TARGET]);
      // origin moves on; neither the local branch nor the tracking ref follows.
      const remote = advanceOrigin(cwd, TARGET, "merged-pr.txt");
      assert.notEqual(remote, local);
      assert.equal(commit(), remote);
    });
  });

  test("BLOCKED when origin cannot be reached", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: BASE });
      git(cwd, ["remote", "add", "origin", `${cwd}/missing.git`]);
      assertBlocked(run(cwd, [TARGET]), /could not read origin/);
      assert.equal(hasHead(cwd, TARGET), false);
    });
  });

  test("git disabled: UNCHANGED, no branch", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: BASE });
      writeHarnessConfig(cwd, "");
      assertUnchanged(run(cwd, [TARGET]), { git: "disabled" });
      assert.equal(hasHead(cwd, TARGET), false);
    });
  });
});
