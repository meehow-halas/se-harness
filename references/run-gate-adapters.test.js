"use strict";

// The adapters of the run gate for Codex, Cursor, OpenCode and OMP, against the
// real install and the real scripts/run-gate. Inputs of Codex and Cursor are the
// captures of docs/archive/run-gate/host-probe.md (test/fixtures/hosts).

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { pathToFileURL } = require("url");

const { REPO_ROOT, runCli, withTempDir, writeFile } = require("../test/helpers");

const fixture = (name) => JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "test", "fixtures", "hosts", name), "utf8"));
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const runFiles = (dir) => fs.readdirSync(path.join(dir, ".seh/local/runs"));
const RUN = /run ([0-9a-f]{10})/;
const KEY = "031-refunds";

// withTempDir of the helpers removes the directory before an async body ends.
async function project(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seh-gate-"));
  try {
    assert.equal(runCli(["install"], { cwd: dir }).status, 0);
    return await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// The command a host hook file holds for one event, run as the host would.
function hookCommand(dir, file, event) {
  const data = JSON.parse(read(dir, file));
  const entries = data.hooks[event].flatMap((e) => (e.hooks ? e.hooks : [e]));
  const found = entries.find((h) => String(h.command).includes("run-gate"));
  assert.ok(found, `no run-gate hook on ${event} in ${file}`);
  return found.command;
}

function shellHook(dir, file, event, input) {
  const r = spawnSync("sh", ["-c", hookCommand(dir, file, event)], {
    cwd: dir,
    input: JSON.stringify(input),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: "" },
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout) : null;
}

// Hosts: prompt(text) -> context string or null; end({busy}) -> {block: reason} | {warn} | null.
function jsonHost(file, fixtures, shape) {
  return async (dir) => {
    const prompt = fixtures.prompt;
    const stop = fixtures.stop;
    const withDir = (f, extra = {}) => ({ ...f, cwd: dir, workspace_roots: [dir], ...extra });
    return {
      prompt: async (text) => {
        const out = shellHook(dir, file, shape.promptEvent, withDir(prompt, { prompt: text }));
        return out && (out.hookSpecificOutput ? out.hookSpecificOutput.additionalContext : out.additional_context) || null;
      },
      end: async (extra = {}) => {
        const out = shellHook(dir, file, shape.stopEvent, withDir(stop, extra));
        if (!out) return null;
        if (out.decision === "block") return { block: out.reason };
        if (out.followup_message) return { block: out.followup_message };
        return { warn: out.systemMessage || out.user_message };
      },
      breakInput: async () => {
        const r = spawnSync("sh", ["-c", hookCommand(dir, file, shape.stopEvent)], { cwd: dir, input: "{broken", encoding: "utf8" });
        return r;
      },
    };
  };
}

async function load(dir, source) {
  const copy = path.join(dir, `${path.basename(source, ".js")}.mjs`);
  fs.copyFileSync(path.join(dir, source), copy);
  return import(`${pathToFileURL(copy).href}?${Math.random()}`);
}

const opencodeHost = async (dir) => {
  const mod = await load(dir, ".opencode/plugins/seh-run-gate.js");
  const hooks = {};
  const puts = [];
  const synthetic = [];
  await mod.default.setup({
    location: { directory: dir },
    session: {
      hook: async (name, fn) => {
        hooks[name] = fn;
      },
      instructions: { entry: { put: async (v) => puts.push(v) } },
      synthetic: async (v) => synthetic.push(v),
    },
  });
  return {
    prompt: async (text) => {
      puts.length = 0;
      await hooks.prompt({ sessionID: "ses_1", messageID: "msg_1", prompt: { text, files: [] }, delivery: "steer" });
      return puts.length ? puts[0].value : null;
    },
    end: async ({ busy = false } = {}) => {
      synthetic.length = 0;
      await hooks["experimental.idle"]({ sessionID: "ses_1", background: busy ? [{ kind: "shell" }] : [] });
      return synthetic.length ? { block: synthetic[0].text } : null;
    },
  };
};

const ompHost = async (dir) => {
  const mod = await load(dir, ".omp/extensions/seh-run-gate.js");
  const handlers = {};
  const sent = [];
  mod.default({ on: (name, fn) => (handlers[name] = fn), sendUserMessage: (t) => sent.push(t) });
  const ctx = (jobs = []) => ({
    cwd: dir,
    sessionManager: { getSessionId: () => "omp-session-1" },
    getAsyncJobSnapshot: () => ({ running: jobs }),
  });
  return {
    prompt: async (text) => {
      const out = await handlers.before_agent_start({ type: "before_agent_start", reason: "prompt", prompt: text }, ctx());
      return out ? out.message.content : null;
    },
    end: async ({ busy = false, stopReason = "stop" } = {}) => {
      sent.length = 0;
      const event = { type: "agent_end", messages: [{ role: "assistant", stopReason }] };
      await handlers.agent_end(event, ctx(busy ? [{ id: "job" }] : []));
      return sent.length ? { block: sent[0] } : null;
    },
  };
};

const HOSTS = [
  {
    id: "codex",
    invoke: "$",
    make: jsonHost(".codex/hooks.json", { prompt: fixture("codex-prompt.json"), stop: fixture("codex-stop.json") }, { promptEvent: "UserPromptSubmit", stopEvent: "Stop" }),
    cursorLike: false,
  },
  {
    id: "cursor",
    invoke: "/",
    make: jsonHost(".cursor/hooks.json", { prompt: fixture("cursor-prompt.json"), stop: fixture("cursor-stop.json") }, { promptEvent: "beforeSubmitPrompt", stopEvent: "stop" }),
    interrupted: { status: "aborted" },
  },
  { id: "opencode", invoke: "/", make: opencodeHost },
  { id: "omp", invoke: "/", make: ompHost, interrupted: { stopReason: "aborted" } },
];

function receipt(dir, run, step) {
  writeFile(dir, `.seh/local/receipts/${KEY}.json`, JSON.stringify({ task: KEY, step, run, time: new Date().toISOString() }));
}

for (const host of HOSTS) {
  describe(`run gate adapter: ${host.id}`, () => {
    const runit = `${host.invoke}_runit ${KEY}`;

    test("arms from the raw prompt, gives the context, ignores other prompts", () =>
      project(async (dir) => {
        const h = await host.make(dir);
        assert.equal(await h.prompt("add a refunds export"), null);
        assert.equal(await h.prompt(`${host.invoke}_shipit A-1`), null);
        assert.equal(await h.end(), null);
        const context = await h.prompt(runit);
        assert.match(context, RUN);
        assert.match(context, /done/);
        assert.match(context, /run-gate (tasks|stop)/);
        assert.equal(runFiles(dir).length, 1);
      }));

    test("blocks a premature end with the next stage; the reason reaches the agent", () =>
      project(async (dir) => {
        const h = await host.make(dir);
        await h.prompt(runit);
        const out = await h.end();
        assert.match(out.block, /is not finished/);
        assert.match(out.block, /next stage/);
      }));

    test("a receipt of this run releases it; one without the run id does not", () =>
      project(async (dir) => {
        const h = await host.make(dir);
        const run = RUN.exec(await h.prompt(runit))[1];
        const gate = (...a) => spawnSync("sh", [path.join(dir, ".seh/scripts/run-gate"), ...a], { cwd: dir, encoding: "utf8" });
        assert.match(gate("tasks", run, KEY).stdout, /^OK/);
        receipt(dir, "0000000000", "done");
        assert.ok((await h.end()).block);
        receipt(dir, run, "done");
        assert.equal(await h.end(), null);
      }));

    test("a registered stop allows the end; a version question is refused", () =>
      project(async (dir) => {
        const h = await host.make(dir);
        const run = RUN.exec(await h.prompt(runit))[1];
        const gate = (...a) => spawnSync("sh", [path.join(dir, ".seh/scripts/run-gate"), ...a], { cwd: dir, encoding: "utf8" });
        assert.match(gate("stop", run, "--question", "Q1", "--kind", "version", "--text", "minor?").stdout, /^BLOCKED:/);
        assert.ok((await h.end()).block);
        assert.match(gate("stop", run, "--blocked", "no credentials", "--evidence", "HTTP 401", "--kind", "other").stdout, /^OK/);
        assert.equal(await h.end(), null);
      }));

    test("three blocks without progress, then the end is allowed", () =>
      project(async (dir) => {
        const h = await host.make(dir);
        await h.prompt(runit);
        for (let i = 0; i < 3; i++) assert.ok((await h.end()).block);
        const out = await h.end();
        assert.ok(!out || !out.block);
        assert.equal(await h.end(), null);
      }));

    test("background work allows the end and keeps the run armed", () =>
      project(async (dir) => {
        const h = await host.make(dir);
        await h.prompt(runit);
        const busy = host.id === "cursor" || host.id === "codex" ? null : await h.end({ busy: true });
        if (host.id === "opencode" || host.id === "omp") assert.equal(busy, null);
        assert.ok((await h.end()).block);
      }));

    if (host.interrupted) {
      test("an interrupt is not blocked", () =>
        project(async (dir) => {
          const h = await host.make(dir);
          await h.prompt(runit);
          assert.equal(await h.end(host.interrupted), null);
          assert.ok((await h.end()).block);
        }));
    }

    test("a failure inside the hook lets the turn end", () =>
      project(async (dir) => {
        if (host.id === "codex" || host.id === "cursor") {
          const h = await host.make(dir);
          const r = await h.breakInput();
          assert.equal(r.status, 0);
          const out = JSON.parse(r.stdout);
          assert.equal(out.decision, undefined);
          assert.equal(out.followup_message, undefined);
          assert.match(out.systemMessage || out.user_message, /seh run gate is off/);
        } else {
          // run-gate fails: the plugin arms nothing and blocks nothing.
          fs.writeFileSync(path.join(dir, ".seh/scripts/run-gate"), "#!/bin/sh\nexit 1\n");
          const h = await host.make(dir);
          assert.equal(await h.prompt(runit), null);
          assert.equal(await h.end(), null);
        }
      }));
  });
}

describe("run gate install files", () => {
  const RUNGATE = (s) => s.includes("run-gate");

  test("each host gets its run-gate hook once, after two installs; foreign hooks stay", () =>
    withTempDir((dir) => {
      writeFile(dir, ".codex/hooks.json", JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command: "echo keep-codex" }] }] } }));
      writeFile(dir, ".cursor/hooks.json", JSON.stringify({ version: 1, hooks: { stop: [{ command: "echo keep-cursor" }] } }));
      for (let i = 0; i < 2; i++) assert.equal(runCli(["install"], { cwd: dir }).status, 0);
      const codex = JSON.parse(read(dir, ".codex/hooks.json"));
      assert.deepEqual(codex.hooks.Stop.flatMap((e) => e.hooks.map((h) => h.command)), [
        "echo keep-codex",
        ".seh/scripts/run-gate check --host codex",
      ]);
      assert.equal(codex.hooks.UserPromptSubmit.length, 1);
      const cursor = JSON.parse(read(dir, ".cursor/hooks.json"));
      assert.deepEqual(cursor.hooks.stop.map((e) => e.command), [
        "echo keep-cursor",
        ".seh/scripts/run-gate check --host cursor",
      ]);
      assert.equal(cursor.hooks.beforeSubmitPrompt.length, 1);
      assert.equal(RUNGATE(read(dir, ".claude/settings.json")), true);

      assert.equal(runCli(["uninstall"], { cwd: dir }).status, 0);
      assert.deepEqual(JSON.parse(read(dir, ".codex/hooks.json")), { hooks: { Stop: [{ hooks: [{ type: "command", command: "echo keep-codex" }] }] } });
      assert.deepEqual(JSON.parse(read(dir, ".cursor/hooks.json")), { version: 1, hooks: { stop: [{ command: "echo keep-cursor" }] } });
    }));

  test("plugin files: installed, an older seh version replaced, a foreign file kept", () =>
    withTempDir((dir) => {
      const oc = ".opencode/plugins/seh-run-gate.js";
      const omp = ".omp/extensions/seh-run-gate.js";
      writeFile(dir, oc, "// seh-managed: run-gate (older)\nexport default { id: 'old' };\n");
      writeFile(dir, omp, "export default function mine() {}\n");
      const out = runCli(["install"], { cwd: dir });
      assert.equal(out.status, 0);
      assert.equal(read(dir, oc), read(REPO_ROOT, "references/opencode-run-gate.js"));
      assert.equal(read(dir, omp), "export default function mine() {}\n");
      assert.match(out.stdout, /\.omp\/extensions\/seh-run-gate\.js is not seh's file/);
      assert.equal(runCli(["uninstall"], { cwd: dir }).status, 0);
      assert.equal(fs.existsSync(path.join(dir, oc)), false);
      assert.equal(read(dir, omp), "export default function mine() {}\n");
    }));
});
