const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userModel = require('../models/userModel');
const activityLogModel = require('../models/activityLogModel');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getSetupStatus = asyncHandler(async (req, res) => {
  const adminCount = await userModel.countAdmins();
  res.json({
    success: true,
    data: {
      adminExists: adminCount > 0,
      needsSetup: adminCount === 0,
    },
  });
});

const setupAdmin = asyncHandler(async (req, res) => {
  const { name, email, password, confirmPassword, phone = null } = req.body;

  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (cleanName.length < 2) {
    throw new AppError('Full name must be at least 2 characters.', 400);
  }
  if (!EMAIL_REGEX.test(cleanEmail)) {
    throw new AppError('Please enter a valid email address.', 400);
  }
  if (!password || String(password).length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }
  if (String(password) !== String(confirmPassword)) {
    throw new AppError('Password and confirm password do not match.', 400);
  }

  const passwordHash = await bcrypt.hash(String(password), 10);

  // Atomic check + insert inside GET_LOCK & MySQL transaction; role is forced to 'admin'
  const createdAdmin = await userModel.createAdminAtomically({
    name: cleanName,
    email: cleanEmail,
    passwordHash,
    phone: phone ? String(phone).trim() : null,
  });

  await activityLogModel.log({
    userId: createdAdmin.id,
    action: 'INITIAL_ADMIN_SETUP',
    entityType: 'user',
    entityId: createdAdmin.id,
    details: { email: createdAdmin.email, role: 'admin' },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Administrator account created successfully. Please sign in.',
    data: createdAdmin,
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (!EMAIL_REGEX.test(cleanEmail)) {
    throw new AppError('Please enter a valid email address.', 400);
  }

  const user = await userModel.findByEmail(cleanEmail);
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await bcrypt.compare(String(password), user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.is_active || user.status !== 'active') {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403);
  }

  await userModel.touchLastLogin(user.id);
  await activityLogModel.log({
    userId: user.id,
    action: 'LOGIN',
    entityType: 'user',
    entityId: user.id,
    details: { role: user.role },
    ipAddress: req.ip,
  });

  const token = jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        phone: user.phone,
      },
    },
  });
});

const getProfile = asyncHandler(async (req, res) => {
  const user = await userModel.findById(req.user.id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  res.json({ success: true, data: user });
});

const logout = asyncHandler(async (req, res) => {
  await activityLogModel.log({
    userId: req.user.id,
    action: 'LOGOUT',
    entityType: 'user',
    entityId: req.user.id,
    details: { role: req.user.role },
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || String(newPassword).length < 6) {
    throw new AppError('New password must be at least 6 characters long.', 400);
  }

  const user = await userModel.findByEmail(req.user.email);
  const isMatch = await bcrypt.compare(String(currentPassword), user.password_hash);
  if (!isMatch) {
    throw new AppError('Current password is incorrect.', 400);
  }

  const newHash = await bcrypt.hash(String(newPassword), 10);
  await userModel.updatePassword(req.user.id, newHash);
  await activityLogModel.log({
    userId: req.user.id,
    action: 'CHANGE_PASSWORD',
    entityType: 'user',
    entityId: req.user.id,
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Password updated successfully.' });
});

module.exports = {
  getSetupStatus,
  setupAdmin,
  login,
  getProfile,
  logout,
  changePassword,
};
