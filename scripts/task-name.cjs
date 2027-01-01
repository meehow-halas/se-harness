"use strict";

// The name of a tracker task: <KEY>-<title slug> (ADO: AB-<id>-<slug>).
//   task-name.cjs <dir> <key> [<title file>] [<target>]
// Prints "existing: yes|no" and "basename: <name>"; no basename line for a key
// that no task holds yet when no title is given. The name is read from the
// specs (checkout, task worktrees, base and target branches) and task branches,
// so a changed title never renames a task.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { home, load } = require("./config.cjs");

const SLUG_LENGTH = 40;
const FOLDERS = ["docs/features", "docs/archive/features"];
const LETTERS = { "ł": "l", "ø": "o", "đ": "d", "ß": "ss", "æ": "ae", "œ": "oe" };
const SUFFIX = /-([2-9]|[1-9]\d+)$/;

class Blocked extends Error {
  constructor(message, hint) {
    super(message);
    this.hint = hint;
  }
}

function git(dir, ...args) {
  const r = spawnSync("git", ["-C", dir, ...args], {
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    maxBuffer: 64 * 1024 * 1024,
  });
  return r.status === 0 ? r.stdout.replace(/\n$/, "") : null;
}

// Git common dir of the repo whose top level is <dir>, else null: a directory
// without a repo of its own must not be taken for the repo around it.
function commonDir(dir) {
  if (!fs.existsSync(dir)) return null;
  const top = git(dir, "rev-parse", "--show-toplevel");
  if (top === null || fs.realpathSync(top) !== fs.realpathSync(dir)) return null;
  return fs.realpathSync(path.resolve(dir, git(dir, "rev-parse", "--git-common-dir")));
}

// The seh task worktrees of the repos at <dirs>.
function taskWorktrees(dirs) {
  const out = new Set();
  for (const dir of dirs) {
    const common = commonDir(dir);
    const parent = common && path.join(common, "seh-worktrees");
    if (!parent || !fs.existsSync(parent)) continue;
    for (const name of fs.readdirSync(parent).sort()) out.add(path.join(parent, name));
  }
  return [...out];
}

function trackerKey(text) {
  const block = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const line = block && /^tracker:[ \t]*(.*)$/m.exec(block[1]);
  if (!line) return "";
  const raw = line[1].trim();
  const quoted = /^(["'])(.*?)\1/.exec(raw);
  return quoted ? quoted[2] : raw.replace(/(^|\s+)#.*$/, "");
}

// Specs of one folder, from a checkout or from a ref: name and tracker key.
function specs(dir, folder, ref) {
  let names = [];
  if (ref) {
    const list = git(dir, "ls-tree", "-z", "--name-only", ref, `${folder}/`);
    names = (list || "").split("\0").filter(Boolean).map((f) => path.posix.basename(f));
  } else if (fs.existsSync(path.join(dir, folder))) {
    names = fs.readdirSync(path.join(dir, folder));
  }
  return names
    .filter((n) => n.endsWith(".feature.md"))
    .map((n) => ({
      name: n.slice(0, -".feature.md".length),
      tracker: () =>
        trackerKey(
          (ref ? git(dir, "show", `${ref}:${folder}/${n}`) : fs.readFileSync(path.join(dir, folder, n), "utf8")) || ""
        ),
    }));
}

// Names that hold <key> in these places ([dir, ref]): the key itself as a file
// name, else tracker:. Active specs win over archived ones.
function held(places, key) {
  for (const folder of FOLDERS) {
    const all = places.flatMap(([dir, ref]) => specs(dir, folder, ref));
    if (all.some((s) => s.name === key)) return [key];
    const hits = all.filter((s) => s.tracker() === key).map((s) => s.name);
    if (hits.length) return [...new Set(hits)];
  }
  return [];
}

function one(names, key) {
  if (names.length > 1) {
    throw new Blocked(`${key} has more than one task: ${names.join(", ")}`, "pass the task basename");
  }
  return names[0];
}

// Names taken from local and origin task branches. A branch with a title or AB-
// name counts only when it holds that spec with tracker: <key>, so a hand-made
// or a files branch is not taken for the task.
function fromBranches(dir, kind, key) {
  const refs = git(dir, "for-each-ref", "--format=%(refname)", "refs/heads", "refs/remotes/origin");
  const prefix = kind === "ado" ? `AB-${key}` : key;
  const found = new Set();
  for (const ref of (refs || "").split("\n")) {
    const branch = ref.replace(/^refs\/(heads|remotes\/origin)\//, "");
    const bare = branch.replace(SUFFIX, "");
    if (branch === key || bare === key) {
      found.add(key);
    } else if (bare === prefix || bare.startsWith(`${prefix}-`)) {
      const holds = FOLDERS.some((folder) =>
        specs(dir, folder, ref).some((s) => s.name === bare && s.tracker() === key)
      );
      if (holds) found.add(bare);
    }
  }
  return [...found];
}

function slug(title) {
  const words = title
    .toLowerCase()
    .replace(/[łøđßæœ]/g, (c) => LETTERS[c])
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const kept = [];
  for (const word of words) {
    if ([...kept, word].join("-").length > SLUG_LENGTH) break;
    kept.push(word);
  }
  if (!kept.length && words.length) kept.push(words[0].slice(0, SLUG_LENGTH));
  // A last part of digits would read as the <name>-N branch suffix.
  while (kept.length && /^\d+$/.test(kept[kept.length - 1])) kept.pop();
  return kept.join("-");
}

function trackerKind(config) {
  const t = config && config.agents && config.agents.tracker;
  if (!t || typeof t !== "object") return "";
  return t.kind || (t.url && t.user ? "jira" : "");
}

function resolve(dir, task, { title, target } = {}) {
  let launch = fs.realpathSync(dir);
  const own = commonDir(launch);
  if (own && launch.startsWith(path.join(own, "seh-worktrees") + path.sep)) launch = path.dirname(own);
  let config;
  let store;
  try {
    config = load(launch).config;
    store = home(launch);
  } catch (err) {
    throw new Blocked(err.message, err.hint || "fix the config and retry");
  }
  const kind = trackerKind(config);
  const ab = kind === "ado" && /^AB-(\d+)$/.exec(task);
  const key = ab ? ab[1] : task;
  const isKey = kind === "ado" ? /^\d+$/.test(key) : kind !== "" && /^[A-Z][A-Z0-9_]*-\d+$/.test(key);
  if (!isKey) {
    const known = FOLDERS.some((f) => fs.existsSync(path.join(store, f, `${key}.feature.md`)));
    return { existing: known, basename: key };
  }

  const found = (basename) => ({ existing: true, basename });
  let name = one(held([[store]], key), key);
  if (name) return found(name);

  name = one(held(taskWorktrees([launch]).map((d) => [d]), key), key);
  if (name) return found(name);

  const agents = (config && config.agents) || {};
  const base = typeof agents.baseBranch === "string" ? agents.baseBranch.trim() : "";
  if (base !== "" && commonDir(launch)) {
    const branches = [...new Set([base, target].filter(Boolean))];
    if (git(launch, "remote", "get-url", "origin") !== null) {
      // A failed fetch is not a stop: what is here still answers.
      for (const b of branches) git(launch, "fetch", "--quiet", "origin", b);
    }
    const places = branches
      .flatMap((b) => [`refs/remotes/origin/${b}`, `refs/heads/${b}`])
      .filter((ref) => git(launch, "rev-parse", "--verify", "--quiet", ref) !== null)
      .map((ref) => [launch, ref]);
    // A project that keeps its seh files apart has no specs on its branches.
    if (store === launch) name = one(held(places, key), key);
    if (name) return found(name);

    name = one(fromBranches(launch, kind, key), key);
    if (name) return found(name);
  }

  if (title === undefined) return { existing: false };
  const prefix = kind === "ado" ? `AB-${key}` : key;
  const tail = slug(title);
  return { existing: false, basename: tail ? `${prefix}-${tail}` : prefix };
}

// The task of <key> on a local or origin task branch of a repo at <dirs>, else
// null. No fetch: the stop hook asks this.
function branchTask(dirs, key) {
  const kind = /^\d+$/.test(key) ? "ado" : "jira";
  if (kind === "jira" && !/^[A-Z][A-Z0-9_]*-\d+$/.test(key)) return null;
  for (const dir of dirs.filter(commonDir)) {
    const names = fromBranches(dir, kind, key);
    if (names.length === 1) return names[0];
  }
  return null;
}

module.exports = { resolve, commonDir, taskWorktrees, branchTask, slug };

if (require.main === module) {
  const [dir, task, titleFile, target] = process.argv.slice(2);
  try {
    let title;
    if (titleFile) {
      try {
        title = fs.readFileSync(titleFile, "utf8");
      } catch {
        throw new Blocked(`cannot read ${titleFile}`, "pass an absolute path to a file holding the title");
      }
    }
    const out = resolve(dir, task, { title, target });
    console.log(`existing: ${out.existing ? "yes" : "no"}`);
    if (out.basename) console.log(`basename: ${out.basename}`);
  } catch (err) {
    if (!(err instanceof Blocked)) throw err;
    console.log(`BLOCKED: ${err.message} — ${err.hint}`);
    process.exit(1);
  }
}
