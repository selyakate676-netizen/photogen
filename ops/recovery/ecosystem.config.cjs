// Start PM2 from env -i. Never source production env into PM2.
module.exports = { apps: [{
  name: 'photogen', cwd: '/srv/photogen/current',
  script: '/srv/photogen/current/scripts/start-production.sh',
  interpreter: '/usr/bin/bash', instances: 1, exec_mode: 'fork',
  autorestart: true, max_restarts: 3, min_uptime: '10s', restart_delay: 5000,
  out_file: '/dev/null', error_file: '/dev/null',
  env: { PORT: '3001', NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' },
}] };
