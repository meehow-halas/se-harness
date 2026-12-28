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
  runScript,
  startWorktree,
  withTempDir,
  writeFile,
} = require("../test/helpers");
const { withWorkspace } = require("../test/workspace");
const {
  BASE,
  PHASES,
  accepted,
  STATUSES,
  closeOut,
  rejected,
  setup,
  specChange,
} = require("../test/task-store");
const { moves, read, refuses, toImplemented } = require("../test/set-status-store");

describe("set-status --pre-existing", () => {
  // Red when the directory holds `failing`; the output is its content.
  const SUITE = "if [ -f failing ]; then cat failing; exit 7; fi";
  const OLD = "suite-old-9x";
  const flags = (...names) => names.flatMap((n) => ["--pre-existing", n]);

  function commit(cwd, rel, body) {
    writeFile(cwd, rel, body);
    git(cwd, ["add", rel]);
    git(cwd, ["commit", "-q", "-m", `change ${rel}`]);
  }

  // A task in its worktree, ready for implemented. base: the failure committed
  // on the base branch before the task started.
  function started(cwd, { base = `${OLD} fails\n`, command = SUITE, before } = {}) {
    const s = setup(cwd, "file", { command });
    if (base) commit(cwd, "failing", base);
    if (before) before(s);
    const wt = startWorktree(cwd, s.task);
    assertOk(s.run(["in progress"]));
    s.log(PHASES, closeOut());
    s.gate();
    return { s, wt };
  }

  // What must survive any run: no extra worktree, the checkout as it was.
  function snapshot(cwd) {
    writeFile(cwd, "mine.txt", "uncommitted\n");
    const state = () => [
      git(cwd, ["worktree", "list", "--porcelain"]).stdout,
      git(cwd, ["status", "--porcelain"]).stdout,
      git(cwd, ["rev-parse", "HEAD", "--abbrev-ref", "HEAD"]).stdout,
      git(cwd, ["stash", "list"]).stdout,
      fs.readFileSync(path.join(cwd, "mine.txt"), "utf8"),
    ];
    const first = state();
    return () => assert.deepEqual(state(), first);
  }

  test("a failure on both passes, keeps both outputs and stays until a green run", () => {
    withTempDir((cwd) => {
      const { s, wt } = started(cwd);
      const from = git(cwd, ["rev-parse", BASE]).stdout.trim();
      // The base moves on and is fixed; the proof still runs on the task's start.
      git(cwd, ["rm", "-q", "failing"]);
      git(cwd, ["commit", "-q", "-m", "fixed later"]);
      refuses(s, ["implemented"], /gate G1 is red/);
      const unchanged = snapshot(cwd);
      const out = assertOk(s.run(["implemented", ...flags(OLD)]), { gates: "G1 pre-existing", status: "built", base: from });
      unchanged();
      assert.equal(s.status(), "built");
      const held = s.receipt().gates.G1.proof;
      assert.deepEqual([held.names, held.base, s.receipt().gates.G1.exit], [[OLD], from, 7]);
      assert.equal(out.fields["test-output"], held.testLog);
      assert.equal(out.fields["base-output"], held.baseLog);
      assert.notEqual(held.testLog, held.baseLog);
      for (const file of [held.testLog, held.baseLog]) assert.match(fs.readFileSync(file, "utf8"), new RegExp(OLD));

      assertOk(s.run(["in review"]));
      assert.deepEqual(s.receipt().gates.G1.proof, held);
      s.log(PHASES, closeOut(), accepted);
      assertOk(s.close());
      fs.rmSync(path.join(wt, "failing"));
      refuses(s, ["done", ...flags(OLD)], /gate G1 is stale/);
      assertOk(s.gate());
      const done = assertOk(s.run(["done", ...flags(OLD)]), { gates: "G1 met" });
      assert.match(done.fields.note, /not used/);
      assert.equal("proof" in s.receipt().gates.G1, false);
    });
  });

  test("a later refused run does not overwrite the proof", () => {
    withTempDir((cwd) => {
      const { s, wt } = started(cwd);
      assertOk(s.run(["implemented", ...flags(OLD)]));
      assertOk(s.run(["in review"]));
      s.log(PHASES, closeOut(), accepted);
      assertOk(s.close());
      const { testLog, baseLog } = s.receipt().gates.G1.proof;
      const proof = () => [testLog, baseLog].map((file) => fs.readFileSync(file, "utf8"));
      const before = proof();
      writeFile(wt, "failing", "suite-later-2p fails\n");
      refuses(s, ["done"], /gate G1 is stale/);
      assertBlocked(s.gate(), /G1 is red/);
      refuses(s, ["done"], /gate G1 is red/);
      refuses(s, ["done", ...flags("suite-later-2p")], /not in the base output/);
      assert.deepEqual(proof(), before);
    });
  });

  test("green on the base is refused; status and receipt stay", () => {
    withTempDir((cwd) => {
      const { s, wt } = started(cwd, { base: null });
      writeFile(wt, "failing", `${OLD} fails\n`);
      s.gate();
      const unchanged = snapshot(cwd);
      refuses(s, ["implemented", ...flags(OLD)], /pass on the base/);
      unchanged();
    });
  });

  test("a name missing in an output is refused", () => {
    withTempDir((cwd) => {
      const { s, wt } = started(cwd);
      writeFile(wt, "failing", `${OLD} fails\nsuite-new-4k fails\n`);
      s.gate();
      const unchanged = snapshot(cwd);
      refuses(s, ["implemented", ...flags(OLD, "suite-new-4k")], /suite-new-4k is not in the base output/);
      refuses(s, ["implemented", ...flags("suite-none")], /suite-none is not in the task output/);
      unchanged();
    });
  });

  test("a base that cannot run the tests is refused", () => {
    withTempDir((cwd) => {
      // The dependency is in the task worktree only.
      const command = `if [ -f deps ]; then echo ${OLD}; else echo 'no deps'; fi; exit 3`;
      const { s, wt } = started(cwd, { base: null, command });
      writeFile(wt, "deps", "");
      s.gate();
      refuses(s, ["implemented", ...flags(OLD)], /is not in the base output/);
    });
  });

  test("a killed base run and a signal to set-status leave no worktree", () => {
    // The last runner traps the interrupt and exits red, names already printed.
    const cases = [
      ["kill -9 $$", /stopped by SIGKILL/],
      ["kill -TERM $PPID", /stopped by SIGTERM/],
      ["kill -INT $PPID; exit 130", /stopped by SIGINT/],
    ];
    for (const [signal, expected] of cases) {
      withTempDir((cwd) => {
        const command = `echo ${OLD}; case "$PWD" in *.base-*) ${signal};; esac; exit 7`;
        const { s } = started(cwd, { command });
        const unchanged = snapshot(cwd);
        refuses(s, ["implemented", ...flags(OLD)], expected);
        unchanged();
      });
    }
  });

  test("the base of a task with a target is the target", () => {
    withTempDir((cwd) => {
      const target = "collect/refunds-7";
      const s = setup(cwd, "file", { command: SUITE });
      git(cwd, ["checkout", "-q", "-b", target]);
      commit(cwd, "failing", `${OLD} fails\n`);
      git(cwd, ["checkout", "-q", BASE]);
      assertOk(runScript("start-task", [s.task, "--target", target], { cwd }));
      assertOk(s.run(["in progress"]));
      s.log({ agent: "implementer", action: "target", items: [`target: ${target}`] }, PHASES, closeOut());
      assertBlocked(s.gate(), /G1 is red/);
      assertOk(s.run(["implemented", ...flags(OLD)]), {
        gates: "G1 pre-existing",
        base: git(cwd, ["rev-parse", target]).stdout.trim(),
      });
    });
  });

  test("a base branch ahead of origin is the start of the task", () => {
    withTempDir((cwd) => {
      const { s } = started(cwd, {
        base: null,
        before: () => {
          git(cwd, ["update-ref", `refs/remotes/origin/${BASE}`, BASE]);
          commit(cwd, "failing", `${OLD} fails\n`);
        },
      });
      assertOk(s.run(["implemented", ...flags(OLD)]), { base: git(cwd, ["rev-parse", BASE]).stdout.trim() });
    });
  });

  test("git off: refused", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "file", { git: false, command: SUITE });
      assertOk(s.run(["in progress"]));
      s.log(PHASES, closeOut());
      writeFile(cwd, "failing", `${OLD}\n`);
      assertBlocked(s.gate(), /G1 is red/);
      refuses(s, ["implemented", ...flags(OLD)], /git is off/);
    });
  });

  test("only implemented and done take it, with a name", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "file");
      refuses(s, ["in progress", ...flags(OLD)], /not used by in progress/);
      refuses(s, ["in review", ...flags(OLD)], /not used by in review|cannot go to/);
      for (const name of ["", "  "]) refuses(s, ["implemented", ...flags(name)], /missing value for --pre-existing/);
      refuses(s, ["implemented", "--pre-existing"], /missing value for --pre-existing/);
    });
  });

  test("in a workspace the option may come before the task", () => {
    withWorkspace(({ root, api }) => {
      writeFile(api, "docs/features/005-x.feature.md", "---\nstatus: queued\n---\n");
      writeFile(api, "docs/prompt/005-x.prompt.md", "# p\n");
      const result = runScript("set-status", ["--pre-existing", "pkg/suite", "api/005-x", "in progress"], { cwd: root });
      assertBlocked(result, /not used by in progress/);
    }, { api: { statuses: STATUSES } });
  });
});

describe("set-status, stores", () => {
  test("ADO comments answered newest first are read oldest first", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "ado");
      moves(s, "in progress");
      s.log(PHASES, closeOut());
      assertOk(s.gate());
      moves(s, "implemented");
      moves(s, "in review");
      // Newest first, as dated: phases, close-out, then the rejection.
      s.log(rejected, closeOut(), PHASES);
      s.dates(["2026-01-03", "2026-01-02", "2026-01-01"]);
      moves(s, "in progress");
    });
  });

  test("a step mapped to null stays UNCHANGED and still counts", () => {
    for (const kind of ["jira", "ado"]) {
      withTempDir((cwd) => {
        const statuses = {
          todo: "Q Queued", inProgress: null, codeReview: "Q Built",
          inReview: "Q Checking", done: "Q Shipped", blocker: "Q Shipped",
        };
        const s = setup(cwd, kind, { trackerOver: { statuses } });
        assertUnchanged(s.run(["in progress"]), { status: "Q Queued" });
        assert.equal(s.status(), "Q Queued");
        assert.equal(s.receipt().step, "in progress");
        s.log(PHASES, closeOut());
        assertOk(s.gate());
        assertOk(s.run(["implemented"]), { status: "Q Built" });
      });
    }
  });

  test("a status moved by hand on the tracker wins over the receipt", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "jira");
      moves(s, "in progress");
      s.remote({ status: "Q Shipped" });
      refuses(s, ["implemented"], /cannot go to implemented from done/);
    });
  });

  test("tracker status OFF keeps the status in the spec and calls no transition", () => {
    withTempDir((cwd) => {
      const write = { create: true, spec: false, prompt: false, log: false, status: false };
      const s = setup(cwd, "jira", { trackerOver: { write } });
      writeFile(cwd, s.spec, s.specText("queued"));
      assertOk(s.run(["in progress"]), { store: "file", status: "building" });
      assert.match(read(cwd, s.spec), /^status: building$/m);
      assert.equal(s.calls(), "");
    });
  });

  test("an unmapped status on the workflow is a refusal of the tracker script", () => {
    withTempDir((cwd) => {
      const statuses = {
        todo: "Q Queued", inProgress: "Not On Workflow", codeReview: "Q Built",
        inReview: "Q Checking", done: "Q Shipped",
      };
      const s = setup(cwd, "jira", { trackerOver: { statuses } });
      refuses(s, ["in progress"], /Not On Workflow is not on this issue type/);
    });
  });

  test("only the status line of the spec changes", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "file");
      const before = read(cwd, s.spec);
      moves(s, "in progress");
      assert.equal(read(cwd, s.spec), before.replace("status: queued", "status: building"));
    });
  });

  test("git off: the launch checkout is the work directory", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "file", { git: false });
      toImplemented(s);
      assert.equal(read(cwd, "tested-in").trim(), fs.realpathSync(cwd));
    });
  });

  test("a local override cannot set the test command", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "file");
      writeFile(cwd, "harness.config.local.json", '{"agents":{"testCommand":false}}\n');
      refuses(s, ["in progress"], /agents\.testCommand cannot be set locally/);
    });
  });

  test("an unknown step or task is refused", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "file");
      refuses(s, ["todo"], /unknown step/);
      assertBlocked(runScript("set-status", ["999-none", "in progress"], { cwd }), /has no spec/);
      assertBlocked(runScript("set-status", ["../x", "done"], { cwd }), /invalid task/);
    });
  });

  test("in a workspace the receipt is in the root, per project", () => {
    withWorkspace(({ root, api }) => {
      writeFile(api, "docs/features/005-x.feature.md", "---\nstatus: queued\n---\n");
      writeFile(api, "docs/prompt/005-x.prompt.md", "# p\n");
      assertOk(runScript("set-status", ["api/005-x", "in progress"], { cwd: root }), { status: "building" });
      assert.ok(fs.existsSync(path.join(root, ".seh/local/receipts/api/005-x.json")));
      assert.equal(fs.existsSync(path.join(api, ".seh")), false);
    }, { api: { statuses: STATUSES } });
  });
});

// One row per known version file: [path, content at the start, content after].
const csproj = (version, dependency = "1.0.0", tag = "Version") =>
  `<Project Sdk="Microsoft.NET.Sdk.Web">\n  <PropertyGroup>\n    <${tag}>${version}</${tag}>\n  </PropertyGroup>\n  <ItemGroup>\n    <PackageReference Include="Serilog" Version="${dependency}" />\n  </ItemGroup>\n</Project>\n`;
const pom = (own, parent = "9.0", dependency = "2.0") =>
  `<?xml version="1.0"?>\n<project>\n  <parent><version>${parent}</version></parent>\n  <version>${own}</version>\n  <dependencies><dependency><version>${dependency}</version></dependency></dependencies>\n</project>\n`;
const KNOWN = [
  ["package.json", (v) => `{"name":"a","version":"${v}"}\n`],
  ["composer.json", (v) => `{"version":"${v}"}\n`],
  ["pyproject.toml", (v) => `[project]\nname = "a"\nversion = "${v}"\n`],
  ["py/pyproject.toml", (v) => `[tool.poetry]\nversion = '${v}'\n`],
  ["Cargo.toml", (v) => `[package]\nversion = "${v}"\n`],
  ["ws/Cargo.toml", (v) => `[workspace.package]\nversion = "${v}"\n`],
  ["src/A/A.csproj", (v) => csproj(v)],
  ["src/B/B.fsproj", (v) => csproj(v, "1.0.0", "VersionPrefix")],
  ["src/C/C.vbproj", (v) => csproj(v, "1.0.0", "AssemblyVersion")],
  ["Directory.Build.props", (v) => csproj(v, "1.0.0", "FileVersion")],
  ["pom.xml", (v) => pom(v)],
  ["build.gradle", (v) => `plugins {\n  id 'x' version '9.9'\n}\nversion '${v}'\n`],
  ["k/build.gradle.kts", (v) => `allprojects {\n    version = "${v}"\n}\n`],
  ["gradle.properties", (v) => `org.gradle.jvmargs=-Xmx1g\nversion=${v}\n`],
  ["pubspec.yaml", (v) => `name: a\nversion: ${v}\ndependencies:\n  b:\n    version: 1.0.0\n`],
  ["VERSION", (v) => `${v}\n`],
];

// The files are committed on the base, then the task starts.
function versionTask(cwd, files, options) {
  const s = setup(cwd, "file", options);
  writeFile(cwd, s.spec, `${s.specText("queued")}\n## Gates\n\n- none — nothing to run\n`);
  for (const [rel, body] of Object.entries(files)) writeFile(cwd, rel, body);
  if (options?.git !== false) {
    git(cwd, ["add", ...Object.keys(files)]);
    git(cwd, ["commit", "-q", "-m", "versions"]);
  }
  return s;
}

function start(s) {
  const parsed = moves(s, "in progress");
  s.log(PHASES, closeOut());
  return parsed;
}

describe("set-status, project versions", () => {
  for (const [rel, body] of KNOWN) {
    test(`a changed version in ${rel} refuses implemented`, () => {
      withTempDir((cwd) => {
        const s = versionTask(cwd, { [rel]: body("1.4.0") });
        start(s);
        writeFile(cwd, rel, body("1.5.0"));
        const result = refuses(s, ["implemented"], /version changed/);
        assert.ok(result.stdout.includes(`${rel} (`), result.stdout);
        assert.match(result.stdout, /1\.4\.0 -> 1\.5\.0/);
        // A resume keeps the versions of the start.
        assertUnchanged(s.run(["in progress"]));
        refuses(s, ["implemented"], /version changed/);
        writeFile(cwd, rel, body("1.4.0"));
        moves(s, "implemented");
      });
    });
  }

  test("a fix round keeps the versions of the start, git off included", () => {
    withTempDir((cwd) => {
      const s = versionTask(cwd, { "VERSION": "3.0\n", "node_modules/x/package.json": '{"version":"1"}\n' }, { git: false });
      start(s);
      moves(s, "implemented");
      moves(s, "in review");
      writeFile(cwd, "VERSION", "3.1\n");
      writeFile(cwd, "node_modules/x/package.json", '{"version":"2"}\n');
      s.log(PHASES, closeOut(), rejected);
      moves(s, "in progress");
      s.log(PHASES, closeOut(), rejected, closeOut());
      const result = refuses(s, ["implemented"], /VERSION \(3\.0 -> 3\.1\)/);
      assert.doesNotMatch(result.stdout, /node_modules/);
    });
  });

  test("a change round keeps the versions of the start", () => {
    withTempDir((cwd) => {
      const s = versionTask(cwd, { "VERSION": "3.0\n" });
      start(s);
      moves(s, "implemented");
      writeFile(cwd, "VERSION", "3.1\n");
      s.log(PHASES, closeOut(), specChange);
      moves(s, "in progress");
      s.log(PHASES, closeOut(), specChange, closeOut());
      refuses(s, ["implemented"], /VERSION \(3\.0 -> 3\.1\)/);
    });
  });

  test("monorepo: only the changed app is named", () => {
    withTempDir((cwd) => {
      const s = versionTask(cwd, {
        "apps/orders/Orders.csproj": csproj("2.0.0"),
        "apps/billing/src/Billing/Billing.csproj": csproj("2.0.0"),
        "apps/gateway/Gateway.csproj": csproj("7.1.0"),
        "apps/web/package.json": '{"version":"2.0.0"}\n',
      });
      start(s);
      writeFile(cwd, "apps/billing/src/Billing/Billing.csproj", csproj("2.1.0"));
      const result = refuses(s, ["implemented"], /version changed/);
      assert.match(result.stdout, /apps\/billing\/src\/Billing\/Billing\.csproj/);
      assert.doesNotMatch(result.stdout, /Orders|Gateway|web/);
    });
  });

  test("dependency versions, new, moved and deleted version files pass", () => {
    withTempDir((cwd) => {
      const s = versionTask(cwd, {
        "src/A/A.csproj": csproj("1.0.0"),
        "pom.xml": pom("1.0"),
        "package.json": '{"version":"1.0.0","dependencies":{"x":"^1"}}\n',
        "Cargo.toml": '[package]\nversion = "1.0.0"\n[dependencies.serde]\nversion = "1"\n',
        "old/VERSION": "4\n",
        "gone/VERSION": "5\n",
      });
      start(s);
      writeFile(cwd, "src/A/A.csproj", csproj("1.0.0", "2.0.0"));
      writeFile(cwd, "pom.xml", pom("1.0", "10.0", "3.0"));
      writeFile(cwd, "package.json", '{"version":"1.0.0","dependencies":{"x":"^2"}}\n');
      writeFile(cwd, "Cargo.toml", '[package]\nversion = "1.0.0"\n[dependencies.serde]\nversion = "2"\n');
      writeFile(cwd, "apps/new/package.json", '{"version":"0.1.0"}\n');
      fs.renameSync(path.join(cwd, "old"), path.join(cwd, "moved"));
      writeFile(cwd, "moved/VERSION", "4.1\n");
      fs.rmSync(path.join(cwd, "gone"), { recursive: true });
      moves(s, "implemented");
    });
  });

  test("a value merged in from the base branch passes", () => {
    withTempDir((cwd) => {
      const s = versionTask(cwd, { "package.json": '{"version":"1.0.0"}\n' });
      const wt = startWorktree(cwd, s.task);
      start(s);
      writeFile(cwd, "package.json", '{"version":"1.1.0"}\n');
      git(cwd, ["commit", "-q", "-m", "release", "package.json"]);
      git(wt, ["merge", "-q", BASE]);
      moves(s, "implemented");
    });
  });

  test("without a recorded start the branch point is the reference", () => {
    withTempDir((cwd) => {
      const s = versionTask(cwd, { "VERSION": "1\n" });
      startWorktree(cwd, s.task);
      start(s);
      fs.rmSync(s.receiptFile);
      writeFile(s.work(), "VERSION", "2\n");
      refuses(s, ["implemented"], /VERSION \(1 -> 2\)/);
    });
  });

  test("no known version file passes with a note", () => {
    withTempDir((cwd) => {
      const s = versionTask(cwd, { "main.go": "package main\n" });
      const result = s.run(["in progress"]);
      assertOk(result);
      assert.match(result.stdout, /note: no known version file/);
      s.log(PHASES, closeOut());
      moves(s, "implemented");
    });
  });

  test("a file that cannot be parsed never blocks and is noted", () => {
    const broken = {
      "package.json": "{ nope",
      "A.csproj": "<Project><PropertyGroup></Project>",
      "pyproject.toml": '[project]\nversion = "1.0\n',
      "build.gradle": "android {\n",
      "pubspec.yaml": 'version: "1.0\n',
      "VERSION": "one\ntwo\n",
    };
    withTempDir((cwd) => {
      const s = versionTask(cwd, broken);
      const result = s.run(["in progress"]);
      assertOk(result);
      for (const rel of Object.keys(broken)) assert.ok(result.stdout.includes(`could not parse ${rel}`), rel);
      s.log(PHASES, closeOut());
      moves(s, "implemented");
    });
  });

  test("a file that stops parsing during the task is noted, not refused", () => {
    withTempDir((cwd) => {
      const s = versionTask(cwd, { "package.json": '{"version":"1.0.0"}\n' });
      start(s);
      writeFile(cwd, "package.json", "{ nope");
      const result = s.run(["implemented"]);
      assertOk(result);
      assert.match(result.stdout, /note: could not parse package\.json/);
    });
  });
});
