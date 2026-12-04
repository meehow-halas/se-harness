"use strict";

// A workspace fixture: a non-git root with seh.workspace.json and two git repos
// with their own config and base branches.

const fs = require("fs");
const path = require("path");

const { git, withTempDir, writeFile } = require("./helpers");

const BASES = { api: "trunk-a", web: "mainline-w" };
const DIRS = { api: "api", web: "apps/web" };

function writeConfig(dir, agents) {
  writeFile(dir, "harness.config.json", `${JSON.stringify({ agents }, null, 2)}\n`);
}

function initProject(dir, base, agents = {}) {
  fs.mkdirSync(dir, { recursive: true });
  git(dir, ["init", "-b", base]);
  git(dir, ["config", "user.name", "seh-test"]);
  git(dir, ["config", "user.email", "seh-test@example.com"]);
  writeFile(dir, ".gitignore", "harness.config.json\nharness.credentials.local.json\n");
  writeFile(dir, "README.md", "fixture\n");
  git(dir, ["add", ".gitignore", "README.md"]);
  git(dir, ["commit", "-m", "init"]);
  writeConfig(dir, { baseBranch: base, ...agents });
}

function register(root, projects) {
  writeFile(root, "seh.workspace.json", `${JSON.stringify({ projects })}\n`);
}

// run({ root, api, web }) with physical paths.
function withWorkspace(run, agents = {}) {
  withTempDir((tmp) => {
    const root = fs.realpathSync(tmp);
    const dirs = {};
    for (const name of Object.keys(DIRS)) {
      dirs[name] = path.join(root, DIRS[name]);
      initProject(dirs[name], BASES[name], agents[name]);
    }
    register(root, DIRS);
    run({ root, ...dirs });
  });
}

// Everything a script could change in a repo's git state.
function repoState(dir) {
  return [
    git(dir, ["for-each-ref"]).stdout,
    git(dir, ["worktree", "list"]).stdout,
    git(dir, ["status", "--porcelain", "--untracked-files=all"]).stdout,
    fs.existsSync(path.join(dir, ".git", "seh-next-task")),
  ].join("\n");
}

module.exports = { BASES, DIRS, initProject, register, repoState, withWorkspace, writeConfig };
