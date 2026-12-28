"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const { compose, placeOf } = require("./config.cjs");

const {
  assertBlocked,
  assertOk,
  assertUnchanged,
  git,
  initGitRepo,
  revParse,
  runCli,
  runScript,
  startWorktree,
  withTempDir,
  writeFile,
} = require("../test/helpers");
const { withWorkspace } = require("../test/workspace");

const LOCAL = "harness.config.local.json";

function json(dir, rel, value) {
  writeFile(dir, rel, `${JSON.stringify(value, null, 2)}\n`);
}

function project(cwd, agents, local) {
  initGitRepo(cwd, { baseBranch: "trunk" });
  writeFile(cwd, ".gitignore", `${LOCAL}\nharness.config.json\n`);
  git(cwd, ["add", ".gitignore"]);
  git(cwd, ["commit", "-q", "-m", "ignore"]);
  json(cwd, "harness.config.json", { product: "P", agents: { baseBranch: "trunk", ...agents } });
  if (local) {
    json(cwd, LOCAL, local);
  }
}

const config = (cwd, ...args) => runScript("config", args, { cwd });

function get(cwd, key, ...more) {
  const r = config(cwd, "get", key, ...more);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return r.stdout.replace(/\n$/, "");
}

const TEAM = {
  docs: ["a.md", "b.md"],
  roles: {
    architect: { model: { "claude-code": "team-a", cursor: "team-c" }, rules: ["r1"] },
    reviewer: { model: { "claude-code": "team-r" } },
  },
  brainstorm: { consult: "broad", members: [{ id: "m1" }] },
};

describe("config", () => {
  test("merges objects deeply and keeps every team value the local file does not name", () => {
    withTempDir((cwd) => {
      project(cwd, TEAM, { agents: { roles: { architect: { model: { cursor: "mine-c", codex: "" } } } } });
      const merged = JSON.parse(config(cwd).stdout);
      assert.equal(merged.product, "P");
      assert.deepEqual(merged.agents.docs, ["a.md", "b.md"]);
      assert.deepEqual(merged.agents.roles.architect, {
        model: { "claude-code": "team-a", cursor: "mine-c", codex: "" },
        rules: ["r1"],
      });
      assert.deepEqual(merged.agents.roles.reviewer, TEAM.roles.reviewer);
      assert.equal(merged.agents.brainstorm.consult, "broad");
      assert.equal(get(cwd, "agents.roles.architect.model.cursor"), "mine-c");
      assert.equal(get(cwd, "agents.roles.architect.model.codex"), "");
      assert.deepEqual(JSON.parse(get(cwd, "agents.docs")), ["a.md", "b.md"]);
    });
  });

  test("where names the file that supplies a value; an unset key exits 3 in silence", () => {
    withTempDir((cwd) => {
      project(cwd, TEAM, { agents: { brainstorm: { consult: "any" } } });
      const root = fs.realpathSync(cwd);
      assert.equal(config(cwd, "where", "agents.brainstorm.consult").stdout, `${path.join(root, LOCAL)}\n`);
      assert.equal(
        config(cwd, "where", "agents.brainstorm.members").stdout,
        `${path.join(root, "harness.config.json")}\n`
      );
      for (const verb of ["get", "where"]) {
        const r = config(cwd, verb, "agents.nope");
        assert.deepEqual([r.status, r.stdout], [3, ""]);
      }
    });
  });

  test("without a local file the team config comes back unchanged", () => {
    withTempDir((cwd) => {
      project(cwd, TEAM);
      assert.deepEqual(JSON.parse(config(cwd).stdout), { product: "P", agents: { baseBranch: "trunk", ...TEAM } });
    });
  });

  test("team keys and malformed values in the local file are BLOCKED by name", () => {
    withTempDir((cwd) => {
      project(cwd, TEAM);
      for (const [local, expected] of [
        [{ product: "X" }, /product cannot be set locally/],
        [{ agents: { baseBranch: "main" } }, /agents\.baseBranch cannot be set locally/],
        [{ agents: { roles: { architect: { rules: [] } } } }, /agents\.roles\.architect\.rules cannot be set locally/],
        [{ agents: { roles: { architekt: { model: {} } } } }, /agents\.roles\.architekt cannot be set locally/],
        [{ agents: { tracker: { url: "https://x" } } }, /agents\.tracker\.url cannot be set locally/],
        [{ seh: { generatedFrom: "1" } }, /seh cannot be set locally/],
        [{ agents: { git: { push: "no" } } }, /agents\.git\.push must be true or false/],
        [{ agents: { roles: { architect: { model: "opus" } } } }, /model must be an object/],
        [{ agents: { brainstorm: { consult: "often" } } }, /consult must be any/],
        [{ agents: null }, /agents must be an object/],
      ]) {
        json(cwd, LOCAL, local);
        assertBlocked(config(cwd), expected);
      }
      writeFile(cwd, LOCAL, "{");
      assertBlocked(config(cwd, "get", "product"), /harness\.config\.local\.json is unreadable JSON/);
    });
  });

  test("a local critic model overrides the team value for that host only", () => {
    withTempDir((cwd) => {
      project(cwd, { roles: { critic: { model: { "claude-code": "team-c", cursor: "team-cc" } } } }, {
        agents: { roles: { critic: { model: { cursor: "mine-critic" } } } },
      });
      assert.equal(get(cwd, "agents.roles.critic.model.cursor"), "mine-critic");
      assert.equal(get(cwd, "agents.roles.critic.model.claude-code"), "team-c");
    });
  });

  test("a partial local agents.git keeps the other operations on when the team has no block", () => {
    withTempDir((cwd) => {
      project(cwd, {}, { agents: { git: { pr: false } } });
      assert.deepEqual(JSON.parse(get(cwd, "agents.git")), { worktree: true, commit: true, push: true, pr: false });
    });
  });

  test("a local tracker login applies only to a project that has a tracker", () => {
    withTempDir((cwd) => {
      project(cwd, {}, { agents: { tracker: { user: "me@example.test" } } });
      assert.equal(config(cwd, "get", "agents.tracker").status, 3);
      json(cwd, "harness.config.json", { agents: { baseBranch: "trunk", tracker: { kind: "jira", user: "team" } } });
      assert.equal(get(cwd, "agents.tracker.user"), "me@example.test");
      assert.equal(get(cwd, "agents.tracker.kind"), "jira");
    });
  });

  test("an installed copy reads from the project under type: module", () => {
    withTempDir((cwd) => {
      project(cwd, {}, { agents: { commitTrailer: "T: me" } });
      json(cwd, "package.json", { type: "module" });
      assert.equal(runCli(["install"], { cwd }).status, 0);
      const r = spawnSync("sh", ["-c", ".seh/scripts/config get agents.commitTrailer"], { cwd, encoding: "utf8" });
      assert.deepEqual([r.status, r.stdout], [0, "T: me\n"], r.stderr);
    });
  });
});

describe("agents.gates", () => {
  const gate = { kind: "command", text: "types", command: "tsc" };

  test("a local time limit wins over the team's; a local always is refused", () => {
    withTempDir((cwd) => {
      project(cwd, { gates: { timeLimit: 60, always: [gate] } }, { agents: { gates: { timeLimit: 600 } } });
      assert.equal(get(cwd, "agents.gates.timeLimit"), "600");
      assert.deepEqual(JSON.parse(get(cwd, "agents.gates.always")), [gate]);
      for (const always of [[], [gate]]) {
        json(cwd, LOCAL, { agents: { gates: { always } } });
        assertBlocked(config(cwd), /agents\.gates\.always cannot be set locally/);
      }
      for (const timeLimit of [0, -1, "600", null]) {
        json(cwd, LOCAL, { agents: { gates: { timeLimit } } });
        assertBlocked(config(cwd), /agents\.gates\.timeLimit must be a positive number/);
      }
    });
  });

  test("each invalid shape in the team config is BLOCKED naming the key", () => {
    withTempDir((cwd) => {
      project(cwd, {});
      for (const [gates, key] of [
        [[], "agents.gates"],
        [{ timeLimit: 0 }, "agents.gates.timeLimit"],
        [{ timeLimit: "180" }, "agents.gates.timeLimit"],
        [{ timeLimit: 2147484 }, "agents.gates.timeLimit"],
        [{ always: [{ kind: "source", text: "match the design" }] }, "agents.gates.always[0].text"],
        [{ always: gate }, "agents.gates.always"],
        [{ always: ["tsc"] }, "agents.gates.always[0]"],
        [{ always: [gate, { ...gate, kind: "test" }] }, "agents.gates.always[1].kind"],
        [{ always: [{ ...gate, text: " " }] }, "agents.gates.always[0].text"],
        [{ always: [{ kind: "command", text: "types" }] }, "agents.gates.always[0].command"],
        [{ always: [{ ...gate, when: "api" }] }, "agents.gates.always[0].when"],
      ]) {
        json(cwd, "harness.config.json", { agents: { baseBranch: "trunk", gates } });
        const r = config(cwd);
        assertBlocked(r, /harness\.config\.json: agents\.gates/);
        assert.ok(r.stdout.includes(`${key} must`), `${key}: ${r.stdout}`);
      }
      const valid = [{ kind: "human", text: "wording", when: "ui" }, { kind: "source", text: "docs/api.md", when: "bug" }, gate];
      json(cwd, "harness.config.json", { agents: { baseBranch: "trunk", gates: { always: valid, timeLimit: 2147483 } } });
      assert.deepEqual(JSON.parse(get(cwd, "agents.gates.always")), valid);
    });
  });

  test("an old config with agents.testCommand still loads", () => {
    withTempDir((cwd) => {
      for (const testCommand of ["npm test", false, ""]) {
        json(cwd, "harness.config.json", { product: "P", agents: { testCommand } });
        assert.equal(get(cwd, "product"), "P");
      }
    });
  });
});

describe("local override in git scripts", () => {
  function commit(wt, task) {
    writeFile(wt, "a.txt", "a\n");
    return runScript("commit-task", [task, "a.txt"], { cwd: wt });
  }

  test("a task worktree follows the launch checkout's local file", () => {
    withTempDir((cwd) => {
      project(cwd, {}, { agents: { git: { commit: false } } });
      const wt = startWorktree(cwd, "001-a");
      const before = revParse(wt, "HEAD");
      assertUnchanged(commit(wt, "001-a"), { git: "commit disabled" });
      assert.equal(revParse(wt, "HEAD"), before);
      assert.equal(get(wt, "agents.git.commit"), "false");
    });
  });

  test("a local file created after the worktree still applies in it", () => {
    withTempDir((cwd) => {
      project(cwd, {});
      const wt = startWorktree(cwd, "001-a");
      json(cwd, LOCAL, { agents: { commitTrailer: "Assisted-By: late <l@example.test>" } });
      assertOk(commit(wt, "001-a"));
      assert.match(git(wt, ["log", "-1", "--format=%B"]).stdout, /^Assisted-By: late <l@example\.test>$/m);
    });
  });

  test("local settings override the team both ways", () => {
    withTempDir((cwd) => {
      project(
        cwd,
        { git: { worktree: true, commit: false, push: false, pr: false }, commitTrailer: "Team: t" },
        { agents: { git: { commit: true }, commitTrailer: "Mine: m" } }
      );
      const wt = startWorktree(cwd, "001-a");
      assertOk(commit(wt, "001-a"));
      const body = git(wt, ["log", "-1", "--format=%B"]).stdout;
      assert.match(body, /^Mine: m$/m);
      assert.doesNotMatch(body, /Team: t/);
    });
  });

  test("a team key in the local file stops a git script before it acts", () => {
    withTempDir((cwd) => {
      project(cwd, {}, { agents: { baseBranch: "other" } });
      const before = git(cwd, ["for-each-ref"]).stdout;
      assertBlocked(runScript("start-task", ["001-a"], { cwd }), /agents\.baseBranch cannot be set locally/);
      assert.equal(git(cwd, ["for-each-ref"]).stdout, before);
    });
  });

  test("return-to-base removes a worktree that holds the linked local file", () => {
    withTempDir((cwd) => {
      project(cwd, {}, { agents: { git: { commit: false } } });
      // No ignore rule on the task branch: the link must still not count as work.
      git(cwd, ["rm", "-q", ".gitignore"]);
      git(cwd, ["commit", "-q", "-m", "no ignore"]);
      const wt = startWorktree(cwd, "001-a");
      assert.equal(fs.lstatSync(path.join(wt, LOCAL)).isSymbolicLink(), true);
      assertOk(runScript("return-to-base", [], { cwd: wt }), { worktree: "removed" });
      assert.equal(fs.existsSync(wt), false);
      assert.equal(fs.existsSync(path.join(cwd, LOCAL)), true);
    });
  });
});

describe("local override in other config readers", () => {
  for (const [script, args] of [
    ["next-task", []],
    ["record-change", ["001-a", "--text", "x"]],
    ["ado", ["get", "1"]],
  ]) {
    test(`${script} is BLOCKED by a team key in the local file`, () => {
      withTempDir((cwd) => {
        const tracker = { kind: "ado", organizationUrl: "https://dev.azure.com/o", project: "p" };
        project(cwd, { tracker }, { agents: { baseBranch: "other" } });
        assertBlocked(runScript(script, args, { cwd }), /agents\.baseBranch cannot be set locally/);
      });
    });
  }
});

describe("local override in a workspace", () => {
  const model = (host, value) => ({ agents: { roles: { architect: { model: { [host]: value } } } } });
  const agents = { api: model("cursor", "team").agents, web: model("cursor", "team").agents };

  test("the root file applies to every project, over each project's own config", () => {
    withWorkspace(({ root }) => {
      json(root, LOCAL, { agents: { ...model("cursor", "mine").agents, commitTrailer: "Root: r" } });
      for (const name of ["api", "web"]) {
        for (const [key, value] of [["agents.roles.architect.model.cursor", "mine"], ["agents.commitTrailer", "Root: r"]]) {
          const r = config(root, "--project", name, "get", key);
          assert.equal(r.stdout, `${value}\n`, r.stdout + r.stderr);
        }
      }
    }, agents);
  });

  test("a local file in a project is BLOCKED, whatever it sets", () => {
    withWorkspace(({ root, api }) => {
      json(api, LOCAL, { agents: { commitTrailer: "Api: a" } });
      assertBlocked(config(root, "--project", "api"), /a workspace project has no local file/);
      assert.equal(config(root, "--project", "web", "get", "agents.roles.architect.model.cursor").stdout, "team\n");
    }, agents);
  });

  test("dep-state is BLOCKED by a team key in the root file", () => {
    withWorkspace(({ root }) => {
      json(root, LOCAL, { product: "x" });
      assertBlocked(runScript("dep-state", ["api/001-a"], { cwd: root }), /product cannot be set locally/);
    }, agents);
  });

  test("the root without a project is BLOCKED", () => {
    withWorkspace(({ root }) => {
      assertBlocked(config(root), /no project selected/);
    });
  });

  test("the root file reaches the git scripts and the fan-out plan", () => {
    withWorkspace(({ root }) => {
      json(root, LOCAL, { agents: { git: { worktree: false } } });
      assertOk(runScript("fanout-plan", ["--skill", "shipit", "--keys", "web/1,api/1"], { cwd: root }), {
        mode: "sequential",
      });
      assertUnchanged(runScript("start-task", ["web/001-a"], { cwd: root }), { git: "worktree disabled" });
    });
  });

  test("a project local file stops the fan-out plan", () => {
    withWorkspace(({ root, web }) => {
      json(web, LOCAL, { product: "x" });
      assertBlocked(
        runScript("fanout-plan", ["--skill", "shipit", "--keys", "web/1,api/1"], { cwd: root }),
        /a workspace project has no local file/
      );
    });
  });
});

test("config cases: every layering in test/config-cases.json", () => {
  for (const { name, expect, error, ...layers } of require("../test/config-cases.json")) {
    if (error) {
      assert.throws(() => compose(layers), (e) => e.layer === error.file && e.key === error.key, name);
    } else {
      assert.deepEqual(compose(layers).config, expect, name);
    }
  }
});

test("every key of the config skeletons has a place in the two team files", () => {
  const leaves = (value, at) =>
    value !== null && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length
      ? Object.entries(value).flatMap(([k, v]) => leaves(v, at ? `${at}.${k}` : k))
      : [at];
  const read = (name) => require(`../references/${name}`);
  const keys = [
    ...leaves(read("harness.config.json"), ""),
    ...["harness.tracker.json", "harness.tracker.ado.json"].flatMap((f) => leaves(read(f), "agents.tracker")),
  ];
  assert.deepEqual(keys.filter((k) => !placeOf(k)), []);
});
