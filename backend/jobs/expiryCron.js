const cron = require('node-cron');
const env = require('../config/env');
const expiryService = require('../services/expiryService');

let scheduledTask = null;

function startExpiryCronJob() {
  if (scheduledTask) {
    return scheduledTask;
  }

  if (!cron.validate(env.cron.expirySchedule)) {
    console.error(`[ExpiryCron] Invalid cron expression: "${env.cron.expirySchedule}". Falling back to "0 8 * * *".`);
  }

  const expression = cron.validate(env.cron.expirySchedule) ? env.cron.expirySchedule : '0 8 * * *';

  scheduledTask = cron.schedule(
    expression,
    async () => {
      console.log(`[ExpiryCron] Running scheduled expiry check at ${new Date().toISOString()}`);
      try {
        const result = await expiryService.runExpiryCheck();
        console.log('[ExpiryCron] Completed:', JSON.stringify(result));
      } catch (error) {
        console.error('[ExpiryCron] Failed:', error);
      }
    },
    {
      timezone: env.cron.timezone,
    }
  );

  console.log(`[ExpiryCron] Scheduled daily expiry monitor (${expression}, TZ: ${env.cron.timezone})`);

  if (env.cron.runOnStartup) {
    expiryService
      .runExpiryCheck()
      .then((res) => console.log('[ExpiryCron] Startup check completed:', JSON.stringify(res)))
      .catch((err) => console.error('[ExpiryCron] Startup check error:', err));
  }

  return scheduledTask;
}

module.exports = {
  startExpiryCronJob,
};
