const env = require('../config/env');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  // Handle MySQL/TiDB common constraint & connection errors cleanly without exposing internals
  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'A record with this unique value already exists.';
  } else if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
    statusCode = 409;
    message = 'Cannot delete this record because it is referenced by existing inventory or transactions.';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    statusCode = 400;
    message = 'Referenced record does not exist.';
  } else if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    statusCode = 400;
    message = 'Operation violates inventory quantity constraints (stock cannot be negative).';
  } else if (
    ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'PROTOCOL_CONNECTION_LOST', 'ER_ACCESS_DENIED_ERROR'].includes(
      err.code
    )
  ) {
    statusCode = 503;
    message = 'Database service is temporarily unavailable. Please try again shortly.';
  } else if (statusCode >= 500 && env.nodeEnv === 'production') {
    message = 'An unexpected server error occurred.';
  }

  if (statusCode >= 500) {
    console.error('[Server Error]', err.code || '', err.message);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.details ? { details: err.details } : {}),
    ...(env.nodeEnv === 'development' && !env.isServerless && statusCode >= 500
      ? { stack: err.stack }
      : {}),
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
