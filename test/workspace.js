"use strict";

// A workspace fixture: a non-git root with seh.workspace.json and two git repos
// with their own config and base branches.

const fs = require("fs");
const path = require("path");

const { git, withTempDir, writeFile } = require("./helpers");

const BASES = { api: "trunk-a", web: "mainline-w" };
const DIRS = { api: "api", web: "apps/web" };

function writeConfig(dir, agents, file = "harness.config.json") {
  writeFile(dir, file, `${JSON.stringify({ agents }, null, 2)}\n`);
}

// The project file of a workspace with artifacts, in the artifacts dir <dir>.
function writeProjectConfig(dir, agents) {
  writeConfig(dir, agents, "harness.config.project.json");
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

// Not the default name, so a script that hardcodes "projects" fails.
const ARTIFACTS = "seh-files";
const SEH_BASE = "notes-s";

// A workspace with artifacts: the root is a git repo that holds the seh files of
// both projects. The projects hold code, a CHANGELOG.md and an AGENTS.md of their
// own and ignore nothing, so any seh file that reaches them shows.
// run({ root, api, web, art: { api, web } }) with physical paths.
function withArtifacts(run, agents = {}) {
  withTempDir((tmp) => {
    const root = fs.realpathSync(tmp);
    const dirs = {};
    const art = {};
    git(root, ["init", "-b", SEH_BASE]);
    git(root, ["config", "user.name", "seh-test"]);
    git(root, ["config", "user.email", "seh-test@example.com"]);
    for (const name of Object.keys(DIRS)) {
      const dir = (dirs[name] = path.join(root, DIRS[name]));
      fs.mkdirSync(dir, { recursive: true });
      git(dir, ["init", "-b", BASES[name]]);
      git(dir, ["config", "user.name", "seh-test"]);
      git(dir, ["config", "user.email", "seh-test@example.com"]);
      writeFile(dir, "README.md", "fixture\n");
      writeFile(dir, "CHANGELOG.md", `# ${name} releases\n`);
      writeFile(dir, "AGENTS.md", `# ${name} rules\n`);
      git(dir, ["add", "."]);
      git(dir, ["commit", "-m", "init"]);
      art[name] = path.join(root, ARTIFACTS, name);
      writeProjectConfig(art[name], { baseBranch: BASES[name], ...agents[name] });
    }
    writeFile(root, "seh.workspace.json", `${JSON.stringify({ artifacts: { dir: ARTIFACTS }, projects: DIRS })}\n`);
    writeConfig(root, {});
    writeFile(root, ".gitignore", Object.values(DIRS).map((d) => `/${d}/\n`).join(""));
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "seh"]);
    run({ root, ...dirs, art });
  });
}

// The layouts a project without its own repo can be in.
const PLAIN_LAYOUTS = {
  "a root that is no repo, with artifacts": { artifacts: true, rootRepo: false },
  "a root that is a repo, with artifacts": { artifacts: true, rootRepo: true },
  "a root that is no repo, without artifacts": { artifacts: false, rootRepo: false },
  "a root that is a repo, without artifacts": { artifacts: false, rootRepo: true },
};

// A workspace whose projects in <plain> have no git repo. run() gets
// { root, api, web, art, config(name, agents) }: art is where the seh files of
// each project are, config writes that project's own config file.
function withPlainProjects({ artifacts, rootRepo }, run, { agents = {}, plain = ["api"] } = {}) {
  const setup = artifacts ? withArtifacts : withWorkspace;
  setup((ctx) => {
    for (const name of plain) fs.rmSync(path.join(ctx[name], ".git"), { recursive: true });
    if (artifacts && !rootRepo) fs.rmSync(path.join(ctx.root, ".git"), { recursive: true });
    const art = ctx.art || { api: ctx.api, web: ctx.web };
    const config = (name, own) =>
      artifacts
        ? writeProjectConfig(art[name], { baseBranch: BASES[name], ...own })
        : writeConfig(art[name], { baseBranch: BASES[name], ...own });
    for (const name of plain) config(name, { baseBranch: "", ...agents[name] });
    if (!artifacts && rootRepo) {
      git(ctx.root, ["init", "-b", "own-root-s"]);
      git(ctx.root, ["config", "user.name", "seh-test"]);
      git(ctx.root, ["config", "user.email", "seh-test@example.com"]);
    }
    run({ ...ctx, art, config });
  }, agents);
}

// The refs, HEAD, index and config of a workspace root, as far as a script could change them.
const rootState = (dir) =>
  [["for-each-ref"], ["rev-parse", "--symbolic-full-name", "HEAD"], ["rev-parse", "HEAD"], ["ls-files", "-s"], ["config", "--local", "--list"]]
    .map((args) => git(dir, args).stdout)
    .join("\n--\n");

// Everything a script could change in a repo's git state.
function repoState(dir) {
  return [
    git(dir, ["for-each-ref"]).stdout,
    git(dir, ["worktree", "list"]).stdout,
    git(dir, ["status", "--porcelain", "--untracked-files=all"]).stdout,
    fs.existsSync(path.join(dir, ".git", "seh-next-task")),
  ].join("\n");
}

module.exports = {
  ARTIFACTS,
  BASES,
  DIRS,
  PLAIN_LAYOUTS,
  SEH_BASE,
  initProject,
  register,
  repoState,
  rootState,
  withArtifacts,
  withPlainProjects,
  withWorkspace,
  writeConfig,
  writeProjectConfig,
};
