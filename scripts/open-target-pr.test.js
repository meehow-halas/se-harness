"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");

const {
  BASE,
  TARGET,
  argvLogArgv,
  assertBlocked,
  assertOk,
  assertUnchanged,
  envWithGh,
  initGitRepo,
  runScript,
  withTempDir,
  writeFile,
  writeHarnessConfig,
} = require("../test/helpers");

const val = (args, flag) => args[args.indexOf(flag) + 1];
const creates = (log) => log.filter((a) => a[0] === "pr" && a[1] === "create");

function run(args, { stub, config } = {}, check) {
  withTempDir((cwd) => {
    initGitRepo(cwd, { baseBranch: BASE });
    if (config !== undefined) writeFile(cwd, "harness.config.json", JSON.stringify(config));
    const { env, logFile } = envWithGh(cwd, stub);
    check(runScript("open-target-pr", args, { cwd, env }), argvLogArgv(logFile));
  });
}

describe("open-target-pr", () => {
  test("creates target -> base with a default title, never merges", () => {
    run([TARGET], {}, (result, log) => {
      assertOk(result, { branch: TARGET, base: BASE, url: "https://example.com/pr/1" });
      const [create] = creates(log);
      assert.equal(val(create, "--base"), BASE);
      assert.equal(val(create, "--head"), TARGET);
      assert.ok(val(create, "--title").includes(TARGET));
      assert.ok(create.includes("--body"));
      assert.equal(create.includes("--fill"), false);
      assert.equal(log.some((a) => a[1] === "merge"), false);
    });
  });

  test("passes --title and --body through", () => {
    run([TARGET, "--title", "Refunds", "--body", "two\nlines"], {}, (result, log) => {
      assertOk(result);
      const [create] = creates(log);
      assert.equal(val(create, "--title"), "Refunds");
      assert.equal(val(create, "--body"), "two\nlines");
    });
  });

  test("UNCHANGED with the url of an open PR target -> base", () => {
    run([TARGET], { stub: { existingUrl: "https://example.com/pr/9" } }, (result, log) => {
      assertUnchanged(result, { url: "https://example.com/pr/9" });
      const list = log.find((a) => a[1] === "list");
      assert.equal(val(list, "--base"), BASE);
      assert.equal(val(list, "--head"), TARGET);
      assert.equal(val(list, "--state"), "open");
      assert.equal(creates(log).length, 0);
    });
  });

  test("pr off: UNCHANGED, no gh call", () => {
    const config = { agents: { baseBranch: BASE, git: { worktree: true, commit: true, push: true, pr: false } } };
    run([TARGET], { config }, (result, log) => {
      assertUnchanged(result, { git: "pr disabled" });
      assert.deepEqual(log, []);
    });
  });

  test("refuses the base, an invalid name, and reports a gh failure", () => {
    run([BASE], {}, (result, log) => {
      assertBlocked(result, /equals agents\.baseBranch/);
      assert.deepEqual(log, []);
    });
    run(["a..b"], {}, (result) => assertBlocked(result, /is not a valid branch name/));
    run([TARGET], { stub: { createFails: true } }, (result) => assertBlocked(result, /gh create failed/));
  });

  test("git disabled: UNCHANGED, no gh call", () => {
    withTempDir((cwd) => {
      writeHarnessConfig(cwd, "");
      const { env, logFile } = envWithGh(cwd);
      assertUnchanged(runScript("open-target-pr", [TARGET], { cwd, env }), { git: "disabled" });
      assert.deepEqual(argvLogArgv(logFile), []);
    });
  });
});
