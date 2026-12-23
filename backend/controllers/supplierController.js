const supplierModel = require('../models/supplierModel');
const activityLogModel = require('../models/activityLogModel');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listSuppliers = asyncHandler(async (req, res) => {
  const { search = '' } = req.query;
  const suppliers = await supplierModel.findAll({ search });
  res.json({ success: true, data: suppliers });
});

const getSupplierById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const supplier = await supplierModel.findById(id);
  if (!supplier) {
    throw new AppError('Supplier not found.', 404);
  }
  const purchases = await supplierModel.getPurchaseHistory(id);
  res.json({ success: true, data: { ...supplier, purchases } });
});

const createSupplier = asyncHandler(async (req, res) => {
  const { name, contact_person, phone, email = null, address = null } = req.body;
  const created = await supplierModel.create({
    name: String(name).trim(),
    contact_person: String(contact_person).trim(),
    phone: String(phone).trim(),
    email: email ? String(email).trim() : null,
    address: address ? String(address).trim() : null,
  });

  await activityLogModel.log({
    userId: req.user.id,
    action: 'CREATE_SUPPLIER',
    entityType: 'supplier',
    entityId: created.id,
    details: { name: created.name },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: created });
});

const updateSupplier = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await supplierModel.findById(id);
  if (!existing) {
    throw new AppError('Supplier not found.', 404);
  }

  const updated = await supplierModel.update(id, req.body);
  await activityLogModel.log({
    userId: req.user.id,
    action: 'UPDATE_SUPPLIER',
    entityType: 'supplier',
    entityId: id,
    details: { name: updated.name },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: updated });
});

const deleteSupplier = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await supplierModel.findById(id);
  if (!existing) {
    throw new AppError('Supplier not found.', 404);
  }

  const refCount = await supplierModel.countReferences(id);
  if (refCount > 0) {
    throw new AppError(
      'Cannot delete supplier because it has associated batches or purchase orders.',
      409
    );
  }

  await supplierModel.remove(id);
  await activityLogModel.log({
    userId: req.user.id,
    action: 'DELETE_SUPPLIER',
    entityType: 'supplier',
    entityId: id,
    details: { name: existing.name },
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Supplier deleted successfully.' });
});

module.exports = {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};
