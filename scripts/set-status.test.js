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
  STATUSES,
  accepted,
  closeOut,
  fileLog,
  rejected,
  setup,
  specChange,
  started,
  uxChange,
} = require("../test/task-store");

const STORES = ["file", "jira", "ado"];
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

for (const kind of STORES) {
  describe(`set-status, ${kind} store`, () => {
    const inTask = (run, options) => () => withTempDir((cwd) => run(setup(cwd, kind, options)));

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

describe("set-status, stores", () => {
  test("ADO comments answered newest first are read oldest first", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "ado");
      moves(s, "in progress");
      s.log(PHASES, closeOut());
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
  const s = setup(cwd, "file", { agents: { testCommand: false }, ...options });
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
