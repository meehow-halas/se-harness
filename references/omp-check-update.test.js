"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { pathToFileURL } = require("url");

const SOURCE = path.join(__dirname, "omp-check-update.js");
const NOTICE = "seh 9.4.2 is installed; 9.5.0 is available (GitHub tag)";

async function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seh-omp-ext-"));
  try {
    return await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// OMP extensions are ES modules; this package is CommonJS, so import a copy as .mjs.
async function loadExtension(dir) {
  const copy = path.join(dir, "seh-check-update.mjs");
  fs.copyFileSync(SOURCE, copy);
  return import(pathToFileURL(copy).href);
}

// Fake `pi` that records handlers by event name.
function fakePi() {
  const handlers = {};
  return {
    handlers,
    on(event, handler) {
      handlers[event] = handler;
    },
  };
}

function fakeCtx(cwd) {
  const notified = [];
  return {
    notified,
    ctx: {
      cwd,
      ui: {
        notify(message, level) {
          notified.push({ message, level });
        },
      },
    },
  };
}

// A project with .seh/scripts/check-update stubbed: it records argv and $PWD,
// then runs the given shell body.
function installStub(project, body) {
  const scriptDir = path.join(project, ".seh", "scripts");
  fs.mkdirSync(scriptDir, { recursive: true });
  fs.writeFileSync(
    path.join(scriptDir, "check-update"),
    [
      "#!/bin/sh",
      `printf '%s\\n' "$@" > ${JSON.stringify(path.join(project, "stub-argv"))}`,
      `printf '%s' "$PWD" > ${JSON.stringify(path.join(project, "stub-pwd"))}`,
      body,
      "",
    ].join("\n"),
    { mode: 0o755 }
  );
}

function readIfExists(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
}

async function runSessionStart(extension, cwd) {
  const pi = fakePi();
  extension.default(pi);
  const { ctx, notified } = fakeCtx(cwd);
  await pi.handlers.session_start({}, ctx);
  return notified;
}

describe("omp check-update extension", () => {
  test("default export registers a session_start handler", () =>
    withTempDir(async (dir) => {
      const extension = await loadExtension(dir);
      const pi = fakePi();
      extension.default(pi);
      assert.deepEqual(Object.keys(pi.handlers), ["session_start"]);
      assert.equal(typeof pi.handlers.session_start, "function");
    }));

  test("shows the script output once at level info and runs it with --host omp", () =>
    withTempDir(async (project) => {
      installStub(project, `printf '%s\\n' "${NOTICE}"`);
      const extension = await loadExtension(project);
      const notified = await runSessionStart(extension, project);

      assert.deepEqual(notified, [{ message: NOTICE, level: "info" }]);
      const argv = fs.readFileSync(path.join(project, "stub-argv"), "utf8");
      assert.equal(argv, "--host\nomp\n");
    }));

  test("finds the project root from a nested cwd and runs the check there", () =>
    withTempDir(async (project) => {
      installStub(project, `printf '%s\\n' "${NOTICE}"`);
      const nested = path.join(project, "packages", "web", "src");
      fs.mkdirSync(nested, { recursive: true });
      const extension = await loadExtension(project);
      const notified = await runSessionStart(extension, nested);

      assert.deepEqual(notified, [{ message: NOTICE, level: "info" }]);
      const pwd = fs.readFileSync(path.join(project, "stub-pwd"), "utf8");
      assert.equal(fs.realpathSync(pwd), fs.realpathSync(project));
    }));

  test("prints nothing when the script has no output", () =>
    withTempDir(async (project) => {
      installStub(project, "exit 0");
      const extension = await loadExtension(project);
      assert.deepEqual(await runSessionStart(extension, project), []);
    }));

  test("does not notify when the script exits non-zero, even with output", () =>
    withTempDir(async (project) => {
      installStub(project, `printf '%s\\n' "${NOTICE}"\nexit 3`);
      const extension = await loadExtension(project);
      assert.deepEqual(await runSessionStart(extension, project), []);
    }));

  test("does nothing and does not throw when there is no check-update script", () =>
    withTempDir(async (project) => {
      const extension = await loadExtension(project);
      const pi = fakePi();
      extension.default(pi);
      const { ctx, notified } = fakeCtx(project);
      await assert.doesNotReject(pi.handlers.session_start({}, ctx));
      assert.deepEqual(notified, []);
    }));

  test("does nothing and does not throw without a usable context", () =>
    withTempDir(async (project) => {
      installStub(project, `printf '%s\\n' "${NOTICE}"`);
      const extension = await loadExtension(project);
      const pi = fakePi();
      extension.default(pi);
      // No ui on the context: notify throws inside the handler, which must swallow it.
      await assert.doesNotReject(pi.handlers.session_start({}, { cwd: project }));
      assert.equal(readIfExists(path.join(project, "stub-argv")), "--host\nomp\n");
    }));
});
