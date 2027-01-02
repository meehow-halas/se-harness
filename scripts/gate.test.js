"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { assertBlocked, assertOk, assertUnchanged, git, runScript, withTempDir, writeFile } = require("../test/helpers");
const { BASE, PHASES, STATUSES, accepted, closeOut, setup } = require("../test/task-store");
const { withWorkspace } = require("../test/workspace");

const LOCK = `seh-gate-${process.getuid()}.lock`;
const read = (file) => fs.readFileSync(file, "utf8");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A directory outside every repo: run counters, pid files and the lock.
function withOutside(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seh-gate-test-"));
  const done = () => fs.rmSync(dir, { recursive: true, force: true });
  const result = run(dir);
  if (result && typeof result.then === "function") return result.finally(done);
  done();
  return result;
}

// A task in "in progress" with the given gate lines (null: no section).
function task(cwd, out, lines, { kind = "file", git: withGit = true, agents = {}, extra = "" } = {}) {
  const s = setup(cwd, kind, { git: withGit, agents });
  const section = lines === null ? "" : `\n## Gates\n\n${lines.join("\n")}\n`;
  if (kind === "file") writeFile(cwd, s.spec, s.specText("queued").replace("type: feature", `type: feature\n${extra}`) + section);
  else s.remote({ spec: `## Abstract\n\nbody\n${section}` });
  s.env = { ...s.env, TMPDIR: out };
  s.gates = (args, at = cwd) => runScript("gate", args, { cwd: at, env: s.env });
  s.cmd = (id, command, at) => s.gates(["run", s.task, id, "--command", command], at);
  s.step = (step, ...more) => runScript("set-status", [s.task, step, ...more], { cwd, env: s.env });
  s.state = (id) => {
    const result = s.gates(["list", s.task]);
    assertOk(result);
    const found = new RegExp(`^gate: ${id} \\S+ (\\S+)`, "m").exec(result.stdout);
    assert.ok(found, result.stdout);
    return found[1];
  };
  assertOk(s.step("in progress"));
  s.log(PHASES, closeOut());
  return s;
}

const inTask = (lines, options) => (run) => () =>
  withOutside((out) => withTempDir((cwd) => run(task(cwd, out, lines, options), out)));

// Nothing changes: no status, no receipt.
function refuses(s, args, message) {
  const before = [s.status(), s.receipt()];
  const result = s.step(...args);
  assertBlocked(result, message);
  assert.deepEqual([s.status(), s.receipt()], before);
  return result;
}

// A command that appends a line to <out>/runs each time it runs.
const counted = (out, then = "true") => `echo run >> ${out}/runs; ${then}`;
const runs = (out) => (fs.existsSync(`${out}/runs`) ? read(`${out}/runs`).split("\n").length - 1 : 0);

function commit(cwd, message) {
  git(cwd, ["add", "-A"]);
  git(cwd, ["commit", "-q", "-m", message]);
}

describe("gate run", () => {
  test("met once per state of the code; a code change runs it again", inTask(null)((s, out) => {
    writeFile(s.cwd, "src/a.js", "one\n");
    assertOk(s.cmd("G1", counted(out)), { gate: "G1 command met" });
    assertUnchanged(s.cmd("G1", counted(out)), { gate: "G1 command met" });
    assert.equal(runs(out), 1);
    // Another command is another run.
    assertOk(s.cmd("G1", counted(out, "echo other")));
    assert.equal(runs(out), 2);
    writeFile(s.cwd, "src/a.js", "two\n");
    assert.equal(s.state("G1"), "stale");
    assertOk(s.cmd("G1", counted(out, "echo other")));
    assert.equal(runs(out), 3);
    fs.rmSync(path.join(s.cwd, "src/a.js"));
    assert.equal(s.state("G1"), "stale");
  }));

  const pkg = (version, dep) => `{"name":"a","version":"${version}","dependencies":{"left":"${dep}"}}\n`;
  const lock = (version, dep) =>
    `${JSON.stringify({
      name: "a",
      version,
      lockfileVersion: 3,
      packages: { "": { version, dependencies: { left: dep } }, "node_modules/left": { version: dep } },
    })}\n`;
  const csproj = (version, dep) =>
    `<Project><PropertyGroup><Version>${version}</Version></PropertyGroup><ItemGroup><PackageReference Include="x"><Version>${dep}</Version></PackageReference></ItemGroup></Project>\n`;

  test("commit, changelog, log row, task files and a version bump keep the result; a dependency does not", inTask(null)((s) => {
    // The dependency has the same number as the project.
    const files = (version, dep) => {
      writeFile(s.cwd, "package.json", pkg(version, dep));
      writeFile(s.cwd, "package-lock.json", lock(version, dep));
      writeFile(s.cwd, "app/A.csproj", csproj(version, dep));
    };
    files("1.4.0", "1.4.0");
    assertOk(s.cmd("G1", "true"));
    commit(s.cwd, "same content");
    assert.equal(s.state("G1"), "met");
    writeFile(s.cwd, "CHANGELOG.md", "# 1.4.0\n- entry\n");
    s.log(PHASES, closeOut(), accepted);
    writeFile(s.cwd, "docs/designs/x.design.md", "d\n");
    writeFile(s.cwd, "docs/tests/x.test.md", "t\n");
    writeFile(s.cwd, "docs/brainstorm/x.md", "b\n");
    writeFile(s.cwd, "docs/run-reports/x.md", "r\n");
    writeFile(s.cwd, "docs/lessons/general/x.md", "l\n");
    assert.equal(s.state("G1"), "met");
    files("1.5.0", "1.4.0");
    assert.equal(s.state("G1"), "met");
    for (const [rel, body] of [["package.json", pkg], ["package-lock.json", lock], ["app/A.csproj", csproj]]) {
      writeFile(s.cwd, rel, body("1.5.0", "2.0.0"));
      assert.equal(s.state("G1"), "stale", rel);
      writeFile(s.cwd, rel, body("1.5.0", "1.4.0"));
      assert.equal(s.state("G1"), "met", rel);
    }
  }));

  test("it writes neither the git index nor the object store", inTask(null)((s) => {
    writeFile(s.cwd, "new.js", "untracked\n");
    writeFile(s.cwd, "README.md", "edited\n");
    const state = () => [
      fs.readFileSync(path.join(s.cwd, ".git/index")).toString("base64"),
      git(s.cwd, ["count-objects", "-v"]).stdout,
    ];
    const before = state();
    assertOk(s.cmd("G1", "true"));
    assert.equal(s.state("G1"), "met");
    assert.deepEqual(state(), before);
  }));

  test("a command that rewrites a tracked file has not checked it", inTask(null)((s) => {
    const rewrite = "echo formatted > README.md";
    assertOk(s.cmd("G1", rewrite), { gate: "G1 command stale" });
    assertOk(s.cmd("G1", rewrite), { gate: "G1 command met" });
  }));

  test("a changed gate line makes the result stale", inTask(["- G1 command: login works"])((s) => {
    assertOk(s.cmd("G1", "true"));
    writeFile(s.cwd, s.spec, read(path.join(s.cwd, s.spec)).replace("login works", "logout works"));
    assert.equal(s.state("G1"), "stale");
  }));

  test("over the configured limit: the whole group is ended, TERM ignored included", inTask(null, {
    agents: { gates: { timeLimit: 1 } },
  })((s, out) => {
    const command = `echo $$ > ${out}/group; (trap '' TERM; sleep 40) & trap '' TERM; wait; sleep 40`;
    const started = Date.now();
    assertBlocked(s.cmd("G1", command), /G1 is timed-out: over 1 s — narrow the command once/);
    assert.ok(Date.now() - started < 15000);
    const group = Number(read(`${out}/group`));
    assert.throws(() => process.kill(-group, 0), { code: "ESRCH" });
    assert.equal(s.state("G1"), "timed-out");
    refuses(s, ["implemented"], /gate G1 is timed-out/);
  }));

  test("an interrupt of gate ends the group and records nothing", () =>
    withOutside(async (out) => {
      const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "seh-test-"));
      try {
        const s = task(cwd, out, null);
        const command = `echo $$ > ${out}/group; sleep 40`;
        const child = spawn("sh", [path.join(__dirname, "gate"), "run", s.task, "G1", "--command", command], {
          cwd,
          env: { ...process.env, TMPDIR: out },
        });
        let stdout = "";
        child.stdout.on("data", (d) => (stdout += d));
        const exited = new Promise((resolve) => child.on("close", resolve));
        for (let i = 0; !(fs.existsSync(`${out}/group`) && read(`${out}/group`).trim()); i++) {
          assert.ok(i < 400, `the command did not start: ${stdout}`);
          await sleep(50);
        }
        child.kill("SIGTERM");
        assert.equal(await exited, 1);
        assert.match(stdout, /^BLOCKED: G1 was stopped by SIGTERM/);
        assert.throws(() => process.kill(-Number(read(`${out}/group`)), 0), { code: "ESRCH" });
        assert.equal(s.state("G1"), "open");
        assert.equal(fs.existsSync(path.join(out, LOCK)), false);
      } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
      }
    }));

  test("commands of two projects never overlap", () =>
    withOutside(async (out) => {
      const dirs = [0, 1].map(() => fs.mkdtempSync(path.join(os.tmpdir(), "seh-test-")));
      try {
        const tasks = dirs.map((cwd) => task(cwd, out, null));
        const command = `echo start >> ${out}/order; sleep 1; echo end >> ${out}/order`;
        const codes = await Promise.all(
          tasks.map(
            (s) =>
              new Promise((resolve) =>
                spawn("sh", [path.join(__dirname, "gate"), "run", s.task, "G1", "--command", command], {
                  cwd: s.cwd,
                  env: { ...process.env, TMPDIR: out },
                }).on("exit", resolve)
              )
          )
        );
        assert.deepEqual(codes, [0, 0]);
        assert.equal(read(`${out}/order`), "start\nend\nstart\nend\n");
      } finally {
        for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true });
      }
    }));

  test("the lock of a dead process is taken over; a live one is waited for, not for ever", inTask(null, {
    agents: { gates: { timeLimit: 0.4 } },
  })((s, out) => {
    const dead = spawnSync("sh", ["-c", "echo $$"], { encoding: "utf8" }).stdout.trim();
    writeFile(out, LOCK, dead);
    assertOk(s.cmd("G1", "true"));
    assert.equal(fs.existsSync(path.join(out, LOCK)), false);
    writeFile(out, LOCK, String(process.pid));
    const started = Date.now();
    assertBlocked(s.cmd("G1", "echo again"), /did not finish in 2 s/);
    // The wait is not cut by the limit of the command.
    assert.ok(Date.now() - started >= 2000);
    assert.equal(read(path.join(out, LOCK)), String(process.pid));
  }));
});

// A gate call made from inside the command of another gate.
const call = (script, ...args) => `sh ${path.join(__dirname, script)} ${args.map((a) => `'${a}'`).join(" ")}`;
const innerRun = (s, id, command) => call("gate", "run", s.task, id, "--command", command);
const REFUSED = /^BLOCKED: this call runs inside another gate command \(process \d+ holds the gate lock\) — run the inner check directly, without a gate$/m;
const NESTED = { agents: { gates: { timeLimit: 20 } } };
const TWO = ["- G1 command: outer", "- G2 command: inner"];

describe("nested gate calls", () => {
  test("nested: an inner gate run is refused at once and the outer result follows its exit code", inTask(TWO, NESTED)((s, out) => {
    const inner = innerRun(s, "G2", counted(out));
    const started = Date.now();
    assertOk(s.cmd("G1", `${inner} > ${out}/said; true`), { gate: "G1 command met" });
    assert.match(read(`${out}/said`), REFUSED);
    assert.match(read(`${out}/said`), /process \d+/);
    assert.equal(s.state("G2"), "open");
    assertBlocked(s.cmd("G1", inner), /G1 is red \(exit 1\)/);
    assert.ok(Date.now() - started < 15000);
    assert.equal(runs(out), 0);
    assert.equal(fs.existsSync(path.join(out, LOCK)), false);
  }));

  test("nested: the refusal names the holder and leaves it the lock", inTask(TWO, NESTED)((s, out) => {
    const command = `cat ${out}/${LOCK} > ${out}/before; ${innerRun(s, "G2", "true")} > ${out}/said; cat ${out}/${LOCK} > ${out}/after`;
    assertOk(s.cmd("G1", command));
    assert.equal(read(`${out}/after`), read(`${out}/before`));
    assert.ok(read(`${out}/said`).includes(`(process ${read(`${out}/before`)} holds the gate lock)`), read(`${out}/said`));
  }));

  test("nested: a gate with its own temp directory runs, and a third level under the first lock is refused", inTask(
    [...TWO, "- G3 command: third"],
    NESTED
  )((s, out) => {
    const own = path.join(out, "own");
    fs.mkdirSync(own);
    const third = `TMPDIR=${out} ${innerRun(s, "G3", counted(out))} > ${out}/said; true`;
    writeFile(out, "third.sh", third);
    assertOk(s.cmd("G1", `TMPDIR=${own} ${innerRun(s, "G2", `sh ${out}/third.sh`)}`), { gate: "G1 command met" });
    assert.equal(s.state("G2"), "met");
    assert.equal(s.state("G3"), "open");
    assert.match(read(`${out}/said`), REFUSED);
    assert.equal(runs(out), 0);
  }));

  test("nested: a listed holder that has ended does not refuse a live lock; a dead lock is taken over", inTask(null, {
    agents: { gates: { timeLimit: 0.4 } },
  })((s, out) => {
    const dead = spawnSync("sh", ["-c", "echo $$"], { encoding: "utf8" }).stdout.trim();
    s.env = { ...s.env, SEH_GATE_PIDS: dead };
    writeFile(out, LOCK, String(process.pid));
    assertBlocked(s.cmd("G1", "true"), /did not finish in 2 s/);
    // The marked holder itself is gone: its lock is free to take.
    writeFile(out, LOCK, dead);
    assertOk(s.cmd("G1", "true"));
  }));

  // A red base and a red gate G1, so that set-status --pre-existing takes the lock.
  const proving = (run) => () =>
    withOutside((out) =>
      withTempDir((cwd) => {
        const s = setup(cwd, "file", { agents: NESTED.agents });
        writeFile(cwd, "failing", "alpha-fail\n");
        commit(cwd, "red base");
        writeFile(cwd, s.spec, `${s.specText("queued")}\n## Gates\n\n- G1 command: a\n- G2 command: b\n`);
        assertOk(s.run(["in progress"]));
        s.log(PHASES, closeOut());
        s.env = { ...s.env, TMPDIR: out };
        const red = `if [ -f ${out}/nest ]; then sh ${out}/nest; fi; cat failing; exit 7`;
        assertBlocked(s.gate(cwd, "G1", red), /G1 is red/);
        assertOk(s.gate(cwd, "G2", "true"));
        run(s, out, cwd);
      })
    );
  const prove = (s) => call("set-status", s.task, "implemented", "--pre-existing", "alpha-fail");
  const untouched = (s, cwd) => [s.status(), s.receipt().gates, git(cwd, ["worktree", "list"]).stdout];

  test("nested: set-status --pre-existing inside a gate is refused and changes nothing", proving((s, out, cwd) => {
    const [status, gates, trees] = untouched(s, cwd);
    assertOk(s.gate(cwd, "G2", `${prove(s)} > ${out}/said; true`));
    assert.match(read(`${out}/said`), REFUSED);
    assert.equal(s.status(), status);
    assert.deepEqual(s.receipt().gates.G1, gates.G1);
    assert.equal(git(cwd, ["worktree", "list"]).stdout, trees);
  }));

  test("nested: gate run and set-status inside set-status --pre-existing are refused", proving((s, out, cwd) => {
    const inner = `${call("gate", "run", s.task, "G2", "--command", "echo inner")} >> ${out}/said`;
    writeFile(out, "nest", `${inner}; ${prove(s)} >> ${out}/said; true\n`);
    assertOk(s.run(["implemented", "--pre-existing", "alpha-fail"]), { gates: "G1 pre-existing, G2 met" });
    const said = read(`${out}/said`).split("\n").filter(Boolean);
    assert.equal(said.length, 2, said.join("\n"));
    said.forEach((line) => assert.match(line, REFUSED));
  }));
});

describe("set-status and the gates", () => {
  const THREE = ["- G1 command: one", "- G2 command: two", "- G3 source: tile, https://figma.test/d/x?node-id=1-2"];

  test("implemented waits for every command and source gate", inTask(THREE)((s) => {
    refuses(s, ["implemented"], /gate G1 is open; gate G2 is open; gate G3 is open — run gate run .* G1 --command/);
    assertBlocked(s.cmd("G1", "exit 3"), /G1 is red \(exit 3\)/);
    refuses(s, ["implemented"], /gate G1 is red/);
    assertOk(s.cmd("G1", "true"));
    writeFile(s.cwd, "code.js", "x\n");
    refuses(s, ["implemented"], /gate G1 is stale/);
    assertOk(s.cmd("G1", "true"));
    assertOk(s.gates(["waive", s.task, "G2", "--words", "skip it"]));
    assertOk(s.gates(["unmet", s.task, "G3", "--reason", "no Figma access"]));
    assertOk(s.step("implemented"), { gates: "G1 met, G2 waived, G3 unmet" });
  }));

  test("an open human gate stops done, not implemented", inTask(["- G1 human: legal accepts the text"])((s) => {
    assertOk(s.step("implemented"), { gates: "none" });
    assertOk(s.step("in review"));
    s.log(PHASES, closeOut(), accepted);
    assertOk(s.close());
    refuses(s, ["done"], /gate G1 is open — run gate accept/);
    assertOk(s.gates(["accept", s.task, "G1", "--words", "ok, ship it"]));
    assertOk(s.step("done"), { gates: "G1 met" });
    assert.equal(s.receipt().gates.G1.words, "ok, ship it");
  }));

  test("set-status runs no command, also with an old agents.testCommand", inTask(null, {
    agents: { testCommand: "touch ran-by-set-status" },
  })((s) => {
    refuses(s, ["implemented"], /gate G1 is open/);
    assertOk(s.cmd("G1", "true"));
    assertOk(s.step("implemented"));
    assert.equal(fs.existsSync(path.join(s.cwd, "ran-by-set-status")), false);
    assert.equal(fs.existsSync(path.join(s.cwd, "tested-in")), false);
  }));

  test("none with a reason needs nothing", inTask(["- none — only comments change"])((s) => {
    assertOk(s.gates(["list", s.task]), { none: "only comments change" });
    assertOk(s.step("implemented"), { gates: "none" });
  }));

  for (const [what, lines, message] of [
    ["an empty reason", ["- none —"], /no reason after none/],
    ["no reason", ["- none"], /no reason after none/],
    ["a malformed line", ["- G1 comand: typo"], /malformed gate line in the spec: - G1 comand: typo/],
    ["a repeated id", ["- G1 command: a", "- G1 human: b"], /repeated gate id G1 .*- G1 human: b/],
    ["none beside a gate", ["- G1 command: a", "- none — no"], /none beside/],
    ["a source with no link", ["- G1 source: the design"], /links nothing/],
    ["an empty section", [], /is empty/],
  ]) {
    test(`${what} is refused`, inTask(lines)((s) => {
      refuses(s, ["implemented"], message);
      assertBlocked(s.gates(["list", s.task]), message);
    }));
  }

  test("done with an unmet gate passes only when it ends in a PR", () => {
    for (const [git_, passes] of [
      [undefined, true],
      [{ worktree: true, commit: true, push: true, pr: true }, true],
      [{ pr: false }, false],
      [{ push: false }, false],
      [{ commit: false }, false],
      [{ worktree: false }, false],
    ]) {
      inTask(null, { agents: git_ ? { git: git_ } : {} })((s) => {
        assertOk(s.gates(["unmet", s.task, "G1", "--reason", "no device"]));
        assertOk(s.step("implemented"));
        assertOk(s.step("in review"));
        s.log(PHASES, closeOut(), accepted);
        assertOk(s.close());
        if (passes) assertOk(s.step("done"), { gates: "G1 unmet" });
        else refuses(s, ["done"], /gate G1 is unmet — a person meets it or runs gate waive/);
      })();
    }
  });

  test("a standing gate runs the command of the config, when it applies", () => {
    const always = [
      { kind: "command", text: "lint", command: "echo standing-7q; pwd > tested-in" },
      { kind: "human", text: "look at it", when: "ui" },
      { kind: "command", text: "regression", command: "false", when: "bug" },
    ];
    inTask(["- none — docs only"], { agents: { gates: { always } }, extra: "ui: false" })((s) => {
      const list = s.gates(["list", s.task]).stdout;
      assert.match(list, /^gate: P1 command open — lint$/m);
      assert.doesNotMatch(list, /P2|P3/);
      refuses(s, ["implemented"], /gate P1 is open — run gate run \S+ P1$/m);
      assertBlocked(s.cmd("P1", "true"), /standing gate, its command is in the config/);
      const out = assertOk(s.gates(["run", s.task, "P1"]), { gate: "P1 command met" });
      assert.match(read(out.fields.output), /standing-7q/);
      assertOk(s.step("implemented"), { gates: "P1 met" });
    })();
    inTask(null, { agents: { gates: { always } }, extra: "ui: true" })((s) => {
      const list = s.gates(["list", s.task]).stdout;
      assert.match(list, /^gate: G1 command open/m);
      assert.match(list, /^gate: P2 human open — look at it$/m);
      assert.doesNotMatch(list, /P3/);
    })();
  });

  test("two red gates need a name each", () => {
    const script = "cat failing-$G; exit 7";
    const run = (names, check) =>
      withOutside((out) =>
        withTempDir((cwd) => {
          const s = setup(cwd, "file");
          writeFile(cwd, "failing-a", "alpha-fail\n");
          writeFile(cwd, "failing-b", "beta-fail\n");
          commit(cwd, "red base");
          assert.equal(git(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]).stdout.trim(), BASE);
          writeFile(cwd, s.spec, `${s.specText("queued")}\n## Gates\n\n- G1 command: a\n- G2 command: b\n`);
          assertOk(s.run(["in progress"]));
          s.log(PHASES, closeOut());
          s.env = { TMPDIR: out };
          assertBlocked(s.gate(cwd, "G1", `G=a; ${script}`), /G1 is red/);
          assertBlocked(s.gate(cwd, "G2", `G=b; ${script}`), /G2 is red/);
          check(s, s.run(["implemented", ...names.flatMap((n) => ["--pre-existing", n])]));
        })
      );
    run(["alpha-fail", "beta-fail"], (s, result) => {
      assertOk(result, { gates: "G1 pre-existing, G2 pre-existing" });
      const { G1, G2 } = s.receipt().gates;
      assert.deepEqual([G1.proof.names, G2.proof.names], [["alpha-fail"], ["beta-fail"]]);
      assert.match(read(G2.proof.baseLog), /beta-fail/);
    });
    run(["alpha-fail"], (s, result) => {
      assertBlocked(result, /G2 has no given name in the task output/);
      assert.equal(s.receipt().gates.G1.state, "red");
    });
    run(["alpha-fail", "beta-fail", "gamma"], (s, result) => assertBlocked(result, /gamma is not in the task output/));
  });

  test("git off: gates run in the checkout and build output does not count", inTask(null, { git: false })((s) => {
    writeFile(s.cwd, "src/a.js", "one\n");
    assertOk(s.cmd("G1", "true"));
    writeFile(s.cwd, "node_modules/x/index.js", "dep\n");
    writeFile(s.cwd, "dist/out.js", "built\n");
    assert.equal(s.state("G1"), "met");
    writeFile(s.cwd, "src/a.js", "two\n");
    assert.equal(s.state("G1"), "stale");
  }));

  test("in a workspace the task is named by project; the receipt and the output are in the root", () => {
    withOutside((out) =>
      withWorkspace(({ root, api }) => {
        writeFile(api, "docs/features/005-x.feature.md", "---\nstatus: queued\n---\n");
        const at = (args) => runScript("gate", args, { cwd: root, env: { TMPDIR: out } });
        const command = "pwd > where.txt";
        const result = assertOk(at(["run", "api/005-x", "G1", "--command", command]));
        assert.equal(read(path.join(api, "where.txt")).trim(), api);
        assert.equal(result.fields.output, path.join(root, ".seh/local/test-output/api/005-x.G1.log"));
        assert.ok(fs.existsSync(path.join(root, ".seh/local/receipts/api/005-x.json")));
        assertOk(at(["list", "--project", "api", "005-x"]), { task: "005-x" });
      }, { api: { statuses: STATUSES } })
    );
  });
});

describe("gate read, accept, waive, unmet", () => {
  const A = "https://figma.test/design/k/T?node-id=536-7707";
  const B = "docs/tile.pen";

  for (const kind of ["file", "jira"]) {
    test(`a source gate is met when every linked item is recorded (${kind})`, inTask(
      [`- G1 source: tile layout, ${A} and \`${B}\``],
      { kind }
    )((s) => {
      const readIt = (source) => s.gates(["read", s.task, "G1", "--source", source, "--took", "12px, #333"]);
      assertBlocked(readIt("https://figma.test/other"), /G1 does not link/);
      assertOk(readIt(A), { gate: "G1 source open", unread: B });
      refuses(s, ["implemented"], /gate G1 is open — run gate read/);
      assertOk(readIt(B), { gate: "G1 source met" });
      assert.equal(s.receipt().gates.G1.items[0].took, "12px, #333");
      writeFile(s.cwd, "code.js", "a code change does not undo a read\n");
      assertOk(s.step("implemented"), { gates: "G1 met" });
    }));
  }

  test("a wrong call is refused and records nothing", inTask(["- G1 command: a", "- G2 human: b"])((s) => {
    const t = s.task;
    for (const [args, message] of [
      [["read", t, "G1", "--source", "x", "--took", "y"], /G1 is a command gate/],
      [["accept", t, "G1", "--words", "ok"], /G1 is a command gate/],
      [["run", t, "G2", "--command", "true"], /G2 is a human gate/],
      [["run", t, "G1"], /missing --command/],
      [["waive", t, "G9", "--words", "ok"], /has no gate G9/],
      [["waive", t, "G1"], /missing --words/],
      [["waive", t, "G1", "--words", "  "], /missing value for --words/],
      [["unmet", t, "G1", "--words", "x"], /unknown option --words/],
    ]) {
      assertBlocked(s.gates(args), message);
    }
    assert.equal(s.receipt().gates, undefined);
  }));

  test("a red command is not unmet, but a person may waive it", inTask(["- G1 command: a"])((s) => {
    assertBlocked(s.cmd("G1", "false"), /red/);
    assertBlocked(s.gates(["unmet", s.task, "G1", "--reason", "hard"]), /G1 is red/);
    writeFile(s.cwd, "code.js", "x\n");
    assertBlocked(s.gates(["unmet", s.task, "G1", "--reason", "hard"]), /G1 is red/);
    assertOk(s.gates(["waive", s.task, "G1", "--words", "known"]), { gate: "G1 command waived" });
  }));
});
