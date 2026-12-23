const { pool } = require('../config/db');

async function log({ userId = null, action, entityType = null, entityId = null, details = null, ipAddress = null }, conn = pool) {
  const serializedDetails = details && typeof details !== 'string' ? JSON.stringify(details) : details;
  await conn.query(
    'INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
    [userId, action, entityType, entityId, serializedDetails, ipAddress]
  );
}

async function findRecent(limit = 50) {
  const [rows] = await pool.query(
    `SELECT al.*, u.name AS user_name, u.role AS user_role
     FROM activity_logs al
     LEFT JOIN users u ON u.id = al.user_id
     ORDER BY al.created_at DESC
     LIMIT ?`,
    [Number(limit)]
  );
  return rows;
}

module.exports = {
  log,
  findRecent,
};
