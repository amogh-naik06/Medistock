const { pool } = require('../config/db');

function expiryStatusCase(alias = 'b') {
  return `CASE
    WHEN DATEDIFF(${alias}.expiry_date, CURDATE()) <= 0 THEN 'EXPIRED'
    WHEN DATEDIFF(${alias}.expiry_date, CURDATE()) <= 7 THEN 'CRITICAL_7'
    WHEN DATEDIFF(${alias}.expiry_date, CURDATE()) <= 15 THEN 'WARNING_15'
    WHEN DATEDIFF(${alias}.expiry_date, CURDATE()) <= 30 THEN 'NOTICE_30'
    ELSE 'SAFE'
  END`;
}

async function findAll({ search = '', medicineId = '', supplierId = '', expiryFilter = '', onlyInStock = false } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(b.batch_number LIKE ? OR m.name LIKE ? OR m.generic_name LIKE ? OR s.name LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (medicineId) {
    conditions.push('b.medicine_id = ?');
    params.push(Number(medicineId));
  }
  if (supplierId) {
    conditions.push('b.supplier_id = ?');
    params.push(Number(supplierId));
  }
  if (onlyInStock) {
    conditions.push('b.available_quantity > 0');
  }
  if (expiryFilter === 'expired') {
    conditions.push('DATEDIFF(b.expiry_date, CURDATE()) <= 0');
  } else if (expiryFilter === '7') {
    conditions.push('DATEDIFF(b.expiry_date, CURDATE()) BETWEEN 1 AND 7');
  } else if (expiryFilter === '15') {
    conditions.push('DATEDIFF(b.expiry_date, CURDATE()) BETWEEN 1 AND 15');
  } else if (expiryFilter === '30') {
    conditions.push('DATEDIFF(b.expiry_date, CURDATE()) BETWEEN 1 AND 30');
  } else if (expiryFilter === 'safe') {
    conditions.push('DATEDIFF(b.expiry_date, CURDATE()) > 30');
  } else if (expiryFilter === 'sellable') {
    conditions.push('b.expiry_date > CURDATE() AND b.available_quantity > 0');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT b.*,
            m.name AS medicine_name,
            m.generic_name,
            m.brand,
            m.unit,
            m.strength,
            m.dosage_form,
            c.name AS category_name,
            s.name AS supplier_name,
            DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
            ${expiryStatusCase('b')} AS expiry_status
     FROM batches b
     JOIN medicines m ON m.id = b.medicine_id
     JOIN categories c ON c.id = m.category_id
     LEFT JOIN suppliers s ON s.id = b.supplier_id
     ${where}
     ORDER BY b.expiry_date ASC, b.id ASC`,
    params
  );
  return rows;
}

async function findById(id, conn = pool) {
  const [rows] = await conn.query(
    `SELECT b.*,
            m.name AS medicine_name,
            m.generic_name,
            m.unit,
            s.name AS supplier_name,
            DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
            ${expiryStatusCase('b')} AS expiry_status
     FROM batches b
     JOIN medicines m ON m.id = b.medicine_id
     LEFT JOIN suppliers s ON s.id = b.supplier_id
     WHERE b.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findByMedicineAndBatchNumber(medicineId, batchNumber, conn = pool) {
  const [rows] = await conn.query(
    'SELECT * FROM batches WHERE medicine_id = ? AND batch_number = ? LIMIT 1',
    [medicineId, batchNumber]
  );
  return rows[0] || null;
}

async function findFefoEligibleBatches(medicineId, conn = pool, lockForUpdate = false) {
  const lockClause = lockForUpdate ? 'FOR UPDATE' : '';
  const [rows] = await conn.query(
    `SELECT id, medicine_id, supplier_id, batch_number, manufacturing_date, expiry_date,
            purchase_price, selling_price, available_quantity,
            DATEDIFF(expiry_date, CURDATE()) AS days_to_expiry
     FROM batches
     WHERE medicine_id = ?
       AND available_quantity > 0
       AND expiry_date > CURDATE()
     ORDER BY expiry_date ASC, id ASC
     ${lockClause}`,
    [medicineId]
  );
  return rows;
}

async function create(data, conn = pool) {
  const [result] = await conn.query(
    `INSERT INTO batches
      (medicine_id, supplier_id, batch_number, manufacturing_date, expiry_date, purchase_price, selling_price, initial_quantity, available_quantity, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.medicine_id,
      data.supplier_id || null,
      data.batch_number,
      data.manufacturing_date,
      data.expiry_date,
      data.purchase_price,
      data.selling_price,
      data.initial_quantity,
      data.available_quantity,
      data.notes || null,
    ]
  );
  return findById(result.insertId, conn);
}

async function updateDetails(id, data) {
  await pool.query(
    `UPDATE batches
     SET supplier_id = COALESCE(?, supplier_id),
         batch_number = COALESCE(?, batch_number),
         manufacturing_date = COALESCE(?, manufacturing_date),
         expiry_date = COALESCE(?, expiry_date),
         purchase_price = COALESCE(?, purchase_price),
         selling_price = COALESCE(?, selling_price),
         notes = COALESCE(?, notes)
     WHERE id = ?`,
    [
      data.supplier_id ?? null,
      data.batch_number ?? null,
      data.manufacturing_date ?? null,
      data.expiry_date ?? null,
      data.purchase_price ?? null,
      data.selling_price ?? null,
      data.notes ?? null,
      id,
    ]
  );
  return findById(id);
}

async function getExpiryMonitoringSummary() {
  const [batches] = await pool.query(
    `SELECT b.*,
            m.name AS medicine_name,
            m.generic_name,
            m.unit,
            m.strength,
            c.name AS category_name,
            s.name AS supplier_name,
            DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
            ${expiryStatusCase('b')} AS expiry_status,
            (b.available_quantity * b.purchase_price) AS cost_value
     FROM batches b
     JOIN medicines m ON m.id = b.medicine_id
     JOIN categories c ON c.id = m.category_id
     LEFT JOIN suppliers s ON s.id = b.supplier_id
     WHERE b.available_quantity > 0
       AND DATEDIFF(b.expiry_date, CURDATE()) <= 30
     ORDER BY b.expiry_date ASC, b.id ASC`
  );
  return batches;
}

module.exports = {
  findAll,
  findById,
  findByMedicineAndBatchNumber,
  findFefoEligibleBatches,
  create,
  updateDetails,
  getExpiryMonitoringSummary,
};
