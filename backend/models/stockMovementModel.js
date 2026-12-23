const { pool } = require('../config/db');

async function record(
  {
    medicineId,
    batchId,
    userId = null,
    movementType,
    quantityChange,
    previousQuantity,
    newQuantity,
    referenceType = null,
    referenceId = null,
    reason = null,
  },
  conn = pool
) {
  const [result] = await conn.query(
    `INSERT INTO stock_movements
      (medicine_id, batch_id, user_id, movement_type, quantity_change, previous_quantity, new_quantity, reference_type, reference_id, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      medicineId,
      batchId,
      userId,
      movementType,
      quantityChange,
      previousQuantity,
      newQuantity,
      referenceType,
      referenceId,
      reason,
    ]
  );
  return result.insertId;
}

async function findAll({ medicineId = '', batchId = '', movementType = '', limit = 100 } = {}) {
  const conditions = [];
  const params = [];

  if (medicineId) {
    conditions.push('sm.medicine_id = ?');
    params.push(Number(medicineId));
  }
  if (batchId) {
    conditions.push('sm.batch_id = ?');
    params.push(Number(batchId));
  }
  if (movementType) {
    conditions.push('sm.movement_type = ?');
    params.push(movementType);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT sm.*, m.name AS medicine_name, m.unit, b.batch_number, u.name AS user_name
     FROM stock_movements sm
     JOIN medicines m ON m.id = sm.medicine_id
     JOIN batches b ON b.id = sm.batch_id
     LEFT JOIN users u ON u.id = sm.user_id
     ${where}
     ORDER BY sm.created_at DESC, sm.id DESC
     LIMIT ?`,
    [...params, Number(limit)]
  );
  return rows;
}

module.exports = {
  record,
  findAll,
};
