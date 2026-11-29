// Recovery operator only: read an existing token through a read-only namespace alias.
// No token file, argv, systemd Environment or output. Next sees only the filtered env.
const fs = require('node:fs');
const { createRequire } = require('node:module');
const release = '/srv/photogen/releases/rc-polling-0647a6e';
const source = '/run/photogen-polling-token-source/.env.local';
const target = JSON.parse(fs.readFileSync('/home/photogen/recovery-polling-0647a6e/target.json', 'utf8'));
if (process.cwd() !== release || !process.argv[2]
  || String(fs.statSync(source).ino) !== process.argv[2]
  || target.photoshootId !== '8ad19dcb-ac3b-42dc-b30b-98117bf96c8a'
  || target.maxCreates !== 2 || target.deadlineSeconds !== 600 || !target.armed)
  throw new Error('RECOVERY_LAUNCH_TARGET_OR_MOUNT_INVALID');
const masked = fs.statSync('/srv/photogen/shared/.env.local');
const filtered = fs.statSync('/home/photogen/recovery-functional/test.env');
if (masked.ino !== filtered.ino || masked.dev !== filtered.dev)
  throw new Error('RECOVERY_ENV_MASK_REQUIRED');
const req = createRequire(release + '/package.json');
req('@next/env').loadEnvConfig('/run/photogen-polling-token-source', false,
  { info() {}, warn() {}, error() {} });
const token = process.env.REPLICATE_API_TOKEN;
if (!token) throw new Error('RECOVERY_TOKEN_MISSING');
const clean = {
  HOME: '/home/photogen', PATH: '/usr/bin:/bin', NODE_ENV: 'production',
  NEXT_TELEMETRY_DISABLED: '1', RECOVERY_GENERATION_MODE: 'approved-polling-v1',
  RECOVERY_GENERATION_USER_ID: target.userId,
  RECOVERY_GENERATION_PHOTOSHOOT_ID: target.photoshootId,
  REPLICATE_API_TOKEN: token,
};
process.execve('/usr/bin/node', ['/usr/bin/node', '--require',
  '/home/photogen/recovery-polling-0647a6e/prediction-diagnostics.cjs', '--require',
  release + '/ops/recovery/recovery-runtime-guard.cjs',
  release + '/node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3003'], clean);
