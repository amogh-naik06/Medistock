const { pool } = require('../config/db');

async function findAll({ type = '', isRead = '', limit = 100 } = {}) {
  const conditions = [];
  const params = [];

  if (type) {
    conditions.push('n.type = ?');
    params.push(type);
  }
  if (isRead !== '' && isRead !== undefined) {
    conditions.push('n.is_read = ?');
    params.push(Number(isRead));
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT n.*, m.name AS medicine_name, b.batch_number, b.expiry_date, b.available_quantity
     FROM notifications n
     LEFT JOIN medicines m ON m.id = n.medicine_id
     LEFT JOIN batches b ON b.id = n.batch_id
     ${where}
     ORDER BY n.is_read ASC, n.created_at DESC
     LIMIT ?`,
    [...params, Number(limit)]
  );
  return rows;
}

async function getUnreadCount() {
  const [[row]] = await pool.query('SELECT COUNT(*) AS unread_count FROM notifications WHERE is_read = 0');
  return row.unread_count || 0;
}

async function createUnique({ type, title, message, medicineId = null, batchId = null, dedupKey = null }, conn = pool) {
  if (dedupKey) {
    const [result] = await conn.query(
      `INSERT IGNORE INTO notifications (type, title, message, medicine_id, batch_id, dedup_key)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [type, title, message, medicineId, batchId, dedupKey]
    );
    return { inserted: result.affectedRows > 0, id: result.insertId || null };
  }

  const [result] = await conn.query(
    `INSERT INTO notifications (type, title, message, medicine_id, batch_id)
     VALUES (?, ?, ?, ?, ?)`,
    [type, title, message, medicineId, batchId]
  );
  return { inserted: true, id: result.insertId };
}

async function hasUnreadLowStock(medicineId, conn = pool) {
  const [[row]] = await conn.query(
    `SELECT id FROM notifications WHERE type = 'LOW_STOCK' AND medicine_id = ? AND is_read = 0 LIMIT 1`,
    [medicineId]
  );
  return Boolean(row);
}

async function markAsRead(id) {
  const [result] = await pool.query(
    'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ?',
    [id]
  );
  return result.affectedRows > 0;
}

async function markAllAsRead(type = '') {
  if (type) {
    const [result] = await pool.query(
      'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE is_read = 0 AND type = ?',
      [type]
    );
    return result.affectedRows;
  }
  const [result] = await pool.query(
    'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE is_read = 0'
  );
  return result.affectedRows;
}

module.exports = {
  findAll,
  getUnreadCount,
  createUnique,
  hasUnreadLowStock,
  markAsRead,
  markAllAsRead,
};
