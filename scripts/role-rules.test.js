"use strict";

// Each role file gives the command that reads its own agents.roles.<role>.rules.
// The tests run that command as the installed file writes it.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const { agentToToml } = require("../references/codex-adapters.cjs");
const { agentToMd } = require("../references/omp-adapters.cjs");
const { REPO_ROOT, runCli, withTempDir } = require("../test/helpers");
const { withArtifacts, writeConfig, writeProjectConfig } = require("../test/workspace");

const ROLES = ["architect", "designer", "critic", "implementer", "consultant", "reviewer"];
const READ = /`(\.seh\/scripts\/config (?:--project <name> )?get agents\.roles\.[a-z]+\.rules)`/g;

const rolesWith = (value) =>
  Object.fromEntries(ROLES.map((role) => [role, { rules: value(role) }]));

function install(dir) {
  const result = runCli(["install"], { cwd: dir, packageRoot: REPO_ROOT });
  assert.equal(result.status, 0, result.stderr);
}

const roleFile = (root, role) => fs.readFileSync(path.join(root, ".seh", "agents", `${role}.md`), "utf8");

function reads(text, { workspace }) {
  return [...text.matchAll(READ)].map((m) => m[1]).filter((cmd) => cmd.includes("--project") === workspace);
}

// The one read the role file gives for this layout, run from <root>.
function runRead(root, role, project) {
  const found = reads(roleFile(root, role), { workspace: Boolean(project) });
  assert.equal(found.length > 0, true, `${role}.md gives no rules read${project ? " for a workspace" : ""}`);
  assert.equal(new Set(found).size, 1, `${role}.md gives differing reads`);
  const command = found[0].replace("<name>", project);
  return spawnSync("sh", ["-c", command], { cwd: root, encoding: "utf8" });
}

test("each installed role file reads its own rule, as a string and as a list", () => {
  withTempDir((dir) => {
    install(dir);
    writeConfig(dir, { roles: rolesWith((role) => `only for ${role}`) });
    for (const role of ROLES) {
      const result = runRead(dir, role);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout.trim(), `only for ${role}`);
    }
    writeConfig(dir, { roles: rolesWith((role) => [`first ${role}`, `second ${role}`]) });
    for (const role of ROLES) {
      assert.deepEqual(JSON.parse(runRead(dir, role).stdout), [`first ${role}`, `second ${role}`]);
    }
  });
});

test("an unset rules key prints nothing and exits 3 for each role", () => {
  withTempDir((dir) => {
    install(dir);
    writeConfig(dir, {});
    for (const role of ROLES) {
      const result = runRead(dir, role);
      assert.deepEqual([result.status, result.stdout], [3, ""], `${role}: ${result.stderr}`);
    }
  });
});

test("in a workspace with artifacts each role gets the shared then its project's rule", () => {
  withArtifacts(({ root, art }) => {
    install(root);
    writeConfig(root, { roles: rolesWith((role) => [`shared ${role}`]) });
    for (const name of ["api", "web"]) {
      writeProjectConfig(art[name], { roles: rolesWith((role) => `${name} ${role}`) });
    }
    for (const name of ["api", "web"]) {
      for (const role of ROLES) {
        const result = runRead(root, role, name);
        assert.equal(result.status, 0, result.stderr);
        assert.deepEqual(JSON.parse(result.stdout), [`shared ${role}`, `${name} ${role}`]);
      }
    }
  });
});

test("the generated Codex and OMP forms carry the same reads and a shell", () => {
  for (const role of ROLES) {
    const md = fs.readFileSync(path.join(REPO_ROOT, "agents", `${role}.md`), "utf8");
    const omp = agentToMd(md, { model: "m" });
    for (const form of [agentToToml(md), omp]) {
      for (const workspace of [false, true]) {
        const expected = reads(md, { workspace });
        assert.notEqual(expected.length, 0, `${role}.md gives no rules read`);
        assert.deepEqual(reads(form, { workspace }), expected);
      }
    }
    assert.match(omp, /^tools: .*\bbash\b/m, `${role} cannot run the read`);
  }
});
