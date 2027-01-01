"use strict";

// Workspace with artifacts: seh files live in the seh repo (the root), the
// project repos hold only code.

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const {
  addBareOrigin,
  advanceOrigin,
  envWithGh,
  assertBlocked,
  assertOk,
  assertUnchanged,
  git,
  runScript,
  writeFile,
  writeGhPrStub,
} = require("../test/helpers");
const { ARTIFACTS, BASES, DIRS, SEH_BASE, repoState, rootState, withArtifacts, writeConfig, writeProjectConfig } = require("../test/workspace");

const TASK = "001-login";
const STATUSES = { todo: "queued", "in progress": "building", implemented: "built", "in review": "checking", done: "shipped" };
const AGENTS = { api: { statuses: STATUSES } };
const SPEC = `docs/features/${TASK}.feature.md`;
const PROMPT = `docs/prompt/${TASK}.prompt.md`;
const LOG = `docs/feature-log/${TASK}.log.md`;
const DESIGN = "docs/designs/login.design.md";
const archived = (rel) => rel.replace("docs/", "docs/archive/");

const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const exists = (dir, rel) => fs.existsSync(path.join(dir, rel));

const spec = (status, extra = "") => `---\nid: x\ntitle: T\nstatus: ${status}\n${extra}---\n\nbody\n`;

function log(dir, ...rows) {
  writeFile(
    dir,
    LOG,
    ["# Feature log", "", "| date | agent | action | note |", "|---|---|---|---|",
      ...rows.map((r) => `| 2026-01-02 | ${r[0]} | ${r[1]} | ${r[2]} |`), ""].join("\n")
  );
}
const CLOSE_OUT = ["implementer", "implemented", "summary<br>C1: continue"];
const PLAN = ["implementer", "phase plan", `phases: 1 model<br>design: ${DESIGN}`];
const ACCEPTED = ["reviewer", "review", "review: accepted"];

function writeTask(art, status = "todo") {
  writeFile(art, SPEC, spec(STATUSES[status]));
  writeFile(art, PROMPT, "# prompt\n");
  writeFile(art, DESIGN, `---\ntasks: [${TASK}]\n---\n\ndesign\n`);
}

const commitAll = (dir) => {
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", "seh files"]);
};

// Relative paths of every file under <dir>, links included, .git left out.
function tree(dir, prefix = "") {
  return fs.readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(prefix, e.name);
    if (e.name === ".git") return [];
    return e.isDirectory() ? tree(dir, rel) : [rel];
  }).sort();
}

const CLEAN = ["AGENTS.md", "CHANGELOG.md", "README.md"];

// Puts a node first on PATH that writes a line to <bin>/calls each time a
// process reads a project config file, which every composition does, whichever
// script or helper starts it.
function countCompositions(bin) {
  writeFile(
    bin,
    "count.js",
    `const fs = require("fs");
const read = fs.readFileSync;
fs.readFileSync = function (file, ...rest) {
  if (String(file).endsWith("harness.config.project.json")) fs.appendFileSync(${JSON.stringify(path.join(bin, "calls"))}, "compose\\n");
  return read.call(fs, file, ...rest);
};
`
  );
  writeFile(bin, "node", `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} --require ${JSON.stringify(path.join(bin, "count.js"))} "$@"\n`);
  fs.chmodSync(path.join(bin, "node"), 0o755);
}

// Runs <run> and asserts that it composed the config exactly once.
function composesOnce(bin, run, label) {
  fs.rmSync(path.join(bin, "calls"), { force: true });
  const result = run();
  assert.equal(read(bin, "calls"), "compose\n", label);
  return result;
}

// A curl that records its urls, config and body, and answers 200 with $SEH_REPLY.
function stubCurl(bin) {
  writeFile(
    bin,
    "curl",
    `#!/bin/sh
while [ $# -gt 0 ]; do
  case $1 in
    -o) out=$2 ;;
    --url) printf '%s\\n' "$2" >> ${JSON.stringify(path.join(bin, "urls"))} ;;
    --config) cp "$2" ${JSON.stringify(path.join(bin, "config"))} ;;
    --data-binary) cp "\${2#@}" ${JSON.stringify(path.join(bin, "body"))} ;;
  esac
  shift
done
printf '%s' "$SEH_REPLY" > "$out"
printf 200
`
  );
  fs.chmodSync(path.join(bin, "curl"), 0o755);
}

describe("artifacts: one task from start to return", () => {
  test("no seh file or link reaches the project; only that project's artifacts change", () => {
    withArtifacts(({ root, api, web, art }) => {
      writeTask(art.api);
      commitAll(root);
      const run = (name, args, cwd = root) => runScript(name, args, { cwd });

      const wt = assertOk(run("start-task", ["--project", "api", TASK]), { base: BASES.api }).fields.worktree;
      const at = ["--worktree", wt, `api/${TASK}`];
      assert.deepEqual(tree(wt), CLEAN);
      assert.deepEqual(tree(api), CLEAN);

      writeFile(wt, "src.js", "code\n");
      assertOk(run("set-status", [...at, "in progress"]));
      log(art.api, PLAN, CLOSE_OUT);
      // From inside the worktree, with no flags.
      // The spec is in the artifacts dir, the command runs in the worktree.
      assertOk(run("gate", ["run", TASK, "G1", "--command", "test -f src.js"], wt));
      assertOk(run("set-status", [TASK, "implemented"], wt), { gates: "G1 met" });
      assertOk(run("set-status", [...at, "in review"]));
      log(art.api, PLAN, CLOSE_OUT, ACCEPTED);
      const closed = assertOk(run("close-task", [...at, "--text", "add login"]));
      assert.match(closed.fields.receipt, new RegExp(`^${root}/\\.seh/local/receipts/api/`));
      assertOk(run("set-status", [...at, "done"]));
      assert.deepEqual(tree(wt), [...CLEAN, "src.js"].sort());

      assertOk(run("commit-task", [...at, "--message", "add login", "--", "src.js"]));
      assert.equal(git(wt, ["status", "--porcelain", "--untracked-files=all"]).stdout, "");
      assertOk(run("return-to-base", ["--project", "api", "--worktree", wt]));

      assert.equal(exists(wt, "."), false);
      assert.deepEqual(tree(api), CLEAN);
      assert.equal(git(api, ["log", "--all", "--format=", "--name-only", `${BASES.api}..${TASK}`]).stdout.trim(), "src.js");
      assert.equal(git(api, ["status", "--porcelain", "--untracked-files=all"]).stdout, "");
      assert.equal(read(api, "CHANGELOG.md"), "# api releases\n");
      assert.equal(read(api, "AGENTS.md"), "# api rules\n");

      for (const rel of [SPEC, PROMPT, LOG, DESIGN]) {
        assert.equal(exists(art.api, rel), false, rel);
        assert.equal(exists(art.api, archived(rel)), true, rel);
      }
      assert.match(read(art.api, archived(SPEC)), /^status: shipped$/m);
      assert.match(read(art.api, "CHANGELOG.md"), /001-login .*: add login/);
      const changed = git(root, ["status", "--porcelain", "--untracked-files=all"]).stdout;
      for (const line of changed.trim().split("\n")) assert.match(line, new RegExp(` ${ARTIFACTS}/api/|^.. \\.seh/`), line);
      assert.deepEqual(tree(art.web), ["harness.config.project.json"]);
      assert.deepEqual(tree(web), CLEAN);
    }, AGENTS);
  });

  test("with commit disabled return-to-base keeps a dirty worktree and removes a clean one", () => {
    withArtifacts(({ root, api }) => {
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root })).fields.worktree;
      writeFile(wt, "src.js", "code\n");
      assertUnchanged(runScript("return-to-base", [], { cwd: wt }), { worktree: wt });
      fs.rmSync(path.join(wt, "src.js"));
      assertOk(runScript("return-to-base", [], { cwd: wt }), { worktree: "removed" });
      assert.deepEqual(tree(api), CLEAN);
    }, { api: { git: { worktree: true, commit: false, push: false, pr: false } } });
  });
});

describe("artifacts: config", () => {
  test("the root, the project, its worktree and its artifacts dir read the same four layers", () => {
    withArtifacts(({ root, api, web, art }) => {
      const json = (dir, file, data) => writeFile(dir, file, JSON.stringify(data));
      const tracker = { kind: "jira", url: "https://j.test", user: "team@x.test", projectKey: "TEAM" };
      json(root, "harness.config.json", {
        agents: { contentLanguage: "pl", statuses: STATUSES, tracker, git: { push: false }, roles: { critic: { model: { codex: "m1" } } } },
      });
      json(art.api, "harness.config.project.json", {
        agents: { baseBranch: BASES.api, statuses: { done: "api-done" }, tracker: { projectKey: "AA" } },
      });
      json(art.web, "harness.config.project.json", { agents: { baseBranch: BASES.web, tracker: null } });
      json(root, "harness.config.local.json", { agents: { commitTrailer: "Local: yes" } });
      json(art.api, "harness.config.project.local.json", { agents: { tracker: { user: "me@x.test" } } });
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root })).fields.worktree;

      const places = [[["--project", "api"], root], [[], api], [[], wt], [[], art.api], [[], path.join(art.api, "docs")]];
      fs.mkdirSync(path.join(art.api, "docs"), { recursive: true });
      const read = (args) =>
        places.map(([flags, cwd]) => {
          const r = runScript("config", [...args, ...flags], { cwd });
          assert.equal(r.status, 0, r.stdout);
          return r.stdout.trim();
        });
      const same = (args) => {
        const all = read(args);
        assert.equal(new Set(all).size, 1, all.join("\n---\n"));
        return all[0];
      };
      const config = JSON.parse(same([]));
      assert.deepEqual(config.agents.tracker, { ...tracker, projectKey: "AA", user: "me@x.test" });
      assert.equal(config.agents.baseBranch, BASES.api);
      assert.equal(config.agents.statuses.done, "api-done");
      assert.equal(config.agents.statuses.todo, STATUSES.todo);
      assert.equal(same(["get", "agents.commitTrailer"]), "Local: yes");
      for (const [key, file] of [
        ["agents.contentLanguage", path.join(root, "harness.config.json")],
        ["agents.baseBranch", path.join(art.api, "harness.config.project.json")],
        ["agents.commitTrailer", path.join(root, "harness.config.local.json")],
        ["agents.tracker.user", path.join(art.api, "harness.config.project.local.json")],
      ]) {
        assert.equal(same(["where", key]), file, key);
      }

      // An operation that is only on by default is in no file.
      assert.equal(config.agents.git.commit, true);
      const unset = runScript("config", ["where", "agents.git.commit"], { cwd: api });
      assert.deepEqual([unset.status, unset.stdout], [3, ""]);
      assert.equal(same(["where", "agents.git.push"]), path.join(root, "harness.config.json"));

      const other = JSON.parse(runScript("config", [], { cwd: web }).stdout);
      assert.equal(other.agents.baseBranch, BASES.web);
      assert.equal(other.agents.statuses.done, STATUSES.done);
      assert.equal(other.agents.tracker, undefined);
      assert.equal(other.agents.commitTrailer, "Local: yes");

      assertBlocked(runScript("config", [], { cwd: root }), /no project selected/);
      assertBlocked(runScript("config", ["--project", "web"], { cwd: art.api }), /acting project is api, not web/);
      const direct = spawnSync(process.execPath, [path.join(__dirname, "config.cjs"), "show", root], { encoding: "utf8" });
      assert.equal(direct.status, 2);
      assert.match(direct.stdout, /^no project selected\t/);
      const home = spawnSync(process.execPath, [path.join(__dirname, "config.cjs"), "home", root], { encoding: "utf8" });
      assert.equal(home.status, 2);
      assert.match(home.stdout, /^no project selected\t/);
    });
  });

  test("a missing, old or misplaced file blocks its project, or every project from the root", () => {
    withArtifacts(({ root, api, art }) => {
      const config = (name) => runScript("config", ["--project", name], { cwd: root });
      const only = (file, message) => {
        writeFile(path.dirname(file), path.basename(file), "{}");
        assertBlocked(config("api"), message);
        assertOk({ ...config("web"), stdout: "OK\n" });
        fs.rmSync(file);
      };
      only(path.join(art.api, "harness.config.json"), /api\/harness\.config\.json is an old full config.*setit in the workspace root/);
      only(path.join(art.api, "harness.config.local.json"), /a workspace project has no local file.*project\.local\.json/);
      only(path.join(api, "harness.config.local.json"), /a workspace project has no local file/);
      only(path.join(api, "harness.config.project.json"), /api\/harness\.config\.project\.json: a project repo holds no seh config/);
      only(path.join(api, "harness.config.project.local.json"), /a project repo holds no seh config.*project\.local\.json/);

      const project = path.join(art.api, "harness.config.project.json");
      const kept = fs.readFileSync(project);
      fs.rmSync(project);
      assertBlocked(config("api"), new RegExp(`${project} is missing.*setit in the workspace root`));
      assert.equal(config("web").status, 0);
      fs.writeFileSync(project, kept);

      for (const file of ["harness.config.project.json", "harness.config.project.local.json"]) {
        writeFile(root, file, "{}");
        for (const name of ["api", "web"]) assertBlocked(config(name), /the workspace root holds no project file/);
        fs.rmSync(path.join(root, file));
      }
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root })).fields.worktree;
      for (const file of ["harness.config.project.json", "harness.config.local.json"]) {
        writeFile(wt, file, "{}");
        assertBlocked(runScript("config", [], { cwd: wt }), new RegExp(`${path.join(wt, file)}: `));
        fs.rmSync(path.join(wt, file));
      }
      // A broken file blocks: a local one is never skipped.
      for (const file of [
        path.join(root, "harness.config.json"),
        project,
        path.join(root, "harness.config.local.json"),
        path.join(art.api, "harness.config.project.local.json"),
      ]) {
        const before = fs.existsSync(file) ? fs.readFileSync(file) : null;
        fs.writeFileSync(file, "{");
        assertBlocked(config("api"), new RegExp(`${file} is unreadable JSON`));
        if (before) fs.writeFileSync(file, before);
        else fs.rmSync(file);
      }

      const registry = path.join(root, "seh.workspace.json");
      const registered = fs.readFileSync(registry);
      fs.writeFileSync(registry, "{");
      for (const cwd of [root, api]) {
        assertBlocked(runScript("config", [], { cwd }), /unreadable seh\.workspace\.json/);
      }
      fs.writeFileSync(registry, registered);

      fs.rmSync(path.join(root, "harness.config.json"));
      for (const name of ["api", "web"]) {
        assertBlocked(config(name), new RegExp(`${path.join(root, "harness.config.json")} is missing`));
      }
    });
  });

  test("the git scripts read the composed config, once, and ignore one from the environment", () => {
    withArtifacts(({ root, api, web, art }) => {
      writeFile(root, "harness.config.local.json", JSON.stringify({ agents: { git: { push: false } } }));
      writeConfig(root, { commitTrailer: "Team-Trailer: yes", reportChange: false });
      const env = { SEH_CONFIG_JSON: JSON.stringify({ agents: { baseBranch: "" } }), SEH_CONFIG_LOADED: "1" };
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root, env })).fields.worktree;
      writeFile(wt, "src.js", "code\n");
      assertOk(runScript("commit-task", [TASK, "--", "src.js"], { cwd: wt, env }));
      assert.match(git(wt, ["log", "-1", "--format=%B"]).stdout, /^Team-Trailer: yes$/m);
      assertUnchanged(runScript("record-change", [TASK, "--text", "add login"], { cwd: art.api, env }), { report: "disabled" });
      assert.equal(exists(art.api, "CHANGELOG.md"), false);

      // Counts the compositions one run of push-task starts.
      const bin = path.join(root, ".bin");
      countCompositions(bin);
      const counted = { ...env, PATH: `${bin}${path.delimiter}${process.env.PATH}` };
      assertUnchanged(composesOnce(bin, () => runScript("push-task", [TASK], { cwd: wt, env: counted })), { git: "push disabled" });
      writeFile(wt, "src.js", "more\n");
      assertOk(composesOnce(bin, () => runScript("commit-task", [TASK, "--", "src.js"], { cwd: wt, env: counted })));

      assertOk(runScript("start-task", ["002-y"], { cwd: art.api }));
      assert.match(git(api, ["branch", "--list", "002-y"]).stdout, /002-y/);
      const before = [art.api, art.web].map((dir) => tree(dir));
      const untouched = [repoState(api), repoState(web)];
      assertBlocked(runScript("start-task", ["--project", "web", "003-z"], { cwd: art.api }), /acting project is api, not web/);
      assert.deepEqual([repoState(api), repoState(web)], untouched);
      writeFile(art.api, "harness.config.project.json", JSON.stringify({ agents: { baseBranch: BASES.api, harnesses: [] } }));
      const state = [repoState(api), repoState(web)];
      assertBlocked(
        runScript("start-task", ["api/004-x"], { cwd: root }),
        /harness\.config\.project\.json: agents\.harnesses belongs in .*harness\.config\.json/
      );
      assert.deepEqual([repoState(api), repoState(web)], state);
      assert.deepEqual([art.api, art.web].map((dir) => tree(dir)), before);
    });
  });

  test("a missing base branch names the project file, not the shared one", () => {
    withArtifacts(({ root, art }) => {
      writeProjectConfig(art.api, {});
      assertBlocked(runScript("start-task", [`api/${TASK}`], { cwd: root }), /baseBranch is missing from harness\.config\.project\.json/);
    });
  });

  for (const where of ["project", "artifacts"]) {
    test(`a local file in the ${where} dir is refused`, () => {
      withArtifacts(({ api, art }) => {
        writeFile(where === "project" ? api : art.api, "harness.config.local.json", "{}");
        assertBlocked(runScript("config", [], { cwd: api }), /a workspace project has no local file/);
      });
    });
  }
});

describe("artifacts: commit-task", () => {
  test("refuses a path in the artifacts dir or outside the repo and stages nothing", () => {
    withArtifacts(({ root, api, art }) => {
      writeTask(art.api);
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root })).fields.worktree;
      writeFile(wt, "src.js", "code\n");
      for (const bad of [path.join(art.api, SPEC), path.relative(wt, path.join(art.api, SPEC)), path.join(api, "README.md")]) {
        assertBlocked(
          runScript("commit-task", [TASK, "--", "src.js", bad], { cwd: wt }),
          /is not in the project repository/
        );
        assert.equal(git(wt, ["diff", "--cached", "--name-only"]).stdout, "");
      }
    });
  });

  test("does not add the project's changed CHANGELOG.md", () => {
    withArtifacts(({ root }) => {
      const wt = assertOk(runScript("start-task", [`api/${TASK}`], { cwd: root })).fields.worktree;
      writeFile(wt, "src.js", "code\n");
      writeFile(wt, "CHANGELOG.md", "# hand edit\n");
      assertOk(runScript("commit-task", [TASK, "--", "src.js"], { cwd: wt }));
      assert.equal(git(wt, ["show", "--name-only", "--format=", "HEAD"]).stdout.trim(), "src.js");
    });
  });
});

describe("artifacts: dep-state", () => {
  const KEY = "002-pay";
  const pr = (state) => ({
    number: 4,
    state,
    url: "https://example.com/pr/4",
    mergedAt: state === "MERGED" ? "2026-01-02T00:00:00Z" : null,
    mergeCommit: null,
    headRefName: KEY,
    baseRefName: BASES.web,
  });

  function ask(prs, agents, extra = {}) {
    let result;
    withArtifacts(({ root, api, art }) => {
      writeFile(art.web, `docs/features/${KEY}.feature.md`, spec(extra.status || "shipped"));
      const bin = path.join(root, ".bin");
      writeGhPrStub(bin, { prs });
      const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GH_TOKEN: "t" };
      // From another project, and from that project itself.
      const from = runScript("dep-state", [`web/${KEY}`], { cwd: extra.same ? path.join(root, DIRS.web) : api, env });
      result = assertOk(from).fields;
    }, { web: { statuses: STATUSES, ...agents } });
    return result;
  }

  for (const same of [false, true]) {
    test(`done waits for the merge (${same ? "same" : "other"} project)`, () => {
      assert.deepEqual(ask([pr("OPEN")], {}, { same }), { task: `web/${KEY}`, status: "shipped", satisfied: "no" });
      assert.equal(ask([pr("MERGED")], {}, { same }).satisfied, "yes");
    });
  }

  test("a PR merged into another branch does not pass", () => {
    assert.equal(ask([{ ...pr("MERGED"), baseRefName: "elsewhere" }]).satisfied, "no");
  });

  test("a merged PR does not pass a task that is not done", () => {
    assert.equal(ask([pr("MERGED")], {}, { status: "checking" }).satisfied, "no");
  });

  test("with the pr operation or git off, done alone passes", () => {
    const off = { git: { worktree: true, commit: true, push: true, pr: false } };
    assert.equal(ask([], off).satisfied, "yes");
    assert.equal(ask([], { baseBranch: "" }).satisfied, "yes");
  });
});

describe("artifacts: pr-state", () => {
  test("delivered only when the newest task branch is in the merged head and its worktree is clean", () => {
    withArtifacts(({ root, api }) => {
      const run = (name, args, env) => runScript(name, args, { cwd: root, env });
      const wt = assertOk(run("start-task", ["--project", "api", TASK])).fields.worktree;
      const head = () => git(wt, ["rev-parse", "HEAD"]).stdout.trim();
      const change = (name) => {
        writeFile(wt, name, "code\n");
        git(wt, ["add", name]);
        git(wt, ["commit", "-q", "-m", name]);
      };
      const bin = path.join(root, "bin");
      const state = (headRefOid, headRefName = TASK) => {
        writeGhPrStub(bin, {
          prs: [{ number: 1, state: "MERGED", url: "u", headRefName, headRefOid, baseRefName: BASES.api }],
        });
        const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
        return assertOk(run("pr-state", ["--project", "api", TASK], env), { state: "merged" }).fields;
      };

      change("a.js");
      const merged = head();
      assert.equal(state(merged).delivered, "yes");
      writeFile(wt, "fix.js", "not committed\n");
      assert.equal(state(merged).delivered, "no");
      change("fix.js");
      assert.equal(state(merged).delivered, "no");
      assert.equal(state(head()).delivered, "yes");
      assert.equal(state(head()).head_commit, undefined);
      // New work of a reopened key; the merged PR is the old one.
      git(api, ["branch", `${TASK}-2`, BASES.api]);
      git(wt, ["checkout", "-q", `${TASK}-2`]);
      change("again.js");
      assert.equal(state(git(api, ["rev-parse", TASK]).stdout.trim()).delivered, "no");
    });
  });
});

describe("artifacts: other scripts", () => {
  test("next-task counts the artifacts dir and project branches; the counter stays in the project", () => {
    withArtifacts(({ root, api, art }) => {
      writeFile(art.api, "docs/features/006-a.feature.md", spec("x"));
      writeFile(art.web, "docs/features/090-w.feature.md", spec("x"));
      assertOk(runScript("next-task", ["--project", "api"], { cwd: root }), { number: "007" });
      git(api, ["branch", "011-b"]);
      assertOk(runScript("next-task", [], { cwd: api }), { number: "012" });
      assert.equal(read(api, ".git/seh-next-task"), "12\n");
      assert.deepEqual(tree(api), CLEAN);
    });
  });

  test("record-change writes the artifacts changelog, from the root and from an artifacts dir", () => {
    withArtifacts(({ root, api, art }) => {
      assertOk(runScript("record-change", ["--project", "api", "003-c", "--text", "one"], { cwd: root }));
      assertOk(runScript("record-change", ["004-d", "--text", "two"], { cwd: art.api }));
      assert.match(read(art.api, "CHANGELOG.md"), /two[\s\S]*one/);
      assert.equal(exists(art.web, "CHANGELOG.md"), false);
      assert.equal(read(api, "CHANGELOG.md"), "# api releases\n");
      assertBlocked(runScript("record-change", ["005-e", "--text", "t"], { cwd: path.join(root, ARTIFACTS) }), /no project selected/);
    });
  });

  test("lessons-render reads the artifacts dirs and scopes to the project dirs", () => {
    withArtifacts(({ root, web, art }) => {
      writeFile(root, ".seh/references/hosts.json", fs.readFileSync(path.join(__dirname, "..", "references", "hosts.json"), "utf8"));
      writeFile(art.web, "docs/lessons/general/style.md", "---\ngroup: general\ntopic: style\n---\n\n# Style\n");
      assertOk(runScript("lessons-render", [], { cwd: root }));
      const rule = read(root, ".claude/rules/lesson-web-general-style.md");
      assert.match(rule, new RegExp(`"${DIRS.web}/\\*\\*"`));
      assert.deepEqual(tree(web), CLEAN);
      assertBlocked(runScript("lessons-render", [], { cwd: web }), /all projects/);
    });
  });

  test("fanout-plan reads each project's config from its artifacts dir, from the root", () => {
    withArtifacts(({ root }) => {
      const r = runScript("fanout-plan", ["--skill", "doit", "--keys", "api/1,web/2"], { cwd: root });
      assertOk(r, { mode: "parallel", ready: "api/1", sequential: "web" });
    }, { web: { git: { worktree: false, commit: true, push: true, pr: true } } });
  });

  test("jira uses the composed tracker, the user's login and the credentials of the artifacts dir", () => {
    withArtifacts(({ root, api, art }) => {
      writeConfig(root, {
        tracker: {
          kind: "jira",
          url: "https://jira.example.test",
          user: "team@example.test",
          projectKey: "TEAM",
          write: { create: true, spec: true, prompt: false, log: false, status: true },
          issueTypes: { feature: "Story", bug: "Bug" },
          fields: { spec: "customfield_101", prompt: "description", log: "comment" },
          fetchFields: ["customfield_707"],
          statuses: { done: "Done", inReview: "Reviewing" },
        },
      });
      writeProjectConfig(art.api, { baseBranch: BASES.api, tracker: { projectKey: "QX", statuses: { done: "Shipped" } } });
      writeFile(art.api, "harness.config.project.local.json", '{"agents":{"tracker":{"user":"me@example.test"}}}');
      writeFile(art.api, "harness.credentials.local.json", '{"jiraToken":"t"}\n');
      writeFile(art.api, SPEC, spec("queued", "tracker: QX-77\n"));
      const bin = path.join(root, ".bin");
      stubCurl(bin);
      countCompositions(bin);
      const jira = (args, reply) =>
        composesOnce(
          bin,
          () => runScript("jira", args, { cwd: api, env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, SEH_REPLY: reply } }),
          args.join(" ")
        );

      assertUnchanged(jira(["transition", "QX-77", "done"], '{"fields":{"status":{"name":"Shipped"}}}'), { status: "Shipped" });
      assert.match(read(bin, "urls"), /^https:\/\/jira\.example\.test\/rest\/api\/3\/issue\/QX-77/);
      assert.match(read(bin, "config"), /me@example\.test:t/);
      assertUnchanged(jira(["transition", "QX-77", "inReview"], '{"fields":{"status":{"name":"Reviewing"}}}'), { status: "Reviewing" });
      assertOk(jira(["create", "--type", "feature", "--title", "T"], '{"key":"QX-9"}'));
      assert.equal(JSON.parse(read(bin, "body")).fields.project.key, "QX");
      jira(["get", TASK], "{}");
      assert.match(read(bin, "urls"), /\/issue\/QX-77\?fields=\S*customfield_101,customfield_707$/m);
      writeFile(art.api, "body.md", "text\n");
      assertOk(jira(["set", "QX-77", "spec", "--file", path.join(art.api, "body.md")], "{}"), { location: "customfield_101" });
      assert.deepEqual(Object.keys(JSON.parse(read(bin, "body")).fields), ["customfield_101"]);

      // A credentials file in the project must not stand in for the missing one.
      fs.rmSync(path.join(art.api, "harness.credentials.local.json"));
      writeFile(api, "harness.credentials.local.json", '{"jiraToken":"t"}\n');
      assertBlocked(jira(["get", TASK], "{}"), /token is missing/);
    });
  });

  test("ado uses the composed tracker", () => {
    withArtifacts(({ root, api, art }) => {
      writeConfig(root, {
        tracker: {
          kind: "ado",
          organizationUrl: "https://ado.example.test/org",
          project: "Team",
          write: { create: true, spec: true, prompt: true, log: true, status: true },
          workItemTypes: { feature: "User Story" },
          fields: { spec: "Custom.Spec", prompt: "Custom.Prompt", log: "comment" },
          fetchFields: ["Custom.Extra"],
          statuses: { done: "Done" },
        },
      });
      writeProjectConfig(art.api, { baseBranch: BASES.api, tracker: { project: "Api", statuses: { done: "Shipped" } } });
      writeFile(art.api, "harness.credentials.local.json", '{"adoPat":"t"}\n');
      const bin = path.join(root, ".bin");
      stubCurl(bin);
      countCompositions(bin);
      const ado = (args, reply) =>
        composesOnce(
          bin,
          () => runScript("ado", args, { cwd: api, env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, SEH_REPLY: JSON.stringify(reply) } }),
          args.join(" ")
        );

      assertUnchanged(ado(["transition", "12", "done"], { fields: { "System.State": "Shipped" } }), { status: "Shipped" });
      assert.match(read(bin, "urls"), /^https:\/\/ado\.example\.test\/org\/Api\/_apis\/wit\/workitems\/12\?/);

      const item = { id: 12, fields: { "Custom.Prompt": "do it", "Custom.Extra": "x7" }, comments: [{ text: "noted" }] };
      const got = ado(["get", "12"], item);
      assert.match(got.stdout, /^Custom\.Extra: x7$/m, got.stdout);
      assert.match(got.stdout, /do it[\s\S]*noted/);
      assert.match(read(bin, "urls"), /\?fields=\S*Custom\.Spec,Custom\.Prompt,Custom\.Extra&/);

      writeFile(art.api, "body.md", "text\n");
      assertOk(ado(["set", "12", "spec", "--file", path.join(art.api, "body.md")], {}), { location: "Custom.Spec" });
      assert.equal(JSON.parse(read(bin, "body"))[0].path, "/fields/Custom.Spec");
      assertOk(ado(["create", "--type", "feature", "--title", "T"], { id: 9 }), { id: "9" });
      assert.match(read(bin, "urls"), /\/Api\/_apis\/wit\/workitems\/%24User%20Story\?/);
    });
  });

  test("run-gate reads an open change from the log in the artifacts dir", () => {
    withArtifacts(({ root, art }) => {
      writeFile(root, ".seh/PREFIX", "_\n");
      writeFile(root, ".seh/references/hosts.json", fs.readFileSync(path.join(__dirname, "..", "references", "hosts.json"), "utf8"));
      writeTask(art.api, "implemented");
      const env = { ...process.env };
      delete env.CLAUDE_PROJECT_DIR;
      const gate = (args, input) =>
        spawnSync("sh", [path.join(__dirname, "run-gate"), ...args], { cwd: root, env, input, encoding: "utf8" }).stdout;
      const hook = (event, extra) => gate([event, "--host", "claude-code"], JSON.stringify({ session_id: "s", cwd: root, ...extra }));
      const armed = hook("prompt", { prompt: `/_runit api/${TASK}` });
      const run = /run ([0-9a-f]{10}) /.exec(armed)[1];
      assert.match(gate(["tasks", run, `api/${TASK}`], ""), /^OK/);
      const end = () => JSON.parse(hook("check", { background_tasks: [], session_crons: [] })).reason;
      assert.match(end(), /next stage: reviewer/);
      log(art.api, ["architect", "spec change", "spec change: more"]);
      assert.match(end(), /next stage: implementer/);
    }, AGENTS);
  });
});

describe("artifacts: the registry", () => {
  const blocked = (registry, message) => {
    withArtifacts(({ root }) => {
      writeFile(root, "seh.workspace.json", JSON.stringify({ projects: DIRS, ...registry }));
      assertBlocked(runScript("config", ["--project", "api"], { cwd: root }), message);
    });
  };

  for (const [name, artifacts, message] of [
    ["not an object", [], /seh\.workspace\.json artifacts: must be an object/],
    ["an unknown key", { folder: "x" }, /artifacts\.folder: unknown key/],
    ["an absolute dir", { dir: "/tmp/x" }, /artifacts\.dir: must be relative to the root, without \.\./],
    ["a dir with ..", { dir: "a/../b" }, /artifacts\.dir: must be relative/],
    ["an empty dir", { dir: "" }, /artifacts\.dir: must be relative/],
    ["a project dir", { dir: "api" }, /artifacts\.dir: overlaps project api/],
    ["a dir holding a project", { dir: "apps" }, /artifacts\.dir: overlaps project web/],
    ["a dir inside a project", { dir: "apps/web/notes" }, /artifacts\.dir: overlaps project web/],
    ["the root", { dir: "." }, /artifacts\.dir: overlaps project/],
  ]) {
    test(`${name} is BLOCKED with the field`, () => blocked({ artifacts }, message));
  }

  test("the old commit and push, of any value, and a missing dir are accepted", () => {
    withArtifacts(({ root }) => {
      writeFile(root, "seh.workspace.json", JSON.stringify({ artifacts: { commit: "yes", push: 1 }, projects: DIRS }));
      writeProjectConfig(path.join(root, "projects", "api"), { baseBranch: "from-default-dir" });
      const r = runScript("config", ["get", "agents.baseBranch", "--project", "api"], { cwd: root });
      assert.equal(r.stdout.trim(), "from-default-dir", r.stdout);
    });
  });

  test("a git root without artifacts is a workspace with the files in the projects", () => {
    withArtifacts(({ root, api }) => {
      writeFile(root, "seh.workspace.json", JSON.stringify({ projects: DIRS }));
      writeConfig(api, { baseBranch: "own-base" });
      for (const [cwd, args] of [[root, ["--project", "api"]], [api, []]]) {
        const got = runScript("config", ["get", "agents.baseBranch", ...args], { cwd });
        assert.equal(got.stdout.trim(), "own-base", `${cwd}: ${got.stdout}`);
      }
      assertBlocked(runScript("config", [], { cwd: root }), /no project selected/);
    });
  });
});

// Moves the workspace into <outer>/ws; <outer> stays a repo unless <around> is off.
function nest(ctx, around) {
  const root = path.join(ctx.root, "ws");
  fs.mkdirSync(root);
  for (const name of fs.readdirSync(ctx.root)) {
    if (name !== "ws" && name !== ".git") fs.renameSync(path.join(ctx.root, name), path.join(root, name));
  }
  if (!around) fs.rmSync(path.join(ctx.root, ".git"), { recursive: true });
  const under = (dir) => path.join(root, path.relative(ctx.root, dir));
  const art = { api: under(ctx.art.api), web: under(ctx.art.web) };
  return { outer: ctx.root, root, api: under(ctx.api), web: under(ctx.web), art };
}

describe("artifacts: the git of the root stays as it is", () => {
  const layouts = {
    "a root that is a repo": (ctx) => ({ ...ctx, watched: ctx.root }),
    "a root with uncommitted files, a detached HEAD and an upstream ahead": (ctx) => {
      addBareOrigin(ctx.root);
      git(ctx.root, ["push", "-q", "-u", "origin", SEH_BASE]);
      advanceOrigin(ctx.root, SEH_BASE, "newer.txt");
      git(ctx.root, ["fetch", "-q", "origin"]);
      git(ctx.root, ["checkout", "-q", "--detach"]);
      writeFile(ctx.root, "uncommitted.txt", "x\n");
      return { ...ctx, watched: ctx.root };
    },
    "a root that is no repo": (ctx) => ({ ...nest(ctx, false), watched: null }),
    "a root inside another repo": (ctx) => {
      const moved = nest(ctx, true);
      return { ...moved, watched: moved.outer };
    },
  };

  for (const [name, layout] of Object.entries(layouts)) {
    test(`a task from its number to return-to-base, in ${name}`, () => {
      withArtifacts((fixture) => {
        const { root, api, art, watched } = layout(fixture);
        writeTask(art.api);
        addBareOrigin(api);
        git(api, ["fetch", "-q", "origin"]);
        // Taken before any script runs; the fixture writes touch no git.
        const gitDirs = () => [fixture.root, root, path.join(root, ARTIFACTS), art.api].filter((d) => exists(d, ".git"));
        const dirsBefore = gitDirs();
        const before = watched && rootState(watched);
        const { env } = envWithGh(api);
        const run = (script, ...args) => runScript(script, ["--project", "api", ...args], { cwd: root, env });

        assertOk(run("next-task"), { number: "002" });
        const wt = assertOk(run("start-task", TASK), { base: BASES.api }).fields.worktree;
        const at = ["--worktree", wt];
        writeFile(wt, "src.js", "code\n");
        assertOk(run("set-status", ...at, TASK, "in progress"));
        log(art.api, PLAN, CLOSE_OUT);
        assertOk(run("gate", ...at, "run", TASK, "G1", "--command", "test -f src.js"));
        assertOk(run("set-status", ...at, TASK, "implemented"), { gates: "G1 met" });
        assertOk(run("set-status", ...at, TASK, "in review"));
        log(art.api, PLAN, CLOSE_OUT, ACCEPTED);
        assertOk(run("close-task", ...at, TASK, "--text", "add login"));
        assertOk(run("commit-task", ...at, TASK, "--message", "add login", "--", "src.js"));
        assertOk(run("push-task", ...at, TASK));
        assertOk(run("open-pr", ...at, TASK, "--title", "add login", "--body", "b"));
        assertOk(run("set-status", TASK, "done"));
        assertOk(run("return-to-base", ...at));

        assert.equal(exists(wt, "."), false);
        assert.deepEqual(gitDirs(), dirsBefore);
        if (watched) assert.equal(rootState(watched), before);
      }, AGENTS);
    });
  }
});

for (const around of [false, true]) {
  describe(`artifacts: a root that is no git repo${around ? ", inside another repo" : ""}`, () => {
    const withLocal = (run, agents = AGENTS) => withArtifacts((ctx) => run(nest(ctx, around)), agents);

    test("the registry and the config of a project are read from every place", () => {
      withLocal(({ root, api, art }) => {
        const r = spawnSync("node", [path.join(__dirname, "workspace.cjs"), "projects", "."], { cwd: root, encoding: "utf8" });
        assert.equal(r.status, 0, r.stdout);
        assert.deepEqual(r.stdout.trim().split("\n").map((l) => l.split("\t")[3]), [art.api, art.web]);
        for (const [cwd, args] of [[root, ["--project", "api"]], [api, []], [art.api, []]]) {
          const got = runScript("config", ["get", "agents.baseBranch", ...args], { cwd });
          assert.equal(got.stdout.trim(), BASES.api, `${cwd}: ${got.stdout}`);
        }
      });
    });

    test("the root and its other directories are no project", () => {
      withLocal(({ root, api, art }) => {
        const config = (dir) =>
          spawnSync("node", [path.join(__dirname, "config.cjs"), "get", dir, "agents.baseBranch"], { encoding: "utf8" });
        for (const dir of [root, path.dirname(art.api)]) {
          assertBlocked(runScript("config", [], { cwd: dir }), /no project selected/);
          const r = config(dir);
          assert.equal(r.status, 2, r.stdout);
          assert.match(r.stdout, /no project selected/);
        }
        assert.equal(config(art.api).stdout.trim(), BASES.api);
        assert.equal(config(api).stdout.trim(), BASES.api);
      });
    });

    test("a task runs from its number to its archive, git stays on in the project", () => {
      withLocal(({ root, api, art }) => {
        const run = (name, ...args) => runScript(name, ["--project", "api", ...args], { cwd: root });
        writeTask(art.api);
        assertOk(run("next-task"), { number: "002" });
        assertOk(run("start-task", TASK));
        const worktree = path.join(api, ".git", "seh-worktrees", TASK);
        assert.ok(exists(worktree, "README.md"));
        assertOk(run("set-status", TASK, "in progress"));
        assert.match(read(art.api, SPEC), new RegExp(`status: ${STATUSES["in progress"]}`));
        assert.ok(exists(root, `.seh/local/receipts/api/${TASK}.json`));
        log(art.api, PLAN, CLOSE_OUT, ACCEPTED);
        const r = runScript("close-task", ["--project", "api", "--worktree", worktree, TASK, "--text", "Login works"], { cwd: root });
        assertOk(r);
        for (const rel of [SPEC, PROMPT, LOG, DESIGN]) assert.ok(exists(art.api, archived(rel)), rel);
        assert.match(read(art.api, "CHANGELOG.md"), /Login works/);
        assert.equal(git(api, ["status", "--porcelain"]).stdout, "");
      });
    });

    test("dep-state reads a task of another project, one with git disabled", () => {
      withLocal(({ root, art }) => {
        writeTask(art.api, "done");
        const dep = (env) => runScript("dep-state", [`api/${TASK}`], { cwd: root, env });
        writeProjectConfig(art.api, { baseBranch: "", ...AGENTS.api });
        assertOk(dep(), { satisfied: "yes" });
        writeTask(art.api, "todo");
        assertOk(dep(), { satisfied: "no" });
      });
    });

    test("lessons and mirrored rules go to the root, from an artifacts dir too", () => {
      withLocal(({ outer, root, web, art }) => {
        const hosts = fs.readFileSync(path.join(__dirname, "..", "references", "hosts.json"), "utf8");
        writeFile(root, ".seh/references/hosts.json", hosts);
        writeFile(root, ".seh/PREFIX", "_\n");
        writeFile(art.api, "docs/lessons/general/one.md", "---\ngroup: general\ntopic: one\n---\n\n# One\n");
        writeFile(web, ".claude/rules/style.md", "Use tabs.\n");
        assertOk(runScript("lessons-render", [], { cwd: art.api }));
        assertOk(runScript("rules-mirror", [], { cwd: art.api }));
        const rules = fs.readdirSync(path.join(root, ".claude/rules"));
        assert.ok(rules.some((f) => f.startsWith("lesson-api-general-one")), rules.join());
        assert.ok(rules.some((f) => f.startsWith("mirror-web-")), rules.join());
        for (const dir of [art.api, ...(around ? [outer] : [])]) assert.ok(!exists(dir, ".claude"), dir);
      });
    });
  });
}
