"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "omp-adapters.cjs");
const AGENTS_DIR = path.join(__dirname, "..", "agents");
const ROLES = ["architect", "consultant", "critic", "designer", "implementer", "reviewer"];
const OMP_TOOLS = new Set(["read", "glob", "grep", "bash", "write", "edit", "web_search"]);

// Expected OMP tool lists, written out by hand from the seh agent templates.
const EXPECTED_TOOLS = {
  architect: ["read", "glob", "grep", "web_search", "write", "edit", "bash"],
  consultant: ["read", "glob", "grep", "bash"],
  critic: ["read", "glob", "grep", "bash"],
  designer: ["read", "glob", "grep", "web_search", "write", "edit", "bash"],
  implementer: ["read", "write", "edit", "glob", "grep", "bash"],
  reviewer: ["read", "glob", "grep", "bash", "edit", "write"],
};

const SKILLS = [
  "setit",
  "planit",
  "designit",
  "doit",
  "checkit",
  "runit",
  "shipit",
  "scopeit",
  "grillit",
  "learnthelesson",
  "testit",
  "startit",
  "moveit",
];

function tmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seh-omp-ad-"));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function run(args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { status: r.status, stdout: r.stdout || "", stderr: r.stderr || "" };
}

// Splits an agent file into its frontmatter lines and body.
function parseAgent(text) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  assert.ok(m, "agent output has frontmatter:\n" + text);
  const fields = {};
  for (const line of m[1].split("\n")) {
    const kv = /^([a-z_]+):\s*(.*)$/.exec(line);
    assert.ok(kv, "frontmatter line is a key: value: " + line);
    fields[kv[1]] = kv[2];
  }
  return { fields, body: m[2] };
}

function templateBody(md) {
  const m = /^---\n[\s\S]*?\n---\n([\s\S]*)$/.exec(md);
  return m[1];
}

function templateField(md, key) {
  return new RegExp(`^${key}: (.*)$`, "m").exec(md)[1];
}

describe("omp-adapters agent", () => {
  for (const role of ROLES) {
    test(`${role}: name, description and model from input, OMP tool names, body unchanged`, () => {
      const src = fs.readFileSync(path.join(AGENTS_DIR, `${role}.md`), "utf8");
      const model = `anthropic/claude-${role}-model-7`;
      const result = run(["agent", path.join(AGENTS_DIR, `${role}.md`), "--model", model]);
      assert.equal(result.status, 0, result.stderr);

      const { fields, body } = parseAgent(result.stdout);
      assert.equal(fields.name, role);
      assert.equal(JSON.parse(fields.description), templateField(src, "description"));
      assert.equal(JSON.parse(fields.model), model);
      const tools = fields.tools.split(", ");
      assert.deepEqual(tools, EXPECTED_TOOLS[role]);
      for (const tool of tools) assert.ok(OMP_TOOLS.has(tool), tool);
      assert.equal(body, templateBody(src));
    });
  }

  for (const role of ["consultant", "critic"]) {
    test(`${role} has no edit or write tool`, () => {
      const result = run(["agent", path.join(AGENTS_DIR, role + ".md"), "--model", "m-1"]);
      const tools = parseAgent(result.stdout).fields.tools.split(", ");
      assert.equal(tools.includes("edit"), false);
      assert.equal(tools.includes("write"), false);
    });
  }

  test("WebFetch maps to read and is listed once", () => {
    tmp((dir) => {
      const file = path.join(dir, "t.md");
      fs.writeFileSync(
        file,
        "---\nname: scout\ndescription: Looks things up.\nmodel: x\ntools: WebFetch, Read, WebSearch, WebFetch\n---\nBody line.\n"
      );
      const result = run(["agent", file, "--model", "omp-model-3"]);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(parseAgent(result.stdout).fields.tools, "read, web_search");
      assert.equal(parseAgent(result.stdout).body, "Body line.\n");
    });
  });

  test("an unknown tool name is BLOCKED and exits non-zero", () => {
    tmp((dir) => {
      const file = path.join(dir, "t.md");
      fs.writeFileSync(
        file,
        "---\nname: scout\ndescription: Looks things up.\ntools: Read, Teleport\n---\nBody.\n"
      );
      const result = run(["agent", file, "--model", "omp-model-3"]);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /^BLOCKED: .*Teleport/);
      assert.equal(result.stdout, "");
    });
  });

  test("a missing --model is BLOCKED and exits non-zero", () => {
    const result = run(["agent", path.join(AGENTS_DIR, "architect.md")]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /^BLOCKED: /);
    assert.equal(result.stdout, "");
  });

  test("an empty --model is BLOCKED and exits non-zero", () => {
    const result = run(["agent", path.join(AGENTS_DIR, "architect.md"), "--model", "  "]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /^BLOCKED: /);
  });
});

describe("omp-adapters settings", () => {
  const expectedAliases = (p) => {
    const out = [];
    for (const root of ["claude", "agents"]) for (const s of SKILLS) out.push(`${root}/${p}${s}`);
    return out;
  };

  test("adds the 26 aliases for a non-default prefix and keeps user entries and other keys", () =>
    tmp((dir) => {
      const file = path.join(dir, "settings.json");
      fs.writeFileSync(
        file,
        JSON.stringify({
          theme: "dark",
          skills: { ignoredSkills: ["user-skill", "claude/mine"], enabled: true },
          zeta: [1, 2],
        })
      );
      const result = run(["settings", file, "--prefix", "zq_"]);
      assert.equal(result.status, 0, result.stderr);
      const data = JSON.parse(result.stdout);

      assert.deepEqual(Object.keys(data), ["theme", "skills", "zeta"]);
      assert.equal(data.theme, "dark");
      assert.deepEqual(data.zeta, [1, 2]);
      assert.equal(data.skills.enabled, true);
      const list = data.skills.ignoredSkills;
      assert.deepEqual(list.slice(0, 2), ["user-skill", "claude/mine"]);
      assert.deepEqual(list.slice(2).sort(), expectedAliases("zq_").sort());
      assert.equal(list.length, 28);
    }));

  test("is idempotent: rerunning on its own output gives identical bytes", () =>
    tmp((dir) => {
      const file = path.join(dir, "settings.json");
      const first = run(["settings", file, "--prefix", "zq_"]);
      assert.equal(first.status, 0, first.stderr);
      fs.writeFileSync(file, first.stdout);
      const second = run(["settings", file, "--prefix", "zq_"]);
      assert.equal(second.stdout, first.stdout);
    }));

  test("a missing file becomes a minimal object with the 26 aliases", () =>
    tmp((dir) => {
      const result = run(["settings", path.join(dir, "absent.json"), "--prefix", "k9-"]);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(JSON.parse(result.stdout), {
        skills: { ignoredSkills: expectedAliases("k9-") },
      });
    }));

  test("--old-prefix removes only the old seh aliases and keeps user entries", () =>
    tmp((dir) => {
      const file = path.join(dir, "settings.json");
      fs.writeFileSync(
        file,
        JSON.stringify({
          skills: {
            ignoredSkills: [
              "claude/_planit",
              "agents/_setit",
              "claude/_mine",
              "agents/_notes",
              "user-skill",
            ],
          },
        })
      );
      const result = run(["settings", file, "--prefix", "zq_", "--old-prefix", "_"]);
      assert.equal(result.status, 0, result.stderr);
      const list = JSON.parse(result.stdout).skills.ignoredSkills;
      assert.deepEqual(list.slice(0, 3), ["claude/_mine", "agents/_notes", "user-skill"]);
      assert.equal(list.includes("claude/_planit"), false);
      assert.equal(list.includes("agents/_setit"), false);
      assert.equal(list.filter((e) => /^(claude|agents)\/zq_/.test(e)).length, 26);
    }));

  test("aliases of the previous setup name are removed for both prefixes; user entries stay", () =>
    tmp((dir) => {
      const file = path.join(dir, "settings.json");
      fs.writeFileSync(
        file,
        JSON.stringify({
          skills: {
            ignoredSkills: [
              "claude/zq_setit-se",
              "agents/zq_setit-se",
              "claude/_setit-se",
              "agents/_setit-se",
              "claude/my-setit-se",
              "user-skill",
            ],
          },
        })
      );
      const same = run(["settings", file, "--prefix", "zq_"]);
      assert.equal(same.status, 0, same.stderr);
      const kept = JSON.parse(same.stdout).skills.ignoredSkills;
      assert.deepEqual(kept.slice(0, 4), ["claude/_setit-se", "agents/_setit-se", "claude/my-setit-se", "user-skill"]);
      assert.equal(kept.some((e) => /\/zq_setit-se$/.test(e)), false);
      const changed = run(["settings", file, "--prefix", "zq_", "--old-prefix", "_"]);
      const list = JSON.parse(changed.stdout).skills.ignoredSkills;
      assert.deepEqual(list.slice(0, 2), ["claude/my-setit-se", "user-skill"]);
      assert.equal(list.some((e) => /\/(zq_|_)setit-se$/.test(e)), false);
    }));

  test("duplicate seh aliases are written once", () =>
    tmp((dir) => {
      const file = path.join(dir, "settings.json");
      fs.writeFileSync(
        file,
        JSON.stringify({ skills: { ignoredSkills: ["claude/zq_doit", "claude/zq_doit"] } })
      );
      const list = JSON.parse(run(["settings", file, "--prefix", "zq_"]).stdout).skills.ignoredSkills;
      assert.equal(list.filter((e) => e === "claude/zq_doit").length, 1);
      assert.equal(list.length, 26);
    }));

  test("invalid JSON is BLOCKED and exits non-zero", () =>
    tmp((dir) => {
      const file = path.join(dir, "settings.json");
      fs.writeFileSync(file, "{ not json");
      const result = run(["settings", file, "--prefix", "zq_"]);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /^BLOCKED: .*invalid JSON/);
      assert.equal(fs.readFileSync(file, "utf8"), "{ not json");
    }));

  test("a non-array ignoredSkills is BLOCKED and exits non-zero", () =>
    tmp((dir) => {
      const file = path.join(dir, "settings.json");
      fs.writeFileSync(file, JSON.stringify({ skills: { ignoredSkills: "doit" } }));
      const result = run(["settings", file, "--prefix", "zq_"]);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /^BLOCKED: .*ignoredSkills/);
    }));
});

describe("omp-adapters agent-command", () => {
  const MARK = "Host: `omp` (agent command written by ";

  for (const role of ROLES) {
    test(`${role}: command names the agent, carries its description and the user's arguments`, () => {
      const file = path.join(AGENTS_DIR, `${role}.md`);
      const result = run(["agent-command", file]);
      assert.equal(result.status, 0, result.stderr);
      const { fields, body } = parseAgent(result.stdout);
      assert.deepEqual(Object.keys(fields), ["description"]);
      assert.equal(JSON.parse(fields.description), templateField(fs.readFileSync(file, "utf8"), "description"));
      assert.ok(body.includes(`Launch the agent \`${role}\` with the task tool`), body);
      assert.match(body, /\$ARGUMENTS/);
      assert.ok(body.split("\n").some((line) => line.startsWith(MARK)), body);
    });
  }

  test("name and a description with colon and quotes come from the template", () =>
    tmp((dir) => {
      const file = path.join(dir, "other.md");
      fs.writeFileSync(file, '---\nname: scout\ndescription: Finds: "things" and more.\n---\nBody.\n');
      const result = run(["agent-command", file]);
      assert.equal(result.status, 0, result.stderr);
      const { fields, body } = parseAgent(result.stdout);
      assert.equal(JSON.parse(fields.description), 'Finds: "things" and more.');
      assert.ok(body.includes("Launch the agent `scout`"), body);
    }));

  for (const [missing, frontmatter] of [
    ["name", "description: x"],
    ["description", "name: scout"],
  ]) {
    test(`a template without ${missing} is BLOCKED`, () =>
      tmp((dir) => {
        const file = path.join(dir, "t.md");
        fs.writeFileSync(file, `---\n${frontmatter}\n---\nBody.\n`);
        const result = run(["agent-command", file]);
        assert.equal(result.status, 1);
        assert.match(result.stderr, new RegExp(`^BLOCKED: .*${missing}`));
        assert.equal(result.stdout, "");
      }));
  }

  test("--target on a user's file is BLOCKED and leaves it unchanged", () =>
    tmp((dir) => {
      const target = path.join(dir, "architect.md");
      const mine = `---\ndescription: mine\n---\nNot seh. Mentions ${MARK}in the middle. $ARGUMENTS\n`;
      fs.writeFileSync(target, mine);
      const result = run(["agent-command", path.join(AGENTS_DIR, "architect.md"), "--target", target]);
      assert.equal(result.status, 1);
      assert.equal(result.stderr, `BLOCKED: ${target} is not a seh agent command\n`);
      assert.equal(result.stdout, "");
      assert.equal(fs.readFileSync(target, "utf8"), mine);
    }));

  test("--target on a seh command (any prefix) or a missing path prints the command", () =>
    tmp((dir) => {
      const source = path.join(AGENTS_DIR, "critic.md");
      const plain = run(["agent-command", source]).stdout;
      const absent = run(["agent-command", source, "--target", path.join(dir, "absent.md")]);
      assert.equal(absent.status, 0, absent.stderr);
      assert.equal(absent.stdout, plain);
      const target = path.join(dir, "critic.md");
      fs.writeFileSync(target, `old body\r\n\r\n${MARK}/zz_setit).\r\n`);
      const existing = run(["agent-command", source, "--target", target]);
      assert.equal(existing.status, 0, existing.stderr);
      assert.equal(existing.stdout, plain);
    }));
});

describe("hosts.json agentCommands", () => {
  test("only the omp row asks for agent commands", () => {
    const { hosts } = JSON.parse(fs.readFileSync(path.join(__dirname, "hosts.json"), "utf8"));
    assert.deepEqual(
      hosts.filter((h) => h.agentCommands === true).map((h) => h.id),
      ["omp"]
    );
  });
});
