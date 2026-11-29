"""Linux-only isolated shell control-flow tests. Never touch VPS services or real env.

Only test copies replace the managed root, privilege gate and external commands.
These tests do not prove sudo/systemd privilege enforcement or real PM2 readiness.
"""
import os
from pathlib import Path
import re
import subprocess
import tempfile
import textwrap
import unittest

REPO = Path(__file__).resolve().parents[1]


class RecoveryOperations(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="photogen-ops-test-")
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / "shared").mkdir()
        (self.root / "shared/.env.local").write_text("SYNTHETIC=not-a-secret\n")
        for name in ("old", "new"):
            r = self.root / "releases" / name
            (r / "node_modules/next/dist/bin").mkdir(parents=True)
            (r / "node_modules/next/dist/bin/next").touch()
            (r / ".next").mkdir()
            (r / ".next/BUILD_ID").write_text(name + "-build")
            (r / "package-lock.json").write_text("{}")
            (r / ".env.local").symlink_to(self.root / "shared/.env.local")
        (self.root / "current").symlink_to(self.root / "releases/old")
        self.log = self.root / "ops.log"

    def run_script(self, name, functions, args, mode="success"):
        source = (REPO / "ops/recovery" / name).read_text()
        source = source.replace("/srv/photogen", str(self.root))
        source = source.replace("$EUID -eq 0", "1 -eq 1")
        if name == "switch-release.sh":
            source = re.sub(r"^pm2_as_app\(\) \{.*?\}\s*$", "", source, flags=re.M)
        script = self.root / (name + ".test-copy")
        script.write_text("#!/usr/bin/env bash\n" + functions + "\n" + source)
        return subprocess.run(["bash", str(script), *map(str, args)],
                              env={**os.environ, "OPS_ROOT": str(self.root),
                                   "OPS_LOG": str(self.log), "MODE": mode},
                              capture_output=True, text=True, timeout=10)

    def switches(self, mode="success", extra=()):
        functions = r'''
pm2_as_app() {
  echo "$1" >> "$OPS_LOG"
  if [[ "$1" == start && "$MODE" == start_fail && $(readlink -f "$OPS_ROOT/current") == "$OPS_ROOT/releases/new" ]]; then return 1; fi
  return 0
}
curl() {
  if [[ "$MODE" == health_fail && $(readlink -f "$OPS_ROOT/current") == "$OPS_ROOT/releases/new" ]]; then return 1; fi
  return 0
}
sleep() { :; }
'''
        return self.run_script("switch-release.sh", functions,
                               ["--approved-switch", self.root / "releases/new", "new-build", *extra], mode)

    def test_successful_switch_keeps_old_release(self):
        result = self.switches()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.root / "current").resolve(), self.root / "releases/new")
        self.assertTrue((self.root / "releases/old/.next/BUILD_ID").exists())

    def test_start_failure_restores_previous_release(self):
        result = self.switches("start_fail")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((self.root / "current").resolve(), self.root / "releases/old")
        self.assertIn("restored and healthy", result.stderr)

    def test_health_failure_restores_previous_release(self):
        result = self.switches("health_fail")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((self.root / "current").resolve(), self.root / "releases/old")

    def test_initial_switch_requires_explicit_rollback(self):
        (self.root / "current").unlink()
        result = self.switches()
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.log.exists())
        result = self.switches(extra=[self.root / "releases/old"])
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_missing_dependencies_stops_before_pm2(self):
        (self.root / "releases/new/node_modules/next/dist/bin/next").unlink()
        self.assertNotEqual(self.switches().returncode, 0)
        self.assertFalse(self.log.exists())

    def test_external_dependency_symlink_stops_before_pm2(self):
        r = self.root / 'releases/new'
        (r / 'node_modules/next/dist/bin/next').unlink()
        (r / 'node_modules/next/dist/bin/next').symlink_to(
            self.root / 'releases/old/node_modules/next/dist/bin/next')
        self.assertNotEqual(self.switches().returncode, 0)
        self.assertFalse(self.log.exists())

    def test_rollback_env_must_also_use_shared_file(self):
        old = self.root / 'releases/old/.env.local'
        old.unlink()
        old.write_text('SYNTHETIC=stale\n')
        self.assertNotEqual(self.switches().returncode, 0)
        self.assertFalse(self.log.exists())

    def build(self, mode="success"):
        r = self.root / "releases/new"
        (r / ".next/BUILD_ID").unlink()
        functions = r'''
df() {
  local count=0
  [[ ! -f "$OPS_ROOT/df-count" ]] || read -r count < "$OPS_ROOT/df-count"
  echo $((count+1)) > "$OPS_ROOT/df-count"
  local free=6000000
  if [[ "$MODE" == low_disk_before || ( "$MODE" == low_disk_during && "$count" -gt 0 ) ]]; then free=1000000; fi
  printf 'Filesystem 1024-blocks Used Available Capacity Mounted\nsynthetic 9000000 1000000 %s 10%% /\n' "$free"
}
systemd-run() {
  echo launch >> "$OPS_LOG"
  if [[ "$MODE" != build_fail ]]; then echo new-build > "$OPS_ROOT/releases/new/.next/BUILD_ID"; fi
}
systemctl() {
  if [[ "$1" == show ]]; then
    case "$4" in SubState) echo exited;; Result) if [[ "$MODE" == build_fail ]]; then echo exit-code; else echo success; fi;; ExecMainStatus) if [[ "$MODE" == build_fail ]]; then echo 1; else echo 0; fi;; esac
  else echo "$1" >> "$OPS_LOG"; fi
}
sleep() { :; }
'''
        return self.run_script("photogen-build", functions, [r], mode)

    def test_bounded_build_success_cleans_unit(self):
        r = self.build()
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("BOUNDED_BUILD_PASS", r.stdout)
        self.assertIn("stop", self.log.read_text())

    def test_low_disk_before_build_does_not_launch(self):
        r = self.build("low_disk_before")
        self.assertNotEqual(r.returncode, 0)
        self.assertFalse(self.log.exists())

    def test_low_disk_during_build_stops_unit(self):
        r = self.build("low_disk_during")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("stop", self.log.read_text())

    def test_failed_build_not_reported_as_success(self):
        r = self.build("build_fail")
        self.assertNotEqual(r.returncode, 0)
        self.assertNotIn("BOUNDED_BUILD_PASS", r.stdout)
        self.assertIn("stop", self.log.read_text())


class WorkflowRollback(unittest.TestCase):
    """Execute only the workflow's error handler with synthetic operations."""

    def run_rollback(self, mode):
        source = (REPO / '.github/workflows/deploy.yml').read_text()
        shell = textwrap.dedent(source.split('          script: |\n', 1)[1])
        handler = shell.split('rollback_on_error() {', 1)[1].split('\n}\n', 1)[0]
        handler = 'rollback_on_error() {' + handler + '\n}\n'
        with tempfile.TemporaryDirectory() as folder:
            log = Path(folder) / 'operations'
            prelude = r'''
set -euo pipefail
candidate_pid=''
cutover_started=1
previous_release=synthetic-old
RELEASE_DIR=synthetic-new
REPO_DIR=synthetic-repo
PM2_BIN=pm2_mock
atomic_switch_current() { echo link >> "$OPS_LOG"; [[ "$MODE" != link_fail ]]; }
pm2_mock() { echo "$1" >> "$OPS_LOG"; }
start_current_loopback() { echo start >> "$OPS_LOG"; [[ "$MODE" != start_fail ]]; }
wait_for_login() { echo health >> "$OPS_LOG"; [[ "$MODE" != health_fail ]]; }
assert_pm2_clean() { echo env-check >> "$OPS_LOG"; [[ "$MODE" != secret_fail ]]; }
remove_release_dir() { echo cleanup >> "$OPS_LOG"; }
git() { :; }
'''
            # EXIT trap supplies a real nonzero status to the actual handler.
            result = subprocess.run(['bash', '-c', prelude + handler +
                                     'trap rollback_on_error EXIT\nexit 7\n'],
                                    env={**os.environ, 'MODE': mode, 'OPS_LOG': str(log)},
                                    capture_output=True, text=True, timeout=10)
            return result, log.read_text().splitlines()

    def test_healthy_rollback_saves_after_health_and_retains_failure(self):
        result, operations = self.run_rollback('success')
        self.assertEqual(result.returncode, 7)
        self.assertIn('ROLLBACK_HEALTHY', result.stdout)
        self.assertLess(operations.index('health'), operations.index('save'))

    def test_unhealthy_rollback_never_saves_or_cleans_release(self):
        for mode in ('start_fail', 'health_fail', 'link_fail', 'secret_fail'):
            with self.subTest(mode=mode):
                result, operations = self.run_rollback(mode)
                self.assertEqual(result.returncode, 7)
                self.assertNotIn('save', operations)
                self.assertNotIn('cleanup', operations)
                self.assertIn('manual recovery required', result.stdout)

    def test_recovery_retention_never_enumerates_or_removes_existing_releases(self):
        source = (REPO / '.github/workflows/deploy.yml').read_text()
        shell = textwrap.dedent(source.split('          script: |\n', 1)[1])
        body = shell.split('cleanup_releases_except() {', 1)[1].split('\n}\n', 1)[0]
        script = '''set -euo pipefail
PRESERVE_RECOVERY_RELEASES=1
find() { echo UNEXPECTED_FIND >&2; return 1; }
remove_release_dir() { echo UNEXPECTED_DELETE >&2; return 1; }
git() { echo UNEXPECTED_GIT >&2; return 1; }
cleanup_releases_except() {''' + body + '\n}\ncleanup_releases_except synthetic-current synthetic-rollback\n'
        result = subprocess.run(['bash', '-c', script], capture_output=True, text=True, timeout=10)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('retention frozen', result.stdout)
        self.assertEqual(result.stderr, '')


if __name__ == "__main__":
    unittest.main(verbosity=2)
