"use strict";

// Helper for merge-pr: waits for the checks of the PR's newest pushed commit.
// It reads only; merge-pr does the merge. Arguments: <task> <number> <branch>
// <url> <state file> <pushed commit or ""> <limit seconds> <seconds used>.
// Exit 0: stdout is the commit to merge. Exit 1: BLOCKED. Exit 3: WAITING, call
// again. Exit 10: already merged. Exit 11: conflict with the base.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const [task, number, branch, url, stateFile, pushed, limitArg, usedArg] = process.argv.slice(2);
const SECOND = 1000;
// One call of merge-pr ends within 100 seconds: this much of it is spent here,
// and a merge or another reading is started only with RESERVE left.
const CALL = 90 * SECOND;
const RESERVE = 15 * SECOND;
const POLL = 10 * SECOND;
// Green has to hold this long: a job that needs another one appears late.
const SETTLE = 20 * SECOND;
// No check within this time: the repo has no CI.
const NO_CI = 60 * SECOND;
const MAX_ERRORS = 4;
const limit = Number(limitArg) * SECOND;
const deadline = Date.now() + CALL - Number(usedArg) * SECOND;

const end = (code, ...lines) => {
  process.stdout.write(`${lines.join("\n")}\n`);
  process.exit(code);
};
const blocked = (what, todo) => end(1, `BLOCKED: ${what} — ${todo}`);
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

let state = {};
try {
  state = JSON.parse(fs.readFileSync(stateFile, "utf8")) || {};
} catch {
  // No earlier call for this branch.
}
function save() {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  fs.writeFileSync(stateFile, JSON.stringify(state));
}

function read() {
  const left = deadline - Date.now();
  const r = spawnSync("gh", ["pr", "view", number, "--json", "statusCheckRollup,headRefOid,mergeable,state"], {
    encoding: "utf8",
    timeout: Math.max(SECOND, Math.min(RESERVE, left)),
    maxBuffer: 16 * 1024 * 1024,
  });
  if (r.status !== 0) return null;
  try {
    const data = JSON.parse(r.stdout);
    const ok = typeof data.headRefOid === "string" && data.headRefOid && Array.isArray(data.statusCheckRollup);
    return ok && typeof data.state === "string" ? data : null;
  } catch {
    return null;
  }
}

// "ok", "red" or "pending". Anything unknown is never green: a conclusion such
// as STALE or STARTUP_FAILURE counts as red.
function judge(check) {
  if (check && check.__typename === "StatusContext") {
    if (check.state === "SUCCESS") return "ok";
    return check.state === "FAILURE" || check.state === "ERROR" ? "red" : "pending";
  }
  if (!check || check.status !== "COMPLETED" || !check.conclusion) return "pending";
  return ["SUCCESS", "NEUTRAL", "SKIPPED"].includes(check.conclusion) ? "ok" : "red";
}

function nameOf(check) {
  const own = (check && (check.name || check.context)) || "unnamed check";
  return check && check.workflowName ? `${check.workflowName} / ${own}` : own;
}

// An older attempt of the same job in the same Actions run does not count. Two
// runs of a workflow (push and pull_request) both do.
function latest(checks) {
  const kept = new Map();
  checks.forEach((check, i) => {
    const run = /\/actions\/runs\/(\d+)\//.exec((check && check.detailsUrl) || "");
    const key = run ? `${run[1]} ${nameOf(check)}` : `#${i}`;
    const other = kept.get(key);
    const newer =
      !other ||
      judge(check) === "pending" ||
      (judge(other) !== "pending" && String(check.startedAt) > String(other.startedAt));
    if (newer) kept.set(key, check);
  });
  return [...kept.values()];
}

// The PR can lag behind a push: then its checks belong to an older commit.
function older(head) {
  if (!pushed || head === pushed) return false;
  return spawnSync("git", ["merge-base", "--is-ancestor", head, pushed]).status === 0;
}

const names = (list) => [...new Set(list)].join(", ");
const again = `run merge-pr ${task} again`;
const byHand = `or merge the PR yourself`;
const expired = () => state.first !== undefined && Date.now() - state.first >= limit;

let greenSince;
let greenSet;
let waitingFor = [];
for (;;) {
  const data = read();
  let pending = false;
  if (!data) {
    greenSince = undefined;
    state.errors = (state.errors || 0) + 1;
    if (state.errors >= MAX_ERRORS || expired()) {
      delete state.errors;
      save();
      blocked(`cannot read the checks of ${url}`, `fix the gh error (gh pr view ${number}), then ${again}`);
    }
    save();
    waitingFor = ["GitHub did not answer"];
  } else {
    delete state.errors;
    if (data.state === "MERGED") end(10, "merged");
    if (data.state !== "OPEN") blocked(`pull request ${url} is ${data.state.toLowerCase()}`, "reopen it, or merge the branch yourself");
    if (data.mergeable === "CONFLICTING") end(11, "conflict");
    const lag = older(data.headRefOid);
    const sha = lag ? pushed : data.headRefOid;
    if (state.sha !== sha) {
      state = { sha, first: Date.now() };
      greenSince = undefined;
    }
    save();
    const checks = lag ? [] : latest(data.statusCheckRollup);
    const red = checks.filter((c) => judge(c) === "red").map(nameOf);
    if (red.length) {
      blocked(`checks failed on ${url}: ${names(red)}`, `fix them on ${branch} or rerun them on GitHub, then ${again}, ${byHand}`);
    }
    const open = checks.filter((c) => judge(c) === "pending").map(nameOf);
    const age = Date.now() - state.first;
    if (lag || open.length) {
      pending = true;
      greenSince = undefined;
      waitingFor = lag ? [`commit ${sha.slice(0, 12)} is not on the PR yet`] : open;
      if (expired()) {
        blocked(
          `checks of ${url} not finished after ${limit / SECOND}s: ${names(waitingFor)}`,
          `wait for them on GitHub, then ${again}, ${byHand}; agents.checks.timeLimit sets the limit`
        );
      }
    } else if (!checks.length) {
      greenSince = undefined;
      waitingFor = ["no check reported yet"];
      if (age >= NO_CI) end(0, sha);
    } else {
      const set = names(checks.map(nameOf).sort());
      if (greenSince === undefined || set !== greenSet) {
        greenSince = Date.now();
        greenSet = set;
      }
      waitingFor = ["confirming that no further check appears"];
      if (Date.now() - greenSince >= SETTLE && age >= NO_CI) end(0, sha);
    }
  }
  let wait = POLL;
  if (pending) wait = Math.max(SECOND, Math.min(wait, state.first + limit - Date.now()));
  if (Date.now() + wait + RESERVE > deadline) break;
  sleep(wait);
}
end(3, "WAITING", "state: waiting", `branch: ${branch}`, `url: ${url}`, `checks: ${names(waitingFor)}`, `next: ${again}`);
