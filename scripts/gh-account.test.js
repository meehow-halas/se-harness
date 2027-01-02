"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const {
  FAKE_CLOCK,
  assertBlocked,
  assertOk,
  git,
  initGitRepo,
  runScript,
  startTask,
  withTempDir,
  writeFile,
} = require("../test/helpers");

const TASK = "ABC-7";

// ssh stub: -G resolves the host, -T greets the owner of the "key".
function sshStub(file, log, { user, host = "github.com", hello }) {
  const greeting =
    hello ?? `Hi ${user}! You've successfully authenticated, but GitHub does not provide shell access.`;
  fs.writeFileSync(
    file,
    `#!/bin/sh
printf '%s\\n' "$*" >>"${log}"
case $1 in
  -G) printf 'user git\\nhostname ${host}\\n' ;;
  -T) cat >&2 <<'EOT'
${greeting}
EOT
    exit 1 ;;
  *) exit 255 ;;
esac
`,
    { mode: 0o755 }
  );
}

// gh stub: has a token for each of `accounts`; logs the GH_TOKEN of every pr call.
function ghStub(file, log, { accounts, oldGh, states }) {
  const pr = {
    number: 7,
    state: "OPEN",
    url: "https://example.com/pr/7",
    mergeable: "MERGEABLE",
    headRefName: TASK,
    baseRefName: "trunk",
  };
  fs.writeFileSync(
    file,
    `#!/bin/sh
if [ "$1" = auth ]; then
  ${oldGh ? "echo 'unknown flag: --user' >&2; exit 1" : ""}
  for last; do :; done
  case " ${accounts.join(" ")} " in
    *" $last "*) echo "token-of-$last"; exit 0 ;;
  esac
  echo "no oauth token found" >&2
  exit 1
fi
printf '%s %s\\n' "\${GH_TOKEN:-none}" "$2" >>"${log}"
case "$2" in
  list)
    case "$*" in
      *--jq*"--state open"*|*"--state open"*--jq*) ;;
      *--jq*) echo "${states ?? ""}" ;;
      *--base*) echo '${JSON.stringify([pr])}' ;;
      *) echo '[]' ;;
    esac ;;
  create) echo https://example.com/pr/1 ;;
  view) echo '{"statusCheckRollup":[],"headRefOid":"abc","mergeable":"MERGEABLE","state":"OPEN"}' ;;
  merge) ;;
esac
`,
    { mode: 0o755 }
  );
}

function fixture(
  { url = "git@work:o/r.git", ssh = { user: "alice" }, accounts = ["alice", "bob"], oldGh, states, config },
  run
) {
  withTempDir((cwd) => {
    initGitRepo(cwd, { baseBranch: "trunk" });
    assertOk(startTask(cwd, TASK));
    git(cwd, ["branch", "feature/x"]);
    git(cwd, ["remote", "add", "origin", url]);
    if (config) writeFile(cwd, "harness.config.json", JSON.stringify(config));
    const bin = path.join(cwd, ".bin");
    fs.mkdirSync(bin);
    const ghLog = path.join(bin, "gh.log");
    const sshLog = path.join(bin, "ssh.log");
    sshStub(path.join(bin, "ssh"), sshLog, ssh);
    ghStub(path.join(bin, "gh"), ghLog, { accounts, oldGh, states });
    const lines = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").trim().split("\n") : []);
    const env = {
      PATH: `${bin}${path.delimiter}${process.env.PATH}`,
      GH_TOKEN: "",
      GITHUB_TOKEN: "",
      GIT_SSH: "",
      GIT_SSH_COMMAND: "",
      ...FAKE_CLOCK,
    };
    run({
      cwd,
      bin,
      script: (name, args, extra) => runScript(name, args, { cwd, env: { ...env, ...extra } }),
      calls: () => lines(ghLog),
      ssh: () => lines(sshLog),
    });
  });
}

const SCRIPTS = [
  ["open-pr", [TASK]],
  ["open-target-pr", ["feature/x"]],
  ["merge-pr", [TASK]],
  ["pr-state", [TASK]],
];

function assertAllAs(calls, token) {
  assert.ok(calls.length > 0, "gh pr was called");
  for (const line of calls) assert.equal(line.split(" ")[0], token, line);
}

describe("gh account of the remote's SSH key", () => {
  for (const [name, args] of SCRIPTS) {
    for (const user of ["alice", "bob"]) {
      test(`${name} runs gh as ${user}, the key owner`, () => {
        fixture({ url: `git@alias-${user}:o/r.git`, ssh: { user } }, (f) => {
          const result = f.script(name, args);
          assertOk(result);
          assertAllAs(f.calls(), `token-of-${user}`);
          assert.ok(f.ssh().some((l) => l.startsWith("-T") && l.endsWith(`git@alias-${user}`)));
          assert.doesNotMatch(result.stdout + result.stderr, /token-of-/);
        });
      });
    }

    test(`${name} is BLOCKED, with no pr call, when gh has no token for the owner`, () => {
      fixture({ accounts: ["bob"] }, (f) => {
        assertBlocked(f.script(name, args), new RegExp(`no token for alice.*retry ${name}`));
        assert.deepEqual(f.calls(), []);
      });
    });
  }

  test("pr-state with pr off: no token for the owner is state none", () => {
    const config = { agents: { baseBranch: "trunk", git: { pr: false } } };
    fixture({ accounts: [], config }, (f) => {
      const result = f.script("pr-state", [TASK]);
      assert.equal(assertOk(result).fields.state, "none", result.stdout);
      assert.deepEqual(f.calls(), []);
    });
  });

  test("ssh URL with a port asks that port", () => {
    fixture({ url: "ssh://git@ssh.github.com:443/o/r.git", ssh: { user: "bob", host: "ssh.github.com" } }, (f) => {
      assertOk(f.script("open-pr", [TASK]));
      assertAllAs(f.calls(), "token-of-bob");
      assert.ok(f.ssh().some((l) => /^-T .*-p 443 git@ssh\.github\.com$/.test(l)), f.ssh().join("\n"));
    });
  });

  test("the only remote counts when it is not named origin", () => {
    fixture({}, (f) => {
      git(f.cwd, ["remote", "rename", "origin", "upstream"]);
      assertOk(f.script("open-pr", [TASK]));
      assertAllAs(f.calls(), "token-of-alice");
    });
  });

  for (const via of ["GIT_SSH_COMMAND", "core.sshCommand", "GIT_SSH"]) {
    test(`asks the ssh git uses: ${via}`, () => {
      fixture({}, (f) => {
        const other = path.join(f.bin, "other-ssh");
        sshStub(other, path.join(f.bin, "other.log"), { user: "bob" });
        if (via === "core.sshCommand") git(f.cwd, ["config", via, other]);
        assertOk(f.script("open-pr", [TASK], via === "core.sshCommand" ? {} : { [via]: other }));
        assertAllAs(f.calls(), "token-of-bob");
      });
    });
  }

  for (const name of ["GH_TOKEN", "GITHUB_TOKEN"]) {
    test(`${name} already set wins`, () => {
      fixture({}, (f) => {
        assertOk(f.script("open-pr", [TASK], { [name]: "mine" }));
        assertAllAs(f.calls(), name === "GH_TOKEN" ? "mine" : "none");
        assert.deepEqual(f.ssh(), []);
      });
    });
  }

  const untouched = {
    "HTTPS remote": { url: "https://github.com/o/r.git" },
    "local path remote": { url: "/tmp/nowhere.git" },
    "another host": { ssh: { user: "alice", host: "gitlab.com" } },
    "deploy key": { ssh: { hello: "Hi o/r! You've successfully authenticated, but nothing." } },
    offline: { ssh: { hello: "ssh: Could not resolve hostname github.com" } },
    "gh without --user": { oldGh: true },
  };
  for (const [name, opts] of Object.entries(untouched)) {
    test(`${name}: gh keeps its own account`, () => {
      fixture(opts, (f) => {
        assertOk(f.script("open-pr", [TASK]));
        assertAllAs(f.calls(), "none");
      });
    });
  }

  test("commit-task asks about an old PR as the key owner", () => {
    const config = { agents: { baseBranch: "trunk", git: { worktree: false } } };
    fixture({ ssh: { user: "bob" }, states: "MERGED", config }, (f) => {
      git(f.cwd, ["worktree", "remove", "--force", path.join(".git", "seh-worktrees", TASK)]);
      writeFile(f.cwd, "work.txt", "work\n");
      assertOk(f.script("commit-task", [TASK, "--user-request", "commit it", "work.txt"]));
      assertAllAs(f.calls(), "token-of-bob");
      assert.equal(git(f.cwd, ["branch", "--show-current"]).stdout.trim(), `${TASK}-2`);
    });
  });
});
