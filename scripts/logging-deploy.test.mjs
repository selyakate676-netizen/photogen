import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const workflow = readFileSync(new URL("../.github/workflows/deploy.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const script = workflow.split("          script: |\n")[1].split("\n")
  .map(line => line.startsWith("            ") ? line.slice(12) : line).join("\n");
const bash = process.env.BASH_BIN || (process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "/bin/bash");

test("deploy shell and conditional rollback: approved paths and preparation failures", () => {
  assert.equal(spawnSync(bash, ["--noprofile", "--norc", "-n"], { input: script }).status, 0);
  const start = script.slice(script.indexOf("prepare_photogen_logs() {"), script.indexOf("\nassert_pm2_clean()"));
  assert.ok(start.includes('grep -Fxq -- "$target_sha"'));
  // Exercise the real rollback function with synthetic POSIX metadata and injected syscall failures.
  // Windows cannot enforce Linux modes; no real PM2 process is started.
  const simulated = start.replaceAll("/etc/photogen", '"$fixture/approval"')
    .replace(': > "$log_file"', '[ "$TEST_FAILURE" != create ] && : > "$log_file"')
    .replace('"$PM2_BIN" start', "printf '%s\\n' start");
  for (const [approved, trusted, enabled, failure = ""] of [[true, true, true], [false, true, false], [true, false, false], ...["mkdir", "chmod", "touch", "stat", "mode", "owner", "type", "create"].map(f => [true, true, false, f])]) {
    const fixture = mkdtempSync(join(tmpdir(), "photogen-logging-test-"));
    try {
      mkdirSync(join(fixture, "approval"));
      mkdirSync(join(fixture, "shared"));
      writeFileSync(join(fixture, "approval", "logging-approved-shas"), "a".repeat(40) + "\n");
      const harness = `
        fixture="$FIXTURE_ROOT"
        if command -v cygpath >/dev/null; then fixture=$(cygpath -u "$fixture"); fi
        SHARED_DIR="$fixture/shared"; CURRENT_LINK="$fixture/release"
        PM2_HOME="$fixture/pm2"; PRODUCTION_ENV_FILE="$fixture/not-read.env"
        git() { printf '%s\\n' "$TEST_SHA"; }
        mkdir() { [ "$TEST_FAILURE" != mkdir ] || return 1; command mkdir -p "\${@: -1}" || return 1; if [ "$TEST_FAILURE" = type ]; then command mkdir -p "$fixture/shared/logs/stdout.log"; fi; }
        chmod() { [ "$TEST_FAILURE" != chmod ]; }
        touch() { [ "$TEST_FAILURE" != touch ] || return 1; command touch "$@"; }
        stat() {
          if [ "$TEST_TRUSTED" != yes ]; then printf '1001:777\\n';
          elif [ "$3" = "$fixture/approval" ]; then printf '0:755\\n';
          elif [ "$3" = "$fixture/approval/logging-approved-shas" ]; then printf '0:644\\n';
          elif [ "$TEST_FAILURE" = stat ]; then return 1;
          elif [ "$TEST_FAILURE" = mode ]; then printf '%s:777\\n' "$(id -u)";
          elif [ "$TEST_FAILURE" = owner ]; then printf '%s:700\\n' \"$(( $(id -u) + 1 ))\";
          elif [ -d "$3" ]; then printf '%s:700\\n' "$(id -u)";
          else printf '%s:600\\n' "$(id -u)"; fi
        }
        ${simulated}
        wait_for_login() { return 0; }; assert_pm2_clean() { return 0; }
        if start_current_loopback && wait_for_login 3001 && assert_pm2_clean; then :; else exit 19; fi
      `;
      const result = spawnSync(bash, ["--noprofile", "--norc", "-c", harness], {
        encoding: "utf8", timeout: 10000,
        env: { ...process.env, FIXTURE_ROOT: fixture, TEST_SHA: (approved ? "a" : "b").repeat(40), TEST_TRUSTED: trusted ? "yes" : "no", TEST_FAILURE: failure },
      });
      assert.equal(result.status, 0, result.stderr);
      const args = result.stdout.trim().split(/\r?\n/);
      assert.ok(args.includes("--output"));
      const out = args[args.indexOf("--output") + 1];
      const err = args[args.indexOf("--error") + 1];
      assert.equal(enabled ? out.endsWith("/shared/logs/stdout.log") : out === "/dev/null", true, result.stderr);
      assert.equal(enabled ? err.endsWith("/shared/logs/stderr.log") : err === "/dev/null", true);
      if (enabled) assert.equal(existsSync(join(fixture, "shared", "logs", "stdout.log")), true);
      if (failure) assert.ok(result.stderr.includes("PHOTOGEN_LOG_PREPARATION_FAILED_USING_DEV_NULL"));
    } finally {
      assert.equal(resolve(fixture).startsWith(resolve(tmpdir()) + (process.platform === "win32" ? "\\" : "/")), true);
      rmSync(fixture, { recursive: true, force: true });
    }
  }
});

test("PhotoGen-only rotation preserves open file descriptors and checks sizes every minute", () => {
  const config = readFileSync(new URL("../ops/logging/photogen.logrotate", import.meta.url), "utf8");
  for (const option of ["size 10M", "rotate 7", "compress", "nodelaycompress", "copytruncate", "su photogen photogen"]) {
    assert.ok(config.split(/\r?\n/).some(line => line.trim() === option));
  }
  const timer = readFileSync(new URL("../ops/logging/photogen-logrotate.timer", import.meta.url), "utf8");
  const service = readFileSync(new URL("../ops/logging/photogen-logrotate.service", import.meta.url), "utf8");
  assert.ok(timer.includes("OnCalendar=*-*-* *:*:00"));
  assert.ok(service.includes("--state /var/lib/logrotate/photogen.status /etc/logrotate-photogen.conf"));
});
