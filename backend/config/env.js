require('dotenv').config();

const isServerless = Boolean(process.env.VERCEL);
const nodeEnv = process.env.NODE_ENV || (isServerless ? 'production' : 'development');
const dbSsl = process.env.DB_SSL !== undefined ? process.env.DB_SSL === 'true' : true;

const jwtSecret =
  process.env.JWT_SECRET || (nodeEnv === 'production' ? '' : 'medistock_dev_secret_change_in_production');
if (nodeEnv === 'production' && (!jwtSecret || jwtSecret.length < 16)) {
  console.warn('[Config] Warning: JWT_SECRET should be set to a strong secret (>= 32 chars) in production.');
}

const env = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv,
  isServerless,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  db: {
    host: (process.env.DB_HOST || '').trim(),
    port: parseInt(process.env.DB_PORT, 10) || 4000,
    user: (process.env.DB_USER || '').trim(),
    password: process.env.DB_PASSWORD || '',
    database: (process.env.DB_NAME || 'medistock_db').trim(),
    ssl: dbSsl,
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT, 10) || 2,
    timezone: process.env.DB_TIMEZONE || 'Z',
  },
  jwt: {
    secret: jwtSecret || 'medistock_missing_jwt_secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
  cron: {
    secret: process.env.CRON_SECRET || '',
    expirySchedule: process.env.EXPIRY_CRON_SCHEDULE || '0 8 * * *',
    timezone: process.env.CRON_TIMEZONE || 'Asia/Kolkata',
    runOnStartup: !isServerless && process.env.RUN_EXPIRY_CHECK_ON_STARTUP === 'true',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'MediStock Alerts <alerts@medistock.local>',
    alertRecipient: process.env.ALERT_RECIPIENT_EMAIL || '',
  },
};

module.exports = env;
