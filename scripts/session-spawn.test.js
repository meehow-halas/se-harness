"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const {
  argvLogArgv,
  assertBlocked,
  assertOk,
  assertUnchanged,
  runScript,
  withTempDir,
} = require("../test/helpers");

const STUB = `#!/usr/bin/env node
const fs = require("fs");
fs.appendFileSync(process.env.STUB_LOG, JSON.stringify(process.argv.slice(2)) + "\\n");
if (process.env.STUB_STDERR) process.stderr.write(process.env.STUB_STDERR);
process.stdout.write(process.env.STUB_STDOUT || "");
process.exit(Number(process.env.STUB_EXIT || 0));
`;

// PATH without any sehd the developer machine may have.
function pathWithout(command) {
  return (process.env.PATH || "")
    .split(path.delimiter)
    .filter((dir) => dir && !fs.existsSync(path.join(dir, command)))
    .join(path.delimiter);
}

// Run session-spawn with a stub sehd on PATH. `stub` sets what the stub prints.
function spawn(args, { stub = {}, env = {}, detected = true, onPath = true } = {}) {
  let out;
  withTempDir((cwd) => {
    const bin = path.join(cwd, "bin");
    fs.mkdirSync(bin);
    const log = path.join(cwd, "sehd.log");
    if (onPath) {
      fs.writeFileSync(path.join(bin, "sehd"), STUB, { mode: 0o755 });
    }
    const base = pathWithout("sehd");
    const result = runScript("session-spawn", args, {
      cwd,
      env: {
        PATH: onPath ? `${bin}${path.delimiter}${base}` : base,
        SEHD_SOCKET: detected ? "/tmp/some.sock" : "",
        SEHD_TOKEN: detected ? "tok-123" : "",
        STUB_LOG: log,
        STUB_STDOUT: stub.stdout ?? "",
        STUB_STDERR: stub.stderr ?? "",
        STUB_EXIT: String(stub.exit ?? 0),
        ...env,
      },
    });
    out = { result, calls: fs.existsSync(log) ? argvLogArgv(log) : [] };
  });
  return out;
}

const json = (value) => JSON.stringify(value);

describe("session-spawn detect", () => {
  test("sehd only when both env vars are set and sehd is on PATH", () => {
    const { result } = spawn(["detect"]);
    assertOk(result, { spawn: "sehd" });
  });

  for (const [label, opts] of [
    ["no SEHD_SOCKET", { env: { SEHD_SOCKET: "" } }],
    ["no SEHD_TOKEN", { env: { SEHD_TOKEN: "" } }],
    ["neither env var", { detected: false }],
    ["sehd not on PATH", { onPath: false }],
  ]) {
    test(`host fallback: ${label}`, () => {
      const { result, calls } = spawn(["detect"], opts);
      assertUnchanged(result, { spawn: "host" });
      assert.deepEqual(calls, []);
    });
  }
});

describe("session-spawn start", () => {
  test("calls sehd with exactly start, prompt and name; multi-line prompt stays one argument", () => {
    const prompt = '--model evil\nline two $HOME `x` \'q\' "d"\n\ttabbed ąę\n';
    const { result, calls } = spawn(["start", "--name", "ABC-12", "--prompt", prompt], {
      stub: { stdout: json({ id: "sess_9f3", name: "ABC-12" }) },
    });
    assertOk(result);
    assert.deepEqual(calls, [["session", "start", "--prompt", prompt, "--name", "ABC-12"]]);
  });

  test("adds --model only when given, never --harness", () => {
    const { result, calls } = spawn(
      ["start", "--prompt", "do it", "--model", "haiku-x", "--name", "K-1"],
      { stub: { stdout: json({ id: "i1", name: "K-1" }) } }
    );
    assertOk(result);
    assert.deepEqual(calls, [
      ["session", "start", "--prompt", "do it", "--name", "K-1", "--model", "haiku-x"],
    ]);
    assert.ok(!calls[0].includes("--harness"));
  });

  test("prints id and name read from the sehd JSON", () => {
    const { result } = spawn(["start", "--name", "ASK-ed", "--prompt", "p"], {
      stub: { stdout: json({ id: "7c1e-uuid", name: "ASK-ed (child)", extra: 1 }) },
    });
    assertOk(result, { id: "7c1e-uuid", name: "ASK-ed (child)" });
  });

  test("sehd refusal is BLOCKED with its first stderr line and a non-zero exit", () => {
    const { result } = spawn(["start", "--name", "ABC-5", "--prompt", "p"], {
      stub: { exit: 1, stderr: "orchestrator limit reached\nsecond line\n" },
    });
    assertBlocked(result, /sehd refused ABC-5: orchestrator limit reached — /);
    assert.doesNotMatch(result.stdout + result.stderr, /second line/);
  });

  test("refusal without a reason is still BLOCKED", () => {
    const { result } = spawn(["start", "--name", "ABC-5", "--prompt", "p"], {
      stub: { exit: 2 },
    });
    assertBlocked(result, /sehd refused ABC-5/);
  });

  for (const [label, stdout] of [
    ["not JSON", "started ok"],
    ["JSON without id", json({ name: "ABC-5" })],
    ["a JSON array", json([{ id: "x" }])],
  ]) {
    test(`exit 0 with ${label} is BLOCKED`, () => {
      const { result } = spawn(["start", "--name", "ABC-5", "--prompt", "p"], {
        stub: { stdout },
      });
      assertBlocked(result);
    });
  }

  test("missing --name or --prompt is BLOCKED and sehd is not called", () => {
    for (const args of [
      ["start", "--prompt", "p"],
      ["start", "--name", "K"],
      ["start", "--name", "K", "--prompt", ""],
      ["start", "--name"],
      ["start", "--name", "K", "--prompt", "p", "--bogus"],
    ]) {
      const { result, calls } = spawn(args);
      assertBlocked(result, /usage/);
      assert.deepEqual(calls, [], args.join(" "));
    }
  });
});

describe("session-spawn without sehd", () => {
  for (const [label, opts] of [
    ["no env", { detected: false }],
    ["no binary", { onPath: false }],
  ]) {
    for (const args of [
      ["start", "--name", "K", "--prompt", "p"],
      ["list"],
      ["list", "--name", "K"],
      ["get", "sess-1"],
    ]) {
      test(`${args[0]} (${label}) is UNCHANGED spawn: host and calls nothing`, () => {
        const { result, calls } = spawn(args, { ...opts, stub: { stdout: "[]" } });
        assertUnchanged(result, { spawn: "host" });
        assert.deepEqual(calls, []);
      });
    }
  }
});

function sessions(result) {
  const out = {};
  for (const line of result.stdout.split("\n").slice(1)) {
    if (!line) continue;
    const m = line.match(/^session: (.*?) id=(\S*) phase=(\S*) status=(\S*) state=(\S*)$/);
    assert.ok(m, `unexpected line: ${line}`);
    out[m[1]] = { id: m[2], phase: m[3], status: m[4], state: m[5] };
  }
  return out;
}

const T = "2026-12-06T10:00:00Z";
const row = (name, id, status, state, last_turn_end = null) => ({
  id,
  name,
  harness: "claude-code",
  status,
  lifecycle: { state, exit_code: null, reason: null },
  orchestrator: "orch-1",
  started_at: T,
  last_turn_end,
});

describe("session-spawn list", () => {
  const all = [
    row("done", "id-done", "idle", "running", T),
    row("idle-new", "id-idle", "idle", "running", null),
    row("asking", "id-ask", "needs_input", "running", null),
    row("gone", "id-gone", "idle", "exited", T),
    row("shot", "id-shot", "running", "killed"),
    row("missing", "id-lost", "running", "lost"),
    row("broke", "id-err", "error", "running"),
    row("busy", "id-busy", "running", "running", T),
  ];

  test("asks sehd for session list and gives each session the right phase", () => {
    const { result, calls } = spawn(["list"], { stub: { stdout: json(all) } });
    assertOk(result);
    assert.deepEqual(calls, [["session", "list"]]);
    const s = sessions(result);
    assert.deepEqual(Object.keys(s).sort(), all.map((r) => r.name).sort());
    assert.equal(s.done.phase, "finished");
    assert.equal(s["idle-new"].phase, "running");
    assert.equal(s.asking.phase, "waiting");
    assert.equal(s.gone.phase, "failed");
    assert.equal(s.shot.phase, "failed");
    assert.equal(s.missing.phase, "failed");
    assert.equal(s.broke.phase, "failed");
    assert.equal(s.busy.phase, "running");
    assert.deepEqual(s.done, { id: "id-done", phase: "finished", status: "idle", state: "running" });
    assert.deepEqual(s.gone, { id: "id-gone", phase: "failed", status: "idle", state: "exited" });
  });

  test("--name returns only sessions with exactly that name", () => {
    const rows = [
      row("ABC-1", "a1", "idle", "running", T),
      row("ABC-10", "a10", "running", "running"),
      row("xABC-1", "x1", "running", "running"),
      row("ABC-1", "a1b", "needs_input", "running"),
    ];
    const { result } = spawn(["list", "--name", "ABC-1"], { stub: { stdout: json(rows) } });
    assertOk(result);
    const lines = result.stdout.split("\n").filter((l) => l.startsWith("session: "));
    assert.equal(lines.length, 2);
    assert.match(lines[0], /^session: ABC-1 id=a1 phase=finished /);
    assert.match(lines[1], /^session: ABC-1 id=a1b phase=waiting /);
  });

  test("no matching session is OK with no session lines", () => {
    const { result } = spawn(["list", "--name", "nope"], {
      stub: { stdout: json([row("other", "o1", "idle", "running", T)]) },
    });
    assertOk(result);
    assert.doesNotMatch(result.stdout, /session:/);
  });

  test("sehd failure is BLOCKED with its stderr line", () => {
    const { result } = spawn(["list"], { stub: { exit: 1, stderr: "socket closed\n" } });
    assertBlocked(result, /socket closed/);
  });

  test("output that is not an array is BLOCKED", () => {
    const { result } = spawn(["list"], { stub: { stdout: json({ id: "x" }) } });
    assertBlocked(result);
  });
});

describe("session-spawn get", () => {
  test("asks sehd for session get <id> and prints the fields", () => {
    const stdout = json({
      ...row("ABC-3", "id-3", "idle", "running", T),
      last_reply: "Done.\nSecond line\n\nFourth: with colon",
    });
    const { result, calls } = spawn(["get", "id-3"], { stub: { stdout } });
    assertOk(result, {
      name: "ABC-3",
      id: "id-3",
      phase: "finished",
      status: "idle",
      state: "running",
      last_turn_end: T,
    });
    assert.deepEqual(calls, [["session", "get", "id-3"]]);
    assert.ok(
      result.stdout.endsWith("last_reply:\nDone.\nSecond line\n\nFourth: with colon\n"),
      result.stdout
    );
  });

  test("null last_reply and last_turn_end are n/a", () => {
    const stdout = json({ ...row("ABC-4", "id-4", "needs_input", "running"), last_reply: null });
    const { result } = spawn(["get", "id-4"], { stub: { stdout } });
    assertOk(result, { phase: "waiting", last_turn_end: "n/a", last_reply: "n/a" });
  });

  test("phase failed for an exited session", () => {
    const stdout = json({ ...row("ABC-5", "id-5", "idle", "exited", T), last_reply: null });
    const { result } = spawn(["get", "id-5"], { stub: { stdout } });
    assertOk(result, { phase: "failed", state: "exited" });
  });

  test("missing id is BLOCKED and sehd is not called", () => {
    const { result, calls } = spawn(["get"]);
    assertBlocked(result, /usage/);
    assert.deepEqual(calls, []);
  });

  test("sehd failure is BLOCKED with its stderr line", () => {
    const { result } = spawn(["get", "gone-id"], {
      stub: { exit: 1, stderr: "no such session\n" },
    });
    assertBlocked(result, /no such session/);
  });
});

describe("session-spawn usage", () => {
  test("unknown or missing subcommand is BLOCKED", () => {
    assertBlocked(spawn([]).result, /usage/);
    assertBlocked(spawn(["wait", "x"]).result, /usage/);
  });
});
