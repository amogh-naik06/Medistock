const { pool } = require('../config/db');

async function findAll({ search = '', supplierId = '', startDate = '', endDate = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(p.purchase_number LIKE ? OR s.name LIKE ? OR u.name LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  if (supplierId) {
    conditions.push('p.supplier_id = ?');
    params.push(Number(supplierId));
  }
  if (startDate) {
    conditions.push('DATE(p.purchase_date) >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('DATE(p.purchase_date) <= ?');
    params.push(endDate);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT p.*,
            ANY_VALUE(s.name) AS supplier_name,
            ANY_VALUE(s.phone) AS supplier_phone,
            ANY_VALUE(COALESCE(u.name, 'System')) AS created_by,
            COUNT(pi.id) AS item_count,
            COALESCE(SUM(pi.quantity), 0) AS total_units
     FROM purchases p
     JOIN suppliers s ON s.id = p.supplier_id
     LEFT JOIN users u ON u.id = p.user_id
     LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
     ${where}
     GROUP BY p.id
     ORDER BY p.purchase_date DESC, p.id DESC`,
    params
  );
  return rows;
}

async function findById(id) {
  const [[purchase]] = await pool.query(
    `SELECT p.*,
            s.name AS supplier_name,
            s.contact_person AS supplier_contact,
            s.phone AS supplier_phone,
            s.email AS supplier_email,
            s.address AS supplier_address,
            COALESCE(u.name, 'System') AS created_by
     FROM purchases p
     JOIN suppliers s ON s.id = p.supplier_id
     LEFT JOIN users u ON u.id = p.user_id
     WHERE p.id = ?
     LIMIT 1`,
    [id]
  );

  if (!purchase) return null;

  const [items] = await pool.query(
    `SELECT pi.*,
            m.name AS medicine_name,
            m.generic_name,
            m.strength,
            m.unit,
            b.batch_number,
            b.manufacturing_date,
            b.expiry_date,
            b.selling_price
     FROM purchase_items pi
     JOIN medicines m ON m.id = pi.medicine_id
     JOIN batches b ON b.id = pi.batch_id
     WHERE pi.purchase_id = ?
     ORDER BY pi.id ASC`,
    [id]
  );

  return { ...purchase, items };
}

async function getNextSequenceNumber(conn = pool) {
  const [[row]] = await conn.query('SELECT COALESCE(MAX(id), 0) + 1 AS next_seq FROM purchases');
  return row.next_seq;
}

module.exports = {
  findAll,
  findById,
  getNextSequenceNumber,
};
