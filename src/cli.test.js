"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const {
  PAYLOAD_DIRS,
  REPO_ROOT,
  git,
  initGitRepo,
  makePackageRoot,
  runCli,
  withTempDir,
  writeFile,
} = require("../test/helpers");
const { ARTIFACTS, DIRS, repoState, withArtifacts } = require("../test/workspace");

const USAGE_FIRST_LINE = "Usage: seh <install|uninstall> [--prefix P]";
const USAGE = USAGE_FIRST_LINE;

function read(p) {
  return fs.readFileSync(p, "utf8");
}

function exists(p) {
  return fs.existsSync(p);
}

describe("cli dispatch", () => {
  test("no args prints usage on stdout and exits 1", () => {
    const result = runCli([]);
    assert.equal(result.status, 1);
    assert.equal(result.stdout.split("\n")[0], USAGE);
  });

  test("-h prints usage and exits 0", () => {
    const result = runCli(["-h"]);
    assert.equal(result.status, 0);
    assert.equal(result.stdout.split("\n")[0], USAGE);
  });

  test("--help prints usage and exits 0", () => {
    const result = runCli(["--help"]);
    assert.equal(result.status, 0);
    assert.equal(result.stdout.split("\n")[0], USAGE);
  });

  test("extra args print usage on stderr and exit 1", () => {
    withTempDir((cwd) => {
      const result = runCli(["install", "extra"], { cwd });
      assert.equal(result.status, 1);
      assert.equal(result.stderr.split("\n")[0], USAGE);
      assert.equal(exists(path.join(cwd, ".seh")), false);
    });
  });

  test("unknown command prints error and usage on stderr", () => {
    withTempDir((cwd) => {
      const result = runCli(["status"], { cwd });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Unknown command: status/);
      assert.ok(result.stderr.includes(USAGE), result.stderr);
      assert.equal(exists(path.join(cwd, ".seh")), false);
    });
  });
});

describe("seh install", () => {
  test("copies payload dirs under the same names, VERSION, and project skill", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg, { version: "9.8.7" });
      fs.mkdirSync(path.join(pkg, "agents", "nested"), { recursive: true });
      fs.writeFileSync(path.join(pkg, "agents", "nested", "deep.txt"), "nested\n");

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);

      for (const name of PAYLOAD_DIRS) {
        assert.equal(
          read(path.join(project, ".seh", name, "marker.txt")),
          `${name}\n`
        );
      }
      assert.equal(
        read(path.join(project, ".seh", "agents", "nested", "deep.txt")),
        "nested\n"
      );
      assert.equal(read(path.join(project, ".seh", "VERSION")), "9.8.7\n");
      assert.equal(
        read(path.join(project, ".claude", "skills", "_setit", "SKILL.md")),
        "# setup\n"
      );
      assert.equal(
        read(path.join(project, ".cursor", "skills", "_setit", "SKILL.md")),
        "# setup\n"
      );
      assert.equal(
        read(path.join(project, ".opencode", "skills", "_setit", "SKILL.md")),
        "# setup\n"
      );
      assert.equal(
        exists(path.join(project, ".seh", "references", "hosts.json")),
        true
      );
      assert.equal(
        exists(
          path.join(project, ".seh", "references", "opencode-check-update.js")
        ),
        true
      );
    });
  });

  test("does not copy colocated *.test.js files into .seh", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      fs.writeFileSync(path.join(pkg, "scripts", "start-task.test.js"), "test\n");
      fs.writeFileSync(path.join(pkg, "scripts", "start-task.test.mjs"), "test\n");
      fs.writeFileSync(path.join(pkg, "scripts", "start-task.test.cjs"), "test\n");
      fs.writeFileSync(path.join(pkg, "agents", "architect.test.js"), "test\n");

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(exists(path.join(project, ".seh", "scripts", "marker.txt")), true);
      assert.equal(
        exists(path.join(project, ".seh", "scripts", "start-task.test.js")),
        false
      );
      assert.equal(
        exists(path.join(project, ".seh", "scripts", "start-task.test.mjs")),
        false
      );
      assert.equal(
        exists(path.join(project, ".seh", "scripts", "start-task.test.cjs")),
        false
      );
      assert.equal(
        exists(path.join(project, ".seh", "agents", "architect.test.js")),
        false
      );
    });
  });

  test("skips a missing payload directory without failing", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg, {
        payload: PAYLOAD_DIRS.filter((n) => n !== "packs"),
      });

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(exists(path.join(project, ".seh", "packs")), false);
      assert.equal(exists(path.join(project, ".seh", "agents", "marker.txt")), true);
    });
  });

  test("fails when references/hosts.json is missing", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      fs.rmSync(path.join(pkg, "references", "hosts.json"));

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /missing package file at references\/hosts\.json/);
    });
  });

  test("fails when references/opencode-check-update.js is missing", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      fs.rmSync(path.join(pkg, "references", "opencode-check-update.js"));

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 1);
      assert.match(
        result.stderr,
        /missing package file at references\/opencode-check-update\.js/
      );
    });
  });

  test("fails when skills/setit is missing", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg, { setupSkill: false });

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /missing package skill at skills\/setit/);
    });
  });

  test("second install replaces trees instead of duplicating", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);

      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      fs.writeFileSync(path.join(project, ".seh", "agents", "stale.txt"), "old\n");
      fs.writeFileSync(path.join(pkg, "agents", "marker.txt"), "new\n");

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(read(path.join(project, ".seh", "agents", "marker.txt")), "new\n");
      assert.equal(exists(path.join(project, ".seh", "agents", "stale.txt")), false);
    });
  });

  test("prints a /_setit reminder when harness.config.json exists and does not generate live files", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      fs.writeFileSync(
        path.join(project, "harness.config.json"),
        `${JSON.stringify({ agents: { baseBranch: "dev" } })}\n`
      );

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /Run \/_setit to apply the new templates/);
      assert.equal(read(path.join(project, ".seh", "VERSION")), "1.2.3\n");
      assert.equal(exists(path.join(project, ".seh", "agents", "marker.txt")), true);
      assert.equal(exists(path.join(project, ".claude", "agents")), false);
      assert.equal(exists(path.join(project, ".cursor", "agents")), false);
      assert.equal(exists(path.join(project, ".opencode", "agents")), false);
      assert.equal(
        read(path.join(project, "harness.config.json")),
        `${JSON.stringify({ agents: { baseBranch: "dev" } })}\n`
      );
    });
  });

  test("names subdirectories with their own seh files, and only those", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      const repo = (name, files, git = true) => {
        const dir = path.join(project, name);
        fs.mkdirSync(path.join(dir, ".seh"), { recursive: true });
        for (const file of files) writeFile(dir, file, "{}\n");
        if (git) assert.equal(spawnSync("git", ["init", "-q", dir]).status, 0);
      };
      repo("shop", ["harness.config.json"]);
      repo("noconfig", []);
      repo("nogit", ["harness.config.json"], false);
      repo("sub", ["harness.config.json"]);
      writeFile(project, ".gitmodules", '[submodule "sub"]\n\tpath = sub\n\turl = x\n');

      const first = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(first.status, 0, first.stderr);
      assert.match(first.stdout, /below this directory: shop\/\. /);
      assert.doesNotMatch(first.stdout, /move it away/);

      writeFile(project, "harness.config.json", "{}\n");
      assert.match(runCli(["install"], { cwd: project, packageRoot: pkg }).stdout, /move it away/);

      const script = spawnSync(process.execPath, [path.join(REPO_ROOT, "scripts", "workspace.cjs"), "own-seh", project], {
        encoding: "utf8",
      });
      assert.equal(script.status, 0, script.stdout);
      assert.equal(script.stdout, "shop\n");

      writeFile(project, "seh.workspace.json", "{}\n");
      assert.doesNotMatch(runCli(["install"], { cwd: project, packageRoot: pkg }).stdout, /below this directory/);
    });
  });

  test("copies the session fan-out reference and host spawn adapters unchanged", () => {
    withTempDir((project) => {
      const result = runCli(["install"], { cwd: project, packageRoot: REPO_ROOT });
      assert.equal(result.status, 0, result.stderr);
      const refDir = path.join(project, ".seh", "references");
      assert.equal(exists(path.join(refDir, "session-fanout.md")), true);
      const copied = fs.readFileSync(path.join(refDir, "hosts.json"), "utf8");
      const source = fs.readFileSync(path.join(REPO_ROOT, "references", "hosts.json"), "utf8");
      assert.equal(copied, source);
      const spawn = Object.fromEntries(
        JSON.parse(copied).hosts.map((h) => [h.id, h.sessionSpawn])
      );
      assert.deepEqual(spawn, {
        "claude-code": "start_session",
        cursor: "manual",
        opencode: "manual",
        codex: "manual",
        omp: "manual",
      });
    });
  });

  test("copies the orchestration contract with the prefix rendered", () => {
    withTempDir((project) => {
      const result = runCli(["install"], { cwd: project, packageRoot: REPO_ROOT });
      assert.equal(result.status, 0, result.stderr);
      const installed = path.join(project, ".seh", "references", "orchestration.md");
      assert.equal(exists(installed), true);
      const source = read(path.join(REPO_ROOT, "references", "orchestration.md"));
      assert.ok(source.includes("{{prefix}}"));
      assert.equal(read(installed), source.replaceAll("{{prefix}}", "_"));
    });
  });

  test("installs the Designer agent and ships hosts.json designer suggestions equal to the implementer's", () => {
    withTempDir((project) => {
      const result = runCli(["install"], { cwd: project, packageRoot: REPO_ROOT });
      assert.equal(result.status, 0, result.stderr);
      const installed = path.join(project, ".seh", "agents", "designer.md");
      assert.equal(exists(installed), true);
      const source = read(path.join(REPO_ROOT, "agents", "designer.md"));
      assert.ok(source.includes("{{prefix}}"));
      assert.equal(read(installed), source.replaceAll("{{prefix}}", "_"));
      const hosts = JSON.parse(
        read(path.join(project, ".seh", "references", "hosts.json"))
      ).hosts;
      assert.ok(hosts.length >= 4);
      for (const h of hosts) {
        assert.ok(h.modelSuggest.implementer, `${h.id} has an implementer suggestion`);
        assert.equal(h.modelSuggest.designer, h.modelSuggest.implementer, h.id);
      }
    });
  });

  test("config skeleton lists the designer role for every host and has no Designer switch", () => {
    const cfg = JSON.parse(read(path.join(REPO_ROOT, "references", "harness.config.json")));
    const hosts = JSON.parse(read(path.join(REPO_ROOT, "references", "hosts.json"))).hosts;
    assert.deepEqual(
      Object.keys(cfg.agents.roles.designer.model).sort(),
      hosts.map((h) => h.id).sort()
    );
    // Old configs may still hold the key; the default config must never write it.
    assert.equal(cfg.agents.designer?.enabled, undefined);
  });

  test("installs the ux-a11y pack: every rule file scoped by paths, no test files", () => {
    withTempDir((project) => {
      const result = runCli(["install"], { cwd: project, packageRoot: REPO_ROOT });
      assert.equal(result.status, 0, result.stderr);
      const dir = path.join(project, ".seh", "packs", "ux-a11y");
      const files = fs.readdirSync(dir).sort();
      assert.deepEqual(files, ["a11y.md", "react-native.md", "states.md", "touch-i18n.md"]);
      for (const f of files) {
        const body = read(path.join(dir, f));
        assert.match(body, /^---\npaths:\n(  - ".+"\n)+---\n/, f);
        assert.equal(body, read(path.join(REPO_ROOT, "packs", "ux-a11y", f)), f);
      }
    });
  });

  test("installs the dotnet packs: every rule file scoped by paths, no test files", () => {
    const expected = {
      csharp: ["language.md", "project.md", "tests.md"],
      aspnetcore: ["blazor.md", "tests.md", "web.md"],
      efcore: ["data.md"],
    };
    withTempDir((project) => {
      const result = runCli(["install"], { cwd: project, packageRoot: REPO_ROOT });
      assert.equal(result.status, 0, result.stderr);
      for (const [pack, list] of Object.entries(expected)) {
        const dir = path.join(project, ".seh", "packs", pack);
        const files = fs.readdirSync(dir).sort();
        assert.deepEqual(files, list, pack);
        for (const f of files) {
          const body = read(path.join(dir, f));
          assert.match(body, /^---\npaths:\n(  - ".+"\n)+---\n\n# .+\n/, `${pack}/${f}`);
          assert.equal(body, read(path.join(REPO_ROOT, "packs", pack, f)), `${pack}/${f}`);
        }
      }
      for (const f of ["a11y.md", "states.md", "touch-i18n.md"]) {
        const body = read(path.join(project, ".seh", "packs", "ux-a11y", f));
        assert.match(body, /  - "\*\*\/\*\.razor"\n  - "\*\*\/\*\.cshtml"\n/, f);
      }
    });
  });

  test("installs the docs packs: every rule file scoped to docs paths, never repo-wide markdown", () => {
    const expected = {
      docs: ["content.md", "structure.md"],
      mkdocs: ["site.md"],
      docusaurus: ["site.md"],
    };
    withTempDir((project) => {
      const result = runCli(["install"], { cwd: project, packageRoot: REPO_ROOT });
      assert.equal(result.status, 0, result.stderr);
      for (const [pack, list] of Object.entries(expected)) {
        const dir = path.join(project, ".seh", "packs", pack);
        const files = fs.readdirSync(dir).sort();
        assert.deepEqual(files, list, pack);
        for (const f of files) {
          const body = read(path.join(dir, f));
          const head = body.match(/^---\npaths:\n((?:  - ".+"\n)+)---\n\n# .+\n/);
          assert.ok(head, `${pack}/${f}`);
          for (const glob of head[1].match(/"[^"]+"/g)) {
            assert.doesNotMatch(glob, /^"(\*|[^"]*\{)/, `${pack}/${f}: ${glob}`);
          }
          assert.equal(body, read(path.join(REPO_ROOT, "packs", pack, f)), `${pack}/${f}`);
        }
      }
    });
  });

  test("install prints a confirmation naming the project folder and the next step", () => {
    withTempDir((project) => {
      const result = runCli(["install"], { cwd: project, packageRoot: REPO_ROOT });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /seh install: OK \S+ in .*/);
      assert.ok(result.stdout.includes(path.basename(project)), result.stdout);
      assert.match(result.stdout, /\/_setit/);
    });
  });

  test("installed fanout-plan runs from .seh/scripts and plans a fan-out", () => {
    withTempDir((project) => {
      const result = runCli(["install"], { cwd: project, packageRoot: REPO_ROOT });
      assert.equal(result.status, 0, result.stderr);
      const planner = path.join(project, ".seh", "scripts", "fanout-plan");
      const run = require("child_process").spawnSync(
        "sh",
        [planner, "--skill", "doit", "--keys", "IN-7,IN-9", "--depends", "IN-9:IN-7"],
        { cwd: project, encoding: "utf8" }
      );
      assert.equal(run.status, 0, run.stderr);
      assert.match(run.stdout, /^OK\nmode: parallel\nmax: 4\nready: IN-7\nwaiting: IN-9 after IN-7\n/);
    });
  });

  test("copied entry-point scripts stay executable", () => {
    withTempDir((project) => {
      const result = runCli(["install"], { cwd: project, packageRoot: REPO_ROOT });
      assert.equal(result.status, 0, result.stderr);
      // Every extensionless file in scripts/ is a command skills invoke directly.
      const entryPoints = fs
        .readdirSync(path.join(REPO_ROOT, "scripts"))
        .filter((name) => !name.includes("."));
      for (const name of ["start-task", "jira", "ado", "check-update"]) {
        assert.ok(entryPoints.includes(name), name);
      }
      for (const name of entryPoints) {
        const mode = fs.statSync(path.join(project, ".seh", "scripts", name)).mode;
        assert.notEqual(mode & 0o111, 0, name);
      }
      assert.equal(
        exists(path.join(project, ".seh", "scripts", "start-task.test.js")),
        false
      );
      assert.equal(
        exists(path.join(project, ".seh", "scripts", "lib.test.js")),
        false
      );
    });
  });

  test("creates .gitignore with .seh/ and credentials when the file is missing", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(
        read(path.join(project, ".gitignore")),
        ".seh/local/\nharness.credentials.local.json\nharness.config.local.json\n"
      );
    });
  });

  test("appends missing gitignore entries without rewriting other lines", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      fs.writeFileSync(path.join(project, ".gitignore"), "node_modules/\n*.log");

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(
        read(path.join(project, ".gitignore")),
        "node_modules/\n*.log\n.seh/local/\nharness.credentials.local.json\nharness.config.local.json\n"
      );
    });
  });

  test("drops every .seh/ tree form, keeps other lines in order, and appends the per-clone entries", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);

      for (const existing of [".seh", ".seh/", "/.seh", "/.seh/"]) {
        const before = `node_modules/\n${existing}\n*.log\n`;
        fs.writeFileSync(path.join(project, ".gitignore"), before);
        const result = runCli(["install"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(
          read(path.join(project, ".gitignore")),
          "node_modules/\n*.log\n.seh/local/\nharness.credentials.local.json\nharness.config.local.json\n",
          existing
        );
        assert.match(result.stdout, /removed `\.seh\/` from \.gitignore/, existing);
      }
    });
  });

  test("install keeps a user-owned .seh/ rule and warns about it", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      const body = "node_modules/\n.seh/**\n";
      fs.writeFileSync(path.join(project, ".gitignore"), body);

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(
        read(path.join(project, ".gitignore")),
        `${body}.seh/local/\nharness.credentials.local.json\nharness.config.local.json\n`
      );
      assert.match(result.stdout, /still ignores \.seh\/ files/);
    });
  });

  test("install removes the old update-check cache from .seh/ root", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      fs.mkdirSync(path.join(project, ".seh"));
      fs.writeFileSync(path.join(project, ".seh", "update-check.json"), '{"checkedAt":1,"latest":"9.9.9"}\n');

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(exists(path.join(project, ".seh", "update-check.json")), false);
    });
  });

  test("appends .seh/local/ when .gitignore already ignores credentials", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      const body = "node_modules/\nharness.credentials.local.json\n";
      fs.writeFileSync(path.join(project, ".gitignore"), body);

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(read(path.join(project, ".gitignore")), `${body}.seh/local/\nharness.config.local.json\n`);
    });
  });

  test("does not duplicate credentials when already ignored with a leading slash", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      const body = "node_modules/\n/harness.credentials.local.json\n";
      fs.writeFileSync(path.join(project, ".gitignore"), body);

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(read(path.join(project, ".gitignore")), `${body}.seh/local/\nharness.config.local.json\n`);
    });
  });

  test("does not rewrite .gitignore when all owned entries are already present", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      const body = "/.seh/local/\n/harness.credentials.local.json\n/harness.config.local.json\nnode_modules/\n";
      fs.writeFileSync(path.join(project, ".gitignore"), body);

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(read(path.join(project, ".gitignore")), body);
    });
  });

  test("after install, a local override and the generated agent files leave git status clean", () => {
    withTempDir((project) => {
      initGitRepo(project, { config: false });
      assert.equal(runCli(["install"], { cwd: project }).status, 0);
      writeFile(project, "harness.config.json", "{}\n");
      git(project, ["add", "-A"]);
      git(project, ["commit", "-m", "setup"]);

      const written = ["harness.config.local.json"];
      for (const role of ["architect", "designer", "implementer", "consultant", "reviewer", "critic"]) {
        for (const dir of [".claude", ".cursor", ".opencode", ".omp"]) {
          written.push(`${dir}/agents/${role}.md`);
        }
        written.push(`.codex/agents/${role}.toml`);
      }
      for (const rel of written) {
        writeFile(project, rel, "model: mine\n");
      }
      assert.equal(git(project, ["status", "--porcelain", "--untracked-files=all"]).stdout, "");
      // Only seh's six agents are ignored, not the user's own.
      writeFile(project, ".claude/agents/my-own.md", "mine\n");
      assert.match(git(project, ["status", "--porcelain", "--untracked-files=all"]).stdout, /my-own\.md/);
    });
  });

  test("merges a session-start check-update hook into each host hooks file", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);

      const claude = JSON.parse(read(path.join(project, ".claude", "settings.json")));
      assert.equal(claude.hooks.SessionStart.length, 1);
      assert.equal(claude.hooks.SessionStart[0].matcher, "startup");
      assert.equal(
        claude.hooks.SessionStart[0].hooks[0].command,
        ".seh/scripts/check-update --host claude-code"
      );

      const cursor = JSON.parse(read(path.join(project, ".cursor", "hooks.json")));
      assert.equal(cursor.version, 1);
      assert.equal(cursor.hooks.sessionStart.length, 1);
      assert.equal(
        cursor.hooks.sessionStart[0].command,
        ".seh/scripts/check-update --host cursor"
      );
      assert.equal(cursor.hooks.sessionStart[0].timeout, 5);

      const plugin = read(
        path.join(project, ".opencode", "plugins", "seh-check-update.js")
      );
      assert.match(plugin, /check-update/);
      assert.match(plugin, /"--host", "opencode"/);
      assert.match(plugin, /session\.created/);
    });
  });

  test("installs one run-gate hook per event, upgrades a 3.4.0 file, uninstall keeps foreign hooks", () => {
    withTempDir((project) => {
      const file = path.join(project, ".claude", "settings.json");
      // What 3.4.0 left behind, plus the user's own hooks on the same events.
      const before = {
        hooks: {
          SessionStart: [
            { matcher: "startup", hooks: [{ type: "command", command: ".seh/scripts/check-update --host claude-code" }] },
          ],
          Stop: [{ hooks: [{ type: "command", command: "echo keep-stop" }] }],
          UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo keep-prompt" }] }],
        },
      };
      writeFile(project, ".claude/settings.json", JSON.stringify(before));

      assert.equal(runCli(["install"], { cwd: project }).status, 0);
      assert.equal(runCli(["install"], { cwd: project }).status, 0);
      const commands = (data, event) => data.hooks[event].flatMap((e) => e.hooks.map((h) => h.command));
      const after = JSON.parse(read(file));
      assert.deepEqual(commands(after, "UserPromptSubmit"), [
        "echo keep-prompt",
        '"$CLAUDE_PROJECT_DIR"/.seh/scripts/run-gate prompt --host claude-code',
      ]);
      assert.deepEqual(commands(after, "Stop"), [
        "echo keep-stop",
        '"$CLAUDE_PROJECT_DIR"/.seh/scripts/run-gate check --host claude-code',
      ]);
      assert.equal(after.hooks.SessionStart.length, 1);
      // Codex and Cursor get their own run-gate hooks, without Claude's project variable.
      assert.equal(read(path.join(project, ".codex/hooks.json")).includes("\"$CLAUDE_PROJECT_DIR\""), false);
      assert.equal(read(path.join(project, ".cursor/hooks.json")).includes("run-gate check --host cursor"), true);

      assert.equal(runCli(["uninstall"], { cwd: project }).status, 0);
      assert.deepEqual(JSON.parse(read(file)), {
        hooks: { Stop: before.hooks.Stop, UserPromptSubmit: before.hooks.UserPromptSubmit },
      });
    });
  });

  test("second install does not duplicate the check-update hook", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      const claude = JSON.parse(read(path.join(project, ".claude", "settings.json")));
      assert.equal(claude.hooks.SessionStart.length, 1);
      const cursor = JSON.parse(read(path.join(project, ".cursor", "hooks.json")));
      assert.equal(cursor.hooks.sessionStart.length, 1);
      assert.equal(
        exists(path.join(project, ".opencode", "plugins", "seh-check-update.js")),
        true
      );
      const pluginDir = path.join(project, ".opencode", "plugins");
      assert.deepEqual(fs.readdirSync(pluginDir), ["seh-check-update.js", "seh-run-gate.js"]);
    });
  });

  test("merges check-update into existing host hooks without dropping them", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      fs.mkdirSync(path.join(project, ".claude"), { recursive: true });
      fs.writeFileSync(
        path.join(project, ".claude", "settings.json"),
        `${JSON.stringify({
          permissions: { allow: ["Bash"] },
          hooks: {
            SessionStart: [
              {
                matcher: "startup",
                hooks: [{ type: "command", command: "echo keep-claude" }],
              },
            ],
          },
        })}\n`
      );
      fs.mkdirSync(path.join(project, ".cursor"), { recursive: true });
      fs.writeFileSync(
        path.join(project, ".cursor", "hooks.json"),
        `${JSON.stringify({
          hooks: {
            sessionStart: [{ command: "echo keep-cursor" }],
          },
        })}\n`
      );

      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);

      const claude = JSON.parse(read(path.join(project, ".claude", "settings.json")));
      assert.deepEqual(claude.permissions, { allow: ["Bash"] });
      const claudeCmds = claude.hooks.SessionStart.flatMap((entry) =>
        (entry.hooks || []).map((hook) => hook.command)
      );
      assert.ok(claudeCmds.includes("echo keep-claude"));
      assert.ok(
        claudeCmds.includes(".seh/scripts/check-update --host claude-code")
      );

      const cursor = JSON.parse(read(path.join(project, ".cursor", "hooks.json")));
      assert.equal(cursor.version, 1);
      const cursorCmds = cursor.hooks.sessionStart.map((entry) => entry.command);
      assert.ok(cursorCmds.includes("echo keep-cursor"));
      assert.ok(cursorCmds.includes(".seh/scripts/check-update --host cursor"));
    });
  });
});

describe("setup skill under its previous name", () => {
  const HOST_DIRS = [".claude/skills", ".cursor/skills", ".opencode/skills", ".agents/skills", ".omp/skills"];
  const COMMAND_DIRS = [".opencode/commands", ".omp/commands"];

  function oldPaths(project, prefix) {
    return [
      ...HOST_DIRS.map((dir) => path.join(project, dir, `${prefix}setit-se`, "SKILL.md")),
      ...COMMAND_DIRS.map((dir) => path.join(project, dir, `${prefix}setit-se.md`)),
    ];
  }

  function seed(files) {
    for (const file of files) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, "old\n");
    }
  }

  const renameLines = (stdout) => stdout.split("\n").filter((line) => line.includes("is now"));

  test("a clean install and a reinstall create only the new name and print no rename line", () => {
    withTempDir((project) => {
      for (let run = 0; run < 2; run++) {
        const result = runCli(["install"], { cwd: project });
        assert.equal(result.status, 0, result.stderr);
        assert.deepEqual(renameLines(result.stdout), []);
        for (const dir of HOST_DIRS) {
          assert.equal(exists(path.join(project, dir, "_setit", "SKILL.md")), true, dir);
          assert.equal(exists(path.join(project, dir, "_setit-se")), false, dir);
        }
        const codex = read(path.join(project, ".agents", "skills", "_setit", "SKILL.md"));
        assert.match(codex, /\$_setit(?![A-Za-z0-9_-])/);
        assert.doesNotMatch(codex, /(^|[\s`])\/_setit(?![A-Za-z0-9_-])/m);
      }
    });
  });

  for (const [title, args, next] of [
    ["same prefix", [], "a_"],
    ["new prefix", ["--prefix", "b_"], "b_"],
  ]) {
    test(`install removes the old skill and command (${title}), keeps others and names both commands`, () => {
      withTempDir((project) => {
        assert.equal(runCli(["install", "--prefix", "a_"], { cwd: project }).status, 0);
        const old = oldPaths(project, "a_");
        const foreign = [
          path.join(project, ".claude", "skills", "a_setit-se-mine", "SKILL.md"),
          path.join(project, ".claude", "skills", "zz_setit-se", "SKILL.md"),
          path.join(project, ".omp", "commands", "mine.md"),
        ];
        seed([...old, ...foreign]);
        const result = runCli(["install", ...args], { cwd: project });
        assert.equal(result.status, 0, result.stderr);
        for (const file of old) {
          assert.equal(exists(file), false, file);
        }
        for (const file of foreign) {
          assert.equal(exists(file), true, file);
        }
        assert.deepEqual(renameLines(result.stdout), [`seh install: /a_setit-se is now /${next}setit`]);
        assert.deepEqual(renameLines(runCli(["install"], { cwd: project }).stdout), []);
      });
    });
  }

  test("install also removes the old name under the new prefix", () => {
    withTempDir((project) => {
      assert.equal(runCli(["install", "--prefix", "a_"], { cwd: project }).status, 0);
      const old = oldPaths(project, "b_");
      seed(old);
      const result = runCli(["install", "--prefix", "b_"], { cwd: project });
      for (const file of old) {
        assert.equal(exists(file), false, file);
      }
      assert.deepEqual(renameLines(result.stdout), ["seh install: /b_setit-se is now /b_setit"]);
    });
  });

  test("uninstall removes both names", () => {
    withTempDir((project) => {
      assert.equal(runCli(["install", "--prefix", "a_"], { cwd: project }).status, 0);
      const old = oldPaths(project, "a_");
      seed(old);
      assert.equal(runCli(["uninstall"], { cwd: project }).status, 0);
      for (const file of old) {
        assert.equal(exists(file), false, file);
      }
      for (const dir of HOST_DIRS) {
        assert.equal(exists(path.join(project, dir, "a_setit")), false, dir);
      }
    });
  });
});

describe("seh uninstall", () => {
  test("removes .seh and the setup skill, keeps config and other host files, prunes empty dirs", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      fs.writeFileSync(
        path.join(project, "harness.config.json"),
        `${JSON.stringify({ keep: true })}\n`
      );
      fs.mkdirSync(path.join(project, ".claude", "agents"), { recursive: true });
      fs.writeFileSync(path.join(project, ".claude", "agents", "kept.md"), "live\n");
      fs.mkdirSync(path.join(project, ".claude", "skills", "other-skill"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(project, ".claude", "skills", "other-skill", "SKILL.md"),
        "keep\n"
      );
      fs.mkdirSync(path.join(project, ".cursor", "skills", "other-skill"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(project, ".cursor", "skills", "other-skill", "SKILL.md"),
        "keep-cursor\n"
      );
      fs.mkdirSync(path.join(project, ".cursor", "agents"), { recursive: true });
      fs.writeFileSync(path.join(project, ".cursor", "agents", "kept.md"), "live\n");
      fs.mkdirSync(path.join(project, ".opencode", "skills", "other-skill"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(project, ".opencode", "skills", "other-skill", "SKILL.md"),
        "keep-opencode\n"
      );
      fs.mkdirSync(path.join(project, ".opencode", "agents"), { recursive: true });
      fs.writeFileSync(path.join(project, ".opencode", "agents", "kept.md"), "live\n");
      fs.mkdirSync(path.join(project, ".opencode", "plugins"), { recursive: true });
      fs.writeFileSync(
        path.join(project, ".opencode", "plugins", "keep-other.js"),
        "keep-plugin\n"
      );

      const result = runCli(["uninstall"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(exists(path.join(project, ".seh")), false);
      assert.equal(
        exists(path.join(project, ".claude", "skills", "_setit")),
        false
      );
      assert.equal(
        exists(path.join(project, ".cursor", "skills", "_setit")),
        false
      );
      assert.equal(
        exists(path.join(project, ".opencode", "skills", "_setit")),
        false
      );
      assert.equal(
        exists(path.join(project, ".opencode", "plugins", "seh-check-update.js")),
        false
      );
      assert.equal(
        read(path.join(project, ".claude", "skills", "other-skill", "SKILL.md")),
        "keep\n"
      );
      assert.equal(
        read(path.join(project, ".cursor", "skills", "other-skill", "SKILL.md")),
        "keep-cursor\n"
      );
      assert.equal(
        read(path.join(project, ".opencode", "skills", "other-skill", "SKILL.md")),
        "keep-opencode\n"
      );
      assert.equal(
        read(path.join(project, ".opencode", "plugins", "keep-other.js")),
        "keep-plugin\n"
      );
      assert.equal(exists(path.join(project, ".claude", "agents", "kept.md")), true);
      assert.equal(exists(path.join(project, ".cursor", "agents", "kept.md")), true);
      assert.equal(exists(path.join(project, ".opencode", "agents", "kept.md")), true);
      assert.equal(
        read(path.join(project, "harness.config.json")),
        `${JSON.stringify({ keep: true })}\n`
      );
      assert.equal(
        read(path.join(project, ".gitignore")),
        ".seh/local/\nharness.credentials.local.json\nharness.config.local.json\n"
      );
    });
  });

  test("prunes empty host dirs after removing the only skill", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);

      const result = runCli(["uninstall"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(exists(path.join(project, ".claude")), false);
      assert.equal(exists(path.join(project, ".cursor")), false);
      assert.equal(exists(path.join(project, ".opencode")), false);
    });
  });

  test("removes only the check-update hook and keeps other host hook commands", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      fs.mkdirSync(path.join(project, ".claude"), { recursive: true });
      fs.writeFileSync(
        path.join(project, ".claude", "settings.json"),
        `${JSON.stringify({
          permissions: { defaultMode: "acceptEdits" },
          hooks: {
            SessionStart: [
              {
                matcher: "startup",
                hooks: [{ type: "command", command: "echo keep-claude" }],
              },
            ],
          },
        })}\n`
      );
      fs.mkdirSync(path.join(project, ".cursor"), { recursive: true });
      fs.writeFileSync(
        path.join(project, ".cursor", "hooks.json"),
        `${JSON.stringify({
          version: 1,
          hooks: {
            sessionStart: [{ command: "echo keep-cursor" }],
          },
        })}\n`
      );
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);

      const result = runCli(["uninstall"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);

      const claude = JSON.parse(read(path.join(project, ".claude", "settings.json")));
      assert.equal(claude.permissions.defaultMode, "acceptEdits");
      assert.equal(
        claude.hooks.SessionStart[0].hooks[0].command,
        "echo keep-claude"
      );
      const claudeDump = JSON.stringify(claude);
      assert.equal(claudeDump.includes("check-update"), false);

      const cursor = JSON.parse(read(path.join(project, ".cursor", "hooks.json")));
      assert.equal(cursor.hooks.sessionStart[0].command, "echo keep-cursor");
      assert.equal(JSON.stringify(cursor).includes("check-update"), false);
      assert.equal(
        exists(path.join(project, ".opencode", "plugins", "seh-check-update.js")),
        false
      );
    });
  });

  describe("codex host", () => {
    function setup(root) {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      return { pkg, project };
    }
    const hooksPath = (project) => path.join(project, ".codex", "hooks.json");

    test("install writes the setup skill under .agents/skills with the stored prefix, no commands dir", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        const result = runCli(["install", "--prefix", "zx_"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        const skill = path.join(project, ".agents", "skills", "zx_setit", "SKILL.md");
        assert.equal(exists(skill), true);
        assert.equal(exists(path.join(project, ".agents", "skills", "_setit")), false);
        assert.equal(exists(path.join(project, ".codex", "commands")), false);
        assert.equal(exists(path.join(project, ".codex", "skills")), false);
      });
    });

    test("hook is SessionStart with matcher startup|resume; Claude keeps matcher startup", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
        const codex = JSON.parse(read(hooksPath(project)));
        assert.deepEqual(codex, {
          hooks: {
            SessionStart: [
              {
                matcher: "startup|resume",
                hooks: [{ type: "command", command: ".seh/scripts/check-update --host codex" }],
              },
            ],
            UserPromptSubmit: [{ hooks: [{ type: "command", command: ".seh/scripts/run-gate prompt --host codex" }] }],
            Stop: [{ hooks: [{ type: "command", command: ".seh/scripts/run-gate check --host codex" }] }],
          },
        });
        const claude = JSON.parse(read(path.join(project, ".claude", "settings.json")));
        assert.equal(claude.hooks.SessionStart[0].matcher, "startup");
      });
    });

    test("setup skill text and next-step line use the row's invokePrefix; other hosts keep /", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        fs.writeFileSync(
          path.join(pkg, "skills", "setit", "SKILL.md"),
          "---\nname: setit\ndescription: x\n---\nRun /{{prefix}}doit, see .seh/x/{{prefix}}doit, /skills, /other.\n"
        );
        const hostsFile = path.join(pkg, "references", "hosts.json");
        const table = JSON.parse(read(hostsFile));
        for (const h of table.hosts) if (h.id === "codex") h.invokePrefix = "%";
        fs.writeFileSync(hostsFile, JSON.stringify(table));
        const result = runCli(["install", "--prefix", "zx_"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        assert.match(
          read(path.join(project, ".agents", "skills", "zx_setit", "SKILL.md")),
          /Run %zx_doit, see \.seh\/x\/zx_doit, \/skills, \/other\./
        );
        assert.match(
          read(path.join(project, ".claude", "skills", "zx_setit", "SKILL.md")),
          /Run \/zx_doit, see/
        );
        assert.match(result.stdout, /Next: run \/zx_setit in the project\. In codex type %zx_setit instead\./);
      });
    });

    test("designit is an invoke skill: its slash form gets the row's invokePrefix; plain words stay", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        fs.writeFileSync(
          path.join(pkg, "skills", "setit", "SKILL.md"),
          "---\nname: setit\ndescription: x\n---\nRun /{{prefix}}designit then /{{prefix}}planit; not /{{prefix}}designitx or /designit-x.\n"
        );
        const hostsFile = path.join(pkg, "references", "hosts.json");
        const table = JSON.parse(read(hostsFile));
        for (const h of table.hosts) if (h.id === "codex") h.invokePrefix = "$";
        fs.writeFileSync(hostsFile, JSON.stringify(table));
        const result = runCli(["install", "--prefix", "q_"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        assert.match(
          read(path.join(project, ".agents", "skills", "q_setit", "SKILL.md")),
          /Run \$q_designit then \$q_planit; not \/q_designitx or \/designit-x\./
        );
        assert.match(
          read(path.join(project, ".claude", "skills", "q_setit", "SKILL.md")),
          /Run \/q_designit then \/q_planit;/
        );
      });
    });

    test("scopeit is an invoke skill: its slash form gets the row's invokePrefix", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        fs.writeFileSync(
          path.join(pkg, "skills", "setit", "SKILL.md"),
          "---\nname: setit\ndescription: x\n---\nRun /{{prefix}}scopeit; not /{{prefix}}scopeitx.\n"
        );
        const hostsFile = path.join(pkg, "references", "hosts.json");
        const table = JSON.parse(read(hostsFile));
        for (const h of table.hosts) if (h.id === "codex") h.invokePrefix = "$";
        fs.writeFileSync(hostsFile, JSON.stringify(table));
        const result = runCli(["install", "--prefix", "q_"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        assert.match(read(path.join(project, ".agents", "skills", "q_setit", "SKILL.md")), /Run \$q_scopeit; not \/q_scopeitx\./);
        assert.match(read(path.join(project, ".claude", "skills", "q_setit", "SKILL.md")), /Run \/q_scopeit;/);
      });
    });

    test("testit is an invoke skill: its slash form gets the row's invokePrefix", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        fs.writeFileSync(
          path.join(pkg, "skills", "setit", "SKILL.md"),
          "---\nname: setit\ndescription: x\n---\nRun /{{prefix}}testit; not /{{prefix}}testitx.\n"
        );
        const hostsFile = path.join(pkg, "references", "hosts.json");
        const table = JSON.parse(read(hostsFile));
        for (const h of table.hosts) if (h.id === "codex") h.invokePrefix = "$";
        fs.writeFileSync(hostsFile, JSON.stringify(table));
        const result = runCli(["install", "--prefix", "q_"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        assert.match(read(path.join(project, ".agents", "skills", "q_setit", "SKILL.md")), /Run \$q_testit; not \/q_testitx\./);
        assert.match(read(path.join(project, ".claude", "skills", "q_setit", "SKILL.md")), /Run \/q_testit;/);
      });
    });

    test("startit is an invoke skill: its slash form gets the row's invokePrefix", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        fs.writeFileSync(
          path.join(pkg, "skills", "setit", "SKILL.md"),
          "---\nname: setit\ndescription: x\n---\nRun /{{prefix}}startit; not /{{prefix}}startitx.\n"
        );
        const hostsFile = path.join(pkg, "references", "hosts.json");
        const table = JSON.parse(read(hostsFile));
        for (const h of table.hosts) if (h.id === "codex") h.invokePrefix = "$";
        fs.writeFileSync(hostsFile, JSON.stringify(table));
        const result = runCli(["install", "--prefix", "q_"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        assert.match(read(path.join(project, ".agents", "skills", "q_setit", "SKILL.md")), /Run \$q_startit; not \/q_startitx\./);
        assert.match(read(path.join(project, ".claude", "skills", "q_setit", "SKILL.md")), /Run \/q_startit;/);
      });
    });

    test("moveit is an invoke skill: its slash form gets the row's invokePrefix", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        fs.writeFileSync(
          path.join(pkg, "skills", "setit", "SKILL.md"),
          "---\nname: setit\ndescription: x\n---\nRun /{{prefix}}moveit; not /{{prefix}}moveitx.\n"
        );
        const hostsFile = path.join(pkg, "references", "hosts.json");
        const table = JSON.parse(read(hostsFile));
        for (const h of table.hosts) if (h.id === "codex") h.invokePrefix = "$";
        fs.writeFileSync(hostsFile, JSON.stringify(table));
        const result = runCli(["install", "--prefix", "q_"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        assert.match(read(path.join(project, ".agents", "skills", "q_setit", "SKILL.md")), /Run \$q_moveit; not \/q_moveitx\./);
        assert.match(read(path.join(project, ".claude", "skills", "q_setit", "SKILL.md")), /Run \/q_moveit;/);
      });
    });

    test("learnthelesson is an invoke skill: its slash form gets the row's invokePrefix", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        fs.writeFileSync(
          path.join(pkg, "skills", "setit", "SKILL.md"),
          "---\nname: setit\ndescription: x\n---\nRun /{{prefix}}learnthelesson; not /{{prefix}}learnthelessonx.\n"
        );
        const hostsFile = path.join(pkg, "references", "hosts.json");
        const table = JSON.parse(read(hostsFile));
        for (const h of table.hosts) if (h.id === "codex") h.invokePrefix = "$";
        fs.writeFileSync(hostsFile, JSON.stringify(table));
        const result = runCli(["install", "--prefix", "q_"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        assert.match(
          read(path.join(project, ".agents", "skills", "q_setit", "SKILL.md")),
          /Run \$q_learnthelesson; not \/q_learnthelessonx\./
        );
        for (const dir of [".claude", ".cursor", ".opencode"]) {
          assert.match(read(path.join(project, dir, "skills", "q_setit", "SKILL.md")), /Run \/q_learnthelesson;/, dir);
        }
      });
    });

    test("hook matcher comes from the row, not a hardcoded value", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        const hostsFile = path.join(pkg, "references", "hosts.json");
        const table = JSON.parse(read(hostsFile));
        for (const h of table.hosts) if (h.id === "codex") h.hooksMatcher = "clear|fork";
        fs.writeFileSync(hostsFile, JSON.stringify(table));
        assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
        assert.equal(JSON.parse(read(hooksPath(project))).hooks.SessionStart[0].matcher, "clear|fork");
      });
    });

    test("merges beside a foreign hook and keeps unrelated keys; second install is idempotent", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        fs.mkdirSync(path.join(project, ".codex"));
        fs.writeFileSync(
          hooksPath(project),
          JSON.stringify({
            description: "mine",
            hooks: {
              SessionStart: [
                { matcher: "clear", hooks: [{ type: "command", command: "echo foreign" }] },
              ],
              Stop: [{ hooks: [{ type: "command", command: "echo stop" }] }],
            },
          })
        );
        assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
        assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
        const data = JSON.parse(read(hooksPath(project)));
        assert.equal(data.description, "mine");
        assert.equal(data.hooks.Stop[0].hooks[0].command, "echo stop");
        assert.equal(data.hooks.SessionStart.length, 2);
        assert.equal(data.hooks.SessionStart[0].hooks[0].command, "echo foreign");
        assert.equal(data.hooks.SessionStart[1].hooks[0].command, ".seh/scripts/check-update --host codex");
      });
    });

    test("uninstall removes only seh entries: foreign hook and foreign skills survive", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        fs.mkdirSync(path.join(project, ".codex"));
        fs.writeFileSync(
          hooksPath(project),
          JSON.stringify({
            hooks: {
              SessionStart: [
                { matcher: "clear", hooks: [{ type: "command", command: "echo foreign" }] },
              ],
            },
          })
        );
        const foreign = path.join(project, ".agents", "skills", "other-tool", "SKILL.md");
        fs.mkdirSync(path.dirname(foreign), { recursive: true });
        fs.writeFileSync(foreign, "keep me\n");
        assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
        const result = runCli(["uninstall"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(read(foreign), "keep me\n");
        assert.equal(exists(path.join(project, ".agents", "skills", "_setit")), false);
        const data = JSON.parse(read(hooksPath(project)));
        assert.equal(data.hooks.SessionStart.length, 1);
        assert.equal(data.hooks.SessionStart[0].hooks[0].command, "echo foreign");
      });
    });

    test("uninstall in a clean project leaves no .agents or .codex dirs", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
        assert.equal(runCli(["uninstall"], { cwd: project, packageRoot: pkg }).status, 0);
        assert.equal(exists(path.join(project, ".agents")), false);
        assert.equal(exists(path.join(project, ".codex")), false);
      });
    });

    test("rejects an empty hooksMatcher in the host table", () => {
      withTempDir((root) => {
        const { pkg, project } = setup(root);
        const hostsFile = path.join(pkg, "references", "hosts.json");
        const table = JSON.parse(read(hostsFile));
        for (const h of table.hosts) if (h.id === "codex") h.hooksMatcher = "";
        fs.writeFileSync(hostsFile, JSON.stringify(table));
        const result = runCli(["install"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 1);
        assert.match(result.stderr, /hooksMatcher/);
      });
    });
  });

  test("second uninstall is idempotent", () => {
    withTempDir((root) => {
      const pkg = path.join(root, "pkg");
      const project = path.join(root, "project");
      fs.mkdirSync(pkg);
      fs.mkdirSync(project);
      makePackageRoot(pkg);
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(runCli(["uninstall"], { cwd: project, packageRoot: pkg }).status, 0);
      const result = runCli(["uninstall"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(exists(path.join(project, ".seh")), false);
      assert.equal(exists(path.join(project, ".claude")), false);
      assert.equal(exists(path.join(project, ".cursor")), false);
      assert.equal(exists(path.join(project, ".opencode")), false);
    });
  });
});

describe("omp host", () => {
  const TEMPLATE = path.join(REPO_ROOT, "references", "omp-check-update.js");

  function setup(root) {
    const pkg = path.join(root, "pkg");
    const project = path.join(root, "project");
    fs.mkdirSync(pkg);
    fs.mkdirSync(project);
    makePackageRoot(pkg);
    return { pkg, project };
  }

  function editHost(pkg, id, change) {
    const hostsPath = path.join(pkg, "references", "hosts.json");
    const data = JSON.parse(read(hostsPath));
    const host = data.hosts.find((h) => h.id === id);
    change(host);
    fs.writeFileSync(hostsPath, `${JSON.stringify(data, null, 2)}\n`);
  }

  test("install with a non-default prefix writes OMP skill, command and extension; OpenCode keeps its own command", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      const result = runCli(["install", "--prefix", "x_"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);

      assert.equal(exists(path.join(project, ".omp", "skills", "x_setit", "SKILL.md")), true);
      const command = read(path.join(project, ".omp", "commands", "x_setit.md"));
      assert.match(command, /^Host: `omp` /m);
      assert.match(command, /\$ARGUMENTS/);
      assert.equal(
        read(path.join(project, ".omp", "extensions", "seh-check-update.js")),
        read(TEMPLATE)
      );
      assert.match(
        read(path.join(project, ".opencode", "commands", "x_setit.md")),
        /^Host: `opencode` /m
      );
    });
  });

  test("the installed agent-command helper names the setup skill with the install prefix", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      fs.copyFileSync(
        path.join(REPO_ROOT, "references", "omp-adapters.cjs"),
        path.join(pkg, "references", "omp-adapters.cjs")
      );
      const result = runCli(["install", "--prefix", "x_"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);

      const run = spawnSync(
        process.execPath,
        [
          path.join(project, ".seh", "references", "omp-adapters.cjs"),
          "agent-command",
          path.join(REPO_ROOT, "agents", "architect.md"),
        ],
        { encoding: "utf8" }
      );
      assert.equal(run.status, 0, run.stderr);
      assert.match(run.stdout, /^Host: `omp` \(agent command written by \/x_setit\)\.$/m);
      assert.equal(run.stdout.includes("{{prefix}}"), false);
    });
  });

  test("reinstall is idempotent: same bytes, no duplicate files", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      const ext = path.join(project, ".omp", "extensions", "seh-check-update.js");
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      const first = read(ext);
      const firstCommands = fs.readdirSync(path.join(project, ".omp", "commands")).sort();
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(read(ext), first);
      assert.equal(read(ext), read(TEMPLATE));
      assert.deepEqual(
        fs.readdirSync(path.join(project, ".omp", "commands")).sort(),
        firstCommands
      );
      assert.deepEqual(fs.readdirSync(path.join(project, ".omp", "extensions")), [
        "seh-check-update.js",
        "seh-run-gate.js",
      ]);
    });
  });

  test("reinstall leaves a user-modified extension file alone", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      const ext = path.join(project, ".omp", "extensions", "seh-check-update.js");
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      fs.writeFileSync(ext, "// my own hook\n");
      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(read(ext), "// my own hook\n");
      assert.match(result.stdout, /is not seh's file; left unchanged/);
    });
  });

  test("uninstall removes the three OMP install-owned paths and keeps user and other .omp content", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      assert.equal(
        runCli(["install", "--prefix", "x_"], { cwd: project, packageRoot: pkg }).status,
        0
      );
      fs.mkdirSync(path.join(project, ".omp", "extensions"), { recursive: true });
      fs.writeFileSync(path.join(project, ".omp", "extensions", "mine.js"), "keep\n");
      fs.writeFileSync(path.join(project, ".omp", "settings.json"), "{\"keep\":true}\n");
      fs.mkdirSync(path.join(project, ".omp", "rules"), { recursive: true });
      fs.writeFileSync(path.join(project, ".omp", "rules", "mine.mdc"), "keep\n");

      const result = runCli(["uninstall"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);

      assert.equal(exists(path.join(project, ".omp", "skills", "x_setit")), false);
      assert.equal(exists(path.join(project, ".omp", "commands", "x_setit.md")), false);
      assert.equal(exists(path.join(project, ".omp", "extensions", "seh-check-update.js")), false);
      assert.equal(read(path.join(project, ".omp", "extensions", "mine.js")), "keep\n");
      assert.equal(read(path.join(project, ".omp", "settings.json")), "{\"keep\":true}\n");
      assert.equal(read(path.join(project, ".omp", "rules", "mine.mdc")), "keep\n");
    });
  });

  test("uninstall keeps a user-modified extension file at the seh path", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      const ext = path.join(project, ".omp", "extensions", "seh-check-update.js");
      fs.writeFileSync(ext, "// my own hook\n");
      assert.equal(runCli(["uninstall"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(read(ext), "// my own hook\n");
    });
  });

  test("loadHosts accepts omp-extension without hooksEvent", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      const omp = JSON.parse(read(path.join(pkg, "references", "hosts.json"))).hosts.find(
        (h) => h.id === "omp"
      );
      assert.equal(omp.hooksEvent, undefined);
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(exists(path.join(project, ".omp", "extensions", "seh-check-update.js")), true);
    });
  });

  test("loadHosts still rejects an unknown hooksShape", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      editHost(pkg, "omp", (h) => {
        h.hooksShape = "omp-hooks-v9";
        h.hooksEvent = "session_start";
      });
      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /unknown hooksShape omp-hooks-v9/);
    });
  });

  test("fails when references/omp-check-update.js is missing", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      fs.rmSync(path.join(pkg, "references", "omp-check-update.js"));
      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /missing package file at references\/omp-check-update\.js/);
    });
  });

  test("does not copy the OMP extension test file into .seh", () => {
    withTempDir((root) => {
      const { pkg, project } = setup(root);
      fs.writeFileSync(path.join(pkg, "references", "omp-check-update.test.js"), "test\n");
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(exists(path.join(project, ".seh", "references", "omp-check-update.js")), true);
      assert.equal(
        exists(path.join(project, ".seh", "references", "omp-check-update.test.js")),
        false
      );
    });
  });
});

describe("seh install --prefix", () => {
  const HOST_DIRS = [".claude", ".cursor", ".opencode"];

  function setupPackage(root) {
    const pkg = path.join(root, "pkg");
    const project = path.join(root, "project");
    fs.mkdirSync(pkg);
    fs.mkdirSync(project);
    makePackageRoot(pkg, { version: "1.2.3" });
    fs.writeFileSync(
      path.join(pkg, "skills", "setit", "SKILL.md"),
      "---\nname: setit\ndescription: x\n---\nRun /{{prefix}}doit then /{{prefix}}setit.\n"
    );
    fs.rmSync(path.join(pkg, "skills", "setit", "marker.txt"), { force: true });
    fs.writeFileSync(
      path.join(pkg, "agents", "a.md"),
      "go: /{{prefix}}runit\n"
    );
    return { pkg, project };
  }

  test("default prefix is _ : skill dir, frontmatter name, rendered text, PREFIX file", () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      for (const host of HOST_DIRS) {
        const file = path.join(project, host, "skills", "_setit", "SKILL.md");
        assert.equal(
          read(file),
          "---\nname: _setit\ndescription: x\n---\nRun /_doit then /_setit.\n"
        );
        assert.equal(exists(path.join(project, host, "skills", "setit")), false);
      }
      assert.equal(read(path.join(project, ".seh", "PREFIX")), "_\n");
      assert.equal(read(path.join(project, ".seh", "agents", "a.md")), "go: /_runit\n");
      assert.match(result.stdout, /Next: run \/_setit in the project/);
    });
  });

  test("custom prefix (both flag forms) names dir, name, text and next-step line", () => {
    for (const args of [["install", "--prefix", "my-"], ["install", "--prefix=my-"]]) {
      withTempDir((root) => {
        const { pkg, project } = setupPackage(root);
        const result = runCli(args, { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        for (const host of HOST_DIRS) {
          const file = path.join(project, host, "skills", "my-setit", "SKILL.md");
          assert.match(read(file), /^---\nname: my-setit\n/);
          assert.match(read(file), /Run \/my-doit then \/my-setit\./);
          assert.equal(exists(path.join(project, host, "skills", "_setit")), false);
        }
        assert.equal(read(path.join(project, ".seh", "PREFIX")), "my-\n");
        assert.equal(read(path.join(project, ".seh", "agents", "a.md")), "go: /my-runit\n");
        assert.match(result.stdout, /Next: run \/my-setit in the project/);
      });
    }
  });

  test('--prefix "" installs unprefixed skill', () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      const result = runCli(["install", "--prefix", ""], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      const file = path.join(project, ".claude", "skills", "setit", "SKILL.md");
      assert.match(read(file), /^---\nname: setit\n/);
      assert.match(read(file), /Run \/doit then \/setit\./);
      assert.equal(read(path.join(project, ".seh", "PREFIX")), "\n");
      assert.equal(exists(path.join(project, ".claude", "skills", "_setit")), false);
    });
  });

  test("invalid prefix or missing value fails and writes nothing", () => {
    for (const args of [["install", "--prefix", "a b"], ["install", "--prefix", "../x"], ["install", "--prefix"]]) {
      withTempDir((root) => {
        const { pkg, project } = setupPackage(root);
        const result = runCli(args, { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 1);
        assert.match(result.stderr, /--prefix/);
        assert.equal(exists(path.join(project, ".seh")), false);
        assert.equal(exists(path.join(project, ".claude")), false);
      });
    }
  });

  test("uninstall removes the skill made with the stored prefix and rejects --prefix", () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      assert.equal(runCli(["install", "--prefix", "zz_"], { cwd: project, packageRoot: pkg }).status, 0);
      const rejected = runCli(["uninstall", "--prefix", "_"], { cwd: project, packageRoot: pkg });
      assert.equal(rejected.status, 1);
      assert.equal(exists(path.join(project, ".seh")), true);
      const result = runCli(["uninstall"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(exists(path.join(project, ".seh")), false);
      for (const host of HOST_DIRS) {
        assert.equal(exists(path.join(project, host, "skills", "zz_setit")), false);
      }
    });
  });

  test("reinstall with another prefix rewrites PREFIX and installs the new-name skill", () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      runCli(["install", "--prefix", "a_"], { cwd: project, packageRoot: pkg });
      runCli(["install", "--prefix", "b_"], { cwd: project, packageRoot: pkg });
      assert.equal(read(path.join(project, ".seh", "PREFIX")), "b_\n");
      assert.equal(exists(path.join(project, ".claude", "skills", "b_setit")), true);
      for (const host of HOST_DIRS) {
        assert.equal(exists(path.join(project, host, "skills", "a_setit")), false);
      }
    });
  });

  test("reinstall without --prefix keeps the stored prefix, including empty", () => {
    for (const stored of ["my-", ""]) {
      withTempDir((root) => {
        const { pkg, project } = setupPackage(root);
        assert.equal(runCli(["install", "--prefix", stored], { cwd: project, packageRoot: pkg }).status, 0);
        const result = runCli(["install"], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0);
        assert.equal(read(path.join(project, ".seh", "PREFIX")), `${stored}\n`);
        assert.match(result.stdout, new RegExp(`run /${stored}setit`));
        assert.equal(read(path.join(project, ".seh", "agents", "a.md")), `go: /${stored}runit\n`);
        for (const host of HOST_DIRS) {
          assert.equal(exists(path.join(project, host, "skills", `${stored}setit`)), true, host);
          assert.equal(exists(path.join(project, host, "skills", "_setit")), false, host);
        }
      });
    }
  });

  test("reinstall without --prefix falls back to _ when stored PREFIX is invalid", () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      runCli(["install", "--prefix", "a_"], { cwd: project, packageRoot: pkg });
      fs.writeFileSync(path.join(project, ".seh", "PREFIX"), "../x\n");
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(read(path.join(project, ".seh", "PREFIX")), "_\n");
      assert.equal(exists(path.join(project, ".claude", "skills", "_setit")), true);
    });
  });

  const COMMAND_DIRS = { ".claude": false, ".cursor": false, ".opencode": true };

  function commandFile(project, host, prefix) {
    return path.join(project, host, "commands", `${prefix}setit.md`);
  }

  test("install writes the setup command only for hosts with commandsDir, named and pointing by prefix", () => {
    for (const prefix of ["_", "my-", ""]) {
      withTempDir((root) => {
        const { pkg, project } = setupPackage(root);
        fs.writeFileSync(
          path.join(pkg, "skills", "setit", "SKILL.md"),
          "---\nname: setit\ndescription: Configure seh; run /{{prefix}}setit again later.\n---\nbody\n"
        );
        const result = runCli(["install", "--prefix", prefix], { cwd: project, packageRoot: pkg });
        assert.equal(result.status, 0, result.stderr);
        for (const [host, has] of Object.entries(COMMAND_DIRS)) {
          assert.equal(exists(commandFile(project, host, prefix)), has, `${host} ${prefix}`);
          if (!has) {
            assert.equal(exists(path.join(project, host, "commands")), false, host);
          }
        }
        const text = read(commandFile(project, ".opencode", prefix));
        assert.match(
          text,
          new RegExp(`^---\\ndescription: Configure seh; run /${prefix}setit again later\\.\\n---\\n`)
        );
        assert.ok(text.includes(`skill \`${prefix}setit\``), text);
        assert.match(text, /\$ARGUMENTS/);
        assert.doesNotMatch(text, /\{\{/);
      });
    }
  });

  test("each host command names its own host row id", () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      const hostsFile = path.join(pkg, "references", "hosts.json");
      const table = JSON.parse(read(hostsFile));
      for (const host of table.hosts) {
        if (host.id === "cursor") host.commandsDir = ".cursor/cmds";
      }
      fs.writeFileSync(hostsFile, `${JSON.stringify(table, null, 2)}\n`);
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      const cursorCmd = read(path.join(project, ".cursor", "cmds", "_setit.md"));
      const opencodeCmd = read(commandFile(project, ".opencode", "_"));
      assert.match(cursorCmd, /^Host: `cursor` /m);
      assert.match(opencodeCmd, /^Host: `opencode` /m);
      assert.equal(exists(path.join(project, ".claude", "commands")), false);
    });
  });

  test("second install rewrites the setup command in place and keeps other commands", () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      const first = read(commandFile(project, ".opencode", "_"));
      fs.writeFileSync(path.join(project, ".opencode", "commands", "mine.md"), "keep\n");
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(read(commandFile(project, ".opencode", "_")), first);
      assert.deepEqual(
        fs.readdirSync(path.join(project, ".opencode", "commands")).sort(),
        ["_setit.md", "mine.md"]
      );
    });
  });

  test("reinstall with another prefix moves the setup command and keeps other commands", () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      assert.equal(runCli(["install", "--prefix", "a_"], { cwd: project, packageRoot: pkg }).status, 0);
      fs.writeFileSync(path.join(project, ".opencode", "commands", "a_mine.md"), "keep\n");
      assert.equal(runCli(["install", "--prefix", "b_"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(exists(commandFile(project, ".opencode", "a_")), false);
      assert.match(read(commandFile(project, ".opencode", "b_")), /skill `b_setit`/);
      assert.equal(read(path.join(project, ".opencode", "commands", "a_mine.md")), "keep\n");
    });
  });

  test("uninstall removes the setup command, keeps other commands, prunes an empty commands dir", () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      assert.equal(runCli(["install", "--prefix", "zz_"], { cwd: project, packageRoot: pkg }).status, 0);
      fs.writeFileSync(path.join(project, ".opencode", "commands", "mine.md"), "keep\n");
      assert.equal(runCli(["uninstall"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(exists(commandFile(project, ".opencode", "zz_")), false);
      assert.equal(read(path.join(project, ".opencode", "commands", "mine.md")), "keep\n");

      fs.rmSync(path.join(project, ".opencode", "commands", "mine.md"));
      assert.equal(runCli(["install"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(runCli(["uninstall"], { cwd: project, packageRoot: pkg }).status, 0);
      assert.equal(exists(path.join(project, ".opencode", "commands")), false);
    });
  });

  test("fails when references/host-command.md is missing", () => {
    withTempDir((root) => {
      const { pkg, project } = setupPackage(root);
      fs.rmSync(path.join(pkg, "references", "host-command.md"));
      const result = runCli(["install"], { cwd: project, packageRoot: pkg });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /missing package file at references\/host-command\.md/);
    });
  });

  test("real package: no unrendered token left, work-skill templates keep source names", () => {
    withTempDir((project) => {
      const result = runCli(["install", "--prefix", "q_"], { cwd: project });
      assert.equal(result.status, 0, result.stderr);
      const walk = (d) =>
        fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]
        );
      for (const f of walk(path.join(project, ".seh"))) {
        assert.equal(read(f).includes("{{prefix}}"), false, f);
      }
      for (const name of ["planit", "designit", "doit", "checkit", "runit", "shipit", "scopeit", "grillit", "learnthelesson", "testit", "startit", "moveit", "setit"]) {
        assert.equal(exists(path.join(project, ".seh", "skills", name, "SKILL.md")), true, name);
      }
      const testit = read(path.join(project, ".seh", "skills", "testit", "SKILL.md"));
      assert.match(testit, /^---\nname: testit\n/);
      assert.match(testit, /\/q_planit <KEY>/);
      assert.match(testit, /\.seh\/references\/test\.test\.md/);
      assert.match(read(path.join(project, ".seh", "references", "test.test.md")), /\/q_testit/);
      const startit = read(path.join(project, ".seh", "skills", "startit", "SKILL.md"));
      assert.match(startit, /^---\nname: startit\n/);
      assert.match(startit, /\/q_testit/);
      assert.doesNotMatch(startit, /agents\.designer\.enabled/);
      const scopeit = read(path.join(project, ".seh", "skills", "scopeit", "SKILL.md"));
      assert.match(scopeit, /^---\nname: scopeit\n/);
      assert.match(scopeit, /\/q_planit/);
      assert.equal(exists(path.join(project, ".seh", "references", "prd-template.md")), true);
      assert.match(read(path.join(project, ".seh", "references", "prd-template.md")), /## Non-goals/);
      for (const skillsDir of [".claude/skills", ".cursor/skills", ".opencode/skills", ".agents/skills"]) {
        assert.equal(exists(path.join(project, skillsDir, "q_scopeit")), false, skillsDir);
        assert.equal(exists(path.join(project, skillsDir, "q_setit", "SKILL.md")), true, skillsDir);
      }
      assert.match(read(path.join(project, ".claude", "skills", "q_setit", "SKILL.md")), /^---\nname: q_setit\n/);
      const runit = read(path.join(project, ".seh", "skills", "runit", "SKILL.md"));
      assert.match(runit, /^---\nname: runit\n/);
      assert.match(runit, /\/q_doit/);
      assert.match(runit, /Full path for \*\*one task\*\*/);
      assert.doesNotMatch(runit, /fanout-plan --skill/);
      assert.match(runit, /Fan-out child: yes/);
      const designit = read(path.join(project, ".seh", "skills", "designit", "SKILL.md"));
      assert.match(designit, /^---\nname: designit\n/);
      assert.match(designit, /\/q_designit/);
      assert.match(designit, /\/q_planit/);
      assert.doesNotMatch(designit, /Designer is disabled/);
      assert.equal(exists(path.join(project, ".seh", "references", "design.design.md")), true);
      assert.match(designit, /Conventions file: docs\/designs\/ux-conventions\.md/);
      assert.equal(exists(path.join(project, ".seh", "references", "ux-conventions.md")), true);
      assert.match(read(path.join(project, ".seh", "references", "ux-conventions.md")), /## Deviations from ux-a11y/);
      assert.match(read(path.join(project, ".seh", "agents", "designer.md")), /Conventions-file contract/);
      assert.match(read(path.join(project, ".seh", "agents", "consultant.md")), /Deviations from ux-a11y/);
      const shipit = read(path.join(project, ".seh", "skills", "shipit", "SKILL.md"));
      assert.match(shipit, /^---\nname: shipit\n/);
      assert.match(shipit, /\/q_shipit/);
      assert.match(shipit, /\/q_runit/);
      assert.match(shipit, /fanout-plan --skill shipit/);
      assert.doesNotMatch(shipit, /Full path for \*\*one task\*\*/);
      assert.match(shipit, /-shipit\.md/);
      const walkNames = (d) =>
        fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory() ? walkNames(path.join(d, e.name)) : [e.name]
        );
      assert.deepEqual(walkNames(path.join(project, ".seh", "skills", "shipit")).filter((n) => /\.test\.js$/.test(n)), []);
    });
  });
});

describe("separate seh repo", () => {
  // Path and content of every file under <dir>, .git left out.
  const snapshot = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const full = path.join(dir, e.name);
      if (e.name === ".git") return [];
      return e.isDirectory() ? snapshot(full) : [[full, read(full)]];
    });

  test("install, reinstall with another prefix and uninstall in the root touch no artifacts dir and no project repo", () => {
    withArtifacts(({ root, api, web, art }) => {
      // Files at the paths seh owns in the root: a CLI that walks into
      // subdirectories would rewrite or delete them.
      const hook = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: ".seh/scripts/check-update --host claude-code" }] }] } };
      for (const dir of [api, web, art.api, art.web]) {
        writeFile(dir, ".claude/skills/_setit/SKILL.md", "theirs\n");
        writeFile(dir, ".claude/settings.json", JSON.stringify(hook));
        writeFile(dir, ".gitignore", ".seh/\n");
      }
      writeFile(art.api, "docs/features/001-login.feature.md", "spec\n");
      const ignore = Object.values(DIRS).map((d) => `!/${d}/\n`).join("");
      writeFile(root, ".ignore", ignore);
      const registry = read(path.join(root, "seh.workspace.json"));
      const state = () => ({
        files: [api, web, path.join(root, ARTIFACTS)].map(snapshot),
        repos: [api, web].map(repoState),
      });
      const before = state();

      for (const args of [["install"], ["install", "--prefix", "q_"], ["uninstall"]]) {
        const result = runCli(args, { cwd: root });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(exists(path.join(root, ".seh")), args[0] === "install");
        assert.deepEqual(state(), before, args.join(" "));
        const lines = read(path.join(root, ".gitignore")).split("\n");
        for (const dir of Object.values(DIRS)) assert.ok(lines.includes(`/${dir}/`), `/${dir}/ after ${args.join(" ")}`);
        assert.equal(read(path.join(root, ".ignore")), ignore);
        assert.equal(read(path.join(root, "seh.workspace.json")), registry);
      }
    });
  });

  test("install in the root keeps the credentials of an artifacts dir out of git", () => {
    withArtifacts(({ root, art }) => {
      assert.equal(runCli(["install"], { cwd: root }).status, 0);
      writeFile(art.web, "harness.credentials.local.json", "{}\n");
      writeFile(art.web, "docs/prd.md", "prd\n");
      const status = git(root, ["status", "--porcelain", "--untracked-files=all"]).stdout;
      assert.match(status, new RegExp(`${ARTIFACTS}/web/docs/prd\\.md`));
      assert.doesNotMatch(status, /credentials/);
    });
  });

  test("the registry template passes workspace.cjs, with the artifacts value setup writes and without it", () => {
    withArtifacts(({ root, api, web }) => {
      assert.equal(runCli(["install"], { cwd: root }).status, 0);
      const template = JSON.parse(read(path.join(root, ".seh", "references", "seh.workspace.json")));
      const skill = read(path.join(root, ".claude", "skills", "_setit", "SKILL.md"));
      const example = /```json\s*(\{ "artifacts": .*\})\s*```/.exec(skill);
      assert.ok(example, "the setup skill shows a registry with artifacts");
      const { artifacts, projects } = JSON.parse(example[1]);
      const list = (registry) => {
        writeFile(root, "seh.workspace.json", JSON.stringify(registry));
        const r = spawnSync(process.execPath, [".seh/scripts/workspace.cjs", "projects", "."], { cwd: root, encoding: "utf8" });
        assert.equal(r.status, 0, r.stdout + r.stderr);
        return r.stdout.trim().split("\n").map((line) => line.split("\t"));
      };
      const row = (name, dir, files) => [name, dir, path.join(dir, ".git"), files];
      assert.deepEqual(list({ ...template, artifacts, projects }), [
        row("api", api, path.join(root, "projects", "api")),
        row("web", web, path.join(root, "projects", "web")),
      ]);
      assert.deepEqual(list({ ...template, projects }), [row("api", api, api), row("web", web, web)]);
    });
  });
});
