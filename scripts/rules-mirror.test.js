"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const { assertBlocked, assertOk, assertUnchanged, initGitRepo, runScript, withTempDir, writeFile } = require("../test/helpers");

// Made-up directories: a value hardcoded from the real table fails these tests.
const HOSTS = [
  { id: "alpha", rulesDir: ".alpha/guides", rulesExt: ".md" },
  { id: "beta", rulesDir: ".beta/guides", rulesExt: ".mdc" },
  { id: "delta", rulesDir: ".delta/guides", rulesExt: ".md", rulesIndex: "agents-md" },
];
const DIRS = [".alpha/guides", ".beta/guides", ".delta/guides"];

const rule = (head, body = "Body.\n") => `---\n${head}\n---\n\n${body}`;

// Projects "api" and "web" live in directories named otherwise.
function workspace(dir, { artifacts = true, hosts = HOSTS } = {}) {
  const projects = { api: "services/backend", web: "frontend" };
  writeFile(dir, "seh.workspace.json", JSON.stringify({ projects, ...(artifacts ? { artifacts: {} } : {}) }));
  writeFile(dir, ".seh/references/hosts.json", JSON.stringify({ hosts }));
  writeFile(dir, ".gitignore", "/services/backend/\n/frontend/\n");
  initGitRepo(dir);
  for (const rel of Object.values(projects)) {
    fs.mkdirSync(path.join(dir, rel), { recursive: true });
    initGitRepo(path.join(dir, rel));
  }
  return dir;
}

const run = (dir, args = [], cwd = dir) => runScript("rules-mirror", args, { cwd });
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const exists = (dir, rel) => fs.existsSync(path.join(dir, rel));
const names = (dir, rel) => (exists(dir, rel) ? fs.readdirSync(path.join(dir, rel)).sort() : []);

function snapshot(dir, skip = () => false) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      const rel = path.relative(dir, full);
      if (e.name === ".git" || skip(rel)) continue;
      if (e.isDirectory()) walk(full);
      else if (e.isSymbolicLink()) out[rel] = "-> " + fs.readlinkSync(full);
      else out[rel] = `${fs.statSync(full).mtimeMs}:${fs.readFileSync(full, "utf8")}`;
    }
  };
  walk(dir);
  return out;
}

describe("rules-mirror", () => {
  test("mirrors every rule into every root host with prefixed globs and no copied text", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "services/backend/.beta/guides/style.mdc", rule("description: Style\nglobs: *.ts,src/**/*.{js,jsx}\nalwaysApply: false", "SECRET-TEXT\n"));
      writeFile(dir, "services/backend/packages/core/.alpha/guides/db/sql.md", rule('paths:\n  - "./migrations/**"'));
      writeFile(dir, "frontend/.alpha/guides/lesson-ui-forms.md", "# Forms\n\nLabel inputs.\n");

      const result = run(dir);
      assertOk(result);
      const stems = ["mirror-api-packages-core-db-sql", "mirror-api-style", "mirror-web-lesson-ui-forms"];
      for (const d of DIRS) {
        const ext = d === ".beta/guides" ? ".mdc" : ".md";
        assert.deepEqual(names(dir, d), stems.map((s) => s + ext), d);
      }
      assert.match(read(dir, ".alpha/guides/mirror-api-style.md"), /^---\npaths:\n  - "services\/backend\/\*\*\/\*\.ts"\n  - "services\/backend\/src\/\*\*\/\*\.\{js,jsx\}"\n---\n/);
      assert.match(
        read(dir, ".beta/guides/mirror-api-style.mdc"),
        /^---\ndescription: "Style"\nglobs: services\/backend\/\*\*\/\*\.ts,services\/backend\/src\/\*\*\/\*\.\{js,jsx\}\nalwaysApply: false\n---\n/
      );
      const mirror = read(dir, ".alpha/guides/mirror-api-style.md");
      assert.match(mirror, /Project `api` \(`services\/backend\/`\) only\./);
      assert.match(mirror, /read `services\/backend\/\.beta\/guides\/style\.mdc` and follow it/);
      assert.doesNotMatch(mirror, /SECRET-TEXT/);
      assert.match(read(dir, ".alpha/guides/mirror-api-packages-core-db-sql.md"), /- "services\/backend\/packages\/core\/migrations\/\*\*"/);
      assert.match(read(dir, ".alpha/guides/mirror-web-lesson-ui-forms.md"), /- "frontend\/\*\*"[\s\S]*Forms/);
      assert.match(read(dir, "AGENTS.md"), /`\.delta\/guides\/mirror-api-style\.md` when working on `services\/backend\/\*\*\/\*\.ts`/);
      assert.equal(result.stdout.match(/^written: /gm).length, 10);
    });
  });

  test("scopes rules without globs to the project, and warns on unreadable frontmatter", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.beta/guides/always.mdc", rule("globs: src/**\nalwaysApply: true"));
      writeFile(dir, "frontend/.beta/guides/described.mdc", rule("description: >-\n  Only\n  described"));
      writeFile(dir, "frontend/.beta/guides/broken.mdc", "---\nglobs: src/**\nnever closed\n");

      const result = run(dir);
      assertOk(result);
      for (const name of ["always", "described", "broken"]) {
        assert.match(read(dir, `.alpha/guides/mirror-web-${name}.md`), /^---\npaths:\n  - "frontend\/\*\*"\n---\n/, name);
      }
      assert.match(read(dir, ".alpha/guides/mirror-web-described.md"), /^Only described$/m);
      assert.deepEqual(result.stdout.match(/^warning: .*/gm), [
        "warning: unreadable frontmatter in frontend/.beta/guides/broken.mdc, scoped to frontend/**",
      ]);
    });
  });

  test("gives identical duplicates one mirror and different rules of one name two", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.alpha/guides/same.md", rule('paths:\n  - "a/**"\ndescription: Same'));
      writeFile(dir, "frontend/.beta/guides/same.mdc", rule("description: Same\nglobs: a/**"));
      writeFile(dir, "frontend/.alpha/guides/clash.md", "One.\n");
      writeFile(dir, "frontend/.beta/guides/clash.mdc", "Two.\n");

      assertOk(run(dir));
      assert.deepEqual(names(dir, ".alpha/guides"), ["mirror-web-clash-2.md", "mirror-web-clash.md", "mirror-web-same.md"]);
      assert.match(read(dir, ".alpha/guides/mirror-web-clash.md"), /`frontend\/\.alpha\/guides\/clash\.md`/);
      assert.match(read(dir, ".alpha/guides/mirror-web-clash-2.md"), /`frontend\/\.beta\/guides\/clash\.mdc`/);
    });
  });

  test("rewrites changed, removes vanished, then reports UNCHANGED, touching only mirrors", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.alpha/guides/keep.md", rule('paths: "a/**"'));
      writeFile(dir, "frontend/.alpha/guides/gone.md", "Gone.\n");
      writeFile(dir, ".alpha/guides/seh-pack.md", "pack\n");
      writeFile(dir, ".alpha/guides/own.md", "own\n");
      writeFile(dir, "AGENTS.md", "# Root\n");
      const untouched = (rel) => /(^|\/)mirror-|^AGENTS\.md$/.test(rel);
      const before = snapshot(dir, untouched);
      assertOk(run(dir));

      const second = snapshot(dir);
      assertUnchanged(run(dir));
      assert.deepEqual(snapshot(dir), second);

      writeFile(dir, "frontend/.alpha/guides/keep.md", rule('paths: "b/**"'));
      fs.unlinkSync(path.join(dir, "frontend/.alpha/guides/gone.md"));
      const result = run(dir);
      assertOk(result);
      assert.match(result.stdout, /^removed: \.beta\/guides\/mirror-web-gone\.mdc$/m);
      assert.deepEqual(names(dir, ".alpha/guides"), ["mirror-web-keep.md", "own.md", "seh-pack.md"]);
      assert.match(read(dir, ".beta/guides/mirror-web-keep.mdc"), /globs: frontend\/b\/\*\*/);
      assert.doesNotMatch(read(dir, "AGENTS.md"), /mirror-web-gone/);
      assert.match(read(dir, "AGENTS.md"), /^# Root\n/);

      fs.writeFileSync(path.join(dir, "frontend/.alpha/guides/keep.md"), rule('paths: "a/**"'));
      const after = snapshot(dir, (rel) => untouched(rel) || rel.startsWith("frontend"));
      for (const [rel, state] of Object.entries(after)) assert.equal(state, before[rel], rel);
    });
  });

  test("never writes in a project", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.alpha/guides/a.md", "A.\n");
      writeFile(dir, "frontend/README.md", "readme\n");
      // A mirror name that is a link into the project is replaced, not followed.
      fs.mkdirSync(path.join(dir, ".alpha/guides"), { recursive: true });
      fs.symlinkSync("../../frontend/README.md", path.join(dir, ".alpha/guides/mirror-web-a.md"));
      const before = snapshot(path.join(dir, "frontend"));

      assertOk(run(dir));
      assert.deepEqual(snapshot(path.join(dir, "frontend")), before);
      assert.equal(fs.lstatSync(path.join(dir, ".alpha/guides/mirror-web-a.md")).isSymbolicLink(), false);
    });
  });

  test("skips seh rules, escaping symlinks, ignored and nested-repo directories", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "outside/secret.md", "outside\n");
      writeFile(dir, "outside/rules/other.mdc", "outside dir\n");
      writeFile(dir, "frontend/.gitignore", "vendor/\n.alpha/\n");
      writeFile(dir, "frontend/.alpha/guides/real.md", "Real.\n");
      writeFile(dir, "frontend/.alpha/guides/seh-pack.md", "pack\n");
      writeFile(dir, "frontend/vendor/lib/.alpha/guides/dep.md", "dep\n");
      writeFile(dir, "frontend/sub/.git", "gitdir: elsewhere\n");
      writeFile(dir, "frontend/sub/.alpha/guides/nested-repo.md", "nested\n");
      fs.symlinkSync("../../../outside/secret.md", path.join(dir, "frontend/.alpha/guides/link.md"));
      fs.mkdirSync(path.join(dir, "frontend/.beta"));
      fs.symlinkSync("../../outside/rules", path.join(dir, "frontend/.beta/guides"));

      assertOk(run(dir));
      assert.deepEqual(names(dir, ".alpha/guides"), ["mirror-web-real.md"]);
    });
  });

  test("keeps the mirrors of a project whose directory is missing", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.alpha/guides/a.md", "A.\n");
      writeFile(dir, "services/backend/.alpha/guides/b.md", "B.\n");
      assertOk(run(dir));
      fs.rmSync(path.join(dir, "services/backend"), { recursive: true });

      assertUnchanged(run(dir));
      assert.deepEqual(names(dir, ".alpha/guides"), ["mirror-api-b.md", "mirror-web-a.md"]);
      assert.match(read(dir, "AGENTS.md"), /mirror-api-b\.md/);
    });
  });

  test("reads quoted glob lists and ignores YAML comments", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.beta/guides/list.mdc", rule('globs: "a/*.ts", "b/{x,y}.js" # both'));
      writeFile(dir, "frontend/.beta/guides/one.mdc", rule("globs: 'c/*,d/*'"));
      writeFile(dir, "frontend/.alpha/guides/note.md", rule('paths: # api\n  - "src/**" # code\nalwaysApply: false # no', "Note.\n"));
      writeFile(dir, "frontend/.alpha/guides/inline.md", rule('paths: ["e/**", "f#1/**"] # both', "Inline.\n"));

      assertOk(run(dir));
      const globs = (name) => /^globs: (.*)$/m.exec(read(dir, `.beta/guides/mirror-web-${name}.mdc`))[1];
      assert.equal(globs("list"), "frontend/a/*.ts,frontend/b/{x,y}.js");
      assert.equal(globs("one"), "frontend/c/*,frontend/d/*");
      assert.equal(globs("note"), "frontend/src/**");
      assert.equal(globs("inline"), "frontend/e/**,frontend/f#1/**");
    });
  });

  test("scopes a nested package's rules to the package, and a slashless glob to any depth", () => {
    withTempDir((dir) => {
      workspace(dir);
      for (const pkg of ["a", "b"]) writeFile(dir, `frontend/packages/${pkg}/.alpha/guides/all.md`, "Same.\n");
      writeFile(dir, "frontend/.alpha/guides/depth.md", rule('paths:\n  - "*.md"\n  - "/*.json"\n  - "./*.yml"\n  - "!*.lock"'));

      assertOk(run(dir));
      const paths = (name) => [...read(dir, `.alpha/guides/mirror-web-${name}.md`).matchAll(/^  - "(.*)"$/gm)].map((m) => m[1]);
      assert.deepEqual(paths("packages-a-all"), ["frontend/packages/a/**"]);
      assert.deepEqual(paths("packages-b-all"), ["frontend/packages/b/**"]);
      assert.deepEqual(paths("depth"), ["frontend/**/*.md", "frontend/*.json", "frontend/*.yml", "!frontend/**/*.lock"]);
    });
  });

  test("reads from a rule directory only the extension of its host", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.beta/guides/README.md", "About these rules.\n");
      writeFile(dir, "frontend/.alpha/guides/stray.mdc", "Stray.\n");
      writeFile(dir, "frontend/.beta/guides/real.mdc", "Real.\n");

      assertOk(run(dir));
      assert.deepEqual(names(dir, ".alpha/guides"), ["mirror-web-real.md"]);
    });
  });

  test("keeps the mirrors when a project is renamed only by case", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.alpha/guides/a.md", "A.\n");
      assertOk(run(dir));
      writeFile(dir, "seh.workspace.json", JSON.stringify({ projects: { api: "services/backend", WEB: "frontend" }, artifacts: {} }));

      assertOk(run(dir));
      assert.deepEqual(names(dir, ".alpha/guides"), ["mirror-WEB-a.md"]);
    });
  });

  test("--root names the workspace from elsewhere; bad arguments are BLOCKED", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.alpha/guides/a.md", "A.\n");
      withTempDir((elsewhere) => {
        assertBlocked(run(dir, ["--root"], elsewhere));
        assertBlocked(run(dir, ["--root", path.join(dir, "frontend")], elsewhere));
        assertBlocked(run(dir, ["--force"]));
        assert.equal(exists(dir, ".alpha"), false);
        assertOk(run(dir, ["--root", dir], elsewhere));
        assert.deepEqual(names(dir, ".alpha/guides"), ["mirror-web-a.md"]);
        assert.deepEqual(fs.readdirSync(elsewhere), []);
      });
    });
  });

  test("reads multi-line and block-scalar globs; warns and widens on ones it cannot read", () => {
    withTempDir((dir) => {
      workspace(dir);
      const src = "frontend/.alpha/guides";
      writeFile(dir, `${src}/flow.md`, rule('paths: [\n  "src/**", # one\n  "lib/**"\n  ]', "Flow.\n"));
      writeFile(dir, `${src}/block.md`, rule("paths: >-\n  a/**,\n  b/**", "Block.\n"));
      writeFile(dir, `${src}/route.md`, rule("paths: app/[id]/[slug].ts", "Route.\n"));
      writeFile(dir, `${src}/braces.md`, rule("paths: [id]/[slug]", "Braces.\n"));
      writeFile(dir, `${src}/open.md`, rule('paths: [\n  "src/**"', "Open.\n"));
      writeFile(dir, `${src}/folded.md`, rule("paths:\n  src/**\n  lib/**", "Folded.\n"));

      const result = run(dir);
      assertOk(result);
      const paths = (name) => [...read(dir, `.alpha/guides/mirror-web-${name}.md`).matchAll(/^  - "(.*)"$/gm)].map((m) => m[1]);
      assert.deepEqual(paths("flow"), ["frontend/src/**", "frontend/lib/**"]);
      assert.deepEqual(paths("block"), ["frontend/a/**", "frontend/b/**"]);
      assert.deepEqual(paths("route"), ["frontend/app/[id]/[slug].ts"]);
      assert.deepEqual(paths("braces"), ["frontend/[id]/[slug]"]);
      assert.deepEqual(paths("open"), ["frontend/**"]);
      assert.deepEqual(paths("folded"), ["frontend/**"]);
      assert.deepEqual(result.stdout.match(/^warning: .*/gm), [
        `warning: unreadable globs in ${src}/folded.md, scoped to frontend/**`,
        `warning: unreadable globs in ${src}/open.md, scoped to frontend/**`,
      ]);
    });
  });

  test("skips a git-ignored rule file, unless its whole rule directory is ignored", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.gitignore", "*.local.md\n.alpha/guides/private/\n");
      writeFile(dir, "frontend/.alpha/guides/shared.md", "Shared.\n");
      writeFile(dir, "frontend/.alpha/guides/me.local.md", "Mine.\n");
      writeFile(dir, "frontend/.alpha/guides/private/x.md", "Private.\n");
      writeFile(dir, "services/backend/.gitignore", ".alpha/\n");
      writeFile(dir, "services/backend/.alpha/guides/team.md", "Team.\n");

      assertOk(run(dir));
      assert.deepEqual(names(dir, ".alpha/guides"), ["mirror-api-team.md", "mirror-web-shared.md"]);
    });
  });

  test("BLOCKED when a link on the way to a written file leads into a project", () => {
    for (const [link, target] of [[".alpha", "frontend/.alpha"], ["AGENTS.md", "frontend/AGENTS.md"]]) {
      withTempDir((dir) => {
        workspace(dir);
        writeFile(dir, "frontend/.beta/guides/a.mdc", "A.\n");
        fs.symlinkSync(target, path.join(dir, link));
        const before = snapshot(dir);
        const result = run(dir);
        assertBlocked(result);
        assert.match(result.stdout, /leads into a project/);
        assert.deepEqual(snapshot(dir), before);
      });
    }
  });

  test("warns when AGENTS.md grows past what Codex reads", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.alpha/guides/a.md", "A.\n");
      assert.doesNotMatch(run(dir).stdout, /warning/);
      writeFile(dir, "AGENTS.md", `${"x".repeat(33000)}\n`);
      assert.match(run(dir).stdout, /^warning: AGENTS\.md is \d+ bytes, over the 32 KiB/m);
    });
  });

  test("does nothing without the artifacts key", () => {
    withTempDir((dir) => {
      workspace(dir, { artifacts: false });
      writeFile(dir, "frontend/.alpha/guides/a.md", "A.\n");
      writeFile(dir, ".alpha/guides/mirror-own.md", "own\n");
      const before = snapshot(dir);
      assertUnchanged(run(dir));
      assert.deepEqual(snapshot(dir), before);
    });
  });

  test("BLOCKED, changing nothing, on a broken registry, hosts table or marker, or from a project", () => {
    const breakages = [
      ["seh.workspace.json", "{", /seh\.workspace\.json/],
      [".seh/references/hosts.json", "{", /hosts/],
      ["AGENTS.md", "<!-- seh:rules:start -->\n", /marker/],
    ];
    for (const [file, content, message] of breakages) {
      withTempDir((dir) => {
        workspace(dir);
        writeFile(dir, "frontend/.alpha/guides/a.md", "A.\n");
        writeFile(dir, file, content);
        const before = snapshot(dir);
        const result = run(dir);
        assertBlocked(result);
        assert.match(result.stdout, message);
        assert.deepEqual(snapshot(dir), before);
      });
    }
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.alpha/guides/a.md", "A.\n");
      const result = run(dir, [], path.join(dir, "frontend"));
      assertBlocked(result);
      assert.match(result.stdout, /workspace root/);
      assert.equal(exists(dir, ".alpha"), false);
    });
  });

  test("lessons-render and rules-section keep the mirror entries", () => {
    withTempDir((dir) => {
      workspace(dir);
      writeFile(dir, "frontend/.alpha/guides/a.md", "A.\n");
      assertOk(run(dir));
      writeFile(dir, "projects/web/docs/lessons/ui/forms.md", "---\ngroup: ui\ntopic: forms\n---\n\n# Forms\n");

      assertOk(runScript("lessons-render", [], { cwd: dir }));
      assert.match(read(dir, "AGENTS.md"), /lesson-web-ui-forms\.md[\s\S]*mirror-web-a\.md/);

      writeFile(dir, ".delta/guides/seh-pack.md", "pack\n");
      const adapters = path.join(__dirname, "..", "references", "codex-adapters.cjs");
      const section = spawnSync("node", [adapters, "rules-section", "AGENTS.md", ".delta/guides", ".delta/guides/seh-pack.md"], { cwd: dir, encoding: "utf8" });
      assert.equal(section.status, 0, section.stderr);
      assert.match(section.stdout, /lesson-web-ui-forms\.md[\s\S]*mirror-web-a\.md[\s\S]*seh-pack\.md/);

    });
  });
});
