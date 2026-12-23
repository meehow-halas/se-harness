"use strict";

// The set-status contract that holds on every status store. The runner works on
// whole files in parallel, so each store runs from its own scripts/set-status-*.test.js.

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const { assertBlocked, assertOk, assertUnchanged, startWorktree, withTempDir, writeFile } = require("./helpers");
const { PHASES, accepted, closeOut, rejected, setup, specChange, started, uxChange } = require("./task-store");

const STEPS = ["todo", "in progress", "implemented", "in review", "done"];
const FROM = {
  "in progress": ["todo", "implemented", "in review", "in progress"],
  implemented: ["in progress"],
  "in review": ["implemented", "in review"],
  done: ["in review"],
};

const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");

// A refusal: BLOCKED, the status as before, no receipt written or changed.
function refuses(s, args, message) {
  const status = s.status();
  const receipt = s.receipt();
  const result = s.run(args);
  assertBlocked(result, message);
  assert.equal(s.status(), status);
  assert.deepEqual(s.receipt(), receipt);
  return result;
}

function moves(s, step) {
  const parsed = assertOk(s.run([step]), { step, store: s.kind, status: s.expected(step) });
  assert.equal(s.status(), s.expected(step));
  assert.equal(s.receipt().step, step);
  return parsed;
}

function toImplemented(s) {
  moves(s, "in progress");
  s.log(PHASES, closeOut());
  moves(s, "implemented");
}

const inTaskOf = (kind) => (run, options) => () => withTempDir((cwd) => run(setup(cwd, kind, options)));

// Which step may follow which, up to done.
function transitions(kind) {
  describe(`set-status, ${kind} store`, () => {
    const inTask = inTaskOf(kind);

    test("walks every allowed transition, with a fix round, to done", inTask((s) => {
      moves(s, "in progress");
      assertUnchanged(s.run(["in progress"]), { status: s.expected("in progress") });
      s.log(PHASES, closeOut());
      assertOk(s.run(["implemented"]), { tests: "passed" });
      moves(s, "in review");
      assertUnchanged(s.run(["in review"]));
      s.log(PHASES, closeOut(), started, rejected);
      moves(s, "in progress");
      s.log(PHASES, closeOut(), started, rejected, closeOut());
      moves(s, "implemented");
      moves(s, "in review");
      s.log(PHASES, closeOut(), started, rejected, closeOut(), accepted);
      assertOk(s.close(), { task: s.task });
      moves(s, "done");
    }));

    for (const target of Object.keys(FROM)) {
      test(`every other step is refused for ${target}`, () => {
        for (const from of STEPS.filter((step) => !FROM[target].includes(step))) {
          withTempDir((cwd) => {
            const s = setup(cwd, kind, { step: from });
            refuses(s, [target], new RegExp(`cannot go to ${target} from ${from}`));
          });
        }
      });
    }

    test("in review goes back to in progress only with an open ❌", inTask((s) => {
      toImplemented(s);
      moves(s, "in review");
      refuses(s, ["in progress"], /without an open/);
      s.log(PHASES, closeOut(), accepted);
      refuses(s, ["in progress"], /without an open/);
    }));

    for (const [what, change] of [["spec change", specChange], ["ux change", uxChange]]) {
      test(`a ${what} opens a change round from implemented, through to done`, inTask((s) => {
        toImplemented(s);
        s.log(PHASES, closeOut(), change);
        moves(s, "in progress");
        refuses(s, ["implemented"], /no close-out row for this round/);
        s.log(PHASES, closeOut(), change, closeOut());
        moves(s, "implemented");
        moves(s, "in review");
        s.log(PHASES, closeOut(), change, closeOut(), accepted);
        assertOk(s.close());
        moves(s, "done");
      }));

      test(`a ${what} opens a change round from in review`, inTask((s) => {
        toImplemented(s);
        moves(s, "in review");
        s.log(PHASES, closeOut(), started, change);
        moves(s, "in progress");
      }));
    }
  });
}

// What each step needs before it is accepted.
function evidence(kind) {
  describe(`set-status, ${kind} store`, () => {
    const inTask = inTaskOf(kind);

    test("only an open change leads back from implemented and in review", () => {
      const stale = [
        [PHASES, closeOut()],
        [PHASES, specChange, closeOut()],
        [PHASES, closeOut(), uxChange, accepted],
        // Another agent quoting the words records no change.
        [PHASES, closeOut(), { agent: "consultant", action: "note", items: ["spec change: not one"] }],
      ];
      for (const step of ["implemented", "in review"]) {
        for (const entries of stale) {
          withTempDir((cwd) => {
            const s = setup(cwd, kind, { step });
            s.log(...entries);
            const result = refuses(s, ["in progress"], /without an open/);
            assert.ok(result.stdout.includes(`planit ${s.task}`), result.stdout);
          });
        }
      }
    });

    test("done is final: a change does not reopen it", inTask((s) => {
      s.log(PHASES, closeOut(), specChange);
      refuses(s, ["in progress"], /cannot go to in progress from done/);
    }, { step: "done" }));

    test("done needs a report later than the newest change", inTask((s) => {
      toImplemented(s);
      moves(s, "in review");
      assertOk(s.close());
      s.log(PHASES, closeOut(), accepted, specChange);
      refuses(s, ["done"], /no Reviewer report/);
      s.log(PHASES, closeOut(), accepted, specChange, accepted);
      moves(s, "done");
    }));

    test("implemented needs a phase plan, every verdict and a close-out row", inTask((s) => {
      moves(s, "in progress");
      s.log(closeOut());
      refuses(s, ["implemented"], /no phases: entry/);
      s.log(PHASES, closeOut([1]));
      refuses(s, ["implemented"], /no Consultant verdict for phase 2/);
      // The newest plan rules: a third phase needs its verdict too.
      s.log(PHASES, closeOut(), { ...PHASES, items: ["phases: 1 model; 2 api; 3 docs — added for AC 4"] });
      refuses(s, ["implemented"], /phase 3/);
      s.log(PHASES, { agent: "implementer", action: "start", items: ["C1: continue (pass 1) — no findings", "C2: continue (pass 1) — no findings"] });
      refuses(s, ["implemented"], /no close-out row/);
      s.log(PHASES, closeOut(), rejected);
      refuses(s, ["implemented"], /no close-out row for this round/);
    }));

    test("done needs a current Reviewer report without an open ❌", inTask((s) => {
      toImplemented(s);
      moves(s, "in review");
      assertOk(s.close());
      s.log(PHASES, closeOut(), started);
      refuses(s, ["done"], /no Reviewer report/);
      s.log(PHASES, closeOut(), rejected);
      refuses(s, ["done"], /open ❌/);
      s.log(PHASES, closeOut(), { ...accepted, items: ["review: accepted", "❌ AC 3 not met"] });
      refuses(s, ["done"], /open ❌/);
      s.log(PHASES, closeOut(), accepted, closeOut());
      refuses(s, ["done"], /no Reviewer report/);
      s.log(PHASES, closeOut(), accepted);
      moves(s, "done");
    }));

    test("done needs close-task: the message names what is left", inTask((s) => {
      toImplemented(s);
      moves(s, "in review");
      s.log(PHASES, closeOut(), accepted);
      const first = refuses(s, ["done"], /no closed entry/);
      assert.match(first.stdout, /docs\/prompt\/.*\.prompt\.md is not archived/);
      assert.match(first.stdout, new RegExp(`close-task ${s.task} --text`));
      assertOk(s.close());
      // A file back in an active folder is refused although the entry exists.
      writeFile(s.cwd, s.prompt, "# again\n");
      const second = refuses(s, ["done"], /is not archived/);
      assert.doesNotMatch(second.stdout, /no closed entry/);
      fs.rmSync(path.join(s.cwd, s.prompt));
      moves(s, "done");
    }));

    test("red tests refuse implemented and done and name the saved output", inTask((s) => {
      moves(s, "in progress");
      s.log(PHASES, closeOut());
      writeFile(s.cwd, "red", "");
      const result = refuses(s, ["implemented"], /tests failed \(exit 7\)/);
      const log = path.join(fs.realpathSync(s.cwd), ".seh", "local", "test-output", `${s.task}.log`);
      assert.ok(result.stdout.includes(log), result.stdout);
      assert.match(fs.readFileSync(log, "utf8"), /boom-7q/);
      fs.rmSync(path.join(s.cwd, "red"));
      moves(s, "implemented");
      moves(s, "in review");
      s.log(PHASES, closeOut(), accepted);
      assertOk(s.close());
      writeFile(s.cwd, "red", "");
      refuses(s, ["done"], /tests failed \(exit 7\)/);
    }));

    test("a missing test command refuses, false passes with tests: none", () => {
      for (const testCommand of [undefined, "", 3]) {
        withTempDir((cwd) => {
          const s = setup(cwd, kind, { agents: { testCommand } });
          moves(s, "in progress");
          s.log(PHASES, closeOut());
          refuses(s, ["implemented"], /no test command — run \/\{\{prefix\}\}setit-se/);
        });
      }
      withTempDir((cwd) => {
        const s = setup(cwd, kind, { agents: { testCommand: false } });
        moves(s, "in progress");
        s.log(PHASES, closeOut());
        assertOk(s.run(["implemented"]), { tests: "none" });
        assert.equal(s.receipt().testExit, null);
      });
    });

    test("in progress needs the spec and the prompt", inTask((s) => {
      fs.rmSync(path.join(s.cwd, s.prompt));
      refuses(s, ["in progress"], /has no prompt/);
    }));

    test("a call from the task worktree writes the receipt in the launch checkout and tests in the worktree", inTask((s) => {
      const wt = startWorktree(s.cwd, s.task);
      assertOk(s.run(["in progress", "--run", "run-77"], wt));
      s.log(PHASES, closeOut());
      const parsed = assertOk(s.run(["implemented", "--run", "run-77"], wt));
      assert.equal(parsed.fields.receipt, fs.realpathSync(s.receiptFile));
      assert.equal(fs.existsSync(path.join(wt, ".seh", "local")), false);
      assert.equal(read(wt, "tested-in").trim(), fs.realpathSync(wt));
      const receipt = s.receipt();
      assert.deepEqual(
        [receipt.task, receipt.step, receipt.store, receipt.run, receipt.testExit],
        [s.task, "implemented", kind, "run-77", 0]
      );
      assert.match(receipt.logHash, /^[0-9a-f]{64}$/);
      assert.ok(!Number.isNaN(Date.parse(receipt.time)));
      // From the launch checkout the same worktree is used.
      writeFile(wt, "red", "");
      s.log(PHASES, closeOut(), rejected);
      moves(s, "in review");
      moves(s, "in progress");
      s.log(PHASES, closeOut(), rejected, closeOut());
      refuses(s, ["implemented"], /tests failed/);
    }));
  });
}

module.exports = { evidence, moves, read, refuses, toImplemented, transitions };
