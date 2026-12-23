const { pool } = require('../config/db');

async function findAll() {
  const [rows] = await pool.query(
    `SELECT c.id, c.name, c.description, c.created_at,
            COUNT(m.id) AS medicine_count
     FROM categories c
     LEFT JOIN medicines m ON m.category_id = c.id AND m.is_active = 1
     GROUP BY c.id
     ORDER BY c.name ASC`
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query('SELECT id, name, description, created_at FROM categories WHERE id = ? LIMIT 1', [id]);
  return rows[0] || null;
}

async function create({ name, description = null }) {
  const [result] = await pool.query('INSERT INTO categories (name, description) VALUES (?, ?)', [name, description]);
  return findById(result.insertId);
}

async function update(id, { name, description }) {
  await pool.query(
    'UPDATE categories SET name = COALESCE(?, name), description = COALESCE(?, description) WHERE id = ?',
    [name ?? null, description ?? null, id]
  );
  return findById(id);
}

async function remove(id) {
  const [result] = await pool.query('DELETE FROM categories WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  remove,
};
