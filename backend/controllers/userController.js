const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');
const activityLogModel = require('../models/activityLogModel');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listUsers = asyncHandler(async (req, res) => {
  const { search = '', role = '' } = req.query;
  const users = await userModel.findAll({ search, role });
  res.json({ success: true, data: users });
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, phone = null } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();

  if (!password || String(password).length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }

  const existing = await userModel.findByEmail(normalizedEmail);
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  const created = await userModel.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'staff',
    status: 'active',
    phone: phone ? String(phone).trim() : null,
  });

  await activityLogModel.log({
    userId: req.user.id,
    action: 'CREATE_USER',
    entityType: 'user',
    entityId: created.id,
    details: { email: created.email, role: created.role },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: created });
});

const updateUser = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await userModel.findById(id);
  if (!existing) {
    throw new AppError('Staff account not found.', 404);
  }

  const { name, email, phone, is_active, status } = req.body;

  if (req.body.role !== undefined && req.body.role !== existing.role) {
    throw new AppError('User role modification is not permitted.', 403);
  }

  const nextStatus =
    status !== undefined ? status : is_active !== undefined ? (is_active ? 'active' : 'inactive') : undefined;

  if (id === req.user.id && nextStatus === 'inactive') {
    throw new AppError('You cannot deactivate your own active admin account.', 400);
  }

  const normalizedEmail = email ? String(email).trim().toLowerCase() : undefined;
  if (normalizedEmail && normalizedEmail !== existing.email) {
    const emailConflict = await userModel.findByEmail(normalizedEmail);
    if (emailConflict) {
      throw new AppError('Another account already uses this email.', 409);
    }
  }

  const updated = await userModel.update(id, {
    name: name !== undefined ? String(name).trim() : undefined,
    email: normalizedEmail,
    phone: phone !== undefined ? (phone ? String(phone).trim() : null) : undefined,
    status: nextStatus,
  });

  await activityLogModel.log({
    userId: req.user.id,
    action: 'UPDATE_USER',
    entityType: 'user',
    entityId: id,
    details: { role: updated.role, is_active: updated.is_active },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: updated });
});

const deleteUser = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) {
    throw new AppError('You cannot delete your own account.', 400);
  }

  const existing = await userModel.findById(id);
  if (!existing) {
    throw new AppError('Staff account not found.', 404);
  }

  const txCount = await userModel.countTransactionsByUser(id);
  if (txCount > 0) {
    throw new AppError(
      'Cannot delete user with recorded sales or purchases. Deactivate the account instead.',
      409
    );
  }

  await userModel.remove(id);
  await activityLogModel.log({
    userId: req.user.id,
    action: 'DELETE_USER',
    entityType: 'user',
    entityId: id,
    details: { email: existing.email },
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Staff account deleted successfully.' });
});

module.exports = {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
};
