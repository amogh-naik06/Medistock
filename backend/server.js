const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { testConnection } = require('./config/db');
const { startExpiryCronJob } = require('./jobs/expiryCron');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');
const AppError = require('./utils/AppError');

const authRoutes = require('./routes/authRoutes');
const staffRoutes = require('./routes/staffRoutes');
const userRoutes = require('./routes/userRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const medicineRoutes = require('./routes/medicineRoutes');
const batchRoutes = require('./routes/batchRoutes');
const supplierRoutes = require('./routes/supplierRoutes');
const customerRoutes = require('./routes/customerRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');
const saleRoutes = require('./routes/saleRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const reportRoutes = require('./routes/reportRoutes');
const expiryRoutes = require('./routes/expiryRoutes');

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

const allowedOrigins = new Set(
  env.clientUrl
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

if (process.env.VERCEL_URL) {
  allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
}
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
}

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin requests, server-to-server calls, and Vercel Cron
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new AppError('Origin not allowed by CORS policy.', 403));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.isServerless ? 'combined' : 'dev'));
}

app.get('/api/health', async (req, res) => {
  try {
    await testConnection();
    res.json({
      success: true,
      status: 'healthy',
      database: 'connected',
      environment: env.isServerless ? 'serverless' : env.nodeEnv,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      status: 'degraded',
      database: 'disconnected',
      ...(env.nodeEnv === 'development' ? { error: err.message } : {}),
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/expiry', expiryRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    await testConnection();
    console.log(`[Database] Connected to MySQL/TiDB (${env.db.host}:${env.db.port}/${env.db.database})`);
  } catch (error) {
    console.warn(`[Database] Warning: Could not connect at startup (${error.message}).`);
  }

  startExpiryCronJob();

  app.listen(env.port, () => {
    console.log(`[Server] MediStock API running on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

// Never start an HTTP listener or node-cron inside Vercel Serverless invocations
if (require.main === module && !env.isServerless) {
  startServer();
}

module.exports = app;
