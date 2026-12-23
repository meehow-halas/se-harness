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
  closeOut,
  rejected,
  setup,
  specChange,
} = require("../test/task-store");
const { moves, read, refuses, toImplemented } = require("../test/set-status-store");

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
