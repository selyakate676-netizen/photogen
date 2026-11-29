// Preload inside the masked-env namespace. Never log environment values.
const { createRequire } = require('node:module');
const req = createRequire(process.cwd() + '/package.json');
req('@next/env').loadEnvConfig(process.cwd(), false, { info() {}, warn() {}, error() {} });
const forbidden = ['REPLICATE_WEBHOOK_SIGNING_SECRET', 'CLOUDPAYMENTS_API_SECRET',
  'NEXT_PUBLIC_CLOUDPAYMENTS_PUBLIC_ID', 'OPENAI_API_KEY',
  'CLOUDPAYMENTS_GENERATION_CRON_SECRET', 'PINTEREST_FEED_HMAC_SECRET'];
const mode = process.env.RECOVERY_GENERATION_MODE;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const approved = mode === 'approved-polling-v1'
  && uuid.test(process.env.RECOVERY_GENERATION_USER_ID || '')
  && uuid.test(process.env.RECOVERY_GENERATION_PHOTOSHOOT_ID || '');
if (forbidden.some(k => process.env[k])
  || (mode && !approved)
  || (approved ? !process.env.REPLICATE_API_TOKEN : Boolean(process.env.REPLICATE_API_TOKEN))
  || process.env.CLOUDPAYMENTS_RUB_CHECKOUT_MODE !== 'off') {
  console.error('RECOVERY_CREDENTIAL_GUARD_FAILED');
  process.exit(1);
}
console.log(approved ? 'RECOVERY_POLLING_GUARD_PASS' : 'RECOVERY_DISARMED_GUARD_PASS');
