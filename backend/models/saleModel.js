const { pool } = require('../config/db');

async function findAll({ search = '', customerId = '', paymentMethod = '', startDate = '', endDate = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(s.invoice_number LIKE ? OR c.name LIKE ? OR c.phone LIKE ? OR u.name LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (customerId) {
    conditions.push('s.customer_id = ?');
    params.push(Number(customerId));
  }
  if (paymentMethod) {
    conditions.push('s.payment_method = ?');
    params.push(paymentMethod);
  }
  if (startDate) {
    conditions.push('DATE(s.sale_date) >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('DATE(s.sale_date) <= ?');
    params.push(endDate);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT s.*,
            ANY_VALUE(COALESCE(c.name, 'Walk-in Customer')) AS customer_name,
            ANY_VALUE(c.phone) AS customer_phone,
            ANY_VALUE(COALESCE(u.name, 'System')) AS billed_by,
            COUNT(si.id) AS line_count,
            COALESCE(SUM(si.quantity), 0) AS total_units
     FROM sales s
     LEFT JOIN customers c ON c.id = s.customer_id
     LEFT JOIN users u ON u.id = s.user_id
     LEFT JOIN sale_items si ON si.sale_id = s.id
     ${where}
     GROUP BY s.id
     ORDER BY s.sale_date DESC, s.id DESC`,
    params
  );
  return rows;
}

async function findById(id) {
  const [[sale]] = await pool.query(
    `SELECT s.*,
            COALESCE(c.name, 'Walk-in Customer') AS customer_name,
            c.phone AS customer_phone,
            c.email AS customer_email,
            c.address AS customer_address,
            COALESCE(u.name, 'System') AS billed_by
     FROM sales s
     LEFT JOIN customers c ON c.id = s.customer_id
     LEFT JOIN users u ON u.id = s.user_id
     WHERE s.id = ?
     LIMIT 1`,
    [id]
  );

  if (!sale) return null;

  const [items] = await pool.query(
    `SELECT si.*,
            m.name AS medicine_name,
            m.generic_name,
            m.strength,
            m.dosage_form,
            m.unit,
            b.batch_number,
            b.expiry_date
     FROM sale_items si
     JOIN medicines m ON m.id = si.medicine_id
     JOIN batches b ON b.id = si.batch_id
     WHERE si.sale_id = ?
     ORDER BY si.id ASC`,
    [id]
  );

  return { ...sale, items };
}

async function getNextSequenceNumber(conn = pool) {
  const [[row]] = await conn.query('SELECT COALESCE(MAX(id), 0) + 1 AS next_seq FROM sales');
  return row.next_seq;
}

module.exports = {
  findAll,
  findById,
  getNextSequenceNumber,
};
