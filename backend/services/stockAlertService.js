const { pool } = require('../config/db');
const notificationModel = require('../models/notificationModel');
const medicineModel = require('../models/medicineModel');

async function checkLowStockForMedicine(medicineId, conn = pool) {
  const [[med]] = await conn.query(
    `SELECT m.id, m.name, m.unit, m.min_stock_level,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS sellable_stock
     FROM medicines m
     LEFT JOIN batches b ON b.medicine_id = m.id
     WHERE m.id = ? AND m.is_active = 1
     GROUP BY m.id`,
    [medicineId]
  );

  if (!med) return null;

  if (Number(med.sellable_stock) <= Number(med.min_stock_level)) {
    const alreadyUnread = await notificationModel.hasUnreadLowStock(med.id, conn);
    if (!alreadyUnread) {
      const title = `Low Stock Alert: ${med.name}`;
      const message = `Sellable stock is ${med.sellable_stock} ${med.unit}, at or below minimum threshold of ${med.min_stock_level} ${med.unit}.`;
      const result = await notificationModel.createUnique(
        {
          type: 'LOW_STOCK',
          title,
          message,
          medicineId: med.id,
        },
        conn
      );
      if (result.inserted) {
        return { type: 'LOW_STOCK', title, message, medicineId: med.id };
      }
    }
  }
  return null;
}

async function checkAllLowStock(conn = pool) {
  const lowMeds = await medicineModel.getLowStockMedicines(conn);
  const generated = [];

  for (const med of lowMeds) {
    const alreadyUnread = await notificationModel.hasUnreadLowStock(med.id, conn);
    if (!alreadyUnread) {
      const title = `Low Stock Alert: ${med.name}`;
      const message = `Sellable stock is ${med.sellable_stock} ${med.unit}, at or below minimum threshold of ${med.min_stock_level} ${med.unit}.`;
      const result = await notificationModel.createUnique(
        {
          type: 'LOW_STOCK',
          title,
          message,
          medicineId: med.id,
        },
        conn
      );
      if (result.inserted) {
        generated.push({ type: 'LOW_STOCK', title, message, medicineId: med.id });
      }
    }
  }

  return generated;
}

module.exports = {
  checkLowStockForMedicine,
  checkAllLowStock,
};
