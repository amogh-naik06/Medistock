const { pool } = require('../config/db');

async function findAll({ search = '', includeInactive = false } = {}) {
  const conditions = [];
  const params = [];

  if (!includeInactive) {
    conditions.push('s.is_active = 1');
  }
  if (search) {
    conditions.push('(s.name LIKE ? OR s.contact_person LIKE ? OR s.phone LIKE ? OR s.email LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT s.*,
            COUNT(DISTINCT p.id) AS total_purchases,
            COALESCE(SUM(p.total_amount), 0) AS total_purchase_value,
            MAX(p.purchase_date) AS last_purchase_date
     FROM suppliers s
     LEFT JOIN purchases p ON p.supplier_id = s.id AND p.status != 'CANCELLED'
     ${where}
     GROUP BY s.id
     ORDER BY s.name ASC`,
    params
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query(
    `SELECT s.*,
            COUNT(DISTINCT p.id) AS total_purchases,
            COALESCE(SUM(p.total_amount), 0) AS total_purchase_value
     FROM suppliers s
     LEFT JOIN purchases p ON p.supplier_id = s.id AND p.status != 'CANCELLED'
     WHERE s.id = ?
     GROUP BY s.id
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function create({ name, contact_person, phone, email = null, address = null }) {
  const [result] = await pool.query(
    'INSERT INTO suppliers (name, contact_person, phone, email, address) VALUES (?, ?, ?, ?, ?)',
    [name, contact_person, phone, email, address]
  );
  return findById(result.insertId);
}

async function update(id, { name, contact_person, phone, email, address, is_active }) {
  await pool.query(
    `UPDATE suppliers
     SET name = COALESCE(?, name),
         contact_person = COALESCE(?, contact_person),
         phone = COALESCE(?, phone),
         email = COALESCE(?, email),
         address = COALESCE(?, address),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [name ?? null, contact_person ?? null, phone ?? null, email ?? null, address ?? null, is_active ?? null, id]
  );
  return findById(id);
}

async function countReferences(id) {
  const [[purchases]] = await pool.query('SELECT COUNT(*) AS cnt FROM purchases WHERE supplier_id = ?', [id]);
  const [[batches]] = await pool.query('SELECT COUNT(*) AS cnt FROM batches WHERE supplier_id = ?', [id]);
  return purchases.cnt + batches.cnt;
}

async function remove(id) {
  const [result] = await pool.query('DELETE FROM suppliers WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

async function getPurchaseHistory(supplierId) {
  const [rows] = await pool.query(
    `SELECT p.id, p.purchase_number, p.purchase_date, p.subtotal, p.tax_amount, p.discount_amount,
            p.total_amount, p.status, p.notes, ANY_VALUE(COALESCE(u.name, 'System')) AS created_by,
            COUNT(pi.id) AS item_count
     FROM purchases p
     LEFT JOIN users u ON u.id = p.user_id
     LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
     WHERE p.supplier_id = ?
     GROUP BY p.id
     ORDER BY p.purchase_date DESC`,
    [supplierId]
  );
  return rows;
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  countReferences,
  remove,
  getPurchaseHistory,
};
