const { pool } = require('../config/db');
const notificationModel = require('../models/notificationModel');
const stockAlertService = require('./stockAlertService');
const emailService = require('./emailService');

function classifyExpiryAlert(daysToExpiry) {
  if (daysToExpiry <= 0) {
    return {
      type: 'EXPIRED',
      label: 'Expired Batch',
      severity: 'critical',
    };
  }
  if (daysToExpiry <= 7) {
    return {
      type: 'EXPIRY_7',
      label: 'Critical Expiry (<=7 days)',
      severity: 'high',
    };
  }
  if (daysToExpiry <= 15) {
    return {
      type: 'EXPIRY_15',
      label: 'Near Expiry (<=15 days)',
      severity: 'medium',
    };
  }
  if (daysToExpiry <= 30) {
    return {
      type: 'EXPIRY_30',
      label: 'Upcoming Expiry (<=30 days)',
      severity: 'low',
    };
  }
  return null;
}

async function runExpiryCheck() {
  const [batches] = await pool.query(
    `SELECT b.id, b.medicine_id, b.batch_number, b.expiry_date, b.available_quantity,
            m.name AS medicine_name, m.unit,
            DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry
     FROM batches b
     JOIN medicines m ON m.id = b.medicine_id
     WHERE b.available_quantity > 0
       AND DATEDIFF(b.expiry_date, CURDATE()) <= 30
     ORDER BY b.expiry_date ASC`
  );

  const counts = {
    expired: 0,
    within_7_days: 0,
    within_15_days: 0,
    within_30_days: 0,
  };

  const newlyCreatedAlerts = [];

  for (const batch of batches) {
    const days = Number(batch.days_to_expiry);
    if (days <= 0) counts.expired += 1;
    else if (days <= 7) counts.within_7_days += 1;
    else if (days <= 15) counts.within_15_days += 1;
    else counts.within_30_days += 1;

    const classification = classifyExpiryAlert(days);
    if (!classification) continue;

    const dedupKey = `batch_${batch.id}_${classification.type}`;
    const expiryDateFormatted = new Date(batch.expiry_date).toISOString().slice(0, 10);
    const title = `${classification.label}: ${batch.medicine_name}`;
    const message =
      days <= 0
        ? `Batch ${batch.batch_number} (${batch.available_quantity} ${batch.unit} remaining) expired on ${expiryDateFormatted} and is blocked from sales.`
        : `Batch ${batch.batch_number} (${batch.available_quantity} ${batch.unit}) expires in ${days} day(s) on ${expiryDateFormatted}.`;

    const result = await notificationModel.createUnique({
      type: classification.type,
      title,
      message,
      medicineId: batch.medicine_id,
      batchId: batch.id,
      dedupKey,
    });

    if (result.inserted) {
      newlyCreatedAlerts.push({
        type: classification.type,
        title,
        message,
        batchId: batch.id,
      });
    }
  }

  const lowStockAlerts = await stockAlertService.checkAllLowStock(pool);
  const allNewAlerts = [...newlyCreatedAlerts, ...lowStockAlerts];

  const emailResult = await emailService.sendExpiryDigest(allNewAlerts);

  return {
    checkedAt: new Date().toISOString(),
    batchesScanned: batches.length,
    counts,
    newExpiryNotifications: newlyCreatedAlerts.length,
    newLowStockNotifications: lowStockAlerts.length,
    emailResult,
  };
}

module.exports = {
  runExpiryCheck,
  classifyExpiryAlert,
};
