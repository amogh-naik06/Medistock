const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const userModel = require('../models/userModel');

const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Please sign in.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Invalid authentication token.', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwt.secret);
  } catch (err) {
    throw new AppError('Session expired or invalid token. Please sign in again.', 401);
  }

  const user = await userModel.findById(decoded.id);
  if (!user) {
    throw new AppError('User account no longer exists.', 401);
  }
  if (!user.is_active || user.status !== 'active') {
    throw new AppError('Your account is inactive. Please contact an administrator.', 403);
  }

  // Always derive authoritative role & status from MySQL, never from client claims
  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
  };

  next();
});

module.exports = { authenticate };
