"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const {
  FAKE_CLOCK,
  STUB_HEAD,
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
    env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, ...FAKE_CLOCK },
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
const reads = (log) => log.filter((a) => a[0] === "pr" && a[1] === "view");
const squash = (number, head = STUB_HEAD) => ["pr", "merge", number, "--squash", "--match-head-commit", head];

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
      assert.deepEqual(merges(argvLogArgv(logFile)), [squash("42")]);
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
      assert.deepEqual(merges(log), [squash("9")]);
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
      assert.deepEqual(merges(argvLogArgv(logFile)), [squash("8")]);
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
      assert.deepEqual(merges(log), [squash("4")]);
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

const run = (name, conclusion, over) => ({
  __typename: "CheckRun",
  name,
  workflowName: "CI",
  status: conclusion ? "COMPLETED" : "IN_PROGRESS",
  conclusion: conclusion || "",
  startedAt: "2027-01-01T00:00:00Z",
  ...over,
});
const status = (context, state) => ({ __typename: "StatusContext", context, state });
const green = { checks: [run("unit", "SUCCESS")] };
const running = { checks: [run("unit")] };
const times = (n, view) => Array.from({ length: n }, () => view);

describe("merge-pr waits for checks", () => {
  // Calls merge-pr for one PR whose `gh pr view` answers are stubOpts.views.
  function checked(stubOpts, body, { config } = {}) {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertOk(startTask(cwd, "ABC-1"));
      if (config) config(cwd);
      const { env, logFile } = withGh(cwd, { prs: [pr()], ...stubOpts });
      body({
        cwd,
        call: (extra) => runScript("merge-pr", ["ABC-1"], { cwd, env: { ...env, ...extra } }),
        log: () => argvLogArgv(logFile),
        views: (views) => writeGhPrStub(path.join(cwd, ".bin"), { prs: [pr()], views }),
      });
    });
  }
  const limit = (timeLimit, file = "harness.config.json") => (cwd) => {
    const at = path.join(cwd, file);
    const data = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, "utf8")) : {};
    data.agents = { ...data.agents, checks: { timeLimit } };
    fs.writeFileSync(at, JSON.stringify(data));
  };
  const LATER = (seconds) => ({ SEH_TEST_CLOCK_OFFSET: String(seconds * 1000) });
  function assertWaiting(result, names) {
    assert.equal(result.status, 3, result.stdout + result.stderr);
    assert.match(result.stdout, /^WAITING\nstate: waiting\n/);
    assert.match(result.stdout, names);
    assert.doesNotMatch(result.stdout, /^(OK|UNCHANGED|BLOCKED|state: merged)/m);
  }

  test("running checks: nothing merged until all end green, then squash of that commit", () => {
    checked({ views: [...times(3, running), green] }, ({ call, log }) => {
      assertOk(call(), { state: "merged" });
      assert.deepEqual(merges(log()), [squash("7")]);
      assert.ok(reads(log()).length >= 6, "waited past the running readings");
    });
  });

  for (const conclusion of ["FAILURE", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED"]) {
    test(`${conclusion} check: BLOCKED with its name and the PR, also while others run`, () => {
      checked({ views: [{ checks: [run("unit"), run("lint", conclusion)] }] }, ({ call, log }) => {
        assertBlocked(call(), /checks failed on https:\/\/example\.com\/pr\/7: CI \/ lint — .*run merge-pr ABC-1 again/);
        assert.deepEqual(merges(log()), []);
      });
    });
  }

  test("red, errored and pending commit statuses are not green", () => {
    for (const state of ["FAILURE", "ERROR"]) {
      checked({ views: [{ checks: [status("ext/build", state)] }] }, ({ call, log }) => {
        assertBlocked(call(), /ext\/build/);
        assert.deepEqual(merges(log()), []);
      });
    }
    checked({ views: [{ checks: [status("ext/build", "PENDING")] }] }, ({ call, log }) => {
      assertWaiting(call(), /ext\/build/);
      assert.deepEqual(merges(log()), []);
    });
  });

  test("skipped, neutral and successful statuses do not stop the merge", () => {
    const checks = [run("a", "SKIPPED"), run("b", "NEUTRAL"), status("ext", "SUCCESS")];
    checked({ views: [{ checks }] }, ({ call }) => assertOk(call(), { state: "merged" }));
  });

  test("a newer attempt of the same Actions run replaces a red one; another run does not", () => {
    const url = (id, job) => ({ detailsUrl: `https://github.com/o/r/actions/runs/${id}/job/${job}` });
    const old = run("unit", "FAILURE", url(1, 10));
    const newer = (id) => run("unit", "SUCCESS", { ...url(id, 11), startedAt: "2027-01-01T01:00:00Z" });
    checked({ views: [{ checks: [old, newer(1)] }] }, ({ call }) => assertOk(call()));
    checked({ views: [{ checks: [old, newer(2)] }] }, ({ call }) => assertBlocked(call(), /CI \/ unit/));
  });

  test("no check: merged only after 60 seconds, and a check that appears in time is waited for", () => {
    checked({}, ({ call, log }) => {
      assertOk(call(), { state: "merged" });
      assert.equal(reads(log()).length, 7);
    });
    checked({ views: [...times(5, {}), running] }, ({ call, log }) => {
      assertWaiting(call(), /CI \/ unit/);
      assert.deepEqual(merges(log()), []);
    });
  });

  test("a check that appears just after the others finished is waited for", () => {
    const late = { checks: [run("unit", "SUCCESS"), run("deploy")] };
    checked({ views: [...times(6, green), late] }, ({ call, log }) => {
      assertWaiting(call(), /CI \/ deploy/);
      assert.deepEqual(merges(log()), []);
    });
  });

  test("green checks of a commit older than the pushed one do not lead to a merge", () => {
    checked({}, ({ cwd, call, log, views }) => {
      const old = git(cwd, ["rev-parse", "ABC-1"]).stdout.trim();
      git(cwd, ["commit", "-q", "--allow-empty", "-m", "newer"]);
      const pushed = git(cwd, ["rev-parse", "HEAD"]).stdout.trim();
      git(cwd, ["remote", "add", "origin", "https://example.com/o/r.git"]);
      git(cwd, ["update-ref", "refs/remotes/origin/ABC-1", pushed]);
      views([{ ...green, head: old }]);
      assertWaiting(call(), /is not on the PR yet/);
      assert.deepEqual(merges(log()), []);
      views([{ ...green, head: pushed }]);
      assertOk(call());
      assert.deepEqual(merges(log()), [squash("7", pushed)]);
    });
  });

  test("a commit pushed after the checks were read is not merged; its checks are read first", () => {
    const next = "b".repeat(40);
    // Reads 0-6 see the first commit; the failed merge then sees the second.
    const views = [...times(7, green), { ...running, head: next }];
    checked({ mergeFails: 1, views }, ({ call, log }) => {
      assertWaiting(call(), /CI \/ unit/);
      assert.deepEqual(merges(log()), [squash("7")]);
    });
  });

  test("gh pr list is tried three times", () => {
    const lists = (log) => log.filter((a) => a[1] === "list").length;
    checked({ listFails: 2 }, ({ call, log }) => {
      assertOk(call(), { state: "merged" });
      assert.equal(lists(log()), 3);
    });
    checked({ listFails: 3 }, ({ call, log }) => {
      assertBlocked(call(), /gh pr list failed \(HTTP 502/);
      assert.equal(lists(log()), 3);
      assert.deepEqual(merges(log()), []);
    });
  });

  test("a merge that fails for another reason is BLOCKED", () => {
    checked({ mergeFails: true }, ({ call, log }) => {
      assertBlocked(call(), /merge failed.*not mergeable/);
      assert.equal(merges(log()).length, 1);
    });
  });

  for (const [name, view] of [
    ["failing", { fail: true }],
    ["unreadable", { raw: "<html>" }],
    ["without a check list", { raw: '{"headRefOid":"x","state":"OPEN"}' }],
  ]) {
    test(`${name} gh answer: asked again, then BLOCKED, never merged`, () => {
      checked({ views: [view] }, ({ call, log }) => {
        assertBlocked(call(), /cannot read the checks/);
        assert.equal(reads(log()).length, 4);
        assert.deepEqual(merges(log()), []);
      });
    });
  }

  test("an error between readings does not count as green and is recovered from", () => {
    checked({ views: [running, { fail: true }, { fail: true }, green] }, ({ call, log }) => {
      assertOk(call());
      assert.ok(reads(log()).length >= 7);
    });
  });

  test("a call ends within 100 seconds; the limit counts over calls; green merges after it", () => {
    checked(
      { views: [running] },
      ({ call, log, views }) => {
        assertWaiting(call(), /CI \/ unit/);
        assert.ok(reads(log()).length <= 9, "at most 90 seconds of 10 second polls");
        assertWaiting(call(LATER(100)), /CI \/ unit/);
        assertBlocked(call(LATER(195)), /not finished after 200s: CI \/ unit — .*merge the PR yourself/);
        assert.deepEqual(merges(log()), []);
        views([green]);
        assertOk(call(LATER(500)), { state: "merged" });
      },
      { config: limit(200) }
    );
  });

  test("a new commit starts the limit again", () => {
    checked(
      { views: [running] },
      ({ call, views }) => {
        assertWaiting(call(), /unit/);
        views([{ ...running, head: "c".repeat(40) }]);
        assertWaiting(call(LATER(500)), /unit/);
      },
      { config: limit(200) }
    );
  });

  test("a conflict during the wait names update-from-base at once", () => {
    checked({ views: [running, { ...running, mergeable: "CONFLICTING" }] }, ({ call, log }) => {
      assertBlocked(call(), /run update-from-base ABC-1,/);
      assert.equal(reads(log()).length, 2);
      assert.deepEqual(merges(log()), []);
    });
  });

  test("timeLimit 0 merges without reading checks", () => {
    checked(
      {},
      ({ call, log }) => {
        assertOk(call());
        assert.deepEqual(reads(log()), []);
        assert.deepEqual(merges(log()), [["pr", "merge", "7", "--squash"]]);
      },
      { config: limit(0) }
    );
  });

  for (const bad of [-1, "60", true]) {
    test(`timeLimit ${JSON.stringify(bad)} is BLOCKED, nothing merged`, () => {
      checked(
        {},
        ({ call, log }) => {
          assertBlocked(call(), /agents\.checks\.timeLimit must be/);
          assert.deepEqual(merges(log()), []);
        },
        { config: limit(bad) }
      );
    });
  }

  test("timeLimit in a local file is BLOCKED", () => {
    checked(
      {},
      ({ call, log }) => {
        assertBlocked(call(), /agents\.checks cannot be set locally/);
        assert.deepEqual(merges(log()), []);
      },
      { config: limit(0, "harness.config.local.json") }
    );
  });
});
