"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const {
  addBareOrigin,
  assertBlocked,
  assertOk,
  assertUnchanged,
  currentBranch,
  git,
  initGitRepo,
  revParse,
  runCli,
  runScript,
  withTempDir,
  writeFile,
  writeGhPrStub,
} = require("../test/helpers");
const { BASES, DIRS, initProject, register, repoState, withWorkspace, writeConfig } = require("../test/workspace");

function exists(...parts) {
  return fs.existsSync(path.join(...parts));
}

describe("workspace: project selection", () => {
  test("--project from the root acts only on that project, on its own base", () => {
    withWorkspace(({ root, api, web }) => {
      git(api, ["checkout", "-b", "elsewhere"]);
      writeFile(api, "x.txt", "x\n");
      git(api, ["add", "x.txt"]);
      git(api, ["commit", "-m", "x"]);
      const before = repoState(web);
      const { fields } = assertOk(runScript("start-task", ["--project", "api", "007-pay"], { cwd: root }), {
        branch: "007-pay",
        base: BASES.api,
        created: "yes",
      });
      assert.equal(fields.worktree, path.join(api, ".git", "seh-worktrees", "007-pay"));
      assert.equal(revParse(api, "007-pay"), revParse(api, BASES.api));
      assert.equal(currentBranch(api), "elsewhere");
      assert.equal(repoState(web), before);
    });
  });

  test("a qualified key selects the project and the branch uses the key only", () => {
    withWorkspace(({ root, api, web }) => {
      const before = repoState(api);
      assertOk(runScript("start-task", ["web/007-pay"], { cwd: root }), { branch: "007-pay", base: BASES.web });
      assert.equal(revParse(web, "007-pay"), revParse(web, BASES.web));
      assert.equal(repoState(api), before);
    });
  });

  test("installed scripts run by their relative path from the root", () => {
    withWorkspace(({ root, web }) => {
      assert.equal(runCli(["install"], { cwd: root }).status, 0);
      const r = spawnSync("sh", ["-c", ".seh/scripts/start-task --project web 003-a"], { cwd: root, encoding: "utf8" });
      assertOk({ status: r.status, stdout: r.stdout, stderr: r.stderr }, { base: BASES.web });
      assert.equal(currentBranch(path.join(web, ".git", "seh-worktrees", "003-a")), "003-a");
    });
  });

  test("the root without a project is BLOCKED with the project names and nothing changes", () => {
    withWorkspace(({ root, api, web }) => {
      const before = repoState(api) + repoState(web);
      for (const [script, args] of [
        ["start-task", ["007-pay"]],
        ["next-task", []],
        ["record-change", ["007-pay", "--text", "t"]],
        ["return-to-base", []],
        ["start-target", ["feature/x"]],
        ["jira", ["get", "QX-1"]],
        ["ado", ["get", "12"]],
      ]) {
        assertBlocked(runScript(script, args, { cwd: root }), /no project selected.*\(api, web\)/);
      }
      assert.equal(repoState(api) + repoState(web), before);
      assert.equal(exists(root, "CHANGELOG.md"), false);
    });
  });

  test("a project that differs from the acting one is BLOCKED", () => {
    withWorkspace(({ root, api, web }) => {
      const before = repoState(api) + repoState(web);
      assertBlocked(runScript("start-task", ["--project", "api", "web/001-a"], { cwd: root }), /not in project api/);
      assertBlocked(runScript("start-task", ["--project", "api", "001-a"], { cwd: web }), /acting project is web/);
      assertBlocked(runScript("start-task", ["api/001-a"], { cwd: web }), /acting project is web/);
      assertBlocked(runScript("start-task", ["--project", "docs", "001-a"], { cwd: root }), /unknown project docs.*api, web/);
      assertBlocked(runScript("start-task", ["docs/001-a"], { cwd: root }), /unknown project docs/);
      assert.equal(repoState(api) + repoState(web), before);
    });
  });

  test("inside a project or its worktree no flag is needed", () => {
    withWorkspace(({ api, web }) => {
      const { fields } = assertOk(runScript("start-task", ["001-a"], { cwd: api }), { base: BASES.api });
      assertUnchanged(runScript("start-task", ["--project", "api", "api/001-a"], { cwd: fields.worktree }), {
        worktree: fields.worktree,
      });
      assert.equal(git(web, ["for-each-ref"]).stdout.includes("001-a"), false);
    });
  });

  test("--worktree makes the script act in that task worktree", () => {
    withWorkspace(({ root, api, web }) => {
      const { fields } = assertOk(runScript("start-task", ["api/001-a"], { cwd: root }));
      const wt = fields.worktree;
      writeFile(wt, "src/new.txt", "n\n");
      const webBefore = repoState(web);
      assertOk(
        runScript("commit-task", ["--project", "api", "--worktree", wt, "001-a", "--message", "m --project web", "--", "src/new.txt"], {
          cwd: root,
        }),
        { branch: "001-a" }
      );
      assert.equal(git(api, ["log", "-1", "--format=%s", "001-a"]).stdout.trim(), "m --project web");
      assert.equal(revParse(api, `${BASES.api}`), revParse(api, "001-a~1"));
      assertOk(runScript("return-to-base", ["--project", "api", "--worktree", wt], { cwd: root }));
      assert.equal(exists(wt), false);
      assert.equal(currentBranch(api), BASES.api);
      assert.equal(repoState(web), webBefore);
    });
  });

  test("--worktree outside the project is BLOCKED", () => {
    withWorkspace(({ root, web }) => {
      const { fields } = assertOk(runScript("start-task", ["web/001-a"], { cwd: root }));
      for (const bad of [fields.worktree, root, path.join(root, "nope")]) {
        assertBlocked(runScript("record-change", ["--project", "api", "--worktree", bad, "001-a", "--text", "t"], { cwd: root }), /not a worktree of project api/);
      }
      assert.equal(exists(fields.worktree, "CHANGELOG.md"), false);
    });
  });

  test("next-task and record-change are per project", () => {
    withWorkspace(({ root, api, web }) => {
      writeFile(api, "docs/features/041-a.feature.md", "x\n");
      assertOk(runScript("next-task", ["--project", "api"], { cwd: root }), { number: "042" });
      assertOk(runScript("next-task", ["--project", "web"], { cwd: root }), { number: "001" });
      assertOk(runScript("record-change", ["web/001-b", "--text", "words"], { cwd: root }), { task: "001-b" });
      assert.match(fs.readFileSync(path.join(web, "CHANGELOG.md"), "utf8"), /001-b .*words/);
      assert.equal(exists(api, "CHANGELOG.md"), false);
    });
  });

  test("a broken registry is BLOCKED naming the entry", () => {
    withWorkspace(({ root, api }) => {
      const run = () => runScript("next-task", ["--project", "api"], { cwd: root });
      fs.mkdirSync(path.join(api, ".seh"));
      assertBlocked(run(), /entry api: api has its own \.seh/);
      fs.rmdirSync(path.join(api, ".seh"));
      fs.mkdirSync(path.join(api, "sub"));
      for (const [projects, expected] of [
        [{ api: "api/sub" }, /not the top level/],
        [{ api: "../api" }, /relative to the root/],
        [{ api: "gone" }, /not a directory/],
        [{ "a/b": "api" }, /bad project name/],
        [{ api: "api", two: "./api" }, /listed twice/],
        [{}, /lists no projects/],
      ]) {
        register(root, projects);
        assertBlocked(run(), expected);
      }
      writeFile(root, "seh.workspace.json", "{");
      assertBlocked(run(), /unreadable seh\.workspace\.json/);
      assert.equal(exists(api, ".git", "seh-next-task"), false);
    });
  });

  test("a repo below the root that is not registered behaves as a single project", () => {
    withWorkspace(({ root }) => {
      const other = path.join(root, "other");
      initProject(other, "solo");
      assertOk(runScript("start-task", ["feature/001-a"], { cwd: other }), { branch: "feature/001-a", base: "solo" });
      assertBlocked(runScript("start-task", ["--project", "api", "001-b"], { cwd: other }), /not a workspace project/);
    });
  });

  test("without a workspace --project and --worktree are BLOCKED", () => {
    withTempDir((cwd) => {
      initGitRepo(cwd);
      assertBlocked(runScript("start-task", ["--project", "api", "001-a"], { cwd }), /need a workspace/);
      assertBlocked(runScript("next-task", ["--worktree", cwd], { cwd }), /need a workspace/);
      assert.equal(git(cwd, ["for-each-ref"]).stdout.includes("001-a"), false);
    });
  });
});

const STATUSES = { todo: "queued", done: "shipped-w" };

function spec(dir, key, lines) {
  writeFile(dir, `docs/features/${key}.feature.md`, `---\nid: ${key}\n${lines.join("\n")}\n---\n\nbody\nstatus: shipped-w\n`);
}

describe("workspace: dep-state", () => {
  test("reads the status in the dependency's project with that project's done string", () => {
    withWorkspace(
      ({ root, api, web }) => {
        spec(web, "004-ui", ["status: shipped-w"]);
        spec(api, "004-ui", ["status: queued"]);
        const before = repoState(api) + repoState(web);
        for (const cwd of [root, api]) {
          assertOk(runScript("dep-state", ["web/004-ui"], { cwd }), { status: "shipped-w", satisfied: "yes" });
        }
        assertOk(runScript("dep-state", ["api/004-ui"], { cwd: root }), { status: "queued", satisfied: "no" });
        assert.equal(repoState(api) + repoState(web), before);
      },
      { web: { statuses: STATUSES }, api: { statuses: { done: "closed-a" } } }
    );
  });

  test("unknown project, missing task and missing status are BLOCKED", () => {
    withWorkspace(
      ({ root, web }) => {
        spec(web, "005-x", ["title: t"]);
        assertBlocked(runScript("dep-state", ["docs/004-ui"], { cwd: root }), /unknown project docs/);
        assertBlocked(runScript("dep-state", ["web/009-none"], { cwd: root }), /project web: no spec for 009-none/);
        assertBlocked(runScript("dep-state", ["web/005-x"], { cwd: root }), /no status: line/);
        assertBlocked(runScript("dep-state", ["005-x"], { cwd: root }), /not <project>\/<key>/);
      },
      { web: { statuses: STATUSES } }
    );
  });

  // A spec where close-task leaves it.
  function archive(dir, key) {
    const to = path.join(dir, "docs/archive/features");
    fs.mkdirSync(to, { recursive: true });
    fs.renameSync(path.join(dir, "docs/features", `${key}.feature.md`), path.join(to, `${key}.feature.md`));
  }

  test("a closed task is read from the archive, by file name or tracker key; an active spec wins", () => {
    withWorkspace(
      ({ root, web }) => {
        spec(web, "013-closed", ["status: shipped-w"]);
        archive(web, "013-closed");
        spec(web, "014-tracked", ["status: shipped-w", "tracker: ZZ-14"]);
        archive(web, "014-tracked");
        spec(web, "015-again", ["status: shipped-w"]);
        archive(web, "015-again");
        spec(web, "015-again", ["status: queued"]);
        for (const key of ["013-closed", "ZZ-14"]) {
          assertOk(runScript("dep-state", [`web/${key}`], { cwd: root }), { status: "shipped-w", satisfied: "yes" });
        }
        assertOk(runScript("dep-state", ["web/015-again"], { cwd: root }), { status: "queued", satisfied: "no" });
      },
      { web: { statuses: STATUSES } }
    );
  });

  test("a task closed by a merge on origin passes while the primary checkout is stale", () => {
    withWorkspace(
      ({ root, web }) => {
        addBareOrigin(web);
        const start = revParse(web, "HEAD");
        spec(web, "016-merged", ["status: shipped-w"]);
        archive(web, "016-merged");
        git(web, ["add", "docs/archive/features/016-merged.feature.md"]);
        git(web, ["commit", "-m", "closed"]);
        git(web, ["push", "-q", "origin", BASES.web]);
        git(web, ["reset", "-q", "--hard", start]);
        assertOk(runScript("dep-state", ["web/016-merged"], { cwd: root }), { status: "shipped-w", satisfied: "yes" });
      },
      { web: { statuses: STATUSES } }
    );
  });

  // Commits files to origin's base and leaves the primary checkout where it was.
  function mergeOnOrigin(dir, files) {
    const start = revParse(dir, "HEAD");
    for (const [key, lines] of Object.entries(files)) {
      spec(dir, key, lines);
      git(dir, ["add", `docs/features/${key}.feature.md`]);
    }
    git(dir, ["commit", "-m", "merged"]);
    git(dir, ["push", "-q", "origin", currentBranch(dir)]);
    git(dir, ["reset", "-q", "--hard", start]);
    git(dir, ["update-ref", `refs/remotes/origin/${currentBranch(dir)}`, start]);
  }

  test("a dependency merged on origin passes while the primary checkout is stale", () => {
    withWorkspace(
      ({ root, web }) => {
        addBareOrigin(web);
        spec(web, "006-old", ["status: queued"]);
        git(web, ["add", "docs/features/006-old.feature.md"]);
        git(web, ["commit", "-m", "old"]);
        git(web, ["push", "-q", "origin", BASES.web]);
        mergeOnOrigin(web, { "006-old": ["status: shipped-w"], "007-new": ["status: shipped-w"], "008-open": ["status: queued"] });
        const head = revParse(web, "HEAD");
        for (const key of ["006-old", "007-new"]) {
          assertOk(runScript("dep-state", [`web/${key}`], { cwd: root }), { status: "shipped-w", satisfied: "yes" });
        }
        assertOk(runScript("dep-state", ["web/008-open"], { cwd: root }), { status: "queued", satisfied: "no" });
        assertBlocked(runScript("dep-state", ["web/009-none"], { cwd: root }), /project web: no spec for 009-none/);
        assert.equal(revParse(web, "HEAD"), head);
        assert.equal(git(web, ["status", "--porcelain"]).stdout, "");
      },
      { web: { statuses: STATUSES } }
    );
  });

  test("a finished primary checkout needs no origin; an unreachable origin is BLOCKED otherwise", () => {
    withWorkspace(
      ({ root, web }) => {
        git(web, ["remote", "add", "origin", path.join(root, "gone.git")]);
        spec(web, "010-here", ["status: shipped-w"]);
        spec(web, "011-there", ["status: queued"]);
        assertOk(runScript("dep-state", ["web/010-here"], { cwd: root }), { satisfied: "yes" });
        assertBlocked(runScript("dep-state", ["web/011-there"], { cwd: root }), /could not fetch/);
      },
      { web: { statuses: STATUSES } }
    );
  });

  test("with --target, the branch of a tracker key is found in a spec that is only on origin", () => {
    withWorkspace(
      ({ root, web }) => {
        addBareOrigin(web);
        mergeOnOrigin(web, { "012-long-name": ["status: shipped-w", "tracker: ZZ-9"] });
        git(web, ["push", "-q", "origin", `${BASES.web}:refs/heads/feature/t`]);
        const bin = path.join(root, "bin");
        writeGhPrStub(bin, {
          prs: [{ number: 1, state: "MERGED", url: "https://example.test/1", mergedAt: "2026-01-01T00:00:00Z",
            mergeCommit: { oid: revParse(web, "HEAD") }, headRefName: "012-long-name", baseRefName: "feature/t" }],
        });
        const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GH_TOKEN: "x" };
        assertOk(runScript("dep-state", ["web/ZZ-9", "--target", "feature/t"], { cwd: root, env }), { satisfied: "yes" });
      },
      { web: { statuses: STATUSES, tracker: { kind: "jira", url: "https://j.zz.test", user: "u", write: { status: false }, statuses: { blocker: "B" } } } }
    );
  });

  test("a tracker status is read through that project's tracker", () => {
    const tracker = {
      kind: "jira",
      url: "https://jira.zz.example.test",
      user: "u@zz.example.test",
      projectKey: "ZZ",
      write: { create: true, spec: true, prompt: true, log: true, status: true },
      fields: { spec: "description", prompt: "comment", log: "comment" },
      statuses: { blocker: "Released Here" },
    };
    withWorkspace(
      ({ root, web }) => {
        writeFile(web, "harness.credentials.local.json", '{"jiraToken":"tok"}\n');
        const bin = path.join(root, "bin");
        const curl = (status) => {
          writeFile(
            bin,
            "curl",
            `#!/usr/bin/env node
const a = process.argv.slice(2);
const url = a[a.indexOf("--url") + 1];
if (!url.startsWith("https://jira.zz.example.test/")) process.exit(9);
const body = url.includes("/comment") ? { comments: [] } : { key: "ZZ-3", fields: { summary: "s", status: { name: ${JSON.stringify(status)} } } };
require("fs").writeFileSync(a[a.indexOf("-o") + 1], JSON.stringify(body));
process.stdout.write("200");
`
          );
          fs.chmodSync(path.join(bin, "curl"), 0o755);
          return { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
        };
        assertOk(runScript("dep-state", ["web/ZZ-3"], { cwd: root, env: curl("Released Here") }), { satisfied: "yes" });
        assertOk(runScript("dep-state", ["web/ZZ-3"], { cwd: root, env: curl("Doing") }), { status: "Doing", satisfied: "no" });
      },
      { web: { tracker } }
    );
  });

  test("with --target, finished is decided by the pull request in that repo", () => {
    withWorkspace(({ root, web }) => {
      const bin = path.join(root, "bin");
      const state = (prs) => {
        writeGhPrStub(bin, { prs });
        return runScript("dep-state", ["web/004-ui", "--target", "feature/t"], {
          cwd: root,
          env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GH_TOKEN: "x" },
        });
      };
      spec(web, "004-ui", ["status: shipped-w"]);
      const pr = (over) => ({
        number: 1,
        state: "MERGED",
        url: "https://example.test/1",
        mergedAt: "2026-01-01T00:00:00Z",
        mergeCommit: { oid: revParse(web, "HEAD") },
        headRefName: "004-ui",
        baseRefName: "feature/t",
        ...over,
      });
      assertOk(state([pr({})]), { status: "merged", satisfied: "yes" });
      assertOk(state([pr({ baseRefName: "other" })]), { satisfied: "no" });
      assertOk(state([pr({ baseRefName: BASES.web })]), { satisfied: "yes" });
      assertOk(state([]), { status: "none", satisfied: "no" });
    });
  });
});

describe("workspace: fanout-plan", () => {
  const plan = (cwd, ...args) => runScript("fanout-plan", ["--skill", "shipit", ...args], { cwd });

  test("orders keys across projects; an unqualified dependency stays in its project", () => {
    withWorkspace(({ root }) => {
      const args = ["--keys", "api/001-a,web/001-a,web/002-b", "--depends", "web/001-a:api/001-a,web/002-b:001-a"];
      const first = assertOk(plan(root, ...args), { mode: "parallel", ready: "api/001-a" });
      assert.equal(first.fields.sequential, undefined);
      assertOk(plan(root, ...args, "--done", "api/001-a"), { ready: "web/001-a" });
      assertOk(plan(root, ...args, "--done", "api/001-a,web/001-a"), { ready: "web/002-b" });
    });
  });

  test("a project without worktrees runs one key at a time in the parent", () => {
    withWorkspace(
      ({ root }) => {
        const keys = "web/1,web/2,api/1,api/2";
        assertOk(plan(root, "--keys", keys, "--max", "2"), {
          mode: "parallel",
          ready: "api/1,api/2",
          sequential: "web",
          ready_parent: "web/1",
        });
        const busy = assertOk(plan(root, "--keys", keys, "--max", "1", "--running", "web/1"), { ready: "api/1" });
        assert.equal(busy.fields.ready_parent, "");
        assertOk(plan(root, "--keys", "web/1,web/2"), { mode: "sequential", max: "1", ready: "web/1" });
      },
      { web: { git: { worktree: false } } }
    );
  });

  test("git disabled in one project makes only that project sequential", () => {
    withWorkspace(
      ({ root }) => {
        assertOk(plan(root, "--keys", "web/1,api/1"), { sequential: "api", ready: "web/1", ready_parent: "api/1" });
      },
      { api: { baseBranch: "" } }
    );
  });

  test("unqualified or unknown keys are BLOCKED in a workspace", () => {
    withWorkspace(({ root, web }) => {
      assertBlocked(plan(root, "--keys", "001-a"), /names no project/);
      assertBlocked(plan(root, "--keys", "docs/001-a"), /unknown project docs/);
      assertBlocked(plan(root, "--keys", "api/1", "--depends", "api/1:docs/2"), /unknown project docs/);
      fs.rmSync(path.join(web, "harness.config.json"));
      assertBlocked(plan(root, "--keys", "web/1"), /web has no harness\.config\.json/);
    });
  });
});

describe("workspace: lessons-render", () => {
  const lesson = (group, topic, paths) =>
    `---\ngroup: ${group}\ntopic: ${topic}\n${paths}---\n\n# T\n\n## Rule\n\nr\n`;

  function setup({ root, api, web }) {
    assert.equal(runCli(["install"], { cwd: root }).status, 0);
    writeFile(api, "docs/lessons/general/names.md", lesson("general", "names", ""));
    writeFile(web, "docs/lessons/typescript/dates.md", lesson("typescript", "dates", 'paths:\n  - "**/*.ts"\n'));
  }

  const run = (root, cwd) => {
    const r = spawnSync("sh", [path.join(root, ".seh", "scripts", "lessons-render")], { cwd, encoding: "utf8" });
    return { status: r.status, stdout: r.stdout, stderr: r.stderr };
  };

  test("the root renders every project, scoped to and naming its directory", () => {
    withWorkspace((ws) => {
      setup(ws);
      assertOk(run(ws.root, ws.root));
      const general = fs.readFileSync(path.join(ws.root, ".claude/rules/lesson-api-general-names.md"), "utf8");
      assert.match(general, /- "api\/\*\*"/);
      assert.match(general, /Project `api`/);
      const scoped = fs.readFileSync(path.join(ws.root, ".cursor/rules/lesson-web-typescript-dates.mdc"), "utf8");
      assert.match(scoped, /^globs: apps\/web\/\*\*\/\*\.ts$/m);
      assert.match(scoped, /alwaysApply: false/);
      assert.equal(exists(ws.api, ".claude"), false);
    });
  });

  test("run for a project it is BLOCKED and writes nothing", () => {
    withWorkspace((ws) => {
      setup(ws);
      assertBlocked(run(ws.root, ws.web), /workspace root/);
      assert.equal(exists(ws.web, ".claude"), false);
      assert.equal(exists(ws.root, ".claude/rules/lesson-api-general-names.md"), false);
    });
  });
});
