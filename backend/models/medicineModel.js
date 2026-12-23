const { pool } = require('../config/db');

async function findAll({ search = '', categoryId = '', stockStatus = '', prescription = '', includeInactive = false } = {}) {
  const conditions = [];
  const params = [];

  if (!includeInactive) {
    conditions.push('m.is_active = 1');
  }
  if (search) {
    conditions.push('(m.name LIKE ? OR m.generic_name LIKE ? OR m.brand LIKE ? OR m.strength LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (categoryId) {
    conditions.push('m.category_id = ?');
    params.push(Number(categoryId));
  }
  if (prescription !== '' && prescription !== undefined) {
    conditions.push('m.requires_prescription = ?');
    params.push(Number(prescription));
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const havingConditions = [];
  if (stockStatus === 'low') {
    havingConditions.push('sellable_stock > 0 AND sellable_stock <= m.min_stock_level');
  } else if (stockStatus === 'out') {
    havingConditions.push('sellable_stock = 0');
  } else if (stockStatus === 'healthy') {
    havingConditions.push('sellable_stock > m.min_stock_level');
  } else if (stockStatus === 'low_or_out') {
    havingConditions.push('sellable_stock <= m.min_stock_level');
  }

  const having = havingConditions.length ? `HAVING ${havingConditions.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT m.*,
            ANY_VALUE(c.name) AS category_name,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS sellable_stock,
            COALESCE(SUM(CASE WHEN b.expiry_date <= CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS expired_stock,
            COALESCE(SUM(b.available_quantity), 0) AS total_stock,
            COUNT(DISTINCT CASE WHEN b.available_quantity > 0 THEN b.id END) AS active_batch_count,
            MIN(CASE WHEN b.available_quantity > 0 AND b.expiry_date > CURDATE() THEN b.expiry_date END) AS nearest_expiry_date,
            MIN(CASE WHEN b.available_quantity > 0 AND b.expiry_date > CURDATE() THEN b.selling_price END) AS min_selling_price,
            MAX(CASE WHEN b.available_quantity > 0 AND b.expiry_date > CURDATE() THEN b.selling_price END) AS max_selling_price
     FROM medicines m
     JOIN categories c ON c.id = m.category_id
     LEFT JOIN batches b ON b.medicine_id = m.id
     ${where}
     GROUP BY m.id
     ${having}
     ORDER BY m.name ASC`,
    params
  );

  return rows;
}

async function findById(id) {
  const [rows] = await pool.query(
    `SELECT m.*,
            ANY_VALUE(c.name) AS category_name,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS sellable_stock,
            COALESCE(SUM(CASE WHEN b.expiry_date <= CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS expired_stock,
            COALESCE(SUM(b.available_quantity), 0) AS total_stock,
            MIN(CASE WHEN b.available_quantity > 0 AND b.expiry_date > CURDATE() THEN b.expiry_date END) AS nearest_expiry_date
     FROM medicines m
     JOIN categories c ON c.id = m.category_id
     LEFT JOIN batches b ON b.medicine_id = m.id
     WHERE m.id = ?
     GROUP BY m.id
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function create({
  name,
  generic_name,
  brand,
  category_id,
  description = null,
  dosage_form,
  strength,
  unit = 'Strip',
  min_stock_level = 20,
  requires_prescription = 0,
}) {
  const [result] = await pool.query(
    `INSERT INTO medicines
      (name, generic_name, brand, category_id, description, dosage_form, strength, unit, min_stock_level, requires_prescription)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      generic_name,
      brand,
      category_id,
      description,
      dosage_form,
      strength,
      unit,
      min_stock_level,
      requires_prescription ? 1 : 0,
    ]
  );
  return findById(result.insertId);
}

async function update(id, data) {
  await pool.query(
    `UPDATE medicines
     SET name = COALESCE(?, name),
         generic_name = COALESCE(?, generic_name),
         brand = COALESCE(?, brand),
         category_id = COALESCE(?, category_id),
         description = COALESCE(?, description),
         dosage_form = COALESCE(?, dosage_form),
         strength = COALESCE(?, strength),
         unit = COALESCE(?, unit),
         min_stock_level = COALESCE(?, min_stock_level),
         requires_prescription = COALESCE(?, requires_prescription),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [
      data.name ?? null,
      data.generic_name ?? null,
      data.brand ?? null,
      data.category_id ?? null,
      data.description ?? null,
      data.dosage_form ?? null,
      data.strength ?? null,
      data.unit ?? null,
      data.min_stock_level ?? null,
      data.requires_prescription !== undefined ? (data.requires_prescription ? 1 : 0) : null,
      data.is_active !== undefined ? (data.is_active ? 1 : 0) : null,
      id,
    ]
  );
  return findById(id);
}

async function countReferences(id) {
  const [[batches]] = await pool.query('SELECT COUNT(*) AS cnt FROM batches WHERE medicine_id = ?', [id]);
  const [[saleItems]] = await pool.query('SELECT COUNT(*) AS cnt FROM sale_items WHERE medicine_id = ?', [id]);
  const [[purchaseItems]] = await pool.query('SELECT COUNT(*) AS cnt FROM purchase_items WHERE medicine_id = ?', [id]);
  return batches.cnt + saleItems.cnt + purchaseItems.cnt;
}

async function remove(id) {
  const [result] = await pool.query('DELETE FROM medicines WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

async function getLowStockMedicines(conn = pool) {
  const [rows] = await conn.query(
    `SELECT m.id, m.name, m.generic_name, m.brand, m.unit, m.min_stock_level,
            ANY_VALUE(c.name) AS category_name,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS sellable_stock
     FROM medicines m
     JOIN categories c ON c.id = m.category_id
     LEFT JOIN batches b ON b.medicine_id = m.id
     WHERE m.is_active = 1
     GROUP BY m.id
     HAVING sellable_stock <= m.min_stock_level
     ORDER BY sellable_stock ASC, m.name ASC`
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
  getLowStockMedicines,
};
