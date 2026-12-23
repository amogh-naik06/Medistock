const crypto = require('crypto');
const env = require('../config/env');
const batchModel = require('../models/batchModel');
const expiryService = require('../services/expiryService');
const activityLogModel = require('../models/activityLogModel');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function verifyCronSecret(provided) {
  if (!env.cron.secret || !provided) return false;
  const expectedBuf = Buffer.from(String(env.cron.secret), 'utf8');
  const providedBuf = Buffer.from(String(provided), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

const getExpiryMonitor = asyncHandler(async (req, res) => {
  const batches = await batchModel.getExpiryMonitoringSummary();

  const summary = {
    expired: batches.filter((b) => b.expiry_status === 'EXPIRED'),
    critical_7: batches.filter((b) => b.expiry_status === 'CRITICAL_7'),
    warning_15: batches.filter((b) => b.expiry_status === 'WARNING_15'),
    notice_30: batches.filter((b) => b.expiry_status === 'NOTICE_30'),
  };

  res.json({
    success: true,
    data: {
      counts: {
        expired: summary.expired.length,
        critical_7: summary.critical_7.length,
        warning_15: summary.warning_15.length,
        notice_30: summary.notice_30.length,
      },
      batches,
    },
  });
});

const triggerExpiryCheck = asyncHandler(async (req, res) => {
  const result = await expiryService.runExpiryCheck();

  await activityLogModel.log({
    userId: req.user.id,
    action: 'MANUAL_EXPIRY_CHECK',
    entityType: 'system',
    details: result,
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    message: 'Expiry & stock alert check completed.',
    data: result,
  });
});

const runScheduledExpiryCheck = asyncHandler(async (req, res) => {
  if (!env.cron.secret) {
    throw new AppError('CRON_SECRET is not configured on the server.', 500);
  }

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerSecret = req.headers['x-cron-secret'] || '';
  const candidate = bearerToken || headerSecret;

  if (!verifyCronSecret(candidate)) {
    throw new AppError('Unauthorized scheduled cron request.', 401);
  }

  const result = await expiryService.runExpiryCheck();

  await activityLogModel.log({
    userId: null,
    action: 'SCHEDULED_EXPIRY_CHECK',
    entityType: 'system',
    details: result,
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    message: 'Scheduled expiry & stock alert check completed.',
    data: result,
  });
});

module.exports = {
  getExpiryMonitor,
  triggerExpiryCheck,
  runScheduledExpiryCheck,
};
