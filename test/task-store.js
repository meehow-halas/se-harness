"use strict";

// One task fixture over the three status stores (files, Jira, ADO), for the
// set-status and close-task tests. Only the HTTP boundary (curl) is stubbed.

const fs = require("fs");
const path = require("path");

const md = require("../scripts/md");
const { git, initGitRepo, runScript, writeFile } = require("./helpers");

const BASE = "trunk-q";
// Names nobody would hardcode.
const STATUSES = {
  todo: "queued",
  "in progress": "building",
  implemented: "built",
  "in review": "checking",
  done: "shipped",
};
const TRACKER_STATUSES = {
  todo: "Q Queued",
  inProgress: "Q Building",
  codeReview: "Q Built",
  inReview: "Q Checking",
  done: "Q Shipped",
  blocker: "Q Shipped",
};
const STEP_KEY = {
  todo: "todo",
  "in progress": "inProgress",
  implemented: "codeReview",
  "in review": "inReview",
  done: "done",
};
// The command of the gate. Red when the file `red` exists in the directory it
// runs in; `red` is not ignored, so creating it changes the state of the code.
const TEST_COMMAND = 'pwd > tested-in; if [ -f red ]; then echo boom-7q; exit 7; fi';

const PHASES = { agent: "implementer", action: "phase plan", items: ["phases: 1 model; 2 api"] };
const closeOut = (verdicts = [1, 2]) => ({
  agent: "implementer",
  action: "implemented",
  items: ["summary of the run", ...verdicts.map((p) => `C${p}: continue (pass 1) — no findings`)],
});
const accepted = { agent: "reviewer", action: "review", items: ["review: accepted"] };
const rejected = { agent: "reviewer", action: "review", items: ["review: rejected", "❌ src/a.js:1 misses AC 2"] };
const specChange = { agent: "architect", action: "spec change", items: ["spec change: export is csv, AC 2"] };
const uxChange = { agent: "designer", action: "ux change", items: ["ux change: export button moves", "D2: toolbar"] };
const started = { agent: "reviewer", action: "start", items: ["review started"] };

const fileRow = (e) => `| 2026-01-02 | ${e.agent} | ${e.action} | ${e.items.join("<br>")} |`;
const trackerEntry = (e) => [`${e.agent} · ${e.action}`, ...e.items].join("\n");
const fileLog = (entries) =>
  ["# Feature log", "", "| date | agent | action | note |", "|---|---|---|---|", ...entries.map(fileRow), ""].join("\n");

const STUB = `#!/usr/bin/env node
const fs = require("fs");
const md = require(MD);
const args = process.argv.slice(2);
let method = "GET", url = "", out = "", data = "";
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "-X") method = args[++i];
  else if (a === "--url") url = args[++i];
  else if (a === "-o") out = args[++i];
  else if (a === "--data-binary") data = fs.readFileSync(args[++i].slice(1), "utf8");
}
const state = JSON.parse(fs.readFileSync(STATE, "utf8"));
const p = new URL(url).pathname;
fs.appendFileSync(STATE + ".calls", method + " " + p + "\\n");
let body = {};
const names = STATUS_NAMES;
if (p.includes("/rest/api/3/issue/")) {
  if (p.endsWith("/comment")) body = { comments: state.log.map((t) => ({ body: md.plainAdf(t) })) };
  else if (p.endsWith("/transitions")) {
    if (method === "POST") state.status = names[JSON.parse(data).transition.id];
    body = { transitions: names.map((name, id) => ({ id: String(id), to: { name } })) };
  } else {
    body = { key: p.split("/").pop(), fields: { summary: "s", issuetype: { name: "Story" },
      status: { name: state.status }, customfield_1: state.spec ? md.markdownToAdf(state.spec) : null } };
  }
} else if (p.includes("/_apis/wit/workitems/")) {
  if (p.endsWith("/comments")) body = { comments: state.log.map((t, i) => ({ text: md.plainHtml(t), createdDate: state.dates?.[i] })) };
  else {
    if (method === "PATCH") state.status = JSON.parse(data)[0].value;
    body = { id: Number(p.split("/").pop()), fields: { "System.Title": "s", "System.State": state.status,
      "Custom.Spec": state.spec ? md.markdownToHtml(state.spec) : "" } };
  }
}
fs.writeFileSync(STATE, JSON.stringify(state));
fs.writeFileSync(out, JSON.stringify(body));
process.stdout.write("200");
`;

// kind: file | jira | ado. git false: agents.baseBranch empty.
// Tracker kinds: spec, log and status on the tracker, the prompt in a repo file.
// key: a title-slug task, held in tracker: of its spec. Its files and branch have
// the slug name; the scripts are called with the key. Use kind "file".
function setup(cwd, kind, { git: withGit = true, agents = {}, step = "todo", trackerOver = {}, command = TEST_COMMAND, key } = {}) {
  if (withGit) {
    initGitRepo(cwd, { baseBranch: BASE, config: false });
    writeFile(cwd, ".gitignore", ".seh\nharness.config.json\nharness.credentials.local.json\n.bin\ntested-in\n");
    git(cwd, ["add", ".gitignore"]);
    git(cwd, ["commit", "-q", "-m", "ignore"]);
  }
  const task = key ? `${key}-add-refunds` : { file: "031-refunds", jira: "QX-12", ado: "412" }[kind];
  const arg = key || task;
  const tracker = kind === "file" ? null : {
    kind,
    write: { create: true, spec: true, prompt: false, log: true, status: true },
    url: "https://jira.example.test",
    user: "u@example.test",
    projectKey: "QX",
    organizationUrl: "https://dev.azure.com/qx",
    project: "QXP",
    workItemTypes: { feature: "Story", bug: "Bug" },
    fields: { spec: kind === "jira" ? "customfield_1" : "Custom.Spec", prompt: "description", log: "comment" },
    fetchFields: [],
    statuses: TRACKER_STATUSES,
    ...trackerOver,
  };
  const config = {
    agents: {
      baseBranch: withGit ? BASE : "",
      statuses: STATUSES,
      ...(tracker ? { tracker } : {}),
      ...agents,
    },
  };
  writeFile(cwd, "harness.config.json", `${JSON.stringify(config, null, 2)}\n`);

  const spec = `docs/features/${task}.feature.md`;
  const prompt = `docs/prompt/${task}.prompt.md`;
  const logFile = `docs/feature-log/${task}.log.md`;
  writeFile(cwd, prompt, "# prompt\n");

  const store = { kind, task, cwd, spec, prompt, logFile, env: {} };
  const held = key ? `tracker: ${key}\n` : "";
  store.specText = (status) => `---\nid: x\ntitle: T\nstatus: ${status}\ntype: feature\n${held}---\n\n## Abstract\n\nbody\n`;

  if (kind === "file") {
    writeFile(cwd, spec, store.specText(STATUSES[step]));
    // Written where the task lives now: its worktree, the archive once closed.
    store.log = (...entries) => {
      const archived = logFile.replace("docs/", "docs/archive/");
      const rel = fs.existsSync(path.join(store.work(), archived)) ? archived : logFile;
      writeFile(store.work(), rel, fileLog(entries));
    };
    store.status = () => {
      for (const rel of [spec, spec.replace("docs/", "docs/archive/")]) {
        const file = path.join(store.work(), rel);
        if (fs.existsSync(file)) return /^status: (.*)$/m.exec(fs.readFileSync(file, "utf8"))[1];
      }
      return null;
    };
    store.expected = (name) => STATUSES[name];
  } else {
    writeFile(cwd, "harness.credentials.local.json", '{"jiraToken":"t","adoPat":"t"}\n');
    const bin = path.join(cwd, ".bin");
    const state = path.join(bin, "state.json");
    const names = Object.values(TRACKER_STATUSES);
    writeFile(cwd, ".bin/state.json", JSON.stringify({ status: TRACKER_STATUSES[STEP_KEY[step]], spec: "## Abstract\n\nbody", log: [] }));
    writeFile(
      cwd,
      ".bin/curl",
      STUB.replace("require(MD)", `require(${JSON.stringify(require.resolve("../scripts/md"))})`)
        .replace(/STATE/g, JSON.stringify(state))
        .replace("STATUS_NAMES", JSON.stringify(names))
    );
    fs.chmodSync(path.join(bin, "curl"), 0o755);
    store.env = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
    const read = () => JSON.parse(fs.readFileSync(state, "utf8"));
    store.remote = (change) => fs.writeFileSync(state, JSON.stringify({ ...read(), ...change }));
    store.log = (...entries) => {
      store.remote({ log: entries.map(trackerEntry) });
    };
    store.status = () => read().status;
    store.dates = (dates) => store.remote({ dates });
    store.expected = (name) => TRACKER_STATUSES[STEP_KEY[name]];
    store.calls = () => (fs.existsSync(`${state}.calls`) ? fs.readFileSync(`${state}.calls`, "utf8") : "");
  }

  // The task worktree, once start-task made it.
  store.work = () => {
    const wt = path.join(cwd, ".git", "seh-worktrees", task);
    return fs.existsSync(wt) ? wt : cwd;
  };
  store.run = (args, at = store.cwd) => runScript("set-status", [arg, ...args], { cwd: at, env: store.env });
  // gate run of the implied gate G1, or of another one.
  store.gate = (at = store.cwd, id = "G1", run = command) =>
    runScript("gate", ["run", arg, id, "--command", run], { cwd: at, env: store.env });
  store.close = (args = [], at = store.cwd) =>
    runScript("close-task", [arg, "--text", "add refunds export", ...args], { cwd: at, env: store.env });
  store.receiptFile = path.join(cwd, ".seh", "local", "receipts", `${task}.json`);
  store.receipt = () =>
    fs.existsSync(store.receiptFile) ? JSON.parse(fs.readFileSync(store.receiptFile, "utf8")) : null;
  return store;
}

module.exports = {
  BASE,
  STATUSES,
  TRACKER_STATUSES,
  PHASES,
  accepted,
  closeOut,
  fileLog,
  rejected,
  setup,
  specChange,
  started,
  uxChange,
};
