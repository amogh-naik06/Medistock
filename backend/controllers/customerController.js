const customerModel = require('../models/customerModel');
const activityLogModel = require('../models/activityLogModel');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listCustomers = asyncHandler(async (req, res) => {
  const { search = '' } = req.query;
  const customers = await customerModel.findAll({ search });
  res.json({ success: true, data: customers });
});

const getCustomerById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const customer = await customerModel.findById(id);
  if (!customer) {
    throw new AppError('Customer not found.', 404);
  }
  const purchases = await customerModel.getPurchaseHistory(id);
  res.json({ success: true, data: { ...customer, purchases } });
});

const createCustomer = asyncHandler(async (req, res) => {
  const { name, phone, email = null, address = null } = req.body;
  const cleanPhone = String(phone).trim();

  const existing = await customerModel.findByPhone(cleanPhone);
  if (existing) {
    throw new AppError('A customer with this phone number already exists.', 409);
  }

  const created = await customerModel.create({
    name: String(name).trim(),
    phone: cleanPhone,
    email: email ? String(email).trim() : null,
    address: address ? String(address).trim() : null,
  });

  await activityLogModel.log({
    userId: req.user.id,
    action: 'CREATE_CUSTOMER',
    entityType: 'customer',
    entityId: created.id,
    details: { name: created.name, phone: created.phone },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: created });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await customerModel.findById(id);
  if (!existing) {
    throw new AppError('Customer not found.', 404);
  }

  if (req.body.phone && String(req.body.phone).trim() !== existing.phone) {
    const phoneConflict = await customerModel.findByPhone(String(req.body.phone).trim());
    if (phoneConflict) {
      throw new AppError('Another customer already uses this phone number.', 409);
    }
  }

  const updated = await customerModel.update(id, req.body);
  await activityLogModel.log({
    userId: req.user.id,
    action: 'UPDATE_CUSTOMER',
    entityType: 'customer',
    entityId: id,
    details: { name: updated.name },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: updated });
});

module.exports = {
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
};
