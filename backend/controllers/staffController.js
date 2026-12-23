const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');
const activityLogModel = require('../models/activityLogModel');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const listStaff = asyncHandler(async (req, res) => {
  const { search = '', status = '' } = req.query;
  const staff = await userModel.findAllStaff({ search, status });
  res.json({ success: true, data: staff });
});

const createStaff = asyncHandler(async (req, res) => {
  const { name, email, password, phone = null } = req.body;

  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (cleanName.length < 2) {
    throw new AppError('Staff name must be at least 2 characters.', 400);
  }
  if (!EMAIL_REGEX.test(cleanEmail)) {
    throw new AppError('Please enter a valid email address.', 400);
  }
  if (!password || String(password).length < 6) {
    throw new AppError('Temporary password must be at least 6 characters long.', 400);
  }

  const existing = await userModel.findByEmail(cleanEmail);
  if (existing) {
    throw new AppError('An account with this email address already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(String(password), 10);

  // Always force role = 'staff' on backend; ignore any role sent in request body
  const created = await userModel.create({
    name: cleanName,
    email: cleanEmail,
    passwordHash,
    role: 'staff',
    status: 'active',
    phone: phone ? String(phone).trim() : null,
  });

  await activityLogModel.log({
    userId: req.user.id,
    action: 'CREATE_STAFF',
    entityType: 'user',
    entityId: created.id,
    details: { email: created.email, role: 'staff' },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: created });
});

const updateStaff = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await userModel.findById(id);

  if (!existing) {
    throw new AppError('Staff account not found.', 404);
  }
  if (existing.role !== 'staff') {
    throw new AppError('Admin accounts cannot be modified through staff management.', 403);
  }

  if (req.body.role !== undefined && req.body.role !== 'staff') {
    throw new AppError('User role modification is not permitted.', 403);
  }

  const { name, email, phone } = req.body;
  const cleanName = name !== undefined ? String(name).trim() : undefined;
  if (cleanName !== undefined && cleanName.length < 2) {
    throw new AppError('Staff name must be at least 2 characters.', 400);
  }

  const cleanEmail = email !== undefined ? String(email).trim().toLowerCase() : undefined;
  if (cleanEmail !== undefined) {
    if (!EMAIL_REGEX.test(cleanEmail)) {
      throw new AppError('Please enter a valid email address.', 400);
    }
    if (cleanEmail !== existing.email) {
      const conflict = await userModel.findByEmail(cleanEmail);
      if (conflict) {
        throw new AppError('Another account already uses this email address.', 409);
      }
    }
  }

  const updated = await userModel.update(id, {
    name: cleanName,
    email: cleanEmail,
    phone: phone !== undefined ? (phone ? String(phone).trim() : null) : undefined,
  });

  await activityLogModel.log({
    userId: req.user.id,
    action: 'UPDATE_STAFF',
    entityType: 'user',
    entityId: id,
    details: { name: updated.name, email: updated.email },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: updated });
});

const updateStaffStatus = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await userModel.findById(id);

  if (!existing) {
    throw new AppError('Staff account not found.', 404);
  }
  if (existing.role !== 'staff') {
    throw new AppError('Admin account status cannot be changed here.', 403);
  }
  if (id === req.user.id) {
    throw new AppError('You cannot deactivate your own account.', 400);
  }

  let nextStatus;
  if (req.body.status !== undefined) {
    if (!['active', 'inactive'].includes(req.body.status)) {
      throw new AppError('Status must be active or inactive.', 400);
    }
    nextStatus = req.body.status;
  } else if (req.body.is_active !== undefined) {
    nextStatus = req.body.is_active ? 'active' : 'inactive';
  } else {
    nextStatus = existing.status === 'active' ? 'inactive' : 'active';
  }

  const updated = await userModel.updateStatus(id, nextStatus);

  await activityLogModel.log({
    userId: req.user.id,
    action: nextStatus === 'active' ? 'ACTIVATE_STAFF' : 'DEACTIVATE_STAFF',
    entityType: 'user',
    entityId: id,
    details: { email: updated.email, status: updated.status },
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    message: `Staff account ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`,
    data: updated,
  });
});

const resetStaffPassword = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await userModel.findById(id);

  if (!existing) {
    throw new AppError('Staff account not found.', 404);
  }
  if (existing.role !== 'staff') {
    throw new AppError('Admin passwords cannot be reset via staff management.', 403);
  }

  const { password } = req.body;
  if (!password || String(password).length < 6) {
    throw new AppError('New temporary password must be at least 6 characters long.', 400);
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  await userModel.updatePassword(id, passwordHash);

  await activityLogModel.log({
    userId: req.user.id,
    action: 'RESET_STAFF_PASSWORD',
    entityType: 'user',
    entityId: id,
    details: { email: existing.email },
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    message: `Password reset successfully for ${existing.name}.`,
  });
});

const listActivityLogs = asyncHandler(async (req, res) => {
  const { limit = 80 } = req.query;
  const logs = await activityLogModel.findRecent(limit);
  res.json({ success: true, data: logs });
});

module.exports = {
  listStaff,
  createStaff,
  updateStaff,
  updateStaffStatus,
  resetStaffPassword,
  listActivityLogs,
};
