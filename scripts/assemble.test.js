"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, execFileSync } = require("child_process");

const { git, withTempDir, writeFile } = require("../test/helpers");

const SCRIPT = path.join(__dirname, "assemble");
// Not the default artifacts dir, and one nested project.
const ARTIFACTS = "seh-files";
const PROJECTS = { api: "api", web: "apps/web" };

// Runs the script with stdin on a FIFO that a writer holds open.
function runOnFifo(cwd, args) {
  return new Promise((resolve, reject) => {
    const fifo = path.join(cwd, "..", `stdin-${path.basename(cwd)}-${Math.random().toString(36).slice(2)}`);
    execFileSync("mkfifo", [fifo]);
    const fd = fs.openSync(fifo, fs.constants.O_RDWR);
    const child = spawn("sh", [SCRIPT, ...args], { cwd, stdio: [fd, "pipe", "pipe"] });
    let stdout = "";
    child.stdout.on("data", (d) => (stdout += d));
    let hung = false;
    const timer = setTimeout(() => {
      hung = true;
      child.kill("SIGKILL");
    }, 10000);
    child.on("close", (status) => {
      clearTimeout(timer);
      fs.closeSync(fd);
      fs.rmSync(fifo);
      if (hung) reject(new Error(`still running: ${args.join(" ")}`));
      else resolve({ status, stdout });
    });
  });
}

function run(cwd, args) {
  try {
    return { status: 0, stdout: execFileSync("sh", [SCRIPT, ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) };
  } catch (err) {
    return { status: err.status, stdout: err.stdout };
  }
}

// A workspace root with both projects; run(root).
async function withWorkspace(artifacts, body) {
  const pending = fs.mkdtempSync(path.join(os.tmpdir(), "seh-test-"));
  try {
    const root = path.join(fs.realpathSync(pending), "root");
    for (const dir of Object.values(PROJECTS)) {
      fs.mkdirSync(path.join(root, dir), { recursive: true });
      git(path.join(root, dir), ["init", "-b", "main"]);
    }
    const registry = { projects: PROJECTS, ...(artifacts ? { artifacts: { dir: ARTIFACTS } } : {}) };
    writeFile(root, "seh.workspace.json", JSON.stringify(registry));
    await body(root);
  } finally {
    fs.rmSync(pending, { recursive: true, force: true });
  }
}

function tree(dir, prefix = "") {
  const out = {};
  for (const e of fs.readdirSync(path.join(dir, prefix), { withFileTypes: true })) {
    if (e.name === ".git") continue;
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) Object.assign(out, tree(dir, rel));
    else out[rel] = fs.readFileSync(path.join(dir, rel), "utf8");
  }
  return out;
}

function assertClean(text) {
  assert.doesNotMatch(text, /<!--\s*\/?variant/);
  assert.doesNotMatch(text, /\{\{[a-z]+\}\}/);
}

// One line start of each variant block of references/AGENTS.workspace.md.
const BLOCKS = {
  projects: ["| Project | Directory |\n", "- Each project is a separate git repo"],
  artifacts: [
    "| Project | Directory (code) | Artifacts dir (seh files) |\n",
    "- Config: the root `harness.config.json`",
    "- Search hits under an artifacts dir",
  ],
};

test("agents workspace: only the blocks of the variant, one row per project, ends on an open FIFO", async () => {
  for (const artifacts of [true, false]) {
    await withWorkspace(artifacts, async (root) => {
      const { status, stdout } = await runOnFifo(root, ["agents", "workspace"]);
      assert.strictEqual(status, 0, stdout);
      assertClean(stdout);
      assert.match(stdout, /^## Workspace$/m);
      for (const [variant, starts] of Object.entries(BLOCKS)) {
        const kept = variant === (artifacts ? "artifacts" : "projects");
        for (const start of starts) assert.equal(stdout.includes(`\n${start}`), kept, start);
      }
      const rows = artifacts
        ? [`| api | api | ${ARTIFACTS}/api |`, `| web | apps/web | ${ARTIFACTS}/web |`]
        : ["| api | api |", "| web | apps/web |"];
      for (const row of rows) assert.ok(stdout.includes(`\n${row}\n`), row);
      assert.strictEqual(fs.existsSync(path.join(root, "AGENTS.md")), false);
    });
  }
});

test("agents project and single", async () => {
  for (const artifacts of [true, false]) {
    await withWorkspace(artifacts, async (root) => {
      const project = await runOnFifo(root, ["agents", "project", "web"]);
      assert.strictEqual(project.status, 0, project.stdout);
      assertClean(project.stdout);
      assert.match(project.stdout, /^## seh workspace project$/m);
      assert.doesNotMatch(project.stdout, /^## Workspace$/m);
      if (artifacts) {
        assert.ok(project.stdout.includes(`\`${ARTIFACTS}/web/\``));
        assert.ok(project.stdout.includes("`apps/web/`"));
      } else {
        assert.ok(project.stdout.includes("is project `web` of a seh workspace. seh is not installed here"));
      }
      const single = await runOnFifo(root, ["agents", "single", "--root", path.join(root, "api")]);
      assert.strictEqual(single.status, 0, single.stdout);
      assertClean(single.stdout);
      assert.match(single.stdout, /^# Agents$/m);
      assert.doesNotMatch(single.stdout, /^## (Workspace|seh workspace project)$/m);
    });
  }
});

test("agents: the body stays, a rerun adds nothing, the rules section lists the rule files", async () => {
  await withWorkspace(true, async (root) => {
    const body = "# Mine\n\nKeep `{{this}}` <!-- variant: x -->\n\n## Workspace\n\nMy monorepo notes.";
    writeFile(root, "body.md", body);
    writeFile(root, ".codex/rules/seh-a-b.md", '---\npaths:\n  - "api/**/*.q"\n---\n\nx\n');
    writeFile(root, "AGENTS.md", "live\n");
    const first = run(root, ["agents", "workspace", "--body", "body.md"]);
    assert.strictEqual(first.status, 0, first.stdout);
    assert.ok(first.stdout.startsWith(body + "\n\n"));
    assert.match(first.stdout, /\*\*seh workspace\*\* root/);
    assert.match(first.stdout, /Read `\.codex\/rules\/seh-a-b\.md` when working on `api\/\*\*\/\*\.q`/);
    writeFile(root, "proposal.md", first.stdout);
    const again = run(root, ["agents", "workspace", "--body", "proposal.md"]);
    assert.strictEqual(again.stdout, first.stdout);
    assert.strictEqual(fs.readFileSync(path.join(root, "AGENTS.md"), "utf8"), "live\n");
    assert.strictEqual(fs.existsSync(path.join(root, "CLAUDE.md")), false);

    const section = run(root, ["agents", "workspace", "--section"]);
    assert.ok(section.stdout.startsWith("## Workspace\n"));
    assert.doesNotMatch(section.stdout, /^# Agents$/m);
  });
});

// Enough of glob matching for the shipped packs: **, * and literals.
function globRegex(glob) {
  const source = glob
    .split(/(\*\*\/|\*\*|\*)/)
    .map((part) => {
      if (part === "**/") return "(?:.*/)?";
      if (part === "**") return ".*";
      if (part === "*") return "[^/]*";
      return part.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("");
  return new RegExp(`^${source}$`);
}

function globsOf(file, text) {
  const head = /^---\n([\s\S]*?)\n---/.exec(text)[1];
  if (file.endsWith(".mdc")) return /^globs: (.*)$/m.exec(head)[1].split(",");
  return [...head.matchAll(/^ {2}- "(.*)"$/gm)].map((m) => m[1]);
}

// A file that a pack glob, unprefixed, would match.
const sample = (glob) => glob.replace(/\*\*\//g, "sub/").replace(/\*\*/g, "f").replace(/\*/g, "x");

function ruleFiles(root) {
  return Object.entries(tree(root)).filter(([rel]) => /^\.[a-z]+\/rules\/seh-/.test(rel));
}

test("rules: every glob sits under its project and matches a file there", async () => {
  for (const artifacts of [true, false]) {
    await withWorkspace(artifacts, async (root) => {
      const projectTrees = () => Object.values(PROJECTS).map((dir) => tree(path.join(root, dir)));
      writeFile(root, "api/AGENTS.md", "own\n");
      const before = projectTrees();
      writeFile(root, ".claude/rules/seh-gone-x.md", "old\n");
      writeFile(root, ".claude/rules/lesson-a-b.md", "kept\n");
      const args = ["rules", "workspace", "--pack", "javascript=api,web", "--pack", "django=web"];
      const first = await runOnFifo(root, args);
      assert.strictEqual(first.status, 0, first.stdout);
      assert.deepStrictEqual(projectTrees(), before);
      assert.match(first.stdout, /^removed: \.claude\/rules\/seh-gone-x\.md$/m);
      assert.ok(fs.existsSync(path.join(root, ".claude/rules/lesson-a-b.md")));

      const files = ruleFiles(root);
      const packs = files.filter(([rel]) => !rel.includes("seh-project-"));
      assert.ok(packs.some(([rel]) => rel.endsWith(".mdc")) && packs.some(([rel]) => rel.endsWith(".md")));
      for (const [rel, text] of packs) {
        const dirs = rel.includes("django") ? ["apps/web"] : ["api", "apps/web"];
        const globs = globsOf(rel, text);
        for (const dir of dirs) {
          const under = globs.filter((g) => g.startsWith(`${dir}/`));
          assert.ok(under.length, `${rel}: ${dir}`);
          for (const glob of under) {
            const inside = sample(glob);
            writeFile(root, inside, "x");
            assert.match(inside, globRegex(glob));
            // Without the project directory in front the file is not matched.
            assert.doesNotMatch(inside.slice(dir.length + 1), globRegex(glob), `${rel}: ${glob}`);
          }
        }
        assert.ok(globs.every((g) => dirs.some((d) => g.startsWith(`${d}/`))), `${rel}: ${globs}`);
        assert.match(text, /^Applies only to these projects: .*`web` \(`apps\/web\/`\)\.$/m);
      }
      const js = fs.readFileSync(path.join(root, ".claude/rules/seh-javascript-modules.md"), "utf8");
      assert.ok(js.includes('  - "api/**/*.js"\n'));

      const pointer = fs.existsSync(path.join(root, ".claude/rules/seh-project-web.md"));
      assert.strictEqual(pointer, artifacts, "claude-code gets pointers only with artifacts");
      const cursor = fs.readFileSync(path.join(root, ".cursor/rules/seh-project-web.mdc"), "utf8");
      assert.deepStrictEqual(globsOf("p.mdc", cursor), ["apps/web/**"]);
      assertClean(cursor);

      for (const dir of Object.values(PROJECTS)) fs.rmSync(path.join(root, dir, "sub"), { recursive: true, force: true });
      const generated = ruleFiles(root);
      assert.strictEqual((await runOnFifo(root, args)).stdout, "UNCHANGED\n");
      assert.deepStrictEqual(ruleFiles(root), generated);
    });
  }
});

test("rules: docs directory, blog and a tree inside a project", async () => {
  await withWorkspace(true, (root) => {
    fs.mkdirSync(path.join(root, "apps/web/site/blog"), { recursive: true });
    const out = run(root, [
      "rules", "workspace",
      "--pack", "docs=web/site,api", "--pack", "docusaurus=web/site", "--pack", "mkdocs=api",
      "--docs", "web/site=handbook",
    ]);
    assert.strictEqual(out.status, 0, out.stdout);
    const read = (name) => globsOf(name, fs.readFileSync(path.join(root, ".claude/rules", name), "utf8"));
    assert.deepStrictEqual(read("seh-docs-content.md"), [
      "apps/web/site/handbook/**/*.md",
      "apps/web/site/handbook/**/*.mdx",
      "apps/web/site/blog/**/*.md",
      "apps/web/site/blog/**/*.mdx",
      "api/docs/**/*.md",
      "api/docs/**/*.mdx",
    ]);
    assert.deepStrictEqual(read("seh-mkdocs-site.md"), ["api/docs/**/*.md", "api/mkdocs.yml"]);
  });
});

test("rules: two generators in one tree keep their own directory, docs covers both", () => {
  withTempDir((root) => {
    const out = run(root, [
      "rules", "single", "--pack", "docs", "--pack", "mkdocs", "--pack", "docusaurus",
      "--docs", "mkdocs:manual", "--docs", "docusaurus:site",
    ]);
    assert.strictEqual(out.status, 0, out.stdout);
    const md = (name) =>
      globsOf(name, fs.readFileSync(path.join(root, ".claude/rules", name), "utf8")).filter((g) => g.endsWith(".md"));
    assert.deepStrictEqual(md("seh-docs-content.md"), ["manual/**/*.md", "site/**/*.md"]);
    assert.deepStrictEqual(md("seh-mkdocs-site.md"), ["manual/**/*.md"]);
    assert.deepStrictEqual(md("seh-docusaurus-site.md"), ["site/**/*.md"]);
  });
});

test("rules single: no project directory, no pointer", () => {
  withTempDir((root) => {
    const out = run(root, ["rules", "single", "--pack", "typescript=packages/a"]);
    assert.strictEqual(out.status, 0, out.stdout);
    const files = fs.readdirSync(path.join(root, ".claude/rules"));
    assert.ok(files.length && files.every((f) => f.startsWith("seh-typescript-")));
    const text = fs.readFileSync(path.join(root, ".claude/rules", files[0]), "utf8");
    assert.ok(globsOf(files[0], text).every((g) => g.startsWith("packages/a/")));
    assert.doesNotMatch(text, /Applies only to/);
  });
});

test("bad input is BLOCKED and writes nothing", async () => {
  await withWorkspace(true, (root) => {
    const before = tree(root);
    const cases = [
      ["agents", "project", "nope"],
      ["rules", "workspace", "--pack", "javascript=nope"],
      ["rules", "workspace", "--pack", "javascript=api", "--pack", "cobol=api"],
      ["rules", "workspace", "--pack", "javascript"],
      ["rules", "workspace", "--pack", "javascript=api/../.."],
      ["rules", "workspace", "--pack", "javascript=api", "--docs", "web=x"],
      ["rules", "single", "--pack", "javascript"],
    ];
    for (const args of cases) {
      const out = run(root, args);
      assert.notStrictEqual(out.status, 0, args.join(" "));
      assert.match(out.stdout, /^BLOCKED: /, args.join(" "));
    }
    assert.deepStrictEqual(tree(root), before);

    for (const registry of ["{", JSON.stringify({ projects: { api: "missing" } }), null]) {
      if (registry === null) fs.rmSync(path.join(root, "seh.workspace.json"));
      else writeFile(root, "seh.workspace.json", registry);
      const state = tree(root);
      for (const args of [["agents", "workspace"], ["rules", "workspace", "--pack", "javascript=api"]]) {
        const out = run(root, args);
        assert.notStrictEqual(out.status, 0);
        assert.match(out.stdout, /^BLOCKED: /);
      }
      assert.deepStrictEqual(tree(root), state);
    }
  });
});
