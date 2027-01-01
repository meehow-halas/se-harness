"use strict";

// Helper of .seh/scripts/assemble. CommonJS on purpose: it runs from
// .seh/scripts/ inside a project whose package.json may say "type": "module".
//
//   agents <root> single|workspace|project <name> [--body <file>] [--section]
//   rules  <root> single|workspace [--pack <id>[=<where>,...]]...
//          [--docs [<pack>:][<where>=]<dir>]... [--blog [<where>=]<dir>]...
//
// <where> is <project>[/<tree>] in a workspace and <tree> in a single project.
// agents prints a proposal and writes nothing. rules writes the seh-* rule files
// of every host and removes the other seh-* files. Nothing is read from stdin.
// Everything is read and checked first; files change only when nothing blocks.

const fs = require("fs");
const path = require("path");
const codex = require("../references/codex-adapters.cjs");
const workspace = require("./workspace.cjs");

// Templates, packs and hosts come from the install this script is part of.
const SEH = path.join(__dirname, "..");
const REGISTRY = "seh.workspace.json";
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DOCS_PACKS = ["docs", "mkdocs", "docusaurus"];
const USAGE = "usage: assemble agents single|workspace|project <name> | assemble rules single|workspace";

class Blocked extends Error {
  constructor(reason, action) {
    super(reason + " — " + action);
  }
}

function readIfExists(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err;
  }
}

function list(dir) {
  try {
    return fs.readdirSync(dir).filter((n) => !n.startsWith(".")).sort();
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

const posix = (p) => p.split(path.sep).join("/");
const trimDir = (dir) => posix(dir).replace(/^(\.\/)+/, "").replace(/\/+$/, "").replace(/^\.$/, "");
const join = (...parts) => parts.filter(Boolean).join("/");

function hosts() {
  const fix = "run seh install again";
  const text = readIfExists(path.join(SEH, "references", "hosts.json"));
  if (text === null) throw new Blocked("references/hosts.json is missing", fix);
  return JSON.parse(text).hosts;
}

// A shipped template with the skill prefix of this install.
function template(name) {
  const text = readIfExists(path.join(SEH, "references", name));
  if (text === null) throw new Blocked(`references/${name} is missing`, "run seh install again");
  const prefix = readIfExists(path.join(SEH, "PREFIX"));
  return text.replace(/\r\n/g, "\n").split("{{prefix}}").join(prefix === null ? "_" : prefix.split("\n")[0].trim());
}

// Registry of the workspace: its variant and its projects with relative paths.
function registry(root) {
  const text = readIfExists(path.join(root, REGISTRY));
  if (text === null) throw new Blocked(`no ${REGISTRY} here`, "run the script in the workspace root");
  let projects;
  try {
    projects = workspace.projects(root);
  } catch (err) {
    throw new Blocked(err.message, `fix ${REGISTRY}, then retry`);
  }
  const variant = "artifacts" in JSON.parse(text) ? "artifacts" : "projects";
  const real = fs.realpathSync(root);
  return {
    variant,
    projects: projects.map((p) => ({ name: p.name, dir: posix(p.rel), artifacts: posix(path.relative(real, p.artifacts)) })),
  };
}

function known(reg, name) {
  const project = reg.projects.find((p) => p.name === name);
  if (!project) {
    throw new Blocked(`unknown project ${name}`, `use one of: ${reg.projects.map((p) => p.name).join(", ")}`);
  }
  return project;
}

// Keeps the blocks of one variant and drops every marker line, then fills the
// placeholders. A placeholder nobody filled is a broken template.
function fill(text, variant, values) {
  let inside = null;
  const kept = text.split("\n").filter((line) => {
    const open = /^<!-- variant: (\S+) -->\s*$/.exec(line);
    if (open) inside = open[1];
    else if (/^<!-- \/variant -->\s*$/.test(line)) inside = null;
    else return inside === null || inside === variant;
    return false;
  });
  return kept.join("\n").replace(/\{\{([a-z]+)\}\}/g, (all, key) => {
    if (!(key in values)) throw new Blocked(`unfilled placeholder ${all}`, "run seh install again");
    return values[key];
  });
}

// ---- agents ----

function tableRows(reg) {
  return reg.projects
    .map((p) => `| ${[p.name, p.dir, ...(reg.variant === "artifacts" ? [p.artifacts] : [])].join(" | ")} |`)
    .join("\n");
}

function rulesEntries(root) {
  const entries = [];
  const dirs = new Set(hosts().filter((h) => h.rulesIndex === "agents-md").map((h) => h.rulesDir.replace(/\/+$/, "")));
  for (const dir of dirs) {
    for (const name of list(path.join(root, dir))) {
      if (!/^(seh|lesson|mirror)-.*\.mdc?$/.test(name)) continue;
      entries.push({ file: `${dir}/${name}`, paths: codex.parseRulePaths(fs.readFileSync(path.join(root, dir, name), "utf8")) });
    }
  }
  return { indexed: dirs.size > 0, entries };
}

// The body stays as it is; only the seh parts it does not hold yet follow it.
function proposal(root, kind, name, body, sectionOnly) {
  const parts = [];
  const add = (marker, text) => {
    if (!marker.test(body)) parts.push(text().replace(/\n+$/, "") + "\n");
  };
  const seh = () => fill(template("AGENTS.md"), "", {});
  if (kind === "single") {
    if (sectionOnly) throw new Blocked("a single project has no workspace section", "drop --section");
    add(/This project uses \*\*seh\*\*\./, seh);
  } else {
    const reg = registry(root);
    let section;
    let marker;
    if (kind === "workspace") {
      marker = /\*\*seh workspace\*\* root/;
      section = () => fill(template("AGENTS.workspace.md"), reg.variant, { projects: tableRows(reg) });
    } else {
      const p = known(reg, name);
      marker = /^## seh workspace project[ \t]*\r?$/m;
      section = () => fill(template("AGENTS.project.md"), reg.variant, { name: p.name, dir: p.dir, artifacts: p.artifacts });
    }
    if (sectionOnly) return section().replace(/\n+$/, "") + "\n";
    add(/This project uses \*\*seh\*\*\./, seh);
    add(marker, section);
  }

  let out = body;
  if (parts.length) {
    if (out) out += out.endsWith("\n\n") ? "" : out.endsWith("\n") ? "\n" : "\n\n";
    out += parts.join("\n");
  }
  // A project of a workspace carries no rules section: the root has it.
  if (kind === "project") return out;
  const { indexed, entries } = rulesEntries(root);
  if (!indexed) return out;
  try {
    return codex.upsertRulesSection(out, entries);
  } catch (err) {
    throw new Blocked(err.message, "fix the markers, then retry");
  }
}

// ---- rules ----

function frontmatterSplit(text) {
  const m = /^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/.exec(text.replace(/\r\n/g, "\n"));
  return m ? { head: m[1], body: m[2].replace(/^\n+/, "") } : { head: "", body: text };
}

function readPack(id) {
  const dir = path.join(SEH, "packs", id);
  const files = ID.test(id) ? list(dir).filter((n) => n.endsWith(".md")) : [];
  if (!files.length) {
    throw new Blocked(`unknown pack ${id}`, `use one of: ${list(path.join(SEH, "packs")).join(", ")}`);
  }
  return files.map((file) => {
    const text = fs.readFileSync(path.join(dir, file), "utf8");
    const { body } = frontmatterSplit(text);
    const title = /^# +(.+?)\s*$/m.exec(body);
    return { base: file.slice(0, -3), paths: codex.parseRulePaths(text), body, title: title ? title[1] : id };
  });
}

// <where> of a --pack, --docs or --blog value.
function place(reg, value) {
  const text = trimDir(value);
  if (path.isAbsolute(text) || text.split("/").includes("..")) {
    throw new Blocked(`bad directory ${value}`, "give a directory inside the project, without ..");
  }
  if (!reg) return { project: null, tree: text };
  const [name, ...rest] = text.split("/");
  return { project: known(reg, name), tree: rest.join("/") };
}

const key = (where) => join(where.project && where.project.name, where.tree);

// --docs / --blog: "[<where>=]<dir>", dir relative to the where. --docs also
// takes a leading "<pack>:" for two generators in one tree.
function dirOptions(reg, values, flag) {
  const map = new Map();
  for (const given of values) {
    const prefixed = flag === "--docs" ? /^(mkdocs|docusaurus):(.*)$/.exec(given) : null;
    const pack = prefixed ? prefixed[1] : "";
    const value = prefixed ? prefixed[2] : given;
    const at = value.indexOf("=");
    if (at === -1 && reg) throw new Blocked(`${flag} ${value} names no project`, `pass ${flag} <project>=<dir>`);
    const where = place(reg, at === -1 ? "" : value.slice(0, at));
    const dir = trimDir(value.slice(at + 1));
    if (!dir || path.isAbsolute(dir) || dir.split("/").includes("..")) {
      throw new Blocked(`bad ${flag} directory ${value}`, "give a directory inside the project, without ..");
    }
    map.set(`${pack}:${key(where)}`, dir);
  }
  return map;
}

// The globs of one pack file for one where, relative to the root.
function scopedPaths(pack, file, where, root, options) {
  const dir = join(where.project && where.project.dir, where.tree);
  let globs = file.paths;
  if (DOCS_PACKS.includes(pack)) {
    const inTree = (rel) => fs.existsSync(path.join(root, dir, rel));
    const at = key(where);
    const own = (id) => options.docs.get(`${id}:${at}`) || options.docs.get(`:${at}`) || "docs";
    // The docs pack covers the directory of every generator of the tree.
    const generators = pack === "docs" ? ["mkdocs", "docusaurus"].filter((id) => options.has(id, at)) : [pack];
    const docs = [...new Set((generators.length ? generators : [pack]).map(own))];
    const blog = options.blog.get(`:${at}`) || (options.has("docusaurus", at) && inTree("blog") ? "blog" : "");
    globs = globs.flatMap((g) => {
      if (g.startsWith("docs/")) return docs.map((dir) => dir + g.slice("docs".length));
      if (g.startsWith("blog/")) return blog ? [blog + g.slice("blog".length)] : [];
      if (g === "mkdocs.yml" && inTree("mkdocs.yaml")) return ["mkdocs.yaml"];
      return [g];
    });
    if (pack === "docs" && blog) globs.push(`${blog}/**/*.md`, `${blog}/**/*.mdx`);
  }
  if (!globs.length && dir) globs = ["**"];
  return globs.map((g) => join(dir, g.replace(/^(\.?\/)+/, "")));
}

function renderRule({ paths, body, description, keepDescription }, ext) {
  let head;
  if (ext === ".mdc") {
    head = ["description: " + JSON.stringify(description)];
    if (paths.length) head.push("globs: " + paths.join(","), "alwaysApply: false");
    else head.push("alwaysApply: true");
  } else {
    if (!paths.length) return body;
    head = [
      ...(keepDescription ? ["description: " + description] : []),
      "paths:",
      ...paths.map((p) => "  - " + JSON.stringify(p)),
    ];
  }
  return "---\n" + head.join("\n") + "\n---\n\n" + body;
}

function pointer(reg, project) {
  const values = { name: project.name, dir: project.dir, artifacts: project.artifacts };
  const text = fill(template("project-pointer.md"), reg.variant, values);
  const { head, body } = frontmatterSplit(text);
  const description = /^description:\s*(.*)$/m.exec(head);
  return { paths: codex.parseRulePaths(text), body, description: description ? description[1] : project.name, keepDescription: true };
}

function ruleSet(root, reg, options) {
  const requested = new Map();
  for (const value of options.pack) {
    const at = value.indexOf("=");
    const id = at === -1 ? value : value.slice(0, at);
    const files = readPack(id);
    const wheres = at === -1 ? [] : value.slice(at + 1).split(",").filter(Boolean);
    if (reg && !wheres.length) throw new Blocked(`--pack ${id} names no project`, `pass --pack ${id}=<project>,...`);
    const entry = requested.get(id) || { files, wheres: new Map() };
    for (const where of (wheres.length ? wheres : [""]).map((w) => place(reg, w))) entry.wheres.set(key(where), where);
    requested.set(id, entry);
  }
  const parsed = {
    docs: dirOptions(reg, options.docs, "--docs"),
    blog: dirOptions(reg, options.blog, "--blog"),
    has: (id, where) => requested.has(id) && requested.get(id).wheres.has(where),
  };
  for (const map of [parsed.docs, parsed.blog]) {
    for (const entry of map.keys()) {
      const [pack, where] = entry.split(":");
      if (!(pack ? [pack] : DOCS_PACKS).some((id) => parsed.has(id, where))) {
        throw new Blocked(`no docs pack for ${where || "the project"}`, "name it in a --pack, or drop --docs / --blog");
      }
    }
  }

  const rules = new Map();
  for (const [id, { files, wheres }] of requested) {
    const places = [...wheres.values()];
    let scope = "";
    if (reg) {
      const used = reg.projects.filter((p) => places.some((w) => w.project.name === p.name));
      scope = `Applies only to these projects: ${used.map((p) => `\`${p.name}\` (\`${p.dir}/\`)`).join(", ")}.\n\n`;
    }
    for (const file of files) {
      const paths = [...new Set(places.flatMap((w) => scopedPaths(id, file, w, root, parsed)))];
      rules.set(`seh-${id}-${file.base}`, { paths, body: scope + file.body, description: file.title });
    }
  }
  return rules;
}

function planRules(root, mode, options) {
  if (mode === "single" && readIfExists(path.join(root, REGISTRY)) !== null) {
    throw new Blocked(`${REGISTRY} is here`, "run assemble rules workspace");
  }
  const reg = mode === "workspace" ? registry(root) : null;
  const packs = ruleSet(root, reg, options);

  // rulesDir -> file name -> content; rows may share a directory.
  const dirs = new Map();
  for (const host of hosts()) {
    const dir = host.rulesDir.replace(/\/+$/, "");
    if (!dirs.has(dir)) dirs.set(dir, { files: new Map(), exts: new Set() });
    const target = dirs.get(dir);
    target.exts.add(host.rulesExt);
    for (const [name, rule] of packs) target.files.set(name + host.rulesExt, renderRule(rule, host.rulesExt));
    // With artifacts no host loads a project's AGENTS.md by itself.
    if (reg && (reg.variant === "artifacts" || host.projectPointer)) {
      for (const project of reg.projects) {
        target.files.set(`seh-project-${project.name}${host.rulesExt}`, renderRule(pointer(reg, project), host.rulesExt));
      }
    }
  }

  const writes = [];
  const removes = [];
  for (const [dir, { files, exts }] of dirs) {
    for (const [name, content] of files) {
      if (readIfExists(path.join(root, dir, name)) !== content) writes.push([`${dir}/${name}`, content]);
    }
    for (const name of list(path.join(root, dir))) {
      if (!name.startsWith("seh-") || files.has(name)) continue;
      if (![...exts].some((ext) => name.endsWith(ext))) continue;
      if (fs.lstatSync(path.join(root, dir, name)).isDirectory()) continue;
      removes.push(`${dir}/${name}`);
    }
  }
  return { writes, removes };
}

// ---- command line ----

function parse(args, spec) {
  const options = {};
  for (const name of Object.keys(spec)) options[name] = spec[name] === "many" ? [] : spec[name] === "flag" ? false : null;
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const name = arg.startsWith("--") ? arg.slice(2) : null;
    if (name === null) {
      rest.push(arg);
    } else if (!Object.prototype.hasOwnProperty.call(spec, name)) {
      throw new Blocked(`unknown argument ${arg}`, USAGE);
    } else if (spec[name] === "flag") {
      options[name] = true;
    } else {
      const value = args[++i];
      if (!value) throw new Blocked(`missing value for ${arg}`, USAGE);
      if (spec[name] === "many") options[name].push(value);
      else options[name] = value;
    }
  }
  return { options, rest };
}

function main([command, root, ...args]) {
  if (command === "agents") {
    const { options, rest } = parse(args, { body: "one", section: "flag" });
    const [kind, name, ...extra] = rest;
    const ok = kind === "project" ? name && !extra.length : (kind === "single" || kind === "workspace") && !name;
    if (!ok) throw new Blocked("unknown arguments", USAGE);
    let body = "";
    if (options.body !== null) {
      body = readIfExists(path.resolve(options.body));
      if (body === null) throw new Blocked(`no file ${options.body}`, "pass --body <existing file>");
    }
    process.stdout.write(proposal(root, kind, name, body, options.section));
    return;
  }
  if (command === "rules") {
    const { options, rest } = parse(args, { pack: "many", docs: "many", blog: "many" });
    const [mode, ...extra] = rest;
    if ((mode !== "single" && mode !== "workspace") || extra.length) throw new Blocked("unknown arguments", USAGE);
    const { writes, removes } = planRules(root, mode, options);
    for (const [rel, content] of writes) {
      const file = path.join(root, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
    for (const rel of removes) fs.unlinkSync(path.join(root, rel));
    const lines = [...writes.map(([rel]) => "written: " + rel), ...removes.map((rel) => "removed: " + rel)];
    process.stdout.write((lines.length ? ["OK", ...lines] : ["UNCHANGED"]).join("\n") + "\n");
    return;
  }
  throw new Blocked("unknown command", USAGE);
}

try {
  main(process.argv.slice(2));
} catch (err) {
  const message = err instanceof Blocked ? err.message : `${err.message} — fix it, then retry assemble`;
  process.stdout.write("BLOCKED: " + message + "\n");
  process.exitCode = 1;
}
