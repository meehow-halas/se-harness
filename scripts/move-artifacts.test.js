"use strict";

// Real command, real git; gh is the only stub. One template project is built
// once and copied for each test.

const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { execFile, spawn, spawnSync } = require("child_process");
const { promisify } = require("util");
const fs = require("fs");
const os = require("os");
const path = require("path");

const {
  REPO_ROOT,
  addBareOrigin,
  advanceOrigin,
  argvLogArgv,
  git,
  revParse,
  runCli,
  writeFile,
  writeGhPrStub,
} = require("../test/helpers");
const { rootState } = require("../test/workspace");
const { agentToToml } = require("../references/codex-adapters.cjs");
const { agentToMd, agentCommandToMd } = require("../references/omp-adapters.cjs");

const SCRIPT = path.join(REPO_ROOT, "scripts", "move-artifacts");
const BASE = "trunk-m";
const STATUSES = { todo: "queued", "in progress": "building", implemented: "built", "in review": "checking", done: "shipped" };
const TOKEN = "tok-9f3a51c7e2";
const SECTION = "<!-- seh:rules:start -->\n## seh rules\n\n- Read `.codex/rules/seh-ts.md` for all work.\n<!-- seh:rules:end -->";

const GIT_ENV = {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "seh-test",
  GIT_AUTHOR_EMAIL: "seh-test@example.com",
  GIT_COMMITTER_NAME: "seh-test",
  GIT_COMMITTER_EMAIL: "seh-test@example.com",
};

const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const has = (dir, rel) => {
  try {
    fs.lstatSync(path.join(dir, rel));
    return true;
  } catch {
    return false;
  }
};
const commit = (dir, message = "c") => {
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "--allow-empty", "-m", message]);
  return revParse(dir, "HEAD");
};
const init = (dir, branch) => {
  fs.mkdirSync(dir, { recursive: true });
  git(dir, ["init", "-q", "-b", branch]);
  git(dir, ["config", "user.name", "seh-test"]);
  git(dir, ["config", "user.email", "seh-test@example.com"]);
};
const spec = (status, body = "") => `---\nid: x\n${status ? `status: ${status}\n` : ""}---\n${body}`;
const config = (extra = {}) =>
  `${JSON.stringify(
    {
      agents: {
        baseBranch: BASE,
        statuses: STATUSES,
        brainstorm: { members: [{ id: "ann" }] },
        ...extra,
      },
      seh: { generatedPrefix: "_" },
    },
    null,
    2
  )}\n`;

// The seh files of the template that move, by path.
const DOCS = {
  "docs/features/001-login.feature.md": spec(
    "shipped",
    "[code](../../src/main.js) [design](../designs/001-login.design.md)\n"
  ),
  "docs/prompt/001-login.prompt.md": "prompt\n",
  "docs/feature-log/001-login.log.md": "log\n",
  "docs/designs/001-login.design.md": "![shot](img/shot.png)\n",
  "docs/designs/img/shot.png": "PNG\u0000bytes",
  "docs/designs/ux-conventions.md": "ux\n",
  "docs/archive/features/000-old.feature.md": spec("shipped"),
  "docs/tests/login.test.md": "---\nid: T1\n---\n",
  "docs/lessons/LESSONS.md": "index\n",
  "docs/lessons/general/naming.md": "---\ngroup: general\ntopic: naming\n---\n",
  "docs/run-reports/2026-01-02-1030-shipit.md": "run\n",
  "docs/brainstorm/search-2026-01-02.md": "talk\n",
  "docs/prd.md": "prd\n",
};
const MOVED = [...Object.keys(DOCS), "harness.config.json", "harness.credentials.local.json"];
const GENERATED = [
  ".claude/agents/reviewer.md",
  ".claude/agents/critic.md",
  ".codex/agents/critic.toml",
  ".omp/agents/implementer.md",
  ".omp/commands/architect.md",
  ".claude/skills/_doit",
  ".opencode/commands/_doit.md",
  ".claude/rules/seh-ts.md",
  ".cursor/rules/lesson-general-naming.mdc",
  ".claude/brainstorm/members/ann.md",
];

let tmp;
let template;
let backTemplate;
let crash;

function buildTemplate(root) {
  init(root, "seh-s");
  fs.mkdirSync(path.join(root, ".seh"));
  writeFile(root, ".gitignore", "harness.credentials.local.json\n/app/\n.seh/local/\n");
  commit(root);

  const app = path.join(root, "app");
  init(app, BASE);
  assert.equal(runCli(["install"], { cwd: app }).status, 0);
  const template = (role) => read(app, `.seh/agents/${role}.md`);
  const version = read(app, ".seh/VERSION");
  writeFile(app, ".seh/local/agents-version", version);

  for (const [rel, body] of Object.entries(DOCS)) writeFile(app, rel, body);
  writeFile(app, "harness.config.json", config());
  writeFile(app, "harness.credentials.local.json", `{"token":"${TOKEN}"}\n`);
  writeFile(app, "src/main.js", "code\n");
  writeFile(app, "CHANGELOG.md", "# releases\n");
  writeFile(app, "AGENTS.md", `# app\n\nmine\n\n${SECTION}\n`);

  writeFile(app, ".claude/agents/reviewer.md", template("reviewer").replace(/^model:.*$/m, "model: mine"));
  writeFile(app, ".claude/agents/critic.md", template("critic"));
  writeFile(
    app,
    ".codex/agents/critic.toml",
    agentToToml(template("critic"), { model: "m-1", readOnly: true }).split("/_").join("$_")
  );
  writeFile(app, ".omp/agents/implementer.md", agentToMd(template("implementer"), { model: "m-2" }));
  writeFile(app, ".omp/commands/architect.md", agentCommandToMd(template("architect")));
  writeFile(app, ".claude/skills/_doit/SKILL.md", "skill\n");
  writeFile(app, ".opencode/commands/_doit.md", "Host: `opencode`\n");
  writeFile(app, ".claude/rules/seh-ts.md", "rule\n");
  writeFile(app, ".cursor/rules/lesson-general-naming.mdc", "lesson\n");
  writeFile(app, ".claude/brainstorm/members/ann.md", "ann\n");
  writeFile(app, ".opencode/opencode.json", JSON.stringify({ instructions: [".opencode/rules/*.md", "own.md"] }));
  writeFile(
    app,
    ".omp/settings.json",
    JSON.stringify({ theme: "x", skills: { ignoredSkills: ["claude/_doit", "agents/_setit", "claude/mine"] } })
  );
  fs.appendFileSync(path.join(app, ".gitignore"), "node_modules/\n");
  commit(app, "seh");
}

function fixture() {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(tmp, "case-")));
  fs.cpSync(template, root, { recursive: true, verbatimSymlinks: true });
  return { root, app: path.join(root, "app"), dest: path.join(root, "projects", "app") };
}

function move(f, args, env = {}) {
  return new Promise((resolve) => {
    const [command, ...rest] = args;
    const dirs = f.back ? [f.dest, f.app, "--to", "project"] : [f.app, f.dest];
    const child = spawn("sh", [SCRIPT, command, ...dirs, ...rest], {
      cwd: f.root,
      env: { ...process.env, ...GIT_ENV, ...env },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (status, signal) => {
      const lines = stdout.split("\n").filter(Boolean);
      const all = (key) => lines.filter((l) => l.startsWith(`${key}: `)).map((l) => l.slice(key.length + 2));
      resolve({ status, signal, stdout, stderr, lines, all, next: all("next")[0] });
    });
  });
}

// A seh repo with two projects, its files committed, the user's own ignored.
function buildReturnTemplate(root) {
  init(root, "seh-s");
  fs.mkdirSync(path.join(root, ".seh"));
  writeFile(
    root,
    ".gitignore",
    "/app/\n/web/\n.seh/local/\nharness.credentials.local.json\nharness.config.local.json\nharness.config.project.local.json\n"
  );
  const json = (value) => `${JSON.stringify(value)}\n`;
  writeFile(root, "seh.workspace.json", json({ artifacts: {}, projects: { app: "app", web: "web" } }));
  writeFile(
    root,
    "harness.config.json",
    json({
      jiraOffer: "declined",
      seh: { generatedFrom: "1.0.0", generatedPrefix: "_" },
      agents: { statuses: STATUSES, contentLanguage: "pl", roles: { reviewer: { rules: ["shared rule"] } } },
    })
  );
  writeFile(root, "harness.config.local.json", json({ agents: { commitTrailer: "me", git: { push: false }, tracker: { user: "u@example.com" } } }));
  for (const name of ["app", "web"]) {
    const dir = path.join(root, name);
    init(dir, BASE);
    writeFile(dir, "src/main.js", "code\n");
    if (name === "app") writeFile(dir, "CHANGELOG.md", "# app's own\n");
    commit(dir);
    writeFile(
      root,
      `projects/${name}/harness.config.project.json`,
      json({
        product: name,
        agents: { baseBranch: BASE, contentLanguage: "en", roles: { reviewer: { rules: [`${name} rule`] } } },
      })
    );
  }
  const dest = path.join(root, "projects", "app");
  for (const [rel, body] of Object.entries(DOCS)) writeFile(dest, rel, body);
  writeFile(dest, "docs/features/001-login.feature.md", spec("shipped", "see projects/app/docs/prd.md\n[code](../../../../app/src/main.js)\n"));
  writeFile(dest, "CHANGELOG.md", "# from the seh repo\n");
  writeFile(dest, "AGENTS.md", "# seh\n");
  // web has no change record of its own.
  writeFile(root, "projects/web/CHANGELOG.md", "# web from the seh repo\n");
  writeFile(dest, "harness.credentials.local.json", `{"token":"${TOKEN}"}\n`);
  writeFile(dest, "harness.config.project.local.json", json({ agents: { commitTrailer: "here", lessons: { enabled: false } } }));
  commit(root);
}

function returnFixture() {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(tmp, "back-")));
  fs.cpSync(backTemplate, root, { recursive: true, verbatimSymlinks: true });
  return { root, app: path.join(root, "app"), dest: path.join(root, "projects", "app"), back: true };
}

// What "Remove a project" of setup does to the registry.
function unregister(f, name) {
  const file = path.join(f.root, "seh.workspace.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  delete data.projects[name];
  fs.writeFileSync(file, `${JSON.stringify(data)}\n`);
}

// The config the scripts of the project in <dir> work with.
// Not spawnSync: the other tests go on meanwhile.
// A returned project: its config is the workspace's one without the seh block.
const standalone = ({ seh, ...config }) => ({ ...config, seh: 0 });

async function configOf(dir) {
  const r = await promisify(execFile)("sh", [path.join(REPO_ROOT, "scripts", "config")], { cwd: dir });
  return JSON.parse(r.stdout);
}

async function ok(f, args, env) {
  const r = await move(f, args, env);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.lines[0], /^(OK|UNCHANGED)$/);
  return r;
}

async function blocked(f, args, ...expected) {
  const r = await move(f, args);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.lines[0], /^BLOCKED: .+ — .+/);
  for (const pattern of expected) assert.match(r.all("BLOCKED").join("\n"), pattern);
  return r;
}

// Every file and link below <dir> with its content, .git and records aside.
function snapshot(dir, prefix = "") {
  const out = {};
  if (!fs.existsSync(path.join(dir, prefix))) return out;
  for (const name of fs.readdirSync(path.join(dir, prefix)).sort()) {
    const rel = prefix ? `${prefix}/${name}` : name;
    if (name === ".git") continue;
    const at = fs.lstatSync(path.join(dir, rel));
    if (at.isDirectory()) Object.assign(out, snapshot(dir, rel));
    else if (at.isSymbolicLink()) out[rel] = `-> ${fs.readlinkSync(path.join(dir, rel))}`;
    else out[rel] = read(dir, rel);
  }
  return out;
}

before(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "seh-move-"));
  template = path.join(tmp, "template");
  buildTemplate(template);
  backTemplate = path.join(tmp, "back-template");
  buildReturnTemplate(backTemplate);
    // Kills the process when it is about to remove or replace <file>.
    crash = path.join(tmp, "crash.js");
    fs.writeFileSync(
      crash,
      `const fs = require("fs");
const at = process.env.SEH_TEST_CRASH;
for (const [name, index] of [["unlinkSync", 0], ["renameSync", 1], ["rmSync", 0]]) {
  const real = fs[name];
  fs[name] = (...args) => {
    if ((process.env.SEH_TEST_ONLY || name) === name && String(args[index]).endsWith(at)) process.kill(process.pid, "SIGKILL");
    return real(...args);
  };
}
`
    );
});

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("move-artifacts", { concurrency: true }, () => {
  test("plan, copy and clean move the seh files byte for byte and leave the code", async () => {
    const f = fixture();
    const original = snapshot(f.app);

    const plan = await ok(f, ["plan"]);
    const expected = MOVED.filter((rel) => rel !== "harness.credentials.local.json").sort();
    assert.deepEqual(plan.all("move").sort(), expected);
    assert.deepEqual(plan.all("credentials"), ["harness.credentials.local.json"]);
    assert.deepEqual(plan.all("uncommitted"), []);
    assert.deepEqual(plan.all("link"), ["docs/features/001-login.feature.md src/main.js"]);
    assert.equal(plan.next, "copy");
    assert.equal(plan.all("source")[0], revParse(f.app, "HEAD"));
    assert.equal(fs.existsSync(f.dest), false);
    assert.equal(has(f.root, ".seh/local"), false);

    fs.chmodSync(path.join(f.app, "docs/prompt/001-login.prompt.md"), 0o600);
    assert.equal((await ok(f, ["copy"])).next, "clean");
    assert.deepEqual(snapshot(f.app), original, "copy removes nothing");
    assert.equal(fs.statSync(path.join(f.dest, "docs/prompt/001-login.prompt.md")).mode & 0o777, 0o600);

    assert.equal((await ok(f, ["clean"])).next, "uninstall");
    assert.deepEqual(
      snapshot(f.dest),
      Object.fromEntries(Object.entries(original).filter(([rel]) => MOVED.includes(rel)))
    );
    for (const rel of [...MOVED, ...GENERATED]) assert.equal(has(f.app, rel), false, rel);
    assert.equal(has(f.app, "docs"), false);
    assert.equal(read(f.app, "src/main.js"), "code\n");
    assert.equal(read(f.app, "CHANGELOG.md"), "# releases\n");
    assert.equal(read(f.app, "AGENTS.md"), "# app\n\nmine\n");
    assert.equal(has(f.app, ".seh/VERSION"), true);
    assert.equal(has(f.root, ".seh/local/move/app.json"), false);

    fs.rmSync(path.join(f.app, ".seh"), { recursive: true });
    assert.equal((await ok(f, ["plan"])).next, "setup");
  });

  test("every open task blocks the move and finished ones do not", async () => {
    const f = fixture();
    const prs = [];
    let number = 0;
    const pr = (head, over) =>
      prs.push({
        number: (number += 1),
        state: "MERGED",
        url: `https://example.com/pr/${number}`,
        headRefName: head,
        baseRefName: BASE,
        mergedAt: "2026-03-01T00:00:00Z",
        mergeCommit: { oid: "0".repeat(40) },
        headRefOid: "",
        ...over,
      });
    const specFile = (task) => `docs/features/${task}.feature.md`;
    const branch = (name, task, status, from = BASE) => {
      git(f.app, ["checkout", "-q", "-b", name, from]);
      writeFile(f.app, specFile(task), spec(status));
      writeFile(f.app, `src/${name.replace(/\//g, "-")}.js`, `${name}\n`);
      const sha = commit(f.app, name);
      git(f.app, ["checkout", "-q", BASE]);
      return sha;
    };
    const squash = (name) => {
      git(f.app, ["merge", "-q", "--squash", name]);
      git(f.app, ["commit", "-q", "-m", `squash ${name}`]);
      return revParse(f.app, "HEAD");
    };

    // Squash merged, the branch left behind.
    const squashed = branch("t-squash", "t-squash", "checking");
    pr("t-squash", { headRefOid: squashed, mergeCommit: { oid: squash("t-squash") } });
    writeFile(f.app, specFile("t-squash"), spec("shipped"));
    // Merged into a branch that reached the base by squash.
    git(f.app, ["branch", "collect/done"]);
    const inDone = branch("t-collected", "t-collected", "shipped", "collect/done");
    git(f.app, ["checkout", "-q", "collect/done"]);
    const toDone = squash("t-collected");
    git(f.app, ["checkout", "-q", BASE]);
    pr("t-collected", { headRefOid: inDone, baseRefName: "collect/done", mergeCommit: { oid: toDone } });
    const collected = squash("collect/done");
    pr("collect/done", { mergeCommit: { oid: collected }, mergedAt: "2026-03-02T00:00:00Z" });
    // Merged into a branch that did not.
    git(f.app, ["branch", "collect/waiting"]);
    const waiting = branch("t-waiting", "t-waiting", "shipped", "collect/waiting");
    git(f.app, ["update-ref", "refs/heads/collect/waiting", waiting]);
    pr("t-waiting", { headRefOid: waiting, baseRefName: "collect/waiting", mergeCommit: { oid: waiting } });
    // The task branch is gone; its archived spec is only on the other branch.
    for (const task of ["t-orphan", "t-nopr"]) {
      const holder = `collect/${task}`;
      git(f.app, ["branch", holder]);
      branch(task, task, "checking", holder);
      git(f.app, ["checkout", "-q", task]);
      fs.mkdirSync(path.join(f.app, "docs/archive/features"), { recursive: true });
      git(f.app, ["mv", specFile(task), `docs/archive/features/${task}.feature.md`]);
      const sha = commit(f.app, "close");
      git(f.app, ["checkout", "-q", BASE]);
      git(f.app, ["update-ref", `refs/heads/${holder}`, sha]);
      git(f.app, ["branch", "-q", "-D", task]);
      if (task === "t-orphan") pr(task, { headRefOid: sha, baseRefName: holder, mergeCommit: { oid: sha } });
    }
    // A commit added after the merge.
    const early = branch("t-after", "t-after", "checking");
    git(f.app, ["checkout", "-q", "t-after"]);
    commit(f.app, "late");
    git(f.app, ["checkout", "-q", BASE]);
    pr("t-after", { headRefOid: early });
    // Branches without a merged PR; the spec of each is only there.
    branch("t-local", "t-local", "queued");
    branch("t-remote", "t-remote", "building");
    branch("t-manual", "t-manual", "shipped");
    branch("t-review", "t-review", "checking");
    pr("t-review", { state: "OPEN" });
    const gone = branch("t-gone", "t-gone", "shipped");
    pr("t-gone", { headRefOid: gone });
    // A tracker task: only a log, on its branch or on another one.
    for (const [name, task] of [["T-7", "T-7"], ["wip/notes", "T-8"]]) {
      git(f.app, ["checkout", "-q", "-b", name]);
      writeFile(f.app, `docs/feature-log/${task}.log.md`, "log\n");
      commit(f.app, task);
      git(f.app, ["checkout", "-q", BASE]);
    }
    pr("T-7", { state: "OPEN" });
    // Its log is already on the base; the new branch holds code only.
    writeFile(f.app, "docs/archive/feature-log/T-9.log.md", "log\n");
    commit(f.app, "T-9 log");
    git(f.app, ["checkout", "-q", "-b", "T-9-2"]);
    commit(f.app, "T-9 again");
    git(f.app, ["checkout", "-q", BASE]);
    pr("T-9-2", { state: "OPEN" });
    // No spec, an archived log, no PR: merged by hand, or more work.
    writeFile(f.app, "docs/archive/feature-log/T-11.log.md", "log\n");
    commit(f.app, "T-11 log");
    git(f.app, ["checkout", "-q", "-b", "T-11"]);
    commit(f.app, "T-11 work");
    git(f.app, ["checkout", "-q", BASE]);
    // Nothing of a task.
    git(f.app, ["checkout", "-q", "-b", "scratch"]);
    commit(f.app, "scratch");
    git(f.app, ["checkout", "-q", BASE]);

    writeFile(f.app, specFile("t-status"), spec("building"));
    writeFile(f.app, specFile("t-nostatus"), spec(""));
    writeFile(f.app, specFile("t-todo"), spec("queued"));
    commit(f.app, "specs");
    addBareOrigin(f.app);
    git(f.app, ["push", "-q", "origin", "t-remote", "t-gone"]);
    git(f.app, ["fetch", "-q", "origin"]);
    git(f.app, ["branch", "-q", "-D", "t-remote", "t-gone"]);
    git(f.app, ["branch", "-q", "--set-upstream-to", `origin/${BASE}`]);
    // A spec that exists only in a worktree.
    const tree = path.join(f.app, ".git", "seh-worktrees", "t-tree");
    git(f.app, ["worktree", "add", "-q", "-b", "t-tree", tree]);
    writeFile(tree, specFile("t-tree"), spec("building"));
    const hidden = path.join(f.app, ".git", "seh-worktrees", "t-ignored");
    git(f.app, ["worktree", "add", "-q", "-b", "t-ignored", hidden]);
    fs.appendFileSync(path.join(f.app, ".git", "info", "exclude"), "t-ignored.feature.md\n");
    writeFile(hidden, specFile("t-ignored"), spec("building"));
    // The same left behind by a merged task.
    const stale = path.join(f.app, ".git", "seh-worktrees", "t-stale");
    git(f.app, ["worktree", "add", "-q", "-b", "t-stale", stale]);
    fs.appendFileSync(path.join(f.app, ".git", "info", "exclude"), "t-stale.feature.md\n");
    writeFile(stale, specFile("t-stale"), spec("checking"));
    pr("t-stale");
    // A tracker task in a hand-made worktree: only an ignored log, only code.
    const manual = path.join(f.root, "manual-T-10");
    git(f.app, ["worktree", "add", "-q", "-b", "T-10", manual]);
    commit(manual, "code");
    fs.appendFileSync(path.join(f.app, ".git", "info", "exclude"), "T-10.log.md\n");
    writeFile(manual, "docs/feature-log/T-10.log.md", "log\n");
    pr("T-10", { state: "OPEN" });

    const bin = path.join(f.root, "bin");
    const { logFile } = writeGhPrStub(bin, { prs });
    const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
    const before = snapshot(f.app);

    // Neither writes, so both run at once.
    const [r, c] = await Promise.all([move(f, ["plan"], env), move(f, ["copy"], env)]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    const tasks = (key) => r.all(key).map((l) => l.split(" ")[0]).sort();
    assert.deepEqual(tasks("open"), [
      "T-10",
      "T-7",
      "T-9",
      "t-after",
      "t-ignored",
      "t-local",
      "t-orphan",
      "t-remote",
      "t-review",
      "t-status",
      "t-tree",
      "t-waiting",
    ]);
    assert.deepEqual(tasks("unknown"), ["T-11", "T-8", "t-manual", "t-nopr", "t-nostatus"]);
    assert.match(r.all("open").join("\n"), /t-waiting merged into collect\/waiting, not in trunk-m/);
    assert.match(r.all("open").join("\n"), /t-orphan merged into collect\/t-orphan, not in trunk-m/);
    assert.match(r.all("open").join("\n"), new RegExp(`t-tree .*${tree}`));
    for (const task of tasks("open")) assert.match(r.all("BLOCKED").join("\n"), new RegExp(`open task ${task} `));
    // One list for plan, one for copy.
    assert.equal(argvLogArgv(logFile).filter((a) => a[0] === "pr" && a[1] === "list").length, 2);

    assert.equal(c.status, 1);
    assert.match(c.stdout, /unknown task t-manual/);
    assert.equal(fs.existsSync(f.dest), false);
    assert.deepEqual(snapshot(f.app), before);
  });

  test("a failed condition blocks plan and copy and nothing is written", async () => {
    const rows = [
      {
        name: "conflict",
        make: (f) => writeFile(f.dest, "docs/prd.md", "other\n"),
        expected: [/conflict: docs\/prd\.md/],
      },
      {
        name: "not the base branch, together with a conflict",
        make: (f) => {
          git(f.app, ["checkout", "-q", "-b", "dev"]);
          writeFile(f.dest, "docs/prd.md", "other\n");
        },
        expected: [/app is on dev, not trunk-m/, /conflict: docs\/prd\.md/],
      },
      {
        name: "project behind its upstream",
        make: (f) => {
          addBareOrigin(f.app);
          git(f.app, ["push", "-q", "-u", "origin", BASE]);
          advanceOrigin(f.app, BASE, "newer.txt");
          git(f.app, ["fetch", "-q", "origin"]);
        },
        expected: [/app is behind origin\/trunk-m/],
      },
      {
        name: "no config",
        make: (f) => fs.rmSync(path.join(f.app, "harness.config.json")),
        expected: [/app has no harness\.config\.json/],
      },
      {
        name: "a symlink out of the project",
        make: (f) => fs.symlinkSync(path.join(f.root, ".gitignore"), path.join(f.app, "docs/features/out.feature.md")),
        expected: [/docs\/features\/out\.feature\.md is a symlink/],
      },
      {
        name: "a link in the destination that leads back into the project",
        make: (f) => {
          fs.mkdirSync(f.dest, { recursive: true });
          fs.symlinkSync(path.join(f.app, "docs"), path.join(f.dest, "docs"));
        },
        expected: [/leads out of .* through a symlink/],
      },
      {
        name: "no config in the project: its copy still names the base",
        make: (f) => {
          writeFile(f.dest, "harness.config.json", config());
          fs.rmSync(path.join(f.app, "harness.config.json"));
          git(f.app, ["checkout", "-q", "-b", "dev"]);
        },
        expected: [/app is on dev, not trunk-m/, /app has no harness\.config\.json — restore it from /],
      },
      {
        name: "credentials not ignored",
        make: (f) => writeFile(f.root, ".gitignore", "/app/\n"),
        expected: [/harness\.credentials\.local\.json is not ignored/],
        copyOnly: true,
      },
    ];
    // A fixture each, so the rows run at once.
    await Promise.all(rows.map(async (row) => {
      const f = fixture();
      row.make(f);
      const before = [snapshot(f.root), has(f.root, ".seh/local")];
      if (!row.copyOnly) await blocked(f, ["plan"], ...row.expected);
      await blocked(f, ["copy"], ...row.expected);
      assert.deepEqual([snapshot(f.root), has(f.root, ".seh/local")], before, row.name);
    }));

    // A root in no repo is judged the same way.
    const local = fixture();
    writeFile(local.root, ".gitignore", "/app/\n");
    fs.rmSync(path.join(local.root, ".git"), { recursive: true });
    await blocked(local, ["copy"], /harness\.credentials\.local\.json is not ignored/);

    const f = fixture();
    await ok(f, ["copy"]);
    const before = snapshot(f.root);
    for (const command of ["plan", "copy"]) await blocked(f, [command, "--to", "project"], /to seh-repo .* is started/);
    assert.deepEqual(snapshot(f.root), before);
  });

  test("a failing gh makes a task unknown until the user closes it", async () => {
    const f = fixture();
    git(f.app, ["checkout", "-q", "-b", "001-login-2"]);
    commit(f.app, "more");
    git(f.app, ["checkout", "-q", BASE]);
    // A spec that may be stale: an ignored one left in a worktree.
    const tree = path.join(f.app, ".git", "seh-worktrees", "t-hidden");
    git(f.app, ["worktree", "add", "-q", "-b", "t-hidden", tree]);
    fs.appendFileSync(path.join(f.app, ".git", "info", "exclude"), "t-hidden.feature.md\n");
    writeFile(tree, "docs/features/t-hidden.feature.md", spec("building"));
    const bin = path.join(f.root, "bin");
    writeFile(bin, "gh", "#!/bin/sh\necho no-network >&2\nexit 1\n");
    fs.chmodSync(path.join(bin, "gh"), 0o755);
    const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };

    const plan = await ok(f, ["plan"], env);
    assert.match(plan.all("unknown")[0], /^001-login .*no-network/);
    const stopped = await move(f, ["copy"], env);
    assert.equal(stopped.status, 1);
    assert.equal(fs.existsSync(f.dest), false);
    assert.match(plan.all("unknown")[1], /^t-hidden .*no-network/);
    await ok(f, ["copy", "--closed", "001-login", "--closed", "t-hidden"], env);
    assert.equal(read(f.dest, "docs/prd.md"), "prd\n");
  });

  test("clean stopped after any step is finished by running it again", async () => {
    const steps = [
      ["docs/features/001-login.feature.md", "docs/features/001-login.feature.md"],
      ["/app/.gitignore", ".gitignore"],
      ["/app/harness.config.json", "harness.config.json"],
    ];
    {
      const f = fixture();
      await ok(f, ["copy"]);
      const env = { NODE_OPTIONS: `--require ${crash}`, SEH_TEST_CRASH: "/move/app.json" };
      // The record is also replaced by rename: stop only at its removal.
      const killed = await move(f, ["clean"], { ...env, SEH_TEST_ONLY: "rmSync" });
      assert.notEqual(killed.status, 0);
      const done = await ok(f, ["clean"]);
      assert.deepEqual([done.lines[0], done.next], ["UNCHANGED", "uninstall"]);
    }
    await Promise.all(steps.map(async ([at, left]) => {
      const f = fixture();
      await ok(f, ["copy"]);
      const killed = await move(f, ["clean"], { NODE_OPTIONS: `--require ${crash}`, SEH_TEST_CRASH: at });
      assert.notEqual(killed.status, 0, at);
      assert.equal(has(f.app, left), true, at);
      assert.equal(has(f.app, ".claude/skills/_doit"), false, at);

      // The user may already be on the branch of the removal commit.
      git(f.app, ["checkout", "-q", "-b", "move-seh"]);
      const plan = await ok(f, ["plan"]);
      assert.equal(plan.next, "clean", at);
      assert.deepEqual(plan.all("stale"), [], at);
      assert.equal((await ok(f, ["clean"])).next, "uninstall", at);
      for (const rel of MOVED) assert.equal(has(f.app, rel), false, `${at}: ${rel}`);
      assert.doesNotMatch(read(f.app, ".gitignore"), /agents\//);
      for (const command of ["copy", "clean"]) assert.equal((await ok(f, [command])).lines[0], "UNCHANGED", at);
    }));

    // Stopped before anything went: the conditions still hold.
    {
      const f = fixture();
      await ok(f, ["copy"]);
      const killed = await move(f, ["clean"], {
        NODE_OPTIONS: `--require ${crash}`,
        SEH_TEST_CRASH: "/.claude/agents/critic.md",
      });
      assert.equal(killed.signal, "SIGKILL", killed.stdout + killed.stderr);
      assert.equal(has(f.app, ".claude/agents/critic.md"), true);
      git(f.app, ["checkout", "-q", "-b", "dev"]);
      await blocked(f, ["plan"], /app is on dev, not trunk-m/);
    }

    const f = fixture();
    await ok(f, ["copy"]);
    const stopped = await move(f, ["clean", "--keep-prd"], {
      NODE_OPTIONS: `--require ${crash}`,
      SEH_TEST_CRASH: "/app/harness.config.json",
    });
    assert.notEqual(stopped.status, 0);
    // The record remembers --keep-prd.
    await ok(f, ["clean"]);
    assert.equal(read(f.app, "docs/prd.md"), "prd\n");
    assert.equal(has(f.dest, "docs/prd.md"), false);
    fs.rmSync(path.join(f.app, ".seh"), { recursive: true });
    const plan = await ok(f, ["plan"]);
    assert.equal(plan.next, "setup");
    assert.ok(plan.all("left").includes("docs/prd.md"));
    assert.deepEqual(plan.all("move"), []);
  });

  test("a lesson rule goes only when a lesson in docs/lessons renders it", async () => {
    const f = fixture();
    // Written by hand, or left by an earlier setup: there is no other copy.
    const own = [".cursor/rules/lesson-general-todo.mdc", ".claude/rules/lesson-read-profile-dto.md"];
    for (const rel of own) writeFile(f.app, rel, "only here\n");
    commit(f.app, "own lessons");

    const plan = await ok(f, ["plan"]);
    const unsure = plan.all("unsure").map((l) => l.split(" ")[0]);
    for (const rel of own) {
      assert.ok(unsure.includes(rel), rel);
      assert.ok(!plan.all("generated").includes(rel), rel);
    }

    await ok(f, ["copy"]);
    await ok(f, ["clean"]);
    for (const rel of own) assert.equal(read(f.app, rel), "only here\n", rel);
    assert.equal(has(f.app, ".cursor/rules/lesson-general-naming.mdc"), false);
  });

  test("the user's files stay; an earlier version's agents go only with --with-old", async () => {
    const f = fixture();
    const own = {
      ".cursor/agents/reviewer.md": "my reviewer\n",
      ".claude/skills/mine/SKILL.md": "mine\n",
      ".claude/rules/team.md": "team\n",
      ".omp/commands/reviewer.md": "my command\n",
      "docs/features/notes.txt": "notes\n",
      "docs/designs/logo.svg": "logo\n",
      "docs/lessons/general/todo.md": "no frontmatter\n",
      "docs/tests/smoke.test.md": "no id\n",
    };
    for (const [rel, body] of Object.entries(own)) writeFile(f.app, rel, body);
    writeFile(f.app, ".claude/agents/architect.md", "old body, read .seh/references\n");
    writeFile(f.app, ".seh/local/agents-version", "0.0.1\n");
    fs.symlinkSync("001-login.design.md", path.join(f.app, "docs/designs/002-same.design.md"));
    fs.symlinkSync("../../src/main.js", path.join(f.app, "docs/designs/003-code.design.md"));
    const absolute = path.join(f.app, "docs/designs/001-login.design.md");
    fs.symlinkSync(absolute, path.join(f.app, "docs/designs/004-abs.design.md"));
    // Directories that lead elsewhere are never deleted through.
    fs.rmSync(path.join(f.app, "docs/run-reports"), { recursive: true });
    writeFile(f.app, "vendor/2026-01-02-1030-shipit.md", "theirs\n");
    fs.symlinkSync("../vendor", path.join(f.app, "docs/run-reports"));
    fs.rmSync(path.join(f.app, ".claude/rules"), { recursive: true });
    writeFile(f.root, "shared-rules/seh-ts.md", "shared\n");
    writeFile(f.root, "shared-rules/team.md", "team\n");
    fs.symlinkSync("../../shared-rules", path.join(f.app, ".claude/rules"));

    const plan = await ok(f, ["plan"]);
    assert.deepEqual(plan.all("generated-old"), [".claude/agents/architect.md"]);
    const unsure = plan.all("unsure").map((l) => l.split(" ")[0]);
    for (const rel of [...Object.keys(own), "docs/designs/003-code.design.md"].filter((r) => !/rules|skills/.test(r))) {
      assert.ok(unsure.includes(rel), rel);
    }
    assert.ok(plan.all("uncommitted").includes("docs/designs/002-same.design.md"));

    await ok(f, ["copy"]);
    assert.equal(fs.readlinkSync(path.join(f.dest, "docs/designs/002-same.design.md")), "001-login.design.md");
    assert.equal(fs.readlinkSync(path.join(f.dest, "docs/designs/004-abs.design.md")), "001-login.design.md");
    writeFile(f.app, "harness.config.local.json", "{}\n");
    const local = await blocked(f, ["clean"], /app has harness\.config\.local\.json/);
    assert.equal(has(f.app, "docs/prd.md"), true, local.stdout);
    fs.rmSync(path.join(f.app, "harness.config.local.json"));
    await ok(f, ["clean"]);
    assert.equal(read(f.app, "vendor/2026-01-02-1030-shipit.md"), "theirs\n");
    assert.equal(read(f.root, "shared-rules/seh-ts.md"), "shared\n");
    for (const [rel, body] of Object.entries(own)) assert.equal(read(f.app, rel), body, rel);
    assert.equal(has(f.app, "docs/designs/002-same.design.md"), false);
    assert.equal(has(f.app, "docs/designs/003-code.design.md"), true);
    assert.equal(has(f.app, ".claude/agents/architect.md"), true);
    assert.match(read(f.app, ".gitignore"), /^node_modules\/$/m);
    for (const line of [".seh/local/", "harness.credentials.local.json", "harness.config.local.json"]) {
      assert.ok(read(f.app, ".gitignore").split("\n").includes(line), line);
    }
    assert.deepEqual(JSON.parse(read(f.app, ".opencode/opencode.json")), { instructions: ["own.md"] });
    assert.deepEqual(JSON.parse(read(f.app, ".omp/settings.json")), {
      theme: "x",
      skills: { ignoredSkills: ["claude/mine"] },
    });

    await ok(f, ["clean", "--with-old"]);
    assert.equal(has(f.app, ".claude/agents/architect.md"), false);
    assert.equal(has(f.app, ".cursor/agents/reviewer.md"), true);
  });

  test("a clone of a finished move keeps its token and passes the registry", async () => {
    const f = fixture();
    fs.rmSync(f.app, { recursive: true });
    init(f.app, BASE);
    writeFile(f.app, ".gitignore", ".seh/local/\nharness.credentials.local.json\n");
    writeFile(f.app, "src/main.js", "code\n");
    writeFile(f.app, "docs/features/001-login.feature.md", spec("building"));
    // What the install in the root generates, with the user's own model.
    const template = (role) => read(REPO_ROOT, `agents/${role}.md`).split("{{prefix}}").join("_");
    // Committed, so it is the project's own although seh could have written it.
    writeFile(f.app, ".claude/agents/architect.md", template("architect"));
    commit(f.app, "before the move");
    writeFile(f.app, ".seh/local/agents-version", "1.0.0\n");
    const generated = {
      ".claude/agents/reviewer.md": template("reviewer").replace(/^model:.*$/m, "model: mine"),
      ".codex/agents/critic.toml": agentToToml(template("critic"), { model: "m-1", readOnly: true })
        .split("/_")
        .join("$_"),
      ".omp/agents/implementer.md": agentToMd(template("implementer"), { model: "m-2" }),
    };
    for (const [rel, body] of Object.entries(generated)) writeFile(f.app, rel, body);
    // Untracked and about .seh/, but the user's: git could not give it back.
    const own = "my own critic, never read .seh/ here\n";
    writeFile(f.app, ".claude/agents/critic.md", own);
    writeFile(f.app, "harness.credentials.local.json", `{"token":"${TOKEN}"}\n`);
    writeFile(f.dest, "harness.config.project.json", JSON.stringify({ agents: { baseBranch: BASE } }));
    writeFile(
      f.root,
      "seh.workspace.json",
      JSON.stringify({ artifacts: {}, projects: { app: "app" } })
    );

    const stale = await blocked(f, ["plan"], /app still has tracked seh files — pull trunk-m/);
    assert.equal(stale.next, "pull");
    await blocked(f, ["clean"], /tracked seh files/);

    git(f.app, ["rm", "-q", "-r", "docs"]);
    git(f.app, ["commit", "-q", "-m", "move"]);
    assert.equal((await ok(f, ["plan"])).next, "join");
    await ok(f, ["copy"]);
    // Stopped with everything removed but the record.
    const killed = await move(f, ["clean"], {
      NODE_OPTIONS: `--require ${crash}`,
      SEH_TEST_CRASH: "/move/app.json",
      SEH_TEST_ONLY: "rmSync",
    });
    assert.equal(killed.signal, "SIGKILL", killed.stdout + killed.stderr);
    assert.equal((await ok(f, ["plan"])).next, "join");
    assert.equal((await ok(f, ["clean"])).next, "setup");
    assert.equal(has(f.root, ".seh/local/move/app.json"), false);
    assert.equal(read(f.dest, "harness.credentials.local.json"), `{"token":"${TOKEN}"}\n`);
    for (const rel of [".seh", ...Object.keys(generated), "harness.credentials.local.json"]) {
      assert.equal(has(f.app, rel), false, rel);
    }
    assert.equal(read(f.app, ".claude/agents/critic.md"), own);
    assert.equal(read(f.app, ".claude/agents/architect.md"), template("architect"));
    const registry = spawnSync(process.execPath, [path.join(REPO_ROOT, "scripts", "workspace.cjs"), "projects", f.root], {
      encoding: "utf8",
    });
    assert.equal(registry.status, 0, registry.stdout);
    assert.equal((await ok(f, ["plan"])).next, "setup");
  });

  test("the token is never printed or left where git would take it", async () => {
    const f = fixture();
    const crash = path.join(f.root, ".seh", "crash.js");
    writeFile(
      f.root,
      ".seh/crash.js",
      `const fs = require("fs");
const rename = fs.renameSync;
fs.renameSync = (from, to) => {
  if (to.endsWith("projects/app/harness.credentials.local.json")) process.kill(process.pid, "SIGKILL");
  return rename(from, to);
};
`
    );
    const killed = await move(f, ["copy"], { NODE_OPTIONS: `--require ${crash}` });
    assert.equal(killed.signal, "SIGKILL", killed.stdout + killed.stderr);
    fs.rmSync(crash);
    const seen = git(f.root, ["status", "--porcelain", "--untracked-files=all"]).stdout;
    assert.doesNotMatch(seen, /credentials|\.tmp/);
    const outputs = [await ok(f, ["plan"]), await ok(f, ["copy"])];
    writeFile(f.dest, "harness.credentials.local.json", `{"token":"${TOKEN}-other"}\n`);
    outputs.push(await blocked(f, ["copy"], /credentials/), await blocked(f, ["clean"], /credentials/));
    outputs.push(await blocked(f, ["plan"], /credentials/));
    fs.rmSync(path.join(f.dest, "harness.credentials.local.json"));
    outputs.push(await ok(f, ["copy"]), await ok(f, ["clean"]));
    writeFile(f.app, "harness.config.json", `{"token": "${TOKEN}" oops`);
    outputs.push(await blocked(f, ["plan"], /is not valid JSON/));
    for (const r of outputs) assert.equal((r.stdout + r.stderr).includes(TOKEN), false, r.stdout);
  });

  test("changes after copy: clean refuses, copy refreshes, an edited copy stays", async () => {
    const f = fixture();
    await ok(f, ["copy"]);
    const prompt = "docs/prompt/001-login.prompt.md";
    writeFile(f.app, prompt, "newer\n");
    const before = snapshot(f.app);
    await blocked(f, ["clean"], /001-login\.prompt\.md is not the same .* — run copy again/);
    assert.deepEqual(snapshot(f.app), before);
    assert.deepEqual((await ok(f, ["plan"])).all("changed"), [prompt]);
    assert.deepEqual((await ok(f, ["copy"])).all("copied"), [prompt]);
    assert.equal(read(f.dest, prompt), "newer\n");

    writeFile(f.dest, "docs/prd.md", "edited in the seh repo\n");
    writeFile(f.app, "docs/prd.md", "edited in the project\n");
    await blocked(f, ["copy"], /conflict: docs\/prd\.md/);
    assert.equal(read(f.dest, "docs/prd.md"), "edited in the seh repo\n");
    writeFile(f.app, "docs/prd.md", "edited in the seh repo\n");

    const spec1 = "docs/features/001-login.feature.md";
    const archived = "docs/archive/features/001-login.feature.md";
    fs.renameSync(path.join(f.app, spec1), path.join(f.app, archived));
    const plan = await ok(f, ["plan"]);
    assert.deepEqual(plan.all("stale"), [spec1]);
    assert.equal(plan.next, "copy");
    await ok(f, ["copy"]);
    await ok(f, ["clean"]);
    assert.equal(has(f.dest, spec1), true, "the stale copy is left to the user");
    assert.equal(has(f.dest, archived), true);
  });

  test("a move back gives the project the config it had, split as before", async () => {
    const f = returnFixture();
    const before = await configOf(f.app);
    const plan = await ok(f, ["plan"]);
    assert.equal(plan.next, "copy");
    assert.deepEqual(plan.all("mentions"), ["docs/features/001-login.feature.md"]);
    assert.deepEqual(plan.all("left").sort(), ["AGENTS.md", "CHANGELOG.md"]);
    assert.deepEqual(plan.all("source"), []);
    assert.deepEqual(plan.all("link"), ["docs/features/001-login.feature.md app/src/main.js"]);

    // Stopped as the token is about to land: git already ignores it.
    const killed = await move(f, ["copy"], {
      NODE_OPTIONS: `--require ${crash}`,
      SEH_TEST_CRASH: `${f.app}/harness.credentials.local.json`,
      SEH_TEST_ONLY: "renameSync",
    });
    assert.equal(killed.signal, "SIGKILL", killed.stdout + killed.stderr);
    assert.equal(git(f.app, ["check-ignore", "-q", "--", "harness.credentials.local.json"]).status, 0);
    assert.equal((await ok(f, ["copy"])).next, "clean");
    for (const name of ["harness.credentials.local.json", "harness.config.local.json"]) {
      assert.equal(git(f.app, ["check-ignore", "-q", "--", name]).status, 0, name);
    }
    assert.equal(has(f.app, "harness.config.local.json"), false, "not while the project is registered");
    assert.equal(read(f.app, "CHANGELOG.md"), "# app's own\n");
    assert.equal(read(f.app, "docs/prd.md"), "prd\n");

    assert.equal((await ok(f, ["clean"])).next, "registry");
    assert.deepEqual(Object.keys(snapshot(f.dest)).sort(), [
      "AGENTS.md",
      "CHANGELOG.md",
      "harness.config.project.local.json",
    ]);
    unregister(f, "app");
    assert.equal((await ok(f, ["plan"])).next, "finish");
    assert.equal((await ok(f, ["finish"])).next, "install");
    assert.equal(has(f.dest, "harness.config.project.local.json"), false);
    assert.equal(has(f.root, ".seh/local/move/app.json"), false);
    assert.equal(has(f.root, "harness.config.local.json"), true);

    const team = JSON.parse(read(f.app, "harness.config.json"));
    assert.deepEqual(team.seh, { generatedFrom: "", generatedPrefix: "" });
    assert.equal(team.jiraOffer, "declined");
    assert.equal(team.agents.commitTrailer, undefined);
    assert.equal(team.agents.lessons, undefined);
    assert.equal(team.agents.git, undefined);
    assert.deepEqual(JSON.parse(read(f.app, "harness.config.local.json")), {
      agents: { commitTrailer: "here", git: { push: false }, lessons: { enabled: false } },
    });
    assert.equal((await ok(f, ["plan"])).next, "install", "stopped before seh install");
    writeFile(f.app, ".seh/VERSION", "1.0.0\n");
    const after = await configOf(f.app);
    assert.deepEqual({ ...after, seh: 0 }, standalone(before));
    assert.equal((await ok(f, ["plan"])).next, "setup");
  });

  // A fixture whose app has no repo; root repo and the other project vary.
  const plainReturn = (rootRepo, alone) => {
    const f = returnFixture();
    fs.rmSync(path.join(f.app, ".git"), { recursive: true });
    writeFile(f.dest, "harness.config.project.json", `${JSON.stringify({ agents: { baseBranch: "" } })}\n`);
    if (alone) unregister(f, "web");
    if (rootRepo) commit(f.root);
    else fs.rmSync(path.join(f.root, ".git"), { recursive: true });
    return f;
  };

  // The last project takes the registry file with it.
  const leave = (f, alone) => (alone ? fs.rmSync(path.join(f.root, "seh.workspace.json")) : unregister(f, "app"));

  test("a move back to a project without a repo writes its ignore lines once", async () => {
    const f = plainReturn(false, true);
    await ok(f, ["copy"]);
    const again = await ok(f, ["copy"]);
    assert.equal(again.lines[0], "UNCHANGED", again.stdout);
    assert.deepEqual(again.all("ignored"), []);
    const ignore = read(f.app, ".gitignore").split("\n");
    for (const name of ["harness.credentials.local.json", "harness.config.local.json"]) {
      assert.equal(ignore.filter((line) => line === name).length, 1, `${name}: ${ignore.join()}`);
    }
    await ok(f, ["clean"]);
    leave(f, true);
    await ok(f, ["finish"]);
    assert.equal(has(f.app, ".git"), false);
    writeFile(f.app, ".seh/VERSION", "1.0.0\n");
    assert.equal((await configOf(f.app)).agents.contentLanguage, "pl");
  });

  for (const [rootRepo, alone, why] of [
    [true, true, "a repo is around it"],
    [true, false, "a repo is around it and projects remain"],
    [false, false, "projects remain"],
  ]) {
    test(`a move back of a project without a repo is blocked while ${why}, until git init`, async () => {
      const f = plainReturn(rootRepo, alone);
      const state = () => ["for-each-ref", "ls-files -s", "rev-parse HEAD"].map((c) => git(f.root, c.split(" ")).stdout);
      const before = { root: rootRepo && state(), app: snapshot(f.app), dest: snapshot(f.dest) };
      for (const command of ["plan", "copy"]) {
        await blocked(f, [command], /app has no git repository of its own .+ run git init in .+app, then retry/);
      }
      assert.deepEqual(snapshot(f.app), before.app);
      assert.deepEqual(snapshot(f.dest), before.dest);
      if (rootRepo) assert.deepEqual(state(), before.root);

      init(f.app, BASE);
      await ok(f, ["copy"]);
      await ok(f, ["clean"]);
      leave(f, alone);
      assert.equal((await ok(f, ["finish"])).next, "install");
      writeFile(f.app, ".seh/VERSION", "1.0.0\n");
      assert.equal((await configOf(f.app)).agents.contentLanguage, "pl");
    });
  }

  test("a move back is blocked with nothing written", async () => {
    const spec9 = "docs/features/009-open.feature.md";
    const rows = [
      {
        name: "project on another branch, behind its upstream",
        make: (f) => {
          addBareOrigin(f.app);
          git(f.app, ["push", "-q", "-u", "origin", BASE]);
          advanceOrigin(f.app, BASE, "newer.txt");
          git(f.app, ["fetch", "-q", "origin"]);
          git(f.app, ["checkout", "-q", "-b", "dev"]);
          git(f.app, ["branch", "-q", "--set-upstream-to", `origin/${BASE}`]);
        },
        expected: [/app is on dev, not trunk-m/, /app is behind origin\/trunk-m/],
      },
      {
        name: "open task",
        make: (f) => {
          writeFile(f.dest, spec9, spec("building"));
          commit(f.root);
        },
        expected: [/open task 009-open \(status building\)/],
      },
      {
        name: "conflicts in the project",
        make: (f) => {
          writeFile(f.app, "docs/prd.md", "theirs\n");
          writeFile(f.app, "harness.config.json", "{}\n");
          writeFile(f.app, "harness.config.local.json", "{}\n");
        },
        expected: [/conflict: docs\/prd\.md/, /conflict: harness\.config\.json/, /conflict: harness\.config\.local\.json/],
      },
    ];
    await Promise.all(rows.map(async (row) => {
      const f = returnFixture();
      row.make(f);
      const before = [snapshot(f.root), has(f.root, ".seh/local")];
      await blocked(f, ["copy"], ...row.expected);
      assert.deepEqual([snapshot(f.root), has(f.root, ".seh/local")], before, row.name);
    }));

    const f = returnFixture();
    await ok(f, ["copy"]);
    const prompt = "docs/prompt/001-login.prompt.md";
    writeFile(f.dest, prompt, "newer\n");
    let before = snapshot(f.root);
    await blocked(f, ["clean"], /001-login\.prompt\.md is not the same/);
    assert.deepEqual(snapshot(f.root), before);
    writeFile(f.dest, prompt, "prompt\n");
    writeFile(f.app, prompt, "prompt\n");
    before = snapshot(f.root);
    await blocked(f, ["finish"], /app is still in seh\.workspace\.json/);
    assert.deepEqual(snapshot(f.root), before);
    unregister(f, "app");
    await blocked(f, ["finish"], /run clean first/);
    assert.equal(has(f.app, "harness.config.local.json"), false);
  });

  // Uncommitted files and an upstream ahead: nothing of it is asked about.
  const unsettled = (root, branch) => {
    addBareOrigin(root);
    git(root, ["push", "-q", "-u", "origin", branch]);
    advanceOrigin(root, branch, "newer.txt");
    git(root, ["fetch", "-q", "origin"]);
    writeFile(root, "uncommitted.txt", "x\n");
  };
  test("a move into a root with uncommitted files and behind its upstream goes through", async () => {
    const f = fixture();
    unsettled(f.root, git(f.root, ["symbolic-ref", "--short", "HEAD"]).stdout.trim());
    const before = rootState(f.root);
    for (const step of ["plan", "copy", "clean"]) await ok(f, [step]);
    assert.deepEqual(rootState(f.root), before);
    for (const rel of MOVED) assert.equal(has(f.dest, rel), true, rel);
  });

  test("a move back from a root with uncommitted files and behind its upstream goes through", async () => {
    const f = returnFixture();
    unsettled(f.root, "seh-s");
    writeFile(f.dest, "docs/prd.md", "newer\n");
    const before = rootState(f.root);
    for (const step of ["plan", "copy", "clean"]) await ok(f, [step]);
    assert.equal(read(f.app, "docs/prd.md"), "newer\n");
    assert.deepEqual(rootState(f.root), before);
  });

  test("in a root without git a clone of a finished move is not a new project", async () => {
    const f = fixture();
    fs.rmSync(path.join(f.root, ".git"), { recursive: true, force: true });
    assert.equal((await ok(f, ["plan"])).next, "copy");
    for (const step of ["copy", "clean"]) await ok(f, [step]);
    assert.notEqual((await ok(f, ["plan"])).next, "copy");
  });

  test("returning one project and then the last keeps every other one working", async () => {
    const f = returnFixture();
    const web = { ...f, app: path.join(f.root, "web"), dest: path.join(f.root, "projects", "web") };
    const wanted = await configOf(web.app);
    const works = async () => assert.deepEqual(await configOf(web.app), wanted);
    for (const step of ["copy", "clean"]) {
      await ok(f, [step]);
      await works();
    }
    unregister(f, "app");
    await works();
    await ok(f, ["finish"]);
    await works();
    assert.equal(runCli(["install"], { cwd: f.app }).status, 0);
    await works();
    assert.equal((await configOf(f.app)).agents.baseBranch, BASE);

    await ok(web, ["copy"]);
    await works();
    await ok(web, ["clean"]);
    fs.rmSync(path.join(f.root, "seh.workspace.json"));
    await ok(web, ["finish"]);
    assert.equal(read(web.app, "CHANGELOG.md"), "# web from the seh repo\n");
    assert.equal(has(web.dest, "CHANGELOG.md"), false);
    assert.deepEqual({ ...(await configOf(web.app)), seh: 0 }, standalone(wanted));
  });

  test("in a root without git a returned project is told from a new one", async () => {
    const f = returnFixture();
    fs.rmSync(path.join(f.root, ".git"), { recursive: true });
    fs.rmSync(path.join(f.root, "seh.workspace.json"));
    for (const rel of ["harness.config.project.json", "docs", "AGENTS.md", "CHANGELOG.md"]) {
      fs.rmSync(path.join(f.dest, rel), { recursive: true, force: true });
    }
    const stale = await blocked(f, ["plan"], /app has no seh files yet/);
    assert.equal(stale.next, "pull");
  });

  test("a clone of a returned project gets its local files and changes no tracked file", async () => {
    // The team returned app, the last project; this clone kept its ignored files.
    const clone = () => {
      const f = returnFixture();
      fs.rmSync(path.join(f.root, "seh.workspace.json"));
      for (const rel of ["harness.config.project.json", "docs", "AGENTS.md", "CHANGELOG.md"]) {
        fs.rmSync(path.join(f.dest, rel), { recursive: true });
      }
      commit(f.root, "returned");
      return f;
    };
    const pulled = (f) => {
      writeFile(f.app, ".gitignore", "harness.credentials.local.json\nharness.config.local.json\n.seh/local/\n");
      writeFile(f.app, "harness.config.json", config());
      writeFile(f.app, ".seh/VERSION", "1.0.0\n");
      commit(f.app, "seh returned");
    };
    const tracked = (f) => [f.root, f.app].map((dir) => [revParse(dir, "HEAD"), git(dir, ["status", "--porcelain"]).stdout]);

    const f = clone();
    const stale = await blocked(f, ["plan"], /app has no seh files yet — pull its base branch/);
    assert.equal(stale.next, "pull");
    pulled(f);
    const before = tracked(f);
    assert.equal((await ok(f, ["plan"])).next, "join");
    await ok(f, ["copy"]);
    await ok(f, ["clean"]);
    assert.equal((await ok(f, ["finish"])).next, "setup");
    assert.equal(read(f.app, "harness.credentials.local.json"), `{"token":"${TOKEN}"}\n`);
    assert.deepEqual(JSON.parse(read(f.app, "harness.config.local.json")), {
      agents: { commitTrailer: "here", git: { push: false }, lessons: { enabled: false } },
    });
    for (const name of ["harness.credentials.local.json", "harness.config.project.local.json"]) {
      assert.equal(has(f.dest, name), false, name);
    }
    assert.deepEqual(tracked(f), before);
    assert.equal((await ok(f, ["plan"])).next, "setup");

    // Only the root local file is left.
    const only = clone();
    fs.rmSync(only.dest, { recursive: true });
    pulled(only);
    assert.equal((await ok(only, ["plan"])).next, "join");
    await ok(only, ["finish"]);
    assert.equal(JSON.parse(read(only.app, "harness.config.local.json")).agents.commitTrailer, "me");
  });
});
