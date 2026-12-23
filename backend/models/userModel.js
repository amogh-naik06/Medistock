const { pool } = require('../config/db');
const AppError = require('../utils/AppError');

async function findByEmail(email, conn = pool) {
  const [rows] = await conn.query(
    `SELECT id, name, email, password_hash, role, status, phone, is_active, last_login, created_at, updated_at
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function findById(id, conn = pool) {
  const [rows] = await conn.query(
    `SELECT id, name, email, role, status, phone, is_active, last_login, created_at, updated_at
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function countAdmins(conn = pool) {
  const [[row]] = await conn.query(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`);
  return Number(row.cnt || 0);
}

async function createAdminAtomically({ name, email, passwordHash, phone = null }) {
  const conn = await pool.getConnection();
  let lockAcquired = false;
  let inTx = false;

  try {
    const [[lockRow]] = await conn.query(`SELECT GET_LOCK('medistock_initial_admin_setup', 5) AS acquired`);
    if (!lockRow || Number(lockRow.acquired) !== 1) {
      throw new AppError('Setup is currently in progress. Please try again.', 409);
    }
    lockAcquired = true;

    await conn.beginTransaction();
    inTx = true;

    const adminCount = await countAdmins(conn);
    if (adminCount > 0) {
      throw new AppError('Initial administrator setup has already been completed.', 403);
    }

    const existingEmail = await findByEmail(email, conn);
    if (existingEmail) {
      throw new AppError('An account with this email address already exists.', 409);
    }

    const [result] = await conn.query(
      `INSERT INTO users (name, email, password_hash, role, status, phone, is_active)
       VALUES (?, ?, ?, 'admin', 'active', ?, 1)`,
      [name, email, passwordHash, phone]
    );

    const created = await findById(result.insertId, conn);
    await conn.commit();
    inTx = false;
    return created;
  } catch (error) {
    if (inTx) {
      try {
        await conn.rollback();
      } catch {
        // Ignore rollback failure
      }
    }
    throw error;
  } finally {
    if (lockAcquired) {
      try {
        await conn.query(`SELECT RELEASE_LOCK('medistock_initial_admin_setup')`);
      } catch {
        // Ignore lock release errors
      }
    }
    conn.release();
  }
}

async function findAll({ search = '', role = '', status = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(name LIKE ? OR email LIKE ? OR phone LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  if (role) {
    conditions.push('role = ?');
    params.push(role);
  }
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT id, name, email, role, status, phone, is_active, last_login, created_at, updated_at
     FROM users
     ${where}
     ORDER BY created_at DESC`,
    params
  );
  return rows;
}

async function findAllStaff({ search = '', status = '' } = {}) {
  return findAll({ search, role: 'staff', status });
}

async function create({ name, email, passwordHash, role = 'staff', phone = null, status = 'active' }) {
  const activeFlag = status === 'active' ? 1 : 0;
  const [result] = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, status, phone, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name, email, passwordHash, role, status, phone, activeFlag]
  );
  return findById(result.insertId);
}

async function update(id, { name, email, phone, status }) {
  const activeFlag = status !== undefined ? (status === 'active' ? 1 : 0) : null;
  await pool.query(
    `UPDATE users
     SET name = COALESCE(?, name),
         email = COALESCE(?, email),
         phone = COALESCE(?, phone),
         status = COALESCE(?, status),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [name ?? null, email ?? null, phone ?? null, status ?? null, activeFlag, id]
  );
  return findById(id);
}

async function updateStatus(id, status) {
  const normalizedStatus = status === 'active' ? 'active' : 'inactive';
  const activeFlag = normalizedStatus === 'active' ? 1 : 0;
  await pool.query('UPDATE users SET status = ?, is_active = ? WHERE id = ?', [
    normalizedStatus,
    activeFlag,
    id,
  ]);
  return findById(id);
}

async function updatePassword(id, passwordHash) {
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
}

async function touchLastLogin(id) {
  await pool.query('UPDATE users SET last_login = NOW() WHERE id = ?', [id]);
}

async function remove(id) {
  const [result] = await pool.query('DELETE FROM users WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

async function countTransactionsByUser(id) {
  const [[salesCount]] = await pool.query('SELECT COUNT(*) AS cnt FROM sales WHERE user_id = ?', [id]);
  const [[purchasesCount]] = await pool.query('SELECT COUNT(*) AS cnt FROM purchases WHERE user_id = ?', [id]);
  return salesCount.cnt + purchasesCount.cnt;
}

module.exports = {
  findByEmail,
  findById,
  countAdmins,
  createAdminAtomically,
  findAll,
  findAllStaff,
  create,
  update,
  updateStatus,
  updatePassword,
  touchLastLogin,
  remove,
  countTransactionsByUser,
};
