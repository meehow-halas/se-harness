"use strict";

// Helper of .seh/scripts/commit-artifacts: path checks and NUL-separated lists.
// CommonJS on purpose: it may run inside a project with "type": "module".
// Runs in the workspace root. <x> arguments name list files.
//   paths <root> <artifacts dir> <project> <hosts.json> <out> <path>...
//                                      check the listed paths, write them relative
//   present <paths> <tracked> <out>    keep what exists or is tracked; print the rest
//   secrets <files>                    refuse credentials
//   untracked <files> <tracked> <out>  existing files the index does not know
//   collisions <added>                 print files that would be overwritten

const fs = require("fs");
const path = require("path");

class Refused extends Error {}

const readList = (file) => fs.readFileSync(file, "utf8").split("\0").filter(Boolean);
const writeList = (file, items) => fs.writeFileSync(file, items.map((i) => `${i}\0`).join(""));

function lstat(file) {
  try {
    return fs.lstatSync(file);
  } catch {
    return null;
  }
}

function isSecret(file) {
  const name = path.posix.basename(file).toLowerCase();
  if (/^\.env(\..+)?$/.test(name)) return !/\.(example|sample|template)$/.test(name);
  return name.startsWith("harness.credentials") || /\.(pem|key|p12|pfx)$/.test(name) || /^(id_(rsa|dsa|ecdsa|ed25519)|\.netrc)$/.test(name);
}

function refuseSecrets(files) {
  const found = files.filter(isSecret);
  if (found.length) throw new Refused(`credentials are never committed: ${found.join(", ")}`);
}

// Physical path. The last part is not followed: git adds a link itself, not what
// it points at. Parents may be gone already.
function physical(file) {
  const tail = [path.basename(file)];
  let dir = path.dirname(file);
  while (!fs.existsSync(dir)) {
    tail.unshift(path.basename(dir));
    dir = path.dirname(dir);
  }
  return path.join(fs.realpathSync(dir), ...tail);
}

// Root files lessons-render writes for this project or for all of them.
function isLessonOutput(rel, project, hosts) {
  if (rel === "AGENTS.md" || rel === ".opencode/opencode.json") return true;
  return hosts.some(
    (h) =>
      path.posix.dirname(rel) === h.rulesDir.replace(/\/+$/, "") &&
      path.posix.basename(rel).startsWith(`lesson-${project}-`) &&
      rel.endsWith(h.rulesExt)
  );
}

function paths(root, artifacts, project, hostsFile, out, ...listed) {
  const { hosts } = JSON.parse(fs.readFileSync(hostsFile, "utf8"));
  const result = listed.map((given) => {
    if (given === "" || /[\n\r]/.test(given)) throw new Refused("a listed path is empty or has a line break");
    const full = physical(path.resolve(root, given));
    const rel = path.relative(root, full).split(path.sep).join("/");
    const own = full === artifacts || full.startsWith(artifacts + path.sep);
    if (!own && !isLessonOutput(rel, project, hosts)) {
      throw new Refused(`path ${given} is not in the artifacts dir of project ${project}`);
    }
    return rel;
  });
  refuseSecrets(result);
  writeList(out, result);
}

function present(listFile, trackedFile, out) {
  const tracked = readList(trackedFile);
  const known = new Set(tracked);
  const keep = (p) => lstat(p) || known.has(p) || tracked.some((t) => t.startsWith(`${p}/`));
  const all = readList(listFile);
  writeList(out, all.filter(keep));
  process.stdout.write(all.filter((p) => !keep(p)).map((p) => `missing: ${p}`).join("\n"));
}

function untracked(listFile, trackedFile, out) {
  const known = new Set(readList(trackedFile));
  writeList(out, readList(listFile).filter((p) => !known.has(p) && lstat(p)));
}

// A file to be added collides with anything at its path and with a file where
// one of its directories should be.
function collisions(addedFile) {
  const found = new Set();
  for (const file of readList(addedFile)) {
    if (lstat(file)) found.add(file);
    for (let dir = path.posix.dirname(file); dir !== "."; dir = path.posix.dirname(dir)) {
      const at = lstat(dir);
      if (at && !at.isDirectory()) found.add(dir);
    }
  }
  process.stdout.write([...found].join(", "));
}

const commands = { paths, present, secrets: (file) => refuseSecrets(readList(file)), untracked, collisions };

const [command, ...args] = process.argv.slice(2);
try {
  commands[command](...args);
} catch (err) {
  if (!(err instanceof Refused)) throw err;
  process.stdout.write(err.message);
  process.exitCode = 2;
}
