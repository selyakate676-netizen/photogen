#!/usr/bin/env python3
"""Manual future launch inside systemd --pty with masked env. No secret files/argv."""
import argparse
import getpass
import os
from pathlib import Path
import pwd
import re
import sys
import warnings

p = argparse.ArgumentParser()
p.add_argument('--approve-one-order', action='store_true', required=True)
p.add_argument('--user-id', required=True)
p.add_argument('--photoshoot-id', required=True)
args = p.parse_args()
uuid = re.compile(r'[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\Z')
release = Path.cwd().resolve()
if (pwd.getpwuid(os.geteuid()).pw_name != 'photogen'
        or release.parent != Path('/srv/photogen/releases')
        or not uuid.fullmatch(args.user_id) or not uuid.fullmatch(args.photoshoot_id)):
    raise SystemExit('STOP: invalid user, release or target')
# Must execute inside a systemd mount namespace masking the production env target.
mounts = Path('/proc/self/mountinfo').read_text()
if not any(line.split()[4] == '/srv/photogen/shared/.env.local' for line in mounts.splitlines()):
    raise SystemExit('STOP: masked env mount required')
if not sys.stdin.isatty() or not sys.stderr.isatty():
    raise SystemExit('STOP: interactive TTY required')
warnings.simplefilter('error', getpass.GetPassWarning)
token = getpass.getpass('New Replicate API token (hidden): ')
if not token or token.strip() != token or any(c.isspace() for c in token):
    raise SystemExit('STOP: invalid hidden input')
env = {'HOME': '/home/photogen', 'PATH': '/usr/bin:/bin', 'NODE_ENV': 'production',
       'NEXT_TELEMETRY_DISABLED': '1', 'RECOVERY_GENERATION_MODE': 'approved-polling-v1',
       'RECOVERY_GENERATION_USER_ID': args.user_id,
       'RECOVERY_GENERATION_PHOTOSHOOT_ID': args.photoshoot_id,
       'REPLICATE_API_TOKEN': token}
os.execve('/usr/bin/node', ['/usr/bin/node', '--require',
          str(release / 'ops/recovery/recovery-runtime-guard.cjs'),
          str(release / 'node_modules/next/dist/bin/next'), 'start',
          '--hostname', '127.0.0.1', '--port', '3003'], env)
