"use strict";

// Real git; origin is a local bare repo, another machine is a clone of it.

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const {
  REPO_ROOT,
  addBareOrigin,
  assertBlocked,
  assertOk,
  assertUnchanged,
  git,
  runScript,
  scriptOutputLines,
  withTempDir,
  writeFile,
} = require("../test/helpers");
const {
  ARTIFACTS,
  BASES,
  SEH_BASE,
  initProject,
  repoState,
  withArtifacts,
  withWorkspace,
  writeConfig,
  writeProjectConfig,
} = require("../test/workspace");

const API = `${ARTIFACTS}/api`;
const WEB = `${ARTIFACTS}/web`;
const SPEC = `${API}/docs/features/001-login.feature.md`;
const LOG = `${API}/docs/feature-log/001-login.log.md`;
const OTHER = `${WEB}/docs/features/001-pay.feature.md`;

const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const exists = (dir, rel) => fs.existsSync(path.join(dir, rel));
const out = (dir, args) => git(dir, args).stdout.trim();
const head = (dir) => out(dir, ["rev-parse", "HEAD"]);
const filesOf = (dir, rev) => out(dir, ["show", "--format=", "--name-only", "--no-renames", rev]).split("\n").sort();
const subjects = (dir, rev = SEH_BASE) => out(dir, ["log", "--format=%s", rev]).split("\n");
const commitAll = (dir, message = "seh files") => {
  git(dir, ["add", "."]);
  git(dir, ["commit", "-q", "-m", message]);
};

function hook(root, name, body) {
  const file = path.join(root, ".git", "hooks", name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `#!/bin/sh\n${body}\n`);
  fs.chmodSync(file, 0o755);
}

// Branch, commit, index and every seh file: what a refusal must leave alone.
function checkout(root) {
  const files = out(root, ["ls-files", "--cached", "--others", "--exclude-standard"]).split("\n");
  const isFile = (f) => exists(root, f) && fs.lstatSync(path.join(root, f)).isFile();
  return {
    head: head(root),
    branch: out(root, ["rev-parse", "--abbrev-ref", "HEAD"]),
    index: out(root, ["ls-files", "-s"]),
    files: [...new Set(files)].map((f) => [f, isFile(f) ? read(root, f) : null]),
  };
}
const pick = ({ index, files }) => ({ index, files });

// Runs the script and checks what holds after every result: no lock, temporary
// worktree or ref is left, and no project repo changed.
function save(ctx, args, { cwd = ctx.root, env } = {}) {
  const before = [ctx.api, ctx.web].map((d) => [repoState(d), head(d)]);
  const result = runScript("commit-artifacts", args, { cwd, env });
  assertNoLeftovers(ctx.root);
  assert.deepEqual([ctx.api, ctx.web].map((d) => [repoState(d), head(d)]), before);
  return result;
}

function assertNoLeftovers(root) {
  assert.deepEqual(fs.readdirSync(path.join(root, ".git")).filter((n) => n.startsWith("seh-")), []);
  assert.equal(out(root, ["worktree", "list", "--porcelain"]).match(/^worktree /gm).length, 1);
  assert.equal(out(root, ["for-each-ref", "refs/seh"]), "");
}

// run(ctx) with ctx.bare as origin and ctx.elsewhere(change) as another machine
// that commits and pushes.
function withOrigin(run, seh) {
  withArtifacts((ctx) => {
    writeFile(ctx.root, SPEC, "spec\n");
    writeFile(ctx.root, OTHER, "other spec\n");
    commitAll(ctx.root);
    const bare = addBareOrigin(ctx.root);
    withTempDir((dir) => {
      const clone = path.join(dir, "clone");
      git(dir, ["clone", "-q", bare, clone]);
      const elsewhere = (files, message = "elsewhere") => {
        git(clone, ["pull", "-q", "--ff-only"]);
        for (const [rel, text] of Object.entries(files)) writeFile(clone, rel, text);
        git(clone, ["add", "-f", "."]);
        git(clone, ["commit", "-q", "-m", message]);
        git(clone, ["push", "-q"]);
      };
      run({ ...ctx, bare, clone, elsewhere });
    });
  }, {}, seh);
}

const API_SPEC = ["--project", "api", "001-login", "--", SPEC];

describe("commit-artifacts: commit", () => {
  test("commits only the listed paths; another session's edit and index entries stay", () => {
    withArtifacts((ctx) => {
      const { root } = ctx;
      writeFile(root, SPEC, "one\n");
      writeFile(root, OTHER, "one\n");
      commitAll(root);
      writeFile(root, SPEC, "two\n");
      writeFile(root, LOG, "log\n");
      writeFile(root, OTHER, "staged\n");
      writeFile(root, `${WEB}/new.md`, "staged new\n");
      git(root, ["add", OTHER, `${WEB}/new.md`]);
      writeFile(root, OTHER, "edited after staging\n");
      writeFile(root, `${API}/docs/features/002-x.feature.md`, "untracked\n");

      const { fields } = assertOk(save(ctx, ["--project", "api", "001-login", "--message", "plan login", "--", SPEC, LOG]), {
        branch: SEH_BASE,
        push: "no origin",
      });
      assert.equal(fields.commit, out(root, ["rev-parse", "--short", "HEAD"]));
      assert.deepEqual(filesOf(root, "HEAD"), [LOG, SPEC].sort());
      assert.equal(subjects(root)[0], "plan login");
      assert.equal(git(root, ["show", `:${OTHER}`]).stdout, "staged\n");
      assert.equal(read(root, OTHER), "edited after staging\n");
      assert.deepEqual(out(root, ["status", "--porcelain"]).split("\n").sort(), [
        "?? " + `${API}/docs/features/002-x.feature.md`,
        "A  " + `${WEB}/new.md`,
        "MM " + OTHER,
      ].sort());
    });
  });

  test("a move is one commit, a repeated call is UNCHANGED, a directory and an odd name work", () => {
    withArtifacts((ctx) => {
      const { root } = ctx;
      writeFile(root, SPEC, "spec\n");
      writeFile(root, `${API}/docs/star.md`, "keep\n");
      commitAll(root);
      const gone = path.join(root, SPEC);
      const archived = SPEC.replace("docs/", "docs/archive/");
      writeFile(root, archived, "spec\n");
      fs.rmSync(gone);
      const args = ["--project", "api", "001-login", "--", SPEC, archived];
      assertOk(save(ctx, args));
      assert.deepEqual(filesOf(root, "HEAD"), [SPEC, archived].sort());
      assert.equal(out(root, ["status", "--porcelain"]), "");
      assert.match(subjects(root)[0], /001-login/);

      const at = head(root);
      assertUnchanged(save(ctx, args), { commit: "none", missing: SPEC });
      assert.equal(head(root), at);

      // A name with pattern characters is a name.
      writeFile(root, `${API}/docs/star.md`, "changed\n");
      writeFile(root, `${API}/docs/*.md`, "odd ż\n");
      assertOk(save(ctx, ["--project", "api", "--", `${API}/docs/*.md`]));
      assert.deepEqual(filesOf(root, "HEAD"), [`${API}/docs/*.md`]);
      assertOk(save(ctx, ["--project", "api", "--", `${API}/docs`]));
      assert.deepEqual(filesOf(root, "HEAD"), [`${API}/docs/star.md`]);
    });
  });

  test("with AGENTS.md takes every change of the mirror rules, of every host", () => {
    withArtifacts((ctx) => {
      const { root } = ctx;
      const { hosts } = JSON.parse(read(REPO_ROOT, "references/hosts.json"));
      const rules = hosts.map((h) => `${h.rulesDir}/mirror-web-a${h.rulesExt}`);
      const gone = `${hosts[0].rulesDir}/mirror-web-gone${hosts[0].rulesExt}`;
      const ignored = `${hosts[0].rulesDir}/mirror-web-ignored${hosts[0].rulesExt}`;
      const own = `${hosts[0].rulesDir}/own${hosts[0].rulesExt}`;
      writeFile(root, gone, "old\n");
      commitAll(root);
      fs.rmSync(path.join(root, gone));
      writeFile(root, ".gitignore", `${read(root, ".gitignore")}${ignored}\n`);
      for (const rel of [...rules, ignored, own]) writeFile(root, rel, "a\n");
      writeFile(root, "AGENTS.md", "# Root\n");

      assertOk(save(ctx, ["--project", "api", "--", "AGENTS.md"]));
      assert.deepEqual(filesOf(root, "HEAD"), [...rules, gone, "AGENTS.md"].sort());
      writeFile(root, rules[0], "b\n");
      assertOk(save(ctx, ["--project", "api", "--", rules[0]]));
      assert.deepEqual(filesOf(root, "HEAD"), [rules[0]]);
    });
  });

  test("works from a project worktree; paths resolve against the root; the task may name the project", () => {
    withArtifacts((ctx) => {
      const wt = assertOk(runScript("start-task", ["api/001-login"], { cwd: ctx.root })).fields.worktree;
      writeFile(ctx.root, SPEC, "spec\n");
      assertOk(save(ctx, ["api/001-login", "--", SPEC], { cwd: wt }));
      assert.deepEqual(filesOf(ctx.root, "HEAD"), [SPEC]);
      writeFile(ctx.root, LOG, "log\n");
      assertOk(save(ctx, ["--project", "api", "--", path.join(ctx.root, LOG)], { cwd: ctx.web }));
      assert.deepEqual(filesOf(ctx.root, "HEAD"), [LOG]);
      assertBlocked(save(ctx, ["--project", "web", "api/001-login", "--", SPEC]), /not in project web/);
    });
  });

  test("the first commit of a new seh repo works", () => {
    withArtifacts((ctx) => {
      git(ctx.root, ["update-ref", "-d", `refs/heads/${SEH_BASE}`]);
      git(ctx.root, ["rm", "-rq", "--cached", "."]);
      writeFile(ctx.root, SPEC, "spec\n");
      assertOk(save(ctx, API_SPEC), { push: "no origin" });
      assert.deepEqual(filesOf(ctx.root, "HEAD"), [SPEC]);
    });
  });

  test("a failed commit leaves the index as it was", () => {
    withArtifacts((ctx) => {
      hook(ctx.root, "pre-commit", "echo refused by hook; exit 1");
      writeFile(ctx.root, SPEC, "spec\n");
      const before = checkout(ctx.root);
      assertBlocked(save(ctx, API_SPEC), /refused by hook/);
      assert.deepEqual(checkout(ctx.root), before);
    });
  });

  for (const [what, from, to] of [
    ["a file replaced by a directory", "docs/a", "docs/a/b.md"],
    ["a directory replaced by a file", "docs/a/b.md", "docs/a"],
  ]) {
    test(`${what} is committed, and a failed commit leaves the index as it was`, () => {
      withArtifacts((ctx) => {
        const { root } = ctx;
        writeFile(root, `${API}/${from}`, "old\n");
        commitAll(root);
        fs.rmSync(path.join(root, API, "docs"), { recursive: true });
        writeFile(root, `${API}/${to}`, "new\n");
        const args = ["--project", "api", "--", `${API}/docs/a`];
        hook(root, "pre-commit", "echo refused by hook; exit 1");
        const before = checkout(root);
        assertBlocked(save(ctx, args), /refused by hook/);
        assert.deepEqual(checkout(root), before);
        fs.rmSync(path.join(root, ".git/hooks/pre-commit"));
        assertOk(save(ctx, args));
        assert.deepEqual(filesOf(root, "HEAD"), [`${API}/${from}`, `${API}/${to}`].sort());
        assert.equal(out(root, ["status", "--porcelain"]), "");
      });
    });
  }
});

describe("commit-artifacts: refusals", () => {
  test("paths outside the project's artifacts dir, ignored files and credentials", () => {
    withArtifacts((ctx) => {
      const { root } = ctx;
      fs.appendFileSync(path.join(root, ".gitignore"), "*.tmp\n");
      const secret = `${API}/harness.credentials.local.json`;
      for (const f of [SPEC, OTHER, secret, `${API}/.env`, `${API}/a.tmp`, "seh.md", ".claude/rules/lesson-web-a-b.md", ".claude/rules/seh-x.md"]) {
        writeFile(root, f, "x\n");
      }
      fs.symlinkSync(path.join(root, WEB), path.join(root, API, "link"));
      const before = checkout(root);
      const refuse = (bad, why) => {
        assertBlocked(save(ctx, ["--project", "api", "--", SPEC, bad]), why);
        assert.deepEqual(checkout(root), before, bad);
      };
      for (const bad of [
        OTHER, "seh.md", "seh.workspace.json", "api/README.md", `${API}/../web/harness.config.json`, `${API}x/a.md`,
        `${API}/link/harness.config.json`, "../out.md", ".claude/rules/lesson-web-a-b.md", ".claude/rules/seh-x.md",
      ]) {
        refuse(bad, /not in the artifacts dir of project api/);
      }
      refuse(`${API}/a.tmp`, /ignored/);
      refuse(secret, /credentials/);
      refuse(`${API}/.env`, /credentials/);
      // Named by nobody, found in a listed directory.
      refuse(API, /credentials.*harness\.credentials\.local\.json/);
      fs.rmSync(path.join(root, secret));
      fs.rmSync(path.join(root, API, ".env"));
      // Neither local config is committed, with no .gitignore entry to hide it.
      writeFile(root, "harness.config.local.json", "{}");
      writeFile(root, `${API}/harness.config.project.local.json`, "{}");
      const after = checkout(root);
      for (const listed of [`${API}/harness.config.project.local.json`, API]) {
        assertBlocked(save(ctx, ["--project", "api", "--", listed]), /local config is never committed/);
      }
      assertBlocked(save(ctx, ["--project", "api", "--", "harness.config.local.json"]), /not in the artifacts dir/);
      assert.deepEqual(checkout(root), after);
    });
  });

  test("files that by their name hold credentials are refused, look-alikes are not", () => {
    withArtifacts((ctx) => {
      const names = ["credentials.json", "service-account.json", ".npmrc", ".envrc", ".pgpass", ".netrc", "Credentials.JSON", "tls.pem", "id_ed25519"];
      for (const name of names) {
        const file = `${API}/docs/${name}`;
        writeFile(ctx.root, file, "x\n");
        const before = checkout(ctx.root);
        // Named, and found in a listed directory.
        for (const listed of [file, `${API}/docs`]) {
          assertBlocked(save(ctx, ["--project", "api", "--", listed]), new RegExp(`credentials.*${name.replace(".", "\\.")}`));
        }
        assert.deepEqual(checkout(ctx.root), before, name);
        fs.rmSync(path.join(ctx.root, file));
      }
      const fine = [`${API}/docs/.env.example`, `${API}/docs/features/003-credentials.json.feature.md`];
      for (const f of fine) writeFile(ctx.root, f, "x\n");
      assertOk(save(ctx, ["--project", "api", "--", ...fine]));
      assert.deepEqual(filesOf(ctx.root, "HEAD"), fine.sort());
    });
  });

  test("root files that lessons-render writes are accepted", () => {
    withArtifacts((ctx) => {
      const files = [".claude/rules/lesson-api-db-locks.md", ".cursor/rules/lesson-api-db-locks.mdc", ".opencode/opencode.json", "AGENTS.md"];
      for (const f of files) writeFile(ctx.root, f, "x\n");
      assertOk(save(ctx, ["--project", "api", "--", ...files]));
      assert.deepEqual(filesOf(ctx.root, "HEAD"), files.sort());
      writeConfig(ctx.root, { artifactsGit: { baseBranch: SEH_BASE }, contentLanguage: "pl" });
      assertOk(save(ctx, ["--project", "api", "--", "harness.config.json"]));
      assert.deepEqual(filesOf(ctx.root, "HEAD"), ["harness.config.json"]);
    });
  });

  test("without the artifacts key, and with wrong arguments", () => {
    withWorkspace(({ root, api }) => {
      for (const cwd of [root, api]) {
        const r = runScript("commit-artifacts", ["--project", "api", "--", "harness.config.json"], { cwd });
        assertBlocked(r, cwd === api ? /no artifacts/ : undefined);
      }
    });
    withTempDir((dir) => {
      initProject(dir, "main");
      assertBlocked(runScript("commit-artifacts", ["--project", "api", "--", "README.md"], { cwd: dir }), /no artifacts/);
    });
    withArtifacts((ctx) => {
      assertBlocked(save(ctx, ["--project", "nope", "--", SPEC]), /unknown project nope/);
      assertBlocked(save(ctx, ["--", SPEC]), /no project selected/);
      assertBlocked(save(ctx, ["--project", "api"]), /no paths/);
      assertBlocked(save(ctx, ["--project", "api", "--force", "--", SPEC]), /unknown option/);
    });
  });

  test("detached HEAD, merge and rebase in progress are refused before the commit", () => {
    withArtifacts((ctx) => {
      const { root } = ctx;
      writeFile(root, OTHER, "base\n");
      commitAll(root);
      git(root, ["checkout", "-q", "-b", "side"]);
      writeFile(root, OTHER, "side\n");
      commitAll(root);
      git(root, ["checkout", "-q", SEH_BASE]);
      writeFile(root, OTHER, "main\n");
      commitAll(root);
      writeFile(root, SPEC, "spec\n");
      const refuse = (why) => {
        const before = checkout(root);
        assertBlocked(save(ctx, API_SPEC), why);
        assert.deepEqual(checkout(root), before);
      };
      assert.throws(() => git(root, ["merge", "side"]));
      refuse(/merge is in progress/);
      git(root, ["merge", "--abort"]);
      assert.throws(() => git(root, ["rebase", "side"]));
      refuse(/rebase is in progress/);
      git(root, ["rebase", "--abort"]);
      git(root, ["checkout", "-q", "--detach"]);
      refuse(/detached HEAD/);
    });
  });
});

describe("commit-artifacts: switches", () => {
  test("commit: false changes nothing", () => {
    withOrigin((ctx) => {
      writeFile(ctx.root, SPEC, "changed\n");
      const before = checkout(ctx.root);
      assertUnchanged(save(ctx, API_SPEC), { git: "commit disabled", branch: SEH_BASE });
      assert.deepEqual(checkout(ctx.root), before);
    }, { commit: false });
  });

  test("push: false commits and leaves origin alone", () => {
    withOrigin((ctx) => {
      const remote = out(ctx.bare, ["rev-parse", SEH_BASE]);
      writeFile(ctx.root, SPEC, "changed\n");
      assertOk(save(ctx, API_SPEC), { git: "push disabled" });
      assert.deepEqual(filesOf(ctx.root, "HEAD"), [SPEC]);
      assert.equal(out(ctx.bare, ["rev-parse", SEH_BASE]), remote);
    }, { push: false });
  });
});

// Not the branch the fixture is on, and no default name.
const BASE = "trunk-seh";

describe("commit-artifacts: agents.artifactsGit", () => {
  const refused = (ctx, args, why) => {
    const before = checkout(ctx.root);
    assertBlocked(save(ctx, args), why);
    assert.deepEqual(checkout(ctx.root), before);
  };
  const change = (root) => writeFile(root, SPEC, "changed\n");
  const asked = ["--project", "api", "--user-request", "commit it", "--", SPEC];
  const askedPush = ["--project", "api", "--user-request", "commit and push", "--push", "--", SPEC];
  // The same files, with no repo of their own, inside a repo that is not theirs.
  const withoutRepo = (seh, run) =>
    withArtifacts((ctx) => {
      fs.rmSync(path.join(ctx.root, ".git"), { recursive: true });
      change(ctx.root);
      run(ctx, (args) => runScript("commit-artifacts", args, { cwd: ctx.root }));
    }, {}, seh);

  test("without the key or its baseBranch it sends to setup, whatever the registry says", () => {
    for (const artifactsGit of [undefined, null, {}, { commit: true, push: true }]) {
      withOrigin((ctx) => {
        const { root } = ctx;
        writeConfig(root, artifactsGit === undefined ? {} : { artifactsGit });
        const registry = JSON.parse(read(root, "seh.workspace.json"));
        registry.artifacts = { ...registry.artifacts, commit: true, push: true };
        writeFile(root, "seh.workspace.json", JSON.stringify(registry));
        change(root);
        for (const args of [API_SPEC, asked]) refused(ctx, args, /artifactsGit\.baseBranch is not set.*setit/);
      });
    }
  });

  test("an old commit: false and push: false in the registry switch nothing off", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      const registry = JSON.parse(read(root, "seh.workspace.json"));
      registry.artifacts = { ...registry.artifacts, commit: false, push: false };
      writeFile(root, "seh.workspace.json", JSON.stringify(registry));
      change(root);
      assertOk(save(ctx, API_SPEC), { push: `origin/${SEH_BASE}` });
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
    });
  });

  test("an empty baseBranch switches git off, also on request and with no repo", () => {
    for (const baseBranch of ["", null]) {
      withOrigin((ctx) => {
        change(ctx.root);
        const before = checkout(ctx.root);
        for (const args of [API_SPEC, asked, askedPush]) {
          assertUnchanged(save(ctx, args), { git: "disabled", commit: "none", push: "none" });
        }
        assert.deepEqual(checkout(ctx.root), before);
      }, { baseBranch });
    }
    withoutRepo({ baseBranch: "" }, (ctx, run) => {
      assertUnchanged(run(asked), { git: "disabled", branch: "none" });
    });
  });

  test("a missing repo stops a commit only when one is to be made", () => {
    withoutRepo({ commit: false }, (ctx, run) => {
      assertUnchanged(run(API_SPEC), { git: "commit disabled", branch: "none" });
      assertBlocked(run(asked), /the root is not a git repo/);
    });
    withoutRepo({}, (ctx, run) => {
      assertBlocked(run(API_SPEC), /the root is not a git repo/);
      assert.equal(runScript("config", ["get", "agents.baseBranch", "--project", "api"], { cwd: ctx.root }).stdout.trim(), BASES.api);
      writeProjectConfig(ctx.art.api, { baseBranch: BASES.api, statuses: { todo: "queued", "in progress": "building", implemented: "built", "in review": "checking", done: "shipped" } });
      writeFile(ctx.root, SPEC, "---\nstatus: queued\n---\n");
      writeFile(ctx.root, `${API}/docs/prompt/001-login.prompt.md`, "# prompt\n");
      assertOk(runScript("set-status", ["api/001-login", "in progress"], { cwd: ctx.root }));
    });
    // A repo around the root is not the seh repo.
    withArtifacts((ctx) => {
      const root = path.join(ctx.root, "ws");
      fs.mkdirSync(root);
      for (const name of fs.readdirSync(ctx.root)) {
        if (name !== "ws" && name !== ".git") fs.renameSync(path.join(ctx.root, name), path.join(root, name));
      }
      change(root);
      const outer = [head(ctx.root), out(ctx.root, ["ls-files", "-s"])];
      assertBlocked(runScript("commit-artifacts", API_SPEC, { cwd: root }), /the root is not a git repo/);
      assert.deepEqual([head(ctx.root), out(ctx.root, ["ls-files", "-s"])], outer);
    });
  });

  test("another branch than baseBranch is refused with both names and never switched", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      const remote = out(bare, ["rev-parse", SEH_BASE]);
      change(root);
      for (const args of [API_SPEC, asked, askedPush]) {
        refused(ctx, args, new RegExp(`is on ${SEH_BASE}, not on ${BASE}`));
      }
      git(root, ["checkout", "-q", "--detach"]);
      refused(ctx, API_SPEC, new RegExp(`detached HEAD .*not on ${BASE}`));
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), remote);
      git(root, ["checkout", "-q", "-b", BASE]);
      assertOk(save(ctx, API_SPEC), { branch: BASE, push: `origin/${BASE}` });
    }, { baseBranch: BASE });
  });

  test("the local file switches commit and push for one user", () => {
    for (const [git_, fields] of [
      [{ commit: false }, { git: "commit disabled", commit: "none" }],
      [{ push: false }, { git: "push disabled" }],
    ]) {
      withOrigin((ctx) => {
        const { root, bare } = ctx;
        const remote = out(bare, ["rev-parse", SEH_BASE]);
        const at = head(root);
        writeConfig(root, { artifactsGit: git_ }, "harness.config.local.json");
        change(root);
        const check = git_.commit === false ? assertUnchanged : assertOk;
        check(save(ctx, API_SPEC), fields);
        assert.equal(head(root) === at, git_.commit === false);
        assert.equal(out(bare, ["rev-parse", SEH_BASE]), remote);
      });
    }
  });

  test("baseBranch stays the team's, and no project file has the key", () => {
    withArtifacts((ctx) => {
      const { root, art } = ctx;
      change(root);
      writeConfig(root, { artifactsGit: { baseBranch: SEH_BASE } }, "harness.config.local.json");
      refused(ctx, API_SPEC, /artifactsGit\.baseBranch cannot be set locally/);
      fs.rmSync(path.join(root, "harness.config.local.json"));
      writeConfig(art.api, { artifactsGit: { commit: false } }, "harness.config.project.local.json");
      assertBlocked(save(ctx, API_SPEC), /artifactsGit cannot be set for one project/);
      fs.rmSync(path.join(art.api, "harness.config.project.local.json"));
      writeProjectConfig(art.api, { baseBranch: BASES.api, artifactsGit: { commit: false } });
      assertBlocked(save(ctx, API_SPEC), /artifactsGit belongs in .*harness\.config\.json/);
    });
  });

  test("the commit carries the trailer of the project it is for", () => {
    withArtifacts((ctx) => {
      const { root, art } = ctx;
      const commit = (project, file, text) => {
        writeFile(root, file, text);
        assertOk(save(ctx, ["--project", project, "--message", "save it", "--", file]));
        return git(root, ["log", "-1", "--format=%B"]).stdout.trim();
      };
      writeConfig(root, { artifactsGit: { baseBranch: SEH_BASE }, commitTrailer: "Team: shared" });
      writeProjectConfig(art.api, { baseBranch: BASES.api, commitTrailer: "Team: api only" });
      assert.equal(commit("api", SPEC, "one\n"), "save it\n\nTeam: api only");
      assert.equal(commit("web", OTHER, "one\n"), "save it\n\nTeam: shared");
      writeProjectConfig(art.api, { baseBranch: BASES.api, commitTrailer: "" });
      assert.equal(commit("api", SPEC, "two\n"), "save it");
      writeConfig(root, { artifactsGit: { baseBranch: SEH_BASE } });
      assert.equal(commit("web", OTHER, "two\n"), "save it");
    });
  });

  test("--user-request commits once with commit off; push follows its setting or --push", () => {
    for (const [push, args, pushed] of [
      [true, asked, true],
      [false, asked, false],
      [false, askedPush, true],
    ]) {
      withOrigin((ctx) => {
        const { root, bare } = ctx;
        const remote = out(bare, ["rev-parse", SEH_BASE]);
        const config = read(root, "harness.config.json");
        change(root);
        assertOk(save(ctx, args), pushed ? { push: `origin/${SEH_BASE}` } : { git: "push disabled" });
        assert.deepEqual(filesOf(root, "HEAD"), [SPEC]);
        assert.equal(out(bare, ["rev-parse", SEH_BASE]), pushed ? head(root) : remote);
        assert.equal(read(root, "harness.config.json"), config);
        writeFile(root, SPEC, "again\n");
        assertUnchanged(save(ctx, API_SPEC), { git: "commit disabled" });
      }, { commit: false, push });
    }
  });

  test("--push needs --user-request, and the words may not be empty", () => {
    withArtifacts((ctx) => {
      change(ctx.root);
      refused(ctx, ["--project", "api", "--push", "--", SPEC], /--push needs --user-request/);
      refused(ctx, ["--project", "api", "--user-request", "", "--", SPEC], /missing value for --user-request/);
    }, {}, { commit: false });
  });
});

describe("commit-artifacts: push", () => {
  test("goes to origin/<branch>, or to the upstream when there is one", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      writeFile(root, SPEC, "two\n");
      assertOk(save(ctx, API_SPEC), { push: `origin/${SEH_BASE}` });
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
      assertUnchanged(save(ctx, API_SPEC), { commit: "none", push: "none" });

      git(root, ["checkout", "-q", "-b", "fresh"]);
      writeConfig(root, { artifactsGit: { baseBranch: "fresh" } });
      writeFile(root, SPEC, "three\n");
      assertOk(save(ctx, API_SPEC), { push: "origin/fresh" });
      assert.equal(out(bare, ["rev-parse", "fresh"]), head(root));

      const old = out(bare, ["rev-parse", "fresh"]);
      git(root, ["fetch", "-q"]);
      git(root, ["branch", "-q", `--set-upstream-to=origin/${SEH_BASE}`]);
      writeFile(root, SPEC, "four\n");
      assertOk(save(ctx, API_SPEC), { push: `origin/${SEH_BASE}` });
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
      assert.equal(out(bare, ["rev-parse", "fresh"]), old);
    });
  });

  test("remote ahead: both sets of commits reach origin; other sessions' files and index stay", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      // Settings that would stash, or move another branch, in a plain rebase.
      git(root, ["config", "rebase.autoStash", "true"]);
      git(root, ["config", "rebase.updateRefs", "true"]);
      writeFile(root, SPEC, "earlier\n");
      git(root, ["commit", "-q", "-m", "waiting", "--", SPEC]);
      git(root, ["branch", "bookmark"]);
      const bookmark = out(root, ["rev-parse", "bookmark"]);
      ctx.elsewhere({ [`${WEB}/docs/remote.md`]: "remote\n", [`${API}/CHANGELOG.md`]: "remote\n" });
      writeFile(root, LOG, "log\n");
      writeFile(root, OTHER, "staged\n");
      git(root, ["add", OTHER]);
      writeFile(root, OTHER, "edited\n");
      writeFile(root, `${WEB}/draft.md`, "draft\n");

      const { fields } = assertOk(save(ctx, ["--project", "api", "--message", "log it", "--", LOG]), { push: `origin/${SEH_BASE}` });
      assert.equal(fields.commit, out(root, ["rev-parse", "--short", "HEAD"]));
      assert.deepEqual(subjects(bare).slice(0, 3), ["log it", "waiting", "elsewhere"]);
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
      assert.equal(out(root, ["rev-parse", "--abbrev-ref", "HEAD"]), SEH_BASE);
      assert.equal(read(root, `${WEB}/docs/remote.md`), "remote\n");
      assert.equal(read(root, OTHER), "edited\n");
      assert.equal(git(root, ["show", `:${OTHER}`]).stdout, "staged\n");
      assert.deepEqual(out(root, ["status", "--porcelain"]).split("\n").sort(), [`?? ${WEB}/draft.md`, `MM ${OTHER}`].sort());
      assert.equal(out(root, ["rev-parse", "bookmark"]), bookmark);
      assert.equal(out(root, ["stash", "list"]), "");
    });
  });

  test("a rebase conflict names the files and changes neither origin nor the checkout", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      ctx.elsewhere({ [SPEC]: "theirs\n" });
      const remote = out(bare, ["rev-parse", SEH_BASE]);
      writeFile(root, SPEC, "ours\n");
      writeFile(root, OTHER, "edited\n");
      const result = save(ctx, API_SPEC);
      assertBlocked(result, /conflict.*001-login\.feature\.md/);
      assert.equal(scriptOutputLines(result).fields.commit, out(root, ["rev-parse", "--short", "HEAD"]));
      assert.deepEqual(filesOf(root, "HEAD"), [SPEC]);
      assert.equal(read(root, SPEC), "ours\n");
      assert.equal(read(root, OTHER), "edited\n");
      assert.equal(out(root, ["status", "--porcelain"]), `M ${OTHER}`);
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), remote);
    });
  });

  for (const [what, rel, prepare] of [
    ["a modified file", OTHER, () => {}],
    ["an untracked file", `${WEB}/new.md`, () => {}],
    ["an ignored file", `${WEB}/new.md`, (root) => fs.appendFileSync(path.join(root, ".git/info/exclude"), "new.md\n")],
  ]) {
    test(`a collision with ${what} is refused before the push`, () => {
      withOrigin((ctx) => {
        const { root, bare } = ctx;
        prepare(root);
        ctx.elsewhere({ [rel]: "theirs\n" });
        const remote = out(bare, ["rev-parse", SEH_BASE]);
        writeFile(root, rel, "mine, uncommitted\n");
        writeFile(root, SPEC, "ours\n");
        git(root, ["add", SPEC]);
        const before = pick(checkout(root));
        const result = save(ctx, API_SPEC);
        assertBlocked(result, new RegExp(`collide.*${path.basename(rel)}`));
        assert.equal(read(root, rel), "mine, uncommitted\n");
        assert.deepEqual(pick(checkout(root)), before);
        assert.deepEqual(filesOf(root, "HEAD"), [SPEC]);
        assert.equal(out(bare, ["rev-parse", SEH_BASE]), remote);

        // Once the file is out of the way the same call finishes the job.
        fs.renameSync(path.join(root, rel), path.join(root, `${rel}.mine`));
        if (rel === OTHER) git(root, ["checkout", "-q", "--", OTHER]);
        assertOk(save(ctx, API_SPEC), { commit: "none", push: `origin/${SEH_BASE}` });
        assert.equal(read(root, rel), "theirs\n");
        assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
      });
    });
  }

  for (const [what, remove] of [
    ["deleted", (root) => fs.rmSync(path.join(root, OTHER))],
    ["moved to the archive", (root) => {
      writeFile(root, OTHER.replace("docs/", "docs/archive/"), read(root, OTHER));
      fs.rmSync(path.join(root, OTHER));
    }],
    ["deleted in the index", (root) => git(root, ["rm", "-q", OTHER])],
  ]) {
    test(`a file ${what} by another session and changed on the remote stays deleted`, () => {
      withOrigin((ctx) => {
        const { root, bare } = ctx;
        ctx.elsewhere({ [OTHER]: "theirs\n" });
        const remote = out(bare, ["rev-parse", SEH_BASE]);
        remove(root);
        writeFile(root, SPEC, "ours\n");
        git(root, ["add", SPEC]);
        const before = pick(checkout(root));
        assertBlocked(save(ctx, API_SPEC), /collide.*001-pay\.feature\.md/);
        assert.equal(exists(root, OTHER), false);
        assert.deepEqual(pick(checkout(root)), before);
        assert.deepEqual(filesOf(root, "HEAD"), [SPEC]);
        assert.equal(out(bare, ["rev-parse", SEH_BASE]), remote);
      });
    });
  }

  test("a deletion the remote does not contradict stays and stops nothing", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      ctx.elsewhere({ "remote.md": "remote\n" });
      fs.rmSync(path.join(root, OTHER));
      writeFile(root, SPEC, "ours\n");
      assertOk(save(ctx, API_SPEC), { push: `origin/${SEH_BASE}` });
      assert.equal(out(root, ["status", "--porcelain"]), `D ${OTHER}`);
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
    });
  });

  // Replaces files on the other machine: from is removed, to is written.
  const replaceElsewhere = (ctx, from, to) => {
    git(ctx.clone, ["pull", "-q", "--ff-only"]);
    git(ctx.clone, ["rm", "-rq", from]);
    ctx.elsewhere({ [to]: "theirs\n" });
  };
  const DIR = `${WEB}/docs/features`;

  for (const [what, from, to] of [
    ["a directory became a file", DIR, DIR],
    ["a file became a directory", OTHER, `${OTHER}/part.md`],
    ["a name changed only in case", OTHER, OTHER.replace("pay", "Pay")],
    ["a directory name changed only in case", DIR, OTHER.replace("features", "Features")],
  ]) {
    test(`a clean checkout is updated when on the remote ${what}`, () => {
      withOrigin((ctx) => {
        const { root, bare } = ctx;
        replaceElsewhere(ctx, from, to);
        writeFile(root, SPEC, "ours\n");
        assertOk(save(ctx, API_SPEC), { push: `origin/${SEH_BASE}` });
        assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
        assert.equal(out(root, ["status", "--porcelain"]), "");
        assert.equal(read(root, to), "theirs\n");
        const listed = out(root, ["ls-files", WEB]).split("\n");
        assert.ok(listed.includes(to) && !listed.includes(OTHER), listed.join());
        assert.ok(fs.readdirSync(path.join(root, path.dirname(to))).includes(path.basename(to)));
      });
    });
  }

  for (const [what, from, to, mine] of [
    ["an untracked file in a directory that became a file", DIR, DIR, `${DIR}/draft.md`],
    ["an ignored file in a directory that became a file", DIR, DIR, `${DIR}/sub/draft.tmp`],
    ["an edited file in a directory that became a file", DIR, DIR, OTHER],
    ["an edited file that became a directory", OTHER, `${OTHER}/part.md`, OTHER],
    ["an edited file whose name changed only in case", OTHER, OTHER.replace("pay", "Pay"), OTHER],
  ]) {
    test(`${what} is kept`, () => {
      withOrigin((ctx) => {
        const { root, bare } = ctx;
        fs.appendFileSync(path.join(root, ".git/info/exclude"), "*.tmp\n");
        replaceElsewhere(ctx, from, to);
        const remote = out(bare, ["rev-parse", SEH_BASE]);
        writeFile(root, mine, "mine, uncommitted\n");
        writeFile(root, SPEC, "ours\n");
        git(root, ["add", SPEC]);
        const before = pick(checkout(root));
        assertBlocked(save(ctx, API_SPEC), /collide/);
        assert.equal(read(root, mine), "mine, uncommitted\n");
        assert.deepEqual(pick(checkout(root)), before);
        assert.equal(out(bare, ["rev-parse", SEH_BASE]), remote);
      });
    });
  }

  test("after a failed push the same call pushes the waiting commit", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      writeFile(root, SPEC, "two\n");
      fs.renameSync(bare, `${bare}.away`);
      assertBlocked(save(ctx, API_SPEC), /could not read origin/);
      fs.renameSync(`${bare}.away`, bare);
      hook(root, "pre-push", "echo no push today; exit 1");
      assertBlocked(save(ctx, API_SPEC), /no push today/);
      fs.rmSync(path.join(root, ".git/hooks/pre-push"));
      const waiting = head(root);
      assert.deepEqual(filesOf(root, waiting), [SPEC]);
      assertOk(save(ctx, API_SPEC), { commit: "none", push: `origin/${SEH_BASE}` });
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), waiting);
      assertUnchanged(save(ctx, API_SPEC), { push: "none" });
    });
  });

  // pre-push runs after git has read the remote branch: a push from there is
  // the other machine being faster.
  const racer = (clone, times) => `n=$(cat "$0.n" 2>/dev/null || echo 0)
[ "$n" -ge ${times} ] && exit 0
echo $((n + 1)) > "$0.n"
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_PREFIX GIT_LITERAL_PATHSPECS
cd "${clone}" && git pull -q --ff-only && echo $n > race-$n.md && git add race-$n.md && git commit -q -m race-$n && git push -q`;

  test("a remote that moves during the push is tried 3 times, never forced", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      writeFile(root, SPEC, "two\n");
      hook(root, "pre-push", racer(ctx.clone, 2));
      assertOk(save(ctx, ["--project", "api", "--message", "mine", "--", SPEC]), { push: `origin/${SEH_BASE}` });
      assert.deepEqual(subjects(bare).slice(0, 3), ["mine", "race-1", "race-0"]);
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
      assert.equal(out(root, ["status", "--porcelain"]), "");
    });
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      writeFile(root, SPEC, "two\n");
      hook(root, "pre-push", racer(ctx.clone, 9));
      assertBlocked(save(ctx, ["--project", "api", "--message", "mine", "--", SPEC]), /3 attempts/);
      assert.deepEqual(subjects(bare).slice(0, 3), ["race-2", "race-1", "race-0"]);
      assert.equal(subjects(root)[0], "mine");
      assert.equal(exists(root, "race-0.md"), false);
    });
  });

  // The fetch writes the script's own ref: a push from there falls between the
  // fetch and the push, where only a push without force is refused.
  test("commits that reach the remote after the fetch are never overwritten", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      writeFile(root, SPEC, "two\n");
      hook(root, "reference-transaction", `[ "$1" = committed ] || exit 0
grep -v ' 0000000000000000000000000000000000000000 ' | grep -q refs/seh/ || exit 0
${racer(ctx.clone, 1)}`);
      assertOk(save(ctx, ["--project", "api", "--message", "mine", "--", SPEC]), { push: `origin/${SEH_BASE}` });
      assert.deepEqual(subjects(bare).slice(0, 2), ["mine", "race-0"]);
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
    });
  });

  test("a commit made by hand during the push is kept, and the next call pushes it", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      ctx.elsewhere({ "remote.md": "remote\n" });
      writeFile(root, SPEC, "ours\n");
      hook(root, "pre-push", `unset GIT_DIR GIT_LITERAL_PATHSPECS
cd "${root}" && echo by hand > "${OTHER}" && git commit -q -m "by hand" -- "${OTHER}"`);
      assertBlocked(save(ctx, ["--project", "api", "--message", "mine", "--", SPEC]), /moved during the push/);
      fs.rmSync(path.join(root, ".git/hooks/pre-push"));
      assert.deepEqual(subjects(root).slice(0, 2), ["by hand", "mine"]);
      assert.equal(out(root, ["status", "--porcelain"]), "");
      assertOk(save(ctx, API_SPEC), { commit: "none" });
      assert.deepEqual(subjects(bare).slice(0, 3), ["by hand", "mine", "elsewhere"]);
      assert.equal(read(root, OTHER), "by hand\n");
      assert.equal(out(root, ["status", "--porcelain"]), "");
    });
  });

  test("a branch switched during the push is left alone", () => {
    withOrigin((ctx) => {
      const { root } = ctx;
      ctx.elsewhere({ "remote.md": "remote\n" });
      writeFile(root, SPEC, "ours\n");
      hook(root, "pre-push", `unset GIT_DIR\ncd "${root}" && git checkout -q -b other`);
      assertBlocked(save(ctx, API_SPEC), /moved during the push/);
      assert.equal(out(root, ["rev-parse", "--abbrev-ref", "HEAD"]), "other");
      assert.equal(out(root, ["rev-parse", SEH_BASE]), head(root));
      assert.equal(out(root, ["status", "--porcelain"]), "");
      assert.equal(exists(root, "remote.md"), false);
    });
  });

  test("a file deleted, or an ignored one written, during the push survives", () => {
    const during = (rel, command, check) =>
      withOrigin((ctx) => {
        const { root } = ctx;
        fs.appendFileSync(path.join(root, ".git/info/exclude"), "*.tmp\n");
        ctx.elsewhere({ [rel]: "theirs\n" });
        writeFile(root, SPEC, "ours\n");
        hook(root, "pre-push", `${command} "${path.join(root, rel)}"`);
        assertBlocked(save(ctx, API_SPEC), new RegExp(`checkout was not updated.*${path.basename(rel)}`));
        assert.deepEqual(filesOf(root, "HEAD"), [SPEC]);
        check(root);
      });
    during(OTHER, "rm", (root) => assert.equal(exists(root, OTHER), false));
    during(`${WEB}/new.tmp`, "echo mine >", (root) => assert.equal(read(root, `${WEB}/new.tmp`), "mine\n"));
  });

  test("a temporary worktree left locked by a killed call is removed", () => {
    for (const gone of [false, true]) {
      withOrigin((ctx) => {
        const { root } = ctx;
        const dir = path.join(root, ".git/seh-commit-artifacts");
        git(root, ["worktree", "add", "-q", "--detach", "--lock", path.join(dir, "worktree")]);
        if (gone) fs.rmSync(dir, { recursive: true });
        ctx.elsewhere({ "remote.md": "remote\n" });
        writeFile(root, SPEC, "ours\n");
        assertOk(save(ctx, API_SPEC), { push: `origin/${SEH_BASE}` });
      });
    }
  });

  test("a file edited during the push survives; the next call brings the checkout up to date", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      ctx.elsewhere({ [OTHER]: "theirs\n" });
      writeFile(root, SPEC, "ours\n");
      hook(root, "pre-push", `echo edited > "${path.join(root, OTHER)}"`);
      assertBlocked(save(ctx, API_SPEC), /checkout was not updated/);
      assert.equal(read(root, OTHER), "edited\n");
      assert.equal(out(root, ["status", "--porcelain"]), `M ${OTHER}`);
      fs.rmSync(path.join(root, ".git/hooks/pre-push"));
      git(root, ["checkout", "-q", "--", OTHER]);
      const remote = out(bare, ["rev-parse", SEH_BASE]);
      assertOk(save(ctx, API_SPEC), { commit: "none" });
      assert.equal(head(root), remote);
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), remote);
      assert.equal(read(root, OTHER), "theirs\n");
      assert.equal(out(root, ["status", "--porcelain"]), "");
    });
  });
});

describe("commit-artifacts: lock", () => {
  test("parallel calls for two tasks make two commits and lose nothing", () => {
    withOrigin((ctx) => {
      const { root, bare } = ctx;
      ctx.elsewhere({ "remote.md": "remote\n" });
      writeFile(root, SPEC, "two\n");
      writeFile(root, LOG, "log\n");
      writeFile(root, OTHER, "two\n");
      const script = path.join(REPO_ROOT, "scripts", "commit-artifacts");
      const r = spawnSync(
        "sh",
        ["-c", `sh "$0" --project api --message one -- "$1" "$2" & a=$!
sh "$0" --project web --message two -- "$3" & b=$!
wait $a; x=$?; wait $b; exit $((x + $?))`, script, SPEC, LOG, OTHER],
        { cwd: root, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } }
      );
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assertNoLeftovers(root);
      assert.deepEqual(subjects(bare).slice(0, 3).sort(), ["elsewhere", "one", "two"]);
      const by = (s) => out(root, ["log", "--format=%H", `--grep=^${s}$`]);
      assert.deepEqual(filesOf(root, by("one")), [LOG, SPEC].sort());
      assert.deepEqual(filesOf(root, by("two")), [OTHER]);
      assert.equal(out(bare, ["rev-parse", SEH_BASE]), head(root));
      assert.equal(out(root, ["status", "--porcelain"]), "");
    });
  });

  test("a held lock is waited for, then named, and never removed", () => {
    withArtifacts((ctx) => {
      const { root } = ctx;
      writeFile(root, SPEC, "spec\n");
      const lock = path.join(root, ".git", "seh-commit-artifacts.lock");
      fs.mkdirSync(lock);
      // The wait itself is not under test: a sleep that returns at once.
      const bin = path.join(root, ".git", "bin");
      writeFile(bin, "sleep", "#!/bin/sh\necho x >> \"$0.log\"\n");
      fs.chmodSync(path.join(bin, "sleep"), 0o755);
      const before = checkout(root);
      const result = runScript("commit-artifacts", API_SPEC, { cwd: root, env: { PATH: `${bin}:${process.env.PATH}` } });
      assertBlocked(result, /seh-commit-artifacts\.lock/);
      assert.ok(exists(bin, "sleep.log"));
      assert.ok(fs.existsSync(lock));
      assert.deepEqual(checkout(root), before);
      fs.rmdirSync(lock);
      assertOk(save(ctx, API_SPEC));
    });
  });
});
