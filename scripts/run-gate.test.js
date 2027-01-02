"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const { assertOk, git, startWorktree, withTempDir, writeFile } = require("../test/helpers");
const { PHASES, STATUSES, accepted, closeOut, fileLog, rejected, setup, specChange, started, uxChange } = require("../test/task-store");

const SCRIPT = path.join(__dirname, "run-gate");
const HOSTS = path.join(__dirname, "..", "references", "hosts.json");
const TASK = "031-refunds";

function seh(dir, prefix = "_") {
  writeFile(dir, ".seh/PREFIX", `${prefix}\n`);
  writeFile(dir, ".seh/references/hosts.json", fs.readFileSync(HOSTS, "utf8"));
}

function gate(dir, args, input) {
  const env = { ...process.env };
  delete env.CLAUDE_PROJECT_DIR;
  const r = spawnSync("sh", [SCRIPT, ...args], {
    cwd: dir,
    env,
    input: input === undefined ? "" : typeof input === "string" ? input : JSON.stringify(input),
    encoding: "utf8",
  });
  return { status: r.status, stdout: r.stdout };
}

function hook(dir, event, input) {
  const r = gate(dir, [event, "--host", "claude-code"], { session_id: "s-1", cwd: dir, ...input });
  assert.equal(r.status, 0);
  return r.stdout ? JSON.parse(r.stdout) : null;
}

function arm(dir, prompt = "/_runit 031-refunds", extra = {}) {
  const out = hook(dir, "prompt", { prompt, ...extra });
  const found = out && /run ([0-9a-f]{10}) /.exec(out.hookSpecificOutput.additionalContext);
  return found && found[1];
}

const end = (dir, extra = {}) => hook(dir, "check", { background_tasks: [], session_crons: [], ...extra });
const runState = (dir, run) => JSON.parse(fs.readFileSync(path.join(dir, ".seh/local/runs", `${run}.json`), "utf8"));
const ok = (dir, ...args) => assert.match(gate(dir, args).stdout, /^(OK|UNCHANGED)\n/);
const refused = (dir, args, message) => {
  const r = gate(dir, args);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^BLOCKED: /);
  assert.match(r.stdout, message);
};
const assertBlocks = (out, message = /is not finished/) => {
  assert.equal(out && out.decision, "block", JSON.stringify(out));
  assert.match(out.reason, message);
};

const inTask = (run, options) => () =>
  withTempDir((cwd) => {
    const s = setup(cwd, "file", options);
    seh(cwd);
    return run(cwd, s);
  });

function walk(s, run, to) {
  const flag = run ? ["--run", run] : [];
  assertOk(s.run(["in progress", ...flag]));
  if (to === "in progress") return;
  s.log(PHASES, closeOut());
  assertOk(s.gate());
  assertOk(s.run(["implemented", ...flag]));
  if (to === "implemented") return;
  assertOk(s.run(["in review", ...flag]));
  if (to === "in review") return;
  s.log(PHASES, closeOut(), started, accepted);
  assertOk(s.close());
  assertOk(s.run(["done", ...flag]));
}

describe("run-gate arming", () => {
  for (const [prefix, prompt, armed] of [
    ["_", "/_runit 063", true],
    ["_", "/_doit 063", true],
    ["_", "  /_checkit 063\nMode: critical", true],
    ["zz-", "/zz-runit 063", true],
    ["zz-", "/_runit 063", false],
    ["_", "/other 063", false],
    ["_", "/_shipit 063", false],
    ["_", "/_runitx 063", false],
    ["_", "please run /_runit 063", false],
    ["_", "add refunds", false],
    ["_", "<task-notification>\n/_runit 063", false],
  ]) {
    test(`prefix ${prefix}: ${JSON.stringify(prompt)} ${armed ? "arms" : "does not arm"}`, () =>
      withTempDir((cwd) => {
        seh(cwd, prefix);
        assert.equal(Boolean(arm(cwd, prompt)), armed);
        assert.equal(Boolean(end(cwd)), armed);
      }));
  }

  test("context names the run id, the expected status, rule files and how to stop", () =>
    withTempDir((cwd) => {
      seh(cwd);
      const text = hook(cwd, "prompt", { prompt: "/_runit 063" }).hookSpecificOutput.additionalContext;
      for (const part of [/done/, /orchestration\.md/, /\.claude\/agents\/reviewer\.md/, /--blocked/, /--question/, /--run /]) {
        assert.match(text, part);
      }
    }));

  test("a child session started by another session (captured prompt) is armed and blocked", () =>
    withTempDir((cwd) => {
      seh(cwd);
      const captured = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "test", "fixtures", "start-session-prompt.json"), "utf8"));
      const out = hook(cwd, "prompt", { ...captured, session_id: "child-9", cwd });
      const run = /run ([0-9a-f]{10}) /.exec(out.hookSpecificOutput.additionalContext)[1];
      const state = runState(cwd, run);
      assert.equal(state.skill, "runit");
      assert.deepEqual(state.args, ["002-mul"]);
      assert.equal(state.mode, "autonomous");
      assertBlocks(end(cwd, { session_id: "child-9" }));
    }));

  test("a wrapped brief whose Task line is no guarded command, or text that only mentions one, is not armed", () =>
    withTempDir((cwd) => {
      seh(cwd);
      const wrap = (task) => `Background (from the session that started this one):\nnotes\n\nTask:\n${task}\nMode: autonomous`;
      assert.equal(arm(cwd, wrap("fix the readme")), null);
      assert.equal(arm(cwd, wrap("/_shipit A-1")), null);
      assert.equal(arm(cwd, "notes\n\nTask:\n/_runit A-1"), null);
    }));

  test("the Claude Code hook ignores the input of Cursor, which runs .claude/settings.json too", () =>
    withTempDir((cwd) => {
      seh(cwd);
      const cursor = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "test", "fixtures", "hosts", "cursor-prompt.json"), "utf8"));
      assert.equal(hook(cwd, "prompt", { ...cursor, prompt: "/_runit 1", cwd }), null);
      assert.equal(fs.existsSync(path.join(cwd, ".seh/local/runs")), false);
    }));

  test("run files older than 14 days are removed when arming", () =>
    withTempDir((cwd) => {
      seh(cwd);
      const first = arm(cwd, "/_runit 1", { session_id: "old" });
      const file = path.join(cwd, ".seh/local/runs", `${first}.json`);
      const past = new Date(Date.now() - 15 * 86400000);
      fs.utimesSync(file, past, past);
      arm(cwd);
      assert.equal(fs.existsSync(file), false);
    }));
});

describe("run-gate end of turn", () => {
  test("the 063 sequence: armed, no seh script, status todo — blocked with the next stage", inTask((cwd) => {
    arm(cwd);
    assertBlocks(end(cwd), /031-refunds: status queued; next stage: implementer \(\.claude\/agents\/implementer\.md\)/);
  }));

  test("no armed run for the session allows the end", inTask((cwd) => {
    arm(cwd);
    assert.equal(end(cwd, { session_id: "s-2" }), null);
  }));

  for (const [skill, reached, released] of [
    ["doit", "in progress", false],
    ["doit", "implemented", true],
    ["runit", "implemented", false],
    ["runit", "in review", false],
    ["runit", "done", true],
    ["checkit", "in review", false],
    ["checkit", "done", true],
  ]) {
    test(`${skill} at ${reached} is ${released ? "released" : "blocked"}`, inTask((cwd, s) => {
      const run = arm(cwd, `/_${skill} ${TASK}`);
      ok(cwd, "tasks", run, TASK);
      walk(s, run, reached);
      const out = end(cwd);
      if (released) {
        assert.equal(out, null);
        assert.equal(runState(cwd, run).state, "closed");
      } else assertBlocks(out);
    }));
  }

  for (const [skill, step, change] of [["runit", "implemented", specChange], ["runit", "in review", uxChange], ["doit", "implemented", specChange]]) {
    test(`${skill} on a task ${step}: an open change points to the implementer`, inTask((cwd, s) => {
      walk(s, null, step);
      const run = arm(cwd, `/_${skill} ${TASK}`);
      ok(cwd, "tasks", run, TASK);
      // Without a change the next stage of finished work is the review.
      assertBlocks(end(cwd), /next stage: reviewer/);
      s.log(PHASES, closeOut(), change);
      assertBlocks(end(cwd), /next stage: implementer \(\.claude\/agents\/implementer\.md\)/);
    }));
  }

  test("checkit is released by a fix round: in progress after a rejected review", inTask((cwd, s) => {
    walk(s, null, "implemented");
    const run = arm(cwd, `/_checkit ${TASK}`);
    ok(cwd, "tasks", run, TASK);
    assertOk(s.run(["in review", "--run", run]));
    s.log(PHASES, closeOut(), started, rejected);
    assertOk(s.run(["in progress", "--run", run]));
    assert.equal(end(cwd), null);
  }));

  test("a receipt of another run, without --run, or of another task does not release", inTask((cwd, s) => {
    walk(s, "0000000000", "implemented");
    const run = arm(cwd, `/_doit ${TASK}`);
    ok(cwd, "tasks", run, TASK);
    assertBlocks(end(cwd), /receipt is not from this run/);
    ok(cwd, "tasks", run, "999-other");
    assertBlocks(end(cwd), /999-other/);
  }));

  test("every task of the run must be complete", inTask((cwd, s) => {
    const run = arm(cwd, `/_doit ${TASK}`);
    ok(cwd, "tasks", run, TASK, "999-other");
    walk(s, run, "implemented");
    assertBlocks(end(cwd), /999-other/);
  }));

  test("a hand-edited status does not release the run", inTask((cwd, s) => {
    const run = arm(cwd);
    ok(cwd, "tasks", run, TASK);
    writeFile(cwd, s.spec, s.specText(STATUSES.done));
    assertBlocks(end(cwd));
  }));

  test("two sessions in one checkout do not affect each other", inTask((cwd, s) => {
    const a = arm(cwd, `/_doit ${TASK}`, { session_id: "a" });
    const b = arm(cwd, `/_doit ${TASK}`, { session_id: "b" });
    ok(cwd, "tasks", a, TASK);
    ok(cwd, "tasks", b, TASK);
    walk(s, a, "implemented");
    assert.equal(end(cwd, { session_id: "a" }), null);
    assertBlocks(end(cwd, { session_id: "b" }));
  }));

  test("a receipt written from a task worktree releases the run", inTask((cwd, s) => {
    const run = arm(cwd, `/_doit ${TASK}`);
    ok(cwd, "tasks", run, TASK);
    git(cwd, ["add", "docs"]);
    git(cwd, ["commit", "-q", "-m", "task"]);
    const wt = startWorktree(cwd, TASK);
    assertOk(s.run(["in progress", "--run", run], wt));
    s.log(PHASES, closeOut());
    assertOk(s.gate(wt));
    assertOk(s.run(["implemented", "--run", run], wt));
    assert.equal(end(wt), null);
    assert.equal(runState(cwd, run).state, "closed");
  }));

  test("a new guarded prompt replaces the run of the session", inTask((cwd) => {
    const first = arm(cwd, "/_runit 1");
    const second = arm(cwd, "/_doit 2");
    assert.equal(runState(cwd, first).state, "closed");
    assertBlocks(end(cwd), new RegExp(second));
  }));

  test("background work and scheduled wake-ups allow the end and keep the run armed", inTask((cwd) => {
    arm(cwd);
    assert.equal(end(cwd, { background_tasks: [{ id: "x", status: "running" }] }), null);
    assert.equal(end(cwd, { session_crons: [{ id: "c" }] }), null);
    assertBlocks(end(cwd));
  }));

  test("three blocks without progress, then a warning and gave-up", inTask((cwd) => {
    const run = arm(cwd);
    for (let i = 0; i < 3; i++) assertBlocks(end(cwd));
    const out = end(cwd);
    assert.equal(out.decision, undefined);
    assert.match(out.systemMessage, /gave up.*NOT finished/);
    assert.equal(runState(cwd, run).state, "gave-up");
    assert.equal(end(cwd), null);
  }));

  test("a task list or a new receipt resets the count", inTask((cwd, s) => {
    const run = arm(cwd);
    for (let i = 0; i < 3; i++) assertBlocks(end(cwd));
    ok(cwd, "tasks", run, TASK);
    for (let i = 0; i < 3; i++) assertBlocks(end(cwd));
    assertOk(s.run(["in progress", "--run", run]));
    assertBlocks(end(cwd));
    assert.equal(runState(cwd, run).blocks, 1);
  }));
});

describe("run-gate stop and resume", () => {
  test("--blocked needs evidence; with it the end is allowed", inTask((cwd) => {
    const run = arm(cwd);
    refused(cwd, ["stop", run, "--blocked", "no credentials"], /evidence/);
    assertBlocks(end(cwd));
    ok(cwd, "stop", run, "--blocked", "no credentials", "--evidence", "HTTP 401", "--kind", "other");
    assert.equal(end(cwd), null);
    assert.equal(runState(cwd, run).state, "paused");
  }));

  const blocked = (run, ...more) => ["stop", run, "--blocked", "red suite", "--evidence", "1 failing", ...more];
  const attempts = (...list) => list.flatMap((a) => ["--attempt", a]);

  test("--blocked needs a kind; the block hint shows the form", inTask((cwd) => {
    const run = arm(cwd);
    refused(cwd, blocked(run), /missing --kind.*tests.*other/);
    refused(cwd, blocked(run, "--kind", "design"), /unknown kind design/);
    const reason = end(cwd).reason;
    assert.match(reason, /--kind tests\|other/);
    assert.match(reason, /--attempt.*--base-output/);
    assert.equal(runState(cwd, run).state, "armed");
  }));

  test("a test stop needs three different attempts or the output of the base", inTask((cwd) => {
    const run = arm(cwd);
    const tests = (...more) => blocked(run, "--kind", "tests", ...more);
    writeFile(cwd, "empty.log", "");
    refused(cwd, tests(), /--attempt.*--base-output/);
    refused(cwd, tests(...attempts("fix the assert", "mock the clock")), /2 different attempts/);
    refused(cwd, tests(...attempts("rerun", "rerun ", " rerun")), /1 different attempts/);
    refused(cwd, tests("--base-output", "no-such.log"), /no output of the base/);
    refused(cwd, tests("--base-output", "empty.log"), /no output of the base/);
    refused(cwd, tests("--base-output", "."), /no output of the base/);
    assert.equal(runState(cwd, run).state, "armed");
    ok(cwd, ...tests(...attempts("fix the assert", "mock the clock", "pin the seed")));
    assert.equal(end(cwd), null);
    assert.equal(runState(cwd, run).state, "paused");

    ok(cwd, "resume", run);
    writeFile(cwd, "base.log", "1 failing\n");
    ok(cwd, ...tests("--base-output", "base.log"));
    assert.equal(end(cwd), null);
    assert.equal(runState(cwd, run).state, "paused");
  }));

  test("a question is refused in autonomous, from the prompt or registered", inTask((cwd) => {
    const ask = (run) => ["stop", run, "--question", "Q1", "--kind", "design", "--text", "which?"];
    refused(cwd, ask(arm(cwd, "/_runit 1\nMode: autonomous")), /autonomous/);
    const run = arm(cwd);
    ok(cwd, "tasks", run, TASK, "--mode", "autonomous");
    ok(cwd, "tasks", run, TASK, "--mode", "interactive");
    refused(cwd, ask(run), /autonomous/);
    assertBlocks(end(cwd));
  }));

  test("a version question is refused in every mode; a missing or unknown kind lists the kinds", inTask((cwd) => {
    for (const mode of ["interactive", "critical", "autonomous"]) {
      const run = arm(cwd, `/_runit 1\nMode: ${mode}`);
      refused(cwd, ["stop", run, "--question", "Q1", "--kind", "version", "--text", "minor?"], /Reviewer sets the version/);
      refused(cwd, ["stop", run, "--question", "Q1", "--text", "x"], /requirement, design, technical, consent, version/);
      refused(cwd, ["stop", run, "--question", "Q1", "--kind", "bump", "--text", "x"], /requirement, design/);
      assert.equal(runState(cwd, run).state, "armed");
      assertBlocks(end(cwd));
    }
  }));

  test("an allowed question pauses; the next prompt is told once; resume arms again", inTask((cwd) => {
    const run = arm(cwd);
    ok(cwd, "stop", run, "--question", "Q2", "--kind", "requirement", "--text", "keep old refunds?");
    assert.equal(end(cwd), null);
    const note = hook(cwd, "prompt", { prompt: "what time is it?" }).hookSpecificOutput.additionalContext;
    assert.match(note, new RegExp(`${run} is paused: Q2: keep old refunds\\?.*resume ${run}`));
    assert.equal(hook(cwd, "prompt", { prompt: "and now?" }), null);
    assert.equal(end(cwd), null);
    ok(cwd, "resume", run);
    assertBlocks(end(cwd));
  }));

  test("--handed-off needs sessions and allows the end", inTask((cwd) => {
    const run = arm(cwd, "/_runit A-1 A-2");
    refused(cwd, ["stop", run, "--handed-off"], /no session/);
    ok(cwd, "stop", run, "--handed-off", "local_a", "local_b");
    assert.equal(end(cwd), null);
    assert.deepEqual(runState(cwd, run).stop.sessions, ["local_a", "local_b"]);
  }));
});

describe("run-gate failures allow the end with a warning", () => {
  const warns = (cwd, input, event = "check") => {
    const r = gate(cwd, [event, "--host", "claude-code"], input);
    assert.equal(r.status, 0);
    const out = JSON.parse(r.stdout);
    assert.equal(out.decision, undefined);
    assert.match(out.systemMessage, /seh run gate is off/);
  };

  test("broken input, unknown format, unknown host", inTask((cwd) => {
    arm(cwd);
    warns(cwd, "{not json");
    warns(cwd, "{}");
    warns(cwd, "[1]", "prompt");
    const r = gate(cwd, ["check", "--host", "nobody"], { session_id: "s-1", cwd });
    assert.match(JSON.parse(r.stdout).systemMessage, /unknown host/);
  }));

  test("broken run file", inTask((cwd) => {
    const run = arm(cwd);
    writeFile(cwd, `.seh/local/runs/${run}.json`, "{broken");
    warns(cwd, { session_id: "s-1", cwd });
  }));

  test("broken receipt", inTask((cwd) => {
    const run = arm(cwd);
    ok(cwd, "tasks", run, TASK);
    writeFile(cwd, `.seh/local/receipts/${TASK}.json`, "{broken");
    warns(cwd, { session_id: "s-1", cwd });
  }));
});
