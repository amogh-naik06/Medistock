const { pool } = require('../config/db');

async function findAll({ search = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT c.*,
            COUNT(s.id) AS total_orders,
            COALESCE(SUM(s.total_amount), 0) AS total_spent,
            MAX(s.sale_date) AS last_visit
     FROM customers c
     LEFT JOIN sales s ON s.customer_id = c.id
     ${where}
     GROUP BY c.id
     ORDER BY c.created_at DESC`,
    params
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query(
    `SELECT c.*,
            COUNT(s.id) AS total_orders,
            COALESCE(SUM(s.total_amount), 0) AS total_spent
     FROM customers c
     LEFT JOIN sales s ON s.customer_id = c.id
     WHERE c.id = ?
     GROUP BY c.id
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findByPhone(phone) {
  const [rows] = await pool.query('SELECT * FROM customers WHERE phone = ? LIMIT 1', [phone]);
  return rows[0] || null;
}

async function create({ name, phone, email = null, address = null }) {
  const [result] = await pool.query(
    'INSERT INTO customers (name, phone, email, address) VALUES (?, ?, ?, ?)',
    [name, phone, email, address]
  );
  return findById(result.insertId);
}

async function update(id, { name, phone, email, address }) {
  await pool.query(
    `UPDATE customers
     SET name = COALESCE(?, name),
         phone = COALESCE(?, phone),
         email = COALESCE(?, email),
         address = COALESCE(?, address)
     WHERE id = ?`,
    [name ?? null, phone ?? null, email ?? null, address ?? null, id]
  );
  return findById(id);
}

async function getPurchaseHistory(customerId) {
  const [rows] = await pool.query(
    `SELECT s.id, s.invoice_number, s.sale_date, s.subtotal, s.discount_amount,
            s.tax_amount, s.total_amount, s.payment_method, ANY_VALUE(COALESCE(u.name, 'System')) AS billed_by,
            COALESCE(SUM(si.quantity), 0) AS total_items
     FROM sales s
     LEFT JOIN users u ON u.id = s.user_id
     LEFT JOIN sale_items si ON si.sale_id = s.id
     WHERE s.customer_id = ?
     GROUP BY s.id
     ORDER BY s.sale_date DESC`,
    [customerId]
  );
  return rows;
}

module.exports = {
  findAll,
  findById,
  findByPhone,
  create,
  update,
  getPurchaseHistory,
};
