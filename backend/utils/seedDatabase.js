require('dotenv').config();
const { pool } = require('../config/db');
const expiryService = require('../services/expiryService');

async function seed() {
  console.log('[Seed] Running MediStock expiry & low-stock monitor...');
  const expiryResult = await expiryService.runExpiryCheck();
  console.log('[Seed] Completed. Expiry check summary:', expiryResult);
  console.log('[Seed] Note: Initial admin account must be registered via the Initial Admin Setup UI.');
  await pool.end();
}

seed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
