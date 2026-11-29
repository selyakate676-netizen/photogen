// pm2 jlist | node this-file. Read only; never print the input or secret names/values.
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  try {
    const apps = JSON.parse(input).filter(app => app.name === 'photogen');
    if (apps.length !== 1) throw new Error();
    const privateName = /SECRET|TOKEN|PASSWORD|DATABASE_URL|S3_ACCESS_KEY|OPENAI_API_KEY|SUPABASE_SERVICE_ROLE_KEY/;
    function clean(value) {
      if (!value || typeof value !== 'object') return;
      for (const [key, item] of Object.entries(value)) {
        if (privateName.test(key) && item) throw new Error();
        if (key === 'RECOVERY_GENERATION_MODE' && item) throw new Error();
        if (item && typeof item === 'object') clean(item);
      }
    }
    clean(apps[0].pm2_env);
    console.log('PM2_STATE_SECRET_FREE');
  } catch {
    console.error('PM2_STATE_BLOCKED_DO_NOT_SAVE');
    process.exitCode = 1;
  }
});
