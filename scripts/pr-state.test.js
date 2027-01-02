"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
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
  withTempDir,
  writeFile,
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
    number: 1,
    state: "OPEN",
    url: "https://example.com/pr/1",
    headRefName: "ABC-1",
    baseRefName: "dev",
    mergedAt: null,
    mergeCommit: null,
    ...over,
  };
}

function run(prs, { base = "dev", task = "ABC-1" } = {}) {
  return withTempDir((cwd) => {
    initGitRepo(cwd, { baseBranch: base });
    const { env, logFile } = withGh(cwd, { prs });
    const result = runScript("pr-state", [task], { cwd, env });
    return { result, log: argvLogArgv(logFile) };
  });
}

describe("pr-state", () => {
  test("open PR", () => {
    const { result } = run([pr({ url: "https://example.com/pr/4" })]);
    assertOk(result, { task: "ABC-1", state: "open", url: "https://example.com/pr/4" });
  });

  test("merged PR reports merged_at and merge_commit from gh", () => {
    const { result } = run([
      pr({
        state: "MERGED",
        url: "https://example.com/pr/5",
        mergedAt: "2026-11-17T10:11:12Z",
        mergeCommit: { oid: "abc123def456" },
      }),
    ]);
    assertOk(result, {
      state: "merged",
      url: "https://example.com/pr/5",
      merged_at: "2026-11-17T10:11:12Z",
      merge_commit: "abc123def456",
    });
  });

  test("no PR: state none, no url", () => {
    const { result } = run([]);
    const parsed = assertOk(result, { task: "ABC-1", state: "none" });
    assert.equal(parsed.fields.url, undefined);
  });

  test("closed-only is none", () => {
    const { result } = run([pr({ state: "CLOSED" })]);
    assertOk(result, { state: "none" });
  });

  test("open beats merged", () => {
    const { result } = run([
      pr({ number: 1, state: "MERGED", url: "https://example.com/pr/1", mergedAt: "2026-01-01T00:00:00Z" }),
      pr({ number: 2, headRefName: "ABC-1-2", url: "https://example.com/pr/2" }),
    ]);
    const parsed = assertOk(result, { state: "open", url: "https://example.com/pr/2" });
    assert.equal(parsed.fields.merged_at, undefined);
  });

  test("<task>-2 head counts", () => {
    const { result } = run([
      pr({ state: "MERGED", headRefName: "ABC-1-2", mergeCommit: { oid: "ff" }, mergedAt: "2026-02-02T00:00:00Z" }),
    ]);
    assertOk(result, { state: "merged", merge_commit: "ff" });
  });

  test("a PR into another base is found and its base printed; no --base in the lookup", () => {
    const { result, log } = run([pr({ baseRefName: "collect/refunds-7" })], { base: "release-x" });
    assertOk(result, { state: "open", base: "collect/refunds-7" });
    assert.equal(log.some((a) => a.includes("--base")), false);
  });

  test("open beats merged across bases", () => {
    const { result } = run(
      [
        pr({ number: 9, state: "MERGED", baseRefName: "release-x" }),
        pr({ number: 2, baseRefName: "collect/refunds-7", url: "https://example.com/pr/2" }),
      ],
      { base: "release-x" }
    );
    assertOk(result, { state: "open", base: "collect/refunds-7", url: "https://example.com/pr/2" });
  });

  test("lookalike heads are ignored", () => {
    for (const head of ["ABC-1x", "ABC-1-abc", "ABC-1-1", "ABC-1-", "XABC-1", "ABC-1-2-3"]) {
      const { result } = run([pr({ headRefName: head })]);
      assertOk(result, { state: "none" });
    }
  });

  test("task name with regex characters is matched literally", () => {
    const { result } = run([pr({ headRefName: "ABCx1" })], { task: "ABC.1" });
    assertOk(result, { state: "none" });
  });

  test("read-only: only gh pr list is called", () => {
    const { log } = run([pr()]);
    assert.ok(log.length > 0);
    for (const args of log) {
      assert.deepEqual(args.slice(0, 2), ["pr", "list"]);
    }
  });

  test("git disabled: UNCHANGED git: disabled, no gh call", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      writeHarnessConfig(cwd, "");
      const { env, logFile } = withGh(cwd, { prs: [pr()] });
      const parsed = assertUnchanged(runScript("pr-state", ["ABC-1"], { cwd, env }));
      assert.equal(parsed.fields.git, "disabled");
      assert.deepEqual(argvLogArgv(logFile), []);
    });
  });

  // A repo whose branch(es) hold commits that are not on dev.
  function withBranches(branches, run) {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: "dev" });
      for (const [name, commits] of branches) {
        git(cwd, ["checkout", "-q", "-b", name, "dev"]);
        for (let i = 0; i < commits; i += 1) {
          git(cwd, ["commit", "-q", "--allow-empty", "-m", `${name} ${i}`]);
        }
      }
      git(cwd, ["checkout", "-q", "dev"]);
      run(cwd);
    });
  }

  function localBranch(branches, prs = []) {
    let found;
    withBranches(branches, (cwd) => {
      const { env } = withGh(cwd, { prs });
      found = assertOk(runScript("pr-state", ["ABC-1"], { cwd, env })).fields.local_branch;
    });
    return found;
  }

  test("local_branch names the task branch with work not on base", () => {
    assert.equal(localBranch([["ABC-1", 1]]), "ABC-1");
    assert.equal(localBranch([["ABC-1", 1], ["ABC-1-2", 1], ["ABC-1-10", 1]]), "ABC-1-10");
  });

  test("no local_branch for an empty, foreign, or PR-backed branch", () => {
    assert.equal(localBranch([["ABC-1", 0]]), undefined);
    assert.equal(localBranch([["ABC-10", 1], ["ABC-1-x", 1]]), undefined);
    assert.equal(localBranch([["ABC-1", 1]], [pr()]), undefined);
  });

  for (const prOn of [false, true]) {
    test(`pr ${prOn ? "on" : "off"}: gh missing or failing`, () => {
      withBranches([["ABC-1", 1]], (cwd) => {
        writeFile(
          cwd,
          "harness.config.json",
          JSON.stringify({
            agents: { baseBranch: "dev", git: { worktree: true, commit: true, push: true, pr: prOn } },
          })
        );
        const missing = { PATH: pathHidingCommand(cwd, "gh") };
        const bin = path.join(cwd, ".bin");
        writeFile(cwd, ".bin/gh", "#!/bin/sh\necho boom >&2\nexit 1\n");
        fs.chmodSync(path.join(bin, "gh"), 0o755);
        const failing = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
        for (const env of [missing, failing]) {
          const result = runScript("pr-state", ["ABC-1"], { cwd, env });
          if (prOn) {
            assertBlocked(result, /gh (is not available|pr list failed \(boom\))/);
          } else {
            assertOk(result, { state: "none", local_branch: "ABC-1" });
          }
        }
      });
    });
  }

  test("BLOCKED when gh is not on PATH", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      const result = runScript("pr-state", ["ABC-1"], {
        cwd,
        env: { PATH: pathHidingCommand(cwd, "gh") },
      });
      assertBlocked(result, /gh is not available/);
    });
  });
});

describe("pr-state --target", () => {
  const T = require("../test/helpers");
  const merged = (base, oid) => pr({ state: "MERGED", baseRefName: base, mergeCommit: { oid } });

  // setup(cwd) returns the PR list; args follow the task name.
  function state(setup, args = ["--target", T.TARGET]) {
    let fields;
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: T.BASE });
      const prs = setup(cwd);
      const { env } = withGh(cwd, { prs });
      fields = assertOk(runScript("pr-state", ["ABC-1", ...args], { cwd, env })).fields;
    });
    return fields;
  }

  // A commit merged into the base before (yes) or after (no) the target was cut.
  const intoBase = (when) => (cwd) => {
    if (when === "after") git(cwd, ["branch", T.TARGET]);
    const sha = T.commitOn(cwd, T.BASE, "merged.txt");
    if (when === "before") git(cwd, ["branch", T.TARGET]);
    return [merged(T.BASE, sha)];
  };

  test("in_target says whether the target holds a merge into the base", () => {
    assert.equal(state(intoBase("before")).in_target, "yes");
    assert.equal(state(intoBase("after")).in_target, "no");
  });

  test("a target not made yet holds what the base holds", () => {
    assert.equal(state(intoBase("never")).in_target, "yes");
  });

  test("reads origin's target when the local one is behind", () => {
    const fields = state((cwd) => {
      git(cwd, ["branch", T.TARGET]);
      T.addBareOrigin(cwd);
      git(cwd, ["fetch", "-q", "origin"]);
      const sha = T.advanceOrigin(cwd, T.TARGET, "picked.txt");
      return [merged(T.BASE, sha)];
    });
    assert.equal(fields.in_target, "yes");
  });

  test("no in_target without --target, for a PR into the target, or an open PR", () => {
    assert.equal(state(intoBase("before"), []).in_target, undefined);
    assert.equal(state(() => [merged(T.TARGET, "ff")]).in_target, undefined);
    assert.equal(state(() => [pr({ baseRefName: T.BASE })]).in_target, undefined);
  });

  test("local_branch compares with the target", () => {
    // The task holds exactly the target's own commit: new against the base only.
    const setup = (cwd) => {
      git(cwd, ["branch", T.TARGET]);
      T.commitOn(cwd, T.TARGET, "target.txt");
      git(cwd, ["branch", "ABC-1", T.TARGET]);
      return [];
    };
    assert.equal(state(setup, []).local_branch, "ABC-1");
    assert.equal(state(setup).local_branch, undefined);
  });

  test("local_branch still reported when the target does not exist", () => {
    const fields = state((cwd) => {
      git(cwd, ["branch", "ABC-1"]);
      T.commitOn(cwd, "ABC-1", "work.txt");
      return [];
    });
    assert.equal(fields.local_branch, "ABC-1");
  });

  test("refuses the base as a target", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd, { baseBranch: T.BASE });
      const { env } = withGh(cwd, { prs: [] });
      assertBlocked(runScript("pr-state", ["ABC-1", "--target", T.BASE], { cwd, env }), /equals agents\.baseBranch/);
    });
  });
});

test("--delivered answers several tasks from one PR list", () => {
  const T = require("../test/helpers");
  withTempDir((cwd) => {
    initGitRepo(cwd, { baseBranch: T.BASE });
    git(cwd, ["checkout", "-q", "-b", "ABC-1"]);
    git(cwd, ["commit", "-q", "--allow-empty", "-m", "work"]);
    const head = T.revParse(cwd, "HEAD");
    git(cwd, ["checkout", "-q", T.BASE]);
    const merged = (over) =>
      pr({ state: "MERGED", baseRefName: T.BASE, mergedAt: "2026-02-02T00:00:00Z", mergeCommit: { oid: head }, ...over });
    const { env, logFile } = withGh(cwd, {
      prs: [
        merged({ headRefOid: head }),
        merged({ headRefName: "ABC-2", baseRefName: T.TARGET, mergeCommit: { oid: "0".repeat(40) } }),
        merged({ headRefName: "ABC-3", baseRefName: "collect/early", mergeCommit: { oid: "0".repeat(40) } }),
        merged({ headRefName: T.TARGET, mergedAt: "2026-02-03T00:00:00Z" }),
        merged({ headRefName: "collect/early", mergedAt: "2026-02-01T00:00:00Z" }),
      ],
    });
    const result = runScript("pr-state", ["ABC-1", "ABC-2", "ABC-3", "ABC-4", "--delivered"], { cwd, env });
    assert.equal(result.status, 0, result.stdout);
    const blocks = result.stdout.trim().split(/\n(?=task: )/).slice(1);
    const field = (i, name) => (new RegExp(`^${name}: (.*)$`, "m").exec(blocks[i]) || [])[1];
    assert.equal(blocks.length, 4, result.stdout);
    assert.deepEqual([field(0, "delivered"), field(0, "base_merged")], ["yes", undefined]);
    assert.deepEqual([field(1, "base"), field(1, "base_merged"), field(1, "delivered")], [T.TARGET, "yes", "no"]);
    // Merged into the base before the task reached that branch.
    assert.equal(field(2, "base_merged"), "no");
    assert.equal(field(3, "state"), "none");
    assert.equal(argvLogArgv(logFile).length, 1);
  });
});
