#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { ownSeh } = require("../scripts/workspace.cjs");

const PACKAGE_ROOT = path.resolve(__dirname, "..");
const PAYLOAD_DIRS = [
  "agents",
  "packs",
  "skills",
  "brainstorm",
  "references",
  "scripts",
];
const SETUP_SKILL = "setit";
// Earlier names of the setup skill; install and uninstall remove them.
const PREVIOUS_SETUP_SKILLS = ["setit-se"];
const DEFAULT_PREFIX = "_";
const PREFIX_FILE = "PREFIX";
const PREFIX_TOKEN = "{{prefix}}";
const PREFIX_PATTERN = /^[A-Za-z0-9_-]*$/;
const HOSTS_FILE = "hosts.json";
const CHECK_UPDATE_SCRIPT = ".seh/scripts/check-update";
const GATE_SCRIPT = ".seh/scripts/run-gate";
const OPENCODE_PLUGIN_SRC = path.join("references", "opencode-check-update.js");
const OMP_EXTENSION_SRC = path.join("references", "omp-check-update.js");
const HOST_COMMAND_SRC = path.join("references", "host-command.md");
function ignoreEntry(line) {
  return { line, alreadyPresent: new Set([line, `/${line}`]) };
}
// `.seh/` is committed (vendored, pinned per repo). Only per-clone state is ignored.
const SEH_TREE_FORMS = new Set([".seh", ".seh/", "/.seh", "/.seh/"]);
const GITIGNORE_ENTRIES = [
  ignoreEntry(".seh/local/"),
  {
    line: "harness.credentials.local.json",
    alreadyPresent: new Set([
      "harness.credentials.local.json",
      "/harness.credentials.local.json",
    ]),
  },
  ignoreEntry("harness.config.local.json"),
];

function usage() {
  return [
    "Usage: seh <install|uninstall> [--prefix P]",
    "  --prefix P   (install) prefix for installed skill names, default: .seh/PREFIX if present, else _ (/_setit). \"\" for none",
  ].join("\n");
}

function parseArgs(argv) {
  const out = { command: argv[0], prefix: undefined };
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--prefix" || arg.startsWith("--prefix=")) {
      let value;
      if (arg === "--prefix") {
        value = argv[++i];
        if (value === undefined) {
          return { error: 'seh: --prefix needs a value (use --prefix "" for no prefix)' };
        }
      } else {
        value = arg.slice("--prefix=".length);
      }
      if (!PREFIX_PATTERN.test(value)) {
        return { error: "seh: --prefix may contain only letters, digits, _ and -" };
      }
      out.prefix = value;
    } else {
      return { error: null };
    }
  }
  return out;
}

function resolveCtx(ctx) {
  return {
    cwd: (ctx && ctx.cwd) || process.cwd(),
    packageRoot: (ctx && ctx.packageRoot) || PACKAGE_ROOT,
  };
}

function packageVersion(packageRoot) {
  const pkgPath = path.join(packageRoot, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  return String(pkg.version);
}

function posixJoin(rel) {
  return path.join(...String(rel).split("/").filter(Boolean));
}

function loadHosts(packageRoot) {
  const hostsPath = path.join(packageRoot, "references", HOSTS_FILE);
  if (!fs.existsSync(hostsPath)) {
    console.error("seh: missing package file at references/hosts.json");
    process.exit(1);
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(hostsPath, "utf8"));
  } catch {
    console.error("seh: invalid JSON at references/hosts.json");
    process.exit(1);
  }
  if (!Array.isArray(data.hosts) || data.hosts.length === 0) {
    console.error("seh: references/hosts.json has no hosts");
    process.exit(1);
  }
  for (const host of data.hosts) {
    if (!host || typeof host.skillsDir !== "string" || host.skillsDir === "") {
      console.error("seh: references/hosts.json host is missing skillsDir");
      process.exit(1);
    }
    if (
      host.commandsDir !== undefined &&
      host.commandsDir !== null &&
      (typeof host.commandsDir !== "string" || host.commandsDir === "")
    ) {
      console.error(
        "seh: references/hosts.json host commandsDir must be a non-empty string or null"
      );
      process.exit(1);
    }
    if (
      host.hooksMatcher !== undefined &&
      (typeof host.hooksMatcher !== "string" || host.hooksMatcher === "")
    ) {
      console.error(
        "seh: references/hosts.json host hooksMatcher must be a non-empty string"
      );
      process.exit(1);
    }
    if (host.hooksFile) {
      if (
        typeof host.hooksFile !== "string" ||
        typeof host.hooksShape !== "string" ||
        host.hooksFile === "" ||
        host.hooksShape === ""
      ) {
        console.error(
          "seh: references/hosts.json host hooksFile needs hooksShape"
        );
        process.exit(1);
      }
      if (
        host.hooksShape !== "opencode-plugin" &&
        host.hooksShape !== "omp-extension" &&
        (typeof host.hooksEvent !== "string" || host.hooksEvent === "")
      ) {
        console.error(
          "seh: references/hosts.json host hooksFile needs hooksEvent and hooksShape"
        );
        process.exit(1);
      }
    }
  }
  return data.hosts;
}

function setupSkillDir(cwd, host, prefix, name = SETUP_SKILL) {
  return path.join(cwd, posixJoin(host.skillsDir), `${prefix}${name}`);
}

// Hosts whose slash commands are not skills (OpenCode) get a command file
// that loads the skill. Null when the row has no commandsDir.
function setupCommandFile(cwd, host, prefix, name = SETUP_SKILL) {
  if (!host.commandsDir) {
    return null;
  }
  return path.join(cwd, posixJoin(host.commandsDir), `${prefix}${name}.md`);
}

// Removes the setup skill and its command file under one name. True when
// something was there.
function removeSetupSkill(cwd, host, prefix, name) {
  let removed = false;
  for (const target of [setupSkillDir(cwd, host, prefix, name), setupCommandFile(cwd, host, prefix, name)]) {
    if (!target) {
      continue;
    }
    removed = fs.existsSync(target) || removed;
    fs.rmSync(target, { recursive: true, force: true });
    pruneEmptyAncestors(path.dirname(target), cwd);
  }
  return removed;
}

function frontmatterField(text, field) {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!block) {
    return "";
  }
  const line = new RegExp(`^${field}:[ \\t]*(.*)$`, "m").exec(block[1]);
  return line ? line[1].trim() : "";
}

function renderHostCommand(template, { prefix, name, description, host }) {
  return template
    .split("{{host}}").join(host)
    .split("{{description}}").join(description)
    .split("{{name}}").join(name)
    .split(PREFIX_TOKEN).join(prefix);
}

function readHostCommandTemplate(packageRoot) {
  const src = path.join(packageRoot, HOST_COMMAND_SRC);
  if (!fs.existsSync(src)) {
    console.error("seh install: missing package file at references/host-command.md");
    process.exit(1);
  }
  return fs.readFileSync(src, "utf8");
}

function isPackageTestFile(filePath) {
  return /\.test\.[cm]?js$/.test(filePath);
}

function renderTokens(tree, prefix) {
  for (const entry of fs.readdirSync(tree, { withFileTypes: true })) {
    const full = path.join(tree, entry.name);
    if (entry.isDirectory()) {
      renderTokens(full, prefix);
    } else if (entry.isFile()) {
      const buf = fs.readFileSync(full);
      if (buf.includes(0)) {
        continue;
      }
      const text = buf.toString("utf8");
      if (text.includes(PREFIX_TOKEN)) {
        fs.writeFileSync(full, text.split(PREFIX_TOKEN).join(prefix));
      }
    }
  }
}

const INVOKE_SKILLS = ["setit", "planit", "designit", "doit", "checkit", "runit", "shipit", "scopeit", "grillit", "learnthelesson", "testit", "startit", "moveit"];

// Skills and messages name what the user types as `/<prefix><skill>`. A host
// whose row has another `invokePrefix` (Codex: `$`) gets that character instead.
function rewriteInvocations(tree, prefix, invokePrefix) {
  if (!invokePrefix || invokePrefix === "/") {
    return;
  }
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(^|[^A-Za-z0-9_.\\-/])/(${escaped}(?:${INVOKE_SKILLS.join("|")}))(?![A-Za-z0-9_-])`, "gm");
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && /\.(md|yaml|yml|toml)$/.test(entry.name)) {
        const text = fs.readFileSync(full, "utf8");
        const next = text.replace(pattern, (_m, lead, name) => `${lead}${invokePrefix}${name}`);
        if (next !== text) {
          fs.writeFileSync(full, next);
        }
      }
    }
  };
  walk(tree);
}

function copyTree(src, dest, prefix) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, {
    recursive: true,
    force: true,
    filter: (from) => !isPackageTestFile(from),
  });
  if (prefix !== undefined) {
    renderTokens(dest, prefix);
  }
}

// Frontmatter `name` becomes the slash command, so it must be prefix + name.
function renameSkill(skillDir, installedName) {
  const file = path.join(skillDir, "SKILL.md");
  if (!fs.existsSync(file)) {
    return;
  }
  const text = fs.readFileSync(file, "utf8");
  fs.writeFileSync(
    file,
    text.replace(/^(---\r?\n[\s\S]*?^name:)[^\n]*$/m, `$1 ${installedName}`)
  );
}

function readPrefix(sehDir) {
  try {
    return fs.readFileSync(path.join(sehDir, PREFIX_FILE), "utf8").split(/\r?\n/)[0];
  } catch {
    return DEFAULT_PREFIX;
  }
}

function gitignorePattern(line) {
  const trimmed = String(line).trim();
  if (trimmed === "" || trimmed.startsWith("#")) {
    return "";
  }
  return trimmed;
}

function gitignoreHasEntry(contents, alreadyPresent) {
  return String(contents)
    .split(/\r?\n/)
    .some((line) => alreadyPresent.has(gitignorePattern(line)));
}

function gitignoreOwnedBody(entries) {
  return entries.map((entry) => `${entry.line}\n`).join("");
}

// The live agent files carry the user's role models, so every one of them stays
// out of git.
function agentIgnoreEntries(packageRoot, hosts) {
  const dir = path.join(packageRoot, "agents");
  const roles = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((name) => name.endsWith(".md")).map((name) => name.slice(0, -3)).sort()
    : [];
  return hosts
    .filter((host) => host.agentsDir)
    .flatMap((host) => {
      const ext = host.agentFormat === "codex-toml" ? "toml" : "md";
      return roles.map((role) => ignoreEntry(`${host.agentsDir}/${role}.${ext}`));
    });
}

// Older installs ignored the whole `.seh/` tree. Drop exactly those lines (the
// forms in SEH_TREE_FORMS), keep every other line byte for byte, and warn about
// any other rule that still ignores `.seh/` files.
function ensureGitignore(cwd, agentEntries) {
  const entries = [...GITIGNORE_ENTRIES, ...agentEntries];
  const gitignorePath = path.join(cwd, ".gitignore");
  if (!fs.existsSync(gitignorePath)) {
    fs.writeFileSync(gitignorePath, gitignoreOwnedBody(entries));
    return;
  }
  const original = fs.readFileSync(gitignorePath, "utf8");
  const lines = original.split("\n");
  const kept = lines.filter((line) => !SEH_TREE_FORMS.has(gitignorePattern(line)));
  const removed = kept.length !== lines.length;
  let contents = kept.join("\n");
  const missing = entries.filter(
    (entry) => !gitignoreHasEntry(contents, entry.alreadyPresent)
  );
  if (missing.length > 0) {
    const prefix = contents.length === 0 || contents.endsWith("\n") ? "" : "\n";
    const added = missing.map((entry) => `${entry.line}\n`).join("");
    contents = `${contents}${prefix}${added}`;
  }
  if (contents !== original) {
    fs.writeFileSync(gitignorePath, contents);
  }
  if (removed) {
    console.log("seh install: removed `.seh/` from .gitignore; `.seh/` is committed now, add it to your commit");
  }
  for (const line of kept) {
    const pattern = gitignorePattern(line);
    if (/^\/?\.seh\b/.test(pattern) && !/^\/?\.seh\/local(\/|$)/.test(pattern)) {
      console.log(`seh install: warning: .gitignore line \`${pattern}\` still ignores .seh/ files; .seh/ is meant to be committed, review it`);
    }
  }
}

function checkUpdateCommand(host) {
  const arg = host.hooksHostArg || host.id;
  return `${CHECK_UPDATE_SCRIPT} --host ${arg}`;
}

function commandLooksLikeCheckUpdate(command) {
  return String(command || "").includes(CHECK_UPDATE_SCRIPT);
}

function hooksFilePath(cwd, host) {
  return path.join(cwd, posixJoin(host.hooksFile));
}

function readJsonFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }
  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (raw === "") {
    return {};
  }
  return JSON.parse(raw);
}

function writeJsonFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
}

function eventList(data, eventName) {
  if (!data.hooks || typeof data.hooks !== "object" || Array.isArray(data.hooks)) {
    data.hooks = {};
  }
  if (!Array.isArray(data.hooks[eventName])) {
    data.hooks[eventName] = [];
  }
  return data.hooks[eventName];
}

// Run-gate hooks (hosts.json gateHooks: run-gate subcommand -> host event, in the
// hook file of the host's hooksShape). gateCommandPrefix is the command's
// directory part: Claude Code quotes its project variable so the hook still
// works when the session's directory moves.
function gateCommand(host, subcommand) {
  const arg = host.hooksHostArg || host.id;
  return `${host.gateCommandPrefix || ""}${GATE_SCRIPT} ${subcommand} --host ${arg}`;
}

function isGateHook(hook) {
  return Boolean(hook) && String(hook.command || "").includes(GATE_SCRIPT);
}

// Hook entries of one event, in the host's shape: nested (hooks: [..]) or flat.
function gateEntries(list, host) {
  return host.hooksShape === "cursor-flat"
    ? list.filter(isGateHook)
    : list.filter((entry) => entry && Array.isArray(entry.hooks) && entry.hooks.some(isGateHook));
}

function ensureGateHooks(data, host) {
  for (const [subcommand, eventName] of Object.entries(host.gateHooks || {})) {
    const list = eventList(data, eventName);
    if (gateEntries(list, host).length > 0) {
      continue;
    }
    const command = gateCommand(host, subcommand);
    list.push(
      host.hooksShape === "cursor-flat"
        ? { command, timeout: 10 }
        : { hooks: [{ type: "command", command }] }
    );
  }
}

function removeGateHooks(data, host) {
  if (!data.hooks || typeof data.hooks !== "object") {
    return;
  }
  for (const eventName of Object.values(host.gateHooks || {})) {
    if (!Array.isArray(data.hooks[eventName])) {
      continue;
    }
    data.hooks[eventName] = data.hooks[eventName]
      .map((entry) => {
        if (host.hooksShape === "cursor-flat") {
          return isGateHook(entry) ? null : entry;
        }
        if (!entry || !Array.isArray(entry.hooks) || !entry.hooks.some(isGateHook)) {
          return entry;
        }
        const hooks = entry.hooks.filter((hook) => !isGateHook(hook));
        return hooks.length === 0 ? null : { ...entry, hooks };
      })
      .filter(Boolean);
  }
}

// A host whose hooks are a plugin or extension file gets a second file for the
// run gate (hosts.json gateFile, copied from gateSource). A file with the marker
// is seh's, of any version: install replaces it, uninstall removes it. Any other
// file at that path belongs to the user and is left alone.
const GATE_MARKER = "seh-managed: run-gate";

function isSehGateFile(file) {
  return fs.existsSync(file) && fs.readFileSync(file, "utf8").split(/\r?\n/).slice(0, 5).some((l) => l.includes(GATE_MARKER));
}

function ensureGateFile(cwd, host, packageRoot) {
  if (!host.gateFile) {
    return;
  }
  const src = path.join(packageRoot, posixJoin(host.gateSource));
  if (!fs.existsSync(src)) {
    console.error(`seh install: missing package file at ${host.gateSource}`);
    process.exit(1);
  }
  const dest = path.join(cwd, posixJoin(host.gateFile));
  if (fs.existsSync(dest) && !isSehGateFile(dest)) {
    console.log(`seh install: ${host.gateFile} is not seh's file; left unchanged`);
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function removeGateFile(cwd, host, packageRoot) {
  if (!host.gateFile) {
    return;
  }
  const file = path.join(cwd, posixJoin(host.gateFile));
  if (isSehGateFile(file)) {
    fs.rmSync(file, { force: true });
    pruneEmptyAncestors(path.dirname(file), cwd);
  }
}

function claudeEntryHasCheckUpdate(entry) {
  if (!entry || typeof entry !== "object") {
    return false;
  }
  if (commandLooksLikeCheckUpdate(entry.command)) {
    return true;
  }
  if (!Array.isArray(entry.hooks)) {
    return false;
  }
  return entry.hooks.some(
    (hook) => hook && commandLooksLikeCheckUpdate(hook.command)
  );
}

function ensureClaudeHook(data, eventName, command, matcher) {
  const list = eventList(data, eventName);
  if (list.some(claudeEntryHasCheckUpdate)) {
    return;
  }
  list.push({
    matcher: matcher || "startup",
    hooks: [{ type: "command", command }],
  });
}

function stripClaudeCheckUpdate(entry) {
  if (!entry || typeof entry !== "object") {
    return entry;
  }
  if (commandLooksLikeCheckUpdate(entry.command)) {
    return null;
  }
  if (!Array.isArray(entry.hooks)) {
    return entry;
  }
  const hooks = entry.hooks.filter(
    (hook) => !(hook && commandLooksLikeCheckUpdate(hook.command))
  );
  if (hooks.length === 0) {
    return null;
  }
  return { ...entry, hooks };
}

function removeClaudeHook(data, eventName) {
  if (!data.hooks || typeof data.hooks !== "object") {
    return;
  }
  if (!Array.isArray(data.hooks[eventName])) {
    return;
  }
  data.hooks[eventName] = data.hooks[eventName]
    .map(stripClaudeCheckUpdate)
    .filter(Boolean);
}

function ensureCursorHook(data, eventName, command) {
  if (data.version == null) {
    data.version = 1;
  }
  const list = eventList(data, eventName);
  if (list.some((entry) => commandLooksLikeCheckUpdate(entry && entry.command))) {
    return;
  }
  list.push({ command, timeout: 5 });
}

function removeCursorHook(data, eventName) {
  if (data.version == null) {
    data.version = 1;
  }
  if (!data.hooks || typeof data.hooks !== "object") {
    return;
  }
  if (!Array.isArray(data.hooks[eventName])) {
    return;
  }
  data.hooks[eventName] = data.hooks[eventName].filter(
    (entry) => !commandLooksLikeCheckUpdate(entry && entry.command)
  );
}

function pruneEmptyHookLists(data) {
  if (!data.hooks || typeof data.hooks !== "object") {
    return;
  }
  for (const key of Object.keys(data.hooks)) {
    if (Array.isArray(data.hooks[key]) && data.hooks[key].length === 0) {
      delete data.hooks[key];
    }
  }
  if (Object.keys(data.hooks).length === 0) {
    delete data.hooks;
  }
}

function hooksFileIsDisposable(data, shape) {
  const keys = Object.keys(data);
  if (shape === "cursor-flat") {
    return keys.every((key) => key === "hooks" || key === "version");
  }
  return keys.every((key) => key === "hooks");
}

function opencodePluginSource(packageRoot) {
  return path.join(packageRoot, OPENCODE_PLUGIN_SRC);
}

function ensureOpencodePlugin(cwd, host, packageRoot) {
  const src = opencodePluginSource(packageRoot);
  if (!fs.existsSync(src)) {
    console.error(
      "seh install: missing package file at references/opencode-check-update.js"
    );
    process.exit(1);
  }
  const dest = hooksFilePath(cwd, host);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function ompExtensionSource(packageRoot) {
  return path.join(packageRoot, OMP_EXTENSION_SRC);
}

// Whether the file at `filePath` is byte-for-byte the packaged template, i.e. one
// seh wrote. Anything else at that path belongs to the user.
function isSehOmpExtension(filePath, src) {
  return (
    fs.existsSync(filePath) &&
    fs.existsSync(src) &&
    fs.readFileSync(filePath).equals(fs.readFileSync(src))
  );
}

function ensureOmpExtension(cwd, host, packageRoot) {
  const src = ompExtensionSource(packageRoot);
  if (!fs.existsSync(src)) {
    console.error(
      "seh install: missing package file at references/omp-check-update.js"
    );
    process.exit(1);
  }
  const dest = hooksFilePath(cwd, host);
  if (fs.existsSync(dest) && !isSehOmpExtension(dest, src)) {
    console.log(
      `seh install: ${host.hooksFile} is not seh's file; left unchanged`
    );
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function ensureHostHook(cwd, host, packageRoot) {
  if (!host.hooksFile) {
    return;
  }
  if (host.hooksShape === "opencode-plugin") {
    ensureOpencodePlugin(cwd, host, packageRoot);
    return;
  }
  if (host.hooksShape === "omp-extension") {
    ensureOmpExtension(cwd, host, packageRoot);
    return;
  }
  const filePath = hooksFilePath(cwd, host);
  let data;
  try {
    data = readJsonFile(filePath) || {};
  } catch {
    console.error(`seh install: invalid JSON at ${host.hooksFile}`);
    process.exit(1);
  }
  const command = checkUpdateCommand(host);
  if (host.hooksShape === "cursor-flat") {
    ensureCursorHook(data, host.hooksEvent, command);
    ensureGateHooks(data, host);
  } else if (host.hooksShape === "claude-nested") {
    ensureClaudeHook(data, host.hooksEvent, command, host.hooksMatcher);
    ensureGateHooks(data, host);
  } else {
    console.error(
      `seh: references/hosts.json unknown hooksShape ${host.hooksShape}`
    );
    process.exit(1);
  }
  writeJsonFile(filePath, data);
}

function removeHostHook(cwd, host, packageRoot) {
  if (!host.hooksFile) {
    return;
  }
  const filePath = hooksFilePath(cwd, host);
  if (!fs.existsSync(filePath)) {
    return;
  }
  if (host.hooksShape === "opencode-plugin") {
    fs.rmSync(filePath, { force: true });
    pruneEmptyAncestors(path.dirname(filePath), cwd);
    return;
  }
  if (host.hooksShape === "omp-extension") {
    if (isSehOmpExtension(filePath, ompExtensionSource(packageRoot))) {
      fs.rmSync(filePath, { force: true });
      pruneEmptyAncestors(path.dirname(filePath), cwd);
    }
    return;
  }
  let data;
  try {
    data = readJsonFile(filePath) || {};
  } catch {
    return;
  }
  if (host.hooksShape === "cursor-flat") {
    removeCursorHook(data, host.hooksEvent);
    removeGateHooks(data, host);
  } else if (host.hooksShape === "claude-nested") {
    removeClaudeHook(data, host.hooksEvent);
    removeGateHooks(data, host);
  }
  pruneEmptyHookLists(data);
  if (hooksFileIsDisposable(data, host.hooksShape) && !data.hooks) {
    fs.rmSync(filePath, { force: true });
    pruneEmptyAncestors(path.dirname(filePath), cwd);
    return;
  }
  writeJsonFile(filePath, data);
}

function pruneEmptyAncestors(startDir, cwd) {
  const root = path.resolve(cwd);
  let dir = path.resolve(startDir);
  while (dir.startsWith(root + path.sep) && dir !== root) {
    if (!fs.existsSync(dir)) {
      dir = path.dirname(dir);
      continue;
    }
    const entries = fs.readdirSync(dir);
    if (entries.length > 0) {
      break;
    }
    fs.rmdirSync(dir);
    dir = path.dirname(dir);
  }
}

function install(ctx, prefixArg) {
  const { cwd, packageRoot } = resolveCtx(ctx);
  const hosts = loadHosts(packageRoot);
  const sehDir = path.join(cwd, ".seh");
  const previousPrefix = fs.existsSync(path.join(sehDir, PREFIX_FILE))
    ? readPrefix(sehDir)
    : undefined;
  // A reinstall without --prefix keeps the stored prefix, so an update does
  // not silently rename the project's skills back to the default.
  const storedPrefix =
    previousPrefix !== undefined && PREFIX_PATTERN.test(previousPrefix)
      ? previousPrefix
      : DEFAULT_PREFIX;
  const prefix = prefixArg === undefined ? storedPrefix : prefixArg;
  fs.mkdirSync(sehDir, { recursive: true });
  // The update-check cache moved to .seh/local/ (per clone); drop the old file.
  fs.rmSync(path.join(sehDir, "update-check.json"), { force: true });
  const oldPrefix =
    previousPrefix !== undefined && PREFIX_PATTERN.test(previousPrefix) && previousPrefix !== prefix
      ? previousPrefix
      : undefined;
  if (oldPrefix !== undefined) {
    for (const host of hosts) {
      removeSetupSkill(cwd, host, oldPrefix, SETUP_SKILL);
    }
  }
  let renamedFrom;
  for (const p of oldPrefix !== undefined ? [oldPrefix, prefix] : [prefix]) {
    for (const host of hosts) {
      for (const name of PREVIOUS_SETUP_SKILLS) {
        if (removeSetupSkill(cwd, host, p, name) && renamedFrom === undefined) {
          renamedFrom = `${p}${name}`;
        }
      }
    }
  }

  for (const name of PAYLOAD_DIRS) {
    const src = path.join(packageRoot, name);
    if (!fs.existsSync(src)) {
      continue;
    }
    copyTree(src, path.join(sehDir, name), prefix);
  }
  fs.writeFileSync(path.join(sehDir, PREFIX_FILE), `${prefix}\n`);

  const version = packageVersion(packageRoot);
  fs.writeFileSync(path.join(sehDir, "VERSION"), `${version}\n`);

  const skillSrc = path.join(packageRoot, "skills", SETUP_SKILL);
  if (!fs.existsSync(skillSrc)) {
    console.error(
      `seh install: missing package skill at skills/${SETUP_SKILL}`
    );
    process.exit(1);
  }
  const commandTemplate = hosts.some((host) => host.commandsDir)
    ? readHostCommandTemplate(packageRoot)
    : null;
  for (const host of hosts) {
    const dest = setupSkillDir(cwd, host, prefix);
    copyTree(skillSrc, dest, prefix);
    rewriteInvocations(dest, prefix, host.invokePrefix);
    renameSkill(dest, `${prefix}${SETUP_SKILL}`);
    const commandFile = setupCommandFile(cwd, host, prefix);
    if (commandFile) {
      const description = frontmatterField(
        fs.readFileSync(path.join(dest, "SKILL.md"), "utf8"),
        "description"
      );
      fs.mkdirSync(path.dirname(commandFile), { recursive: true });
      fs.writeFileSync(
        commandFile,
        renderHostCommand(commandTemplate, { prefix, name: SETUP_SKILL, description, host: host.id })
      );
    }
    ensureHostHook(cwd, host, packageRoot);
    ensureGateFile(cwd, host, packageRoot);
  }

  ensureGitignore(cwd, agentIgnoreEntries(packageRoot, hosts));

  console.log(`seh install: OK ${version} in ${cwd}`);
  if (renamedFrom !== undefined) {
    console.log(`seh install: /${renamedFrom} is now /${prefix}${SETUP_SKILL}`);
  }
  const invokeOf = (host) => host.invokePrefix || "/";
  const slashHosts = hosts.filter((host) => invokeOf(host) === "/");
  const otherPrefixes = [...new Set(hosts.map(invokeOf).filter((p) => p !== "/"))];
  const primary = slashHosts.length > 0 ? "/" : otherPrefixes.shift();
  const alternates = otherPrefixes.map((p) => {
    const ids = hosts.filter((host) => invokeOf(host) === p).map((host) => host.id);
    return `In ${ids.join(", ")} type ${p}${prefix}${SETUP_SKILL} instead.`;
  });
  const alsoText = alternates.length > 0 ? ` ${alternates.join(" ")}` : "";
  console.log(`Next: run ${primary}${prefix}${SETUP_SKILL} in the project.${alsoText}`);

  if (fs.existsSync(path.join(cwd, "harness.config.json"))) {
    console.log(
      `harness.config.json is present. Run ${primary}${prefix}${SETUP_SKILL} to apply the new templates.${alsoText}`
    );
  }

  const own = fs.existsSync(path.join(cwd, "seh.workspace.json")) ? [] : ownSeh(cwd);
  if (own.length > 0) {
    console.log(
      `Projects with their own seh files below this directory: ${own.map((n) => `${n}/`).join(", ")}. ` +
        `Their settings do not apply here. To keep them, run ${primary}${prefix}${SETUP_SKILL} and choose the separate seh repo; ` +
        "do not set this directory up as a new project."
    );
    if (fs.existsSync(path.join(cwd, "harness.config.json"))) {
      console.log("harness.config.json in this directory blocks that: move it away first.");
    }
  }
}

function uninstall(ctx) {
  const { cwd, packageRoot } = resolveCtx(ctx);
  const hosts = loadHosts(packageRoot);
  const prefix = readPrefix(path.join(cwd, ".seh"));
  fs.rmSync(path.join(cwd, ".seh"), { recursive: true, force: true });
  for (const host of hosts) {
    for (const name of [SETUP_SKILL, ...PREVIOUS_SETUP_SKILLS]) {
      removeSetupSkill(cwd, host, prefix, name);
    }
    removeHostHook(cwd, host, packageRoot);
    removeGateFile(cwd, host, packageRoot);
  }
}

function main(argv, ctx) {
  const command = argv[0];

  if (command === undefined || command === "-h" || command === "--help") {
    console.log(usage());
    process.exit(command === undefined ? 1 : 0);
  }

  const parsed = parseArgs(argv);
  if (parsed.error !== undefined) {
    if (parsed.error) {
      console.error(parsed.error);
    }
    console.error(usage());
    process.exit(1);
  }
  if (command === "uninstall" && parsed.prefix !== undefined) {
    console.error("seh uninstall: --prefix is not accepted (the prefix is read from .seh/PREFIX)");
    process.exit(1);
  }

  if (command === "install") {
    install(ctx, parsed.prefix);
    return;
  }

  if (command === "uninstall") {
    uninstall(ctx);
    return;
  }

  console.error(`Unknown command: ${command}`);
  console.error(usage());
  process.exit(1);
}

if (require.main === module) {
  main(process.argv.slice(2));
}

module.exports = { main, install, uninstall, PAYLOAD_DIRS, loadHosts };
