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
const { PHASES, accepted, closeOut, setup } = require("../test/task-store");

const DESIGN = "docs/designs/refunds.design.md";
const ARCHIVED_DESIGN = "docs/archive/designs/refunds.design.md";
const designRow = { agent: "architect", action: "design", items: [`design: ${DESIGN}`] };
const design = (tasks) => `---\nid: d\nstatus: ready\ntasks: [${tasks.join(", ")}]\n---\n\nrefund screens\n`;

const has = (dir, rel) => fs.existsSync(path.join(dir, rel));
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");

// Every file of the checkout and the receipt, with its content.
function snapshot(...dirs) {
  const out = {};
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const at = path.join(dir, entry.name);
      if (entry.name === ".git") continue;
      if (entry.isDirectory()) walk(at);
      else if (entry.isFile()) out[at] = fs.readFileSync(at, "utf8");
    }
  };
  dirs.forEach(walk);
  return out;
}

const changelogEntries = (dir, task) => read(dir, "CHANGELOG.md").split(`- ${task} (`).length - 1;

// A reviewed files task with a design. committed: the task files are in git.
function reviewed(cwd, { git: withGit = true, committed = false, tasks } = {}) {
  const s = setup(cwd, "file", { git: withGit, step: "in review" });
  writeFile(cwd, DESIGN, design(tasks || [s.task]));
  s.log(designRow, PHASES, closeOut(), accepted);
  if (withGit) {
    if (committed) {
      git(cwd, ["add", "docs"]);
      git(cwd, ["commit", "-q", "-m", "task"]);
    }
    startWorktree(cwd, s.task);
  }
  assertOk(s.gate());
  s.files = [s.spec, s.prompt, s.logFile];
  s.content = Object.fromEntries(s.files.map((rel) => [rel, read(s.work(), rel)]));
  return s;
}

const archived = (rel) => rel.replace("docs/", "docs/archive/");

function assertClosed(s) {
  const dir = s.work();
  for (const rel of s.files) {
    assert.equal(has(dir, rel), false, rel);
    assert.equal(read(dir, archived(rel)), s.content[rel], rel);
  }
  assert.equal(has(dir, DESIGN), false);
  assert.match(read(dir, ARCHIVED_DESIGN), /refund screens/);
  assert.equal(has(dir, "docs/archive/designs/refunds-2.design.md"), false);
  assert.equal(changelogEntries(dir, s.task), 1);
  assert.ok(s.receipt().closed);
}

describe("close-task", () => {
  for (const [label, options] of [["git on", {}], ["git on, committed files", { committed: true }], ["git off", { git: false }]]) {
    test(`${label}: one call records and archives, a second changes nothing`, () => {
      withTempDir((cwd) => {
        const s = reviewed(cwd, options);
        assertOk(s.close(), { task: s.task, changelog: "CHANGELOG.md" });
        assertClosed(s);
        assert.match(read(s.work(), "CHANGELOG.md"), /add refunds export/);
        const closed = s.receipt().closed;
        assert.deepEqual(closed.archived.sort(), [...s.files.map(archived), ARCHIVED_DESIGN].sort());
        const before = snapshot(cwd, s.work());
        assertUnchanged(s.close());
        assert.deepEqual(snapshot(cwd, s.work()), before);
        assertOk(s.run(["done"]), { status: "shipped" });
      });
    });
  }

  for (const committed of [false, true]) {
    test(`the printed paths commit the whole close (${committed ? "committed" : "new"} files)`, () => {
      withTempDir((cwd) => {
        const s = reviewed(cwd, { committed });
        const result = s.close();
        assertOk(result);
        const paths = [...result.stdout.matchAll(/^(?:archived|removed): (.+)$/gm)].map((m) => m[1]);
        const wt = s.work();
        assertOk(
          runScript("commit-task", [s.task, "--message", "close", "--", "CHANGELOG.md", ...paths], { cwd: wt })
        );
        assert.equal(git(wt, ["status", "--porcelain", "-uall"]).stdout.replace(/^\?\? (harness|tested).*$\n?/gm, ""), "");
      });
    });
  }

  // What an interrupted run leaves behind, part by part.
  const move = (dir, rel) => {
    fs.mkdirSync(path.dirname(path.join(dir, archived(rel))), { recursive: true });
    fs.renameSync(path.join(dir, rel), path.join(dir, archived(rel)));
  };
  const record = (s) =>
    assertOk(runScript("record-change", [s.task, "--text", "add refunds export"], { cwd: s.work() }));
  const PARTS = {
    "the change record": (s) => record(s),
    "one moved file": (s) => (record(s), move(s.work(), s.spec)),
    "two moved files": (s) => (record(s), move(s.work(), s.spec), move(s.work(), s.prompt)),
    "all moved files": (s) => (record(s), s.files.forEach((rel) => move(s.work(), rel))),
    "the design copy": (s) => {
      record(s);
      s.files.forEach((rel) => move(s.work(), rel));
      // An uncommitted design is still only in the launch checkout.
      writeFile(s.work(), ARCHIVED_DESIGN, read(has(s.work(), DESIGN) ? s.work() : s.cwd, DESIGN));
    },
    "everything but the receipt": (s) => {
      assertOk(s.close());
      fs.rmSync(s.receiptFile);
    },
  };
  for (const [label, interrupt] of Object.entries(PARTS)) {
    for (const committed of [false, true]) {
      test(`a run interrupted after ${label} is completed by the next (${committed ? "committed" : "new"} files)`, () => {
        withTempDir((cwd) => {
          const s = reviewed(cwd, { committed });
          interrupt(s);
          assertOk(s.close());
          assertClosed(s);
          assert.equal(s.receipt().closed.archived.includes(archived(s.spec)), true);
        });
      });
    }
  }

  test("reportChange false records nothing and still closes", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "file", { step: "in review", agents: { reportChange: false } });
      s.log(PHASES, closeOut(), accepted);
      assertOk(s.gate());
      const result = s.close();
      assertOk(result);
      assert.match(result.stdout, /record: UNCHANGED, report: disabled/);
      assert.equal(has(cwd, "CHANGELOG.md"), false);
      assert.equal(has(cwd, archived(s.spec)), true);
      assertOk(s.run(["done"]));
    });
  });

  test("a design another unfinished task uses is kept, --done archives it", () => {
    withTempDir((cwd) => {
      const s = reviewed(cwd, { git: false, tasks: ["031-refunds", "032-credit"] });
      const result = s.close();
      assertOk(result);
      assert.match(result.stdout, /design: kept/);
      assert.match(result.stdout, /used_by: 032-credit/);
      assert.equal(has(cwd, DESIGN), true);
      assertOk(s.close(["--done", "032-credit"]));
      assertClosed(s);
    });
  });

  for (const kind of ["jira", "ado"]) {
    test(`${kind}: a task kept in the tracker closes without local files`, () => {
      withTempDir((cwd) => {
        const write = { create: true, spec: true, prompt: true, log: true, status: true };
        const s = setup(cwd, kind, { step: "in review", trackerOver: { write } });
        fs.rmSync(path.join(cwd, s.prompt));
        s.log(PHASES, closeOut(), accepted);
        assertOk(s.gate());
        assertOk(s.close());
        assert.deepEqual(s.receipt().closed.archived, []);
        assertUnchanged(s.close());
        assertOk(s.run(["done"]), { status: "Q Shipped", store: kind });
        assert.equal(s.status(), "Q Shipped");
      });
    });

    test(`${kind}: the design row is read from the tracker log`, () => {
      withTempDir((cwd) => {
        const s = setup(cwd, kind, { step: "in review" });
        writeFile(cwd, DESIGN, design([s.task]));
        s.log(designRow, PHASES, closeOut(), accepted);
        assertOk(s.close());
        assert.equal(has(cwd, ARCHIVED_DESIGN), true);
        assert.equal(has(cwd, archived(s.prompt)), true);
      });
    });
  }

  test("other content already in the archive is refused and nothing is lost", () => {
    withTempDir((cwd) => {
      const s = reviewed(cwd, { git: false });
      writeFile(cwd, archived(s.spec), "older spec\n");
      assertBlocked(s.close(), /already exists with other content/);
      assert.equal(read(cwd, archived(s.spec)), "older spec\n");
      assert.equal(read(cwd, s.spec), s.content[s.spec]);
      assert.equal(s.receipt().closed, undefined);
    });
  });

  test("missing --text is refused", () => {
    withTempDir((cwd) => {
      const s = setup(cwd, "file");
      assertBlocked(runScript("close-task", [s.task], { cwd }), /--text/);
      assert.equal(has(cwd, s.spec), true);
    });
  });
});
