const mysql = require('mysql2/promise');
const env = require('./env');

function assertDatabaseConfig() {
  if (!env.db.host || env.db.host === 'YOUR_TIDB_HOST') {
    throw new Error('DB_HOST is not configured with a valid TiDB Cloud host.');
  }
  if (!env.db.user || env.db.user === 'YOUR_TIDB_USERNAME') {
    throw new Error('DB_USER is not configured with a valid TiDB Cloud username.');
  }
}

function createPoolInstance() {
  const config = {
    host: env.db.host || 'unconfigured-tidb-host.invalid',
    port: env.db.port,
    user: env.db.user || 'unconfigured',
    password: env.db.password,
    database: env.db.database,
    waitForConnections: true,
    connectionLimit: env.db.connectionLimit,
    maxIdle: env.db.connectionLimit,
    idleTimeout: 60000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    queueLimit: 0,
    decimalNumbers: true,
    timezone: env.db.timezone,
  };

  if (env.db.ssl) {
    config.ssl = {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
    };
  }

  return mysql.createPool(config);
}

// Reuse pool across warm serverless invocations to prevent connection exhaustion
const pool = globalThis.__medistockPool || createPoolInstance();
if (!globalThis.__medistockPool) {
  globalThis.__medistockPool = pool;
}

async function testConnection() {
  assertDatabaseConfig();
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    return true;
  } finally {
    connection.release();
  }
}

async function withTransaction(callback) {
  assertDatabaseConfig();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  pool,
  testConnection,
  withTransaction,
};
