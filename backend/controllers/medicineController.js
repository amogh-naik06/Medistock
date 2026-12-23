const medicineModel = require('../models/medicineModel');
const batchModel = require('../models/batchModel');
const categoryModel = require('../models/categoryModel');
const stockMovementModel = require('../models/stockMovementModel');
const activityLogModel = require('../models/activityLogModel');
const { parsePositiveInt, parseNonNegativeNumber } = require('../middleware/validateMiddleware');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listMedicines = asyncHandler(async (req, res) => {
  const { search = '', categoryId = '', stockStatus = '', prescription = '' } = req.query;
  const medicines = await medicineModel.findAll({ search, categoryId, stockStatus, prescription });
  res.json({ success: true, data: medicines });
});

const getMedicineById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const medicine = await medicineModel.findById(id);
  if (!medicine) {
    throw new AppError('Medicine not found.', 404);
  }

  const batches = await batchModel.findAll({ medicineId: id });
  const movements = await stockMovementModel.findAll({ medicineId: id, limit: 30 });

  res.json({
    success: true,
    data: {
      ...medicine,
      batches,
      movements,
    },
  });
});

const createMedicine = asyncHandler(async (req, res) => {
  const {
    name,
    generic_name,
    brand,
    category_id,
    description = null,
    dosage_form,
    strength,
    unit = 'Strip',
    min_stock_level = 20,
    requires_prescription = false,
  } = req.body;

  const parsedCategoryId = parsePositiveInt(category_id, 'category_id');
  const category = await categoryModel.findById(parsedCategoryId);
  if (!category) {
    throw new AppError('Selected category does not exist.', 400);
  }

  const parsedMinStock = parseNonNegativeNumber(min_stock_level, 'min_stock_level');

  const created = await medicineModel.create({
    name: String(name).trim(),
    generic_name: String(generic_name).trim(),
    brand: String(brand).trim(),
    category_id: parsedCategoryId,
    description: description ? String(description).trim() : null,
    dosage_form: String(dosage_form).trim(),
    strength: String(strength).trim(),
    unit: String(unit).trim(),
    min_stock_level: Math.floor(parsedMinStock),
    requires_prescription: Boolean(requires_prescription),
  });

  await activityLogModel.log({
    userId: req.user.id,
    action: 'CREATE_MEDICINE',
    entityType: 'medicine',
    entityId: created.id,
    details: { name: created.name },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: created });
});

const updateMedicine = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await medicineModel.findById(id);
  if (!existing) {
    throw new AppError('Medicine not found.', 404);
  }

  const payload = { ...req.body };
  if (payload.category_id !== undefined) {
    const parsedCat = parsePositiveInt(payload.category_id, 'category_id');
    const category = await categoryModel.findById(parsedCat);
    if (!category) {
      throw new AppError('Selected category does not exist.', 400);
    }
    payload.category_id = parsedCat;
  }
  if (payload.min_stock_level !== undefined) {
    payload.min_stock_level = Math.floor(parseNonNegativeNumber(payload.min_stock_level, 'min_stock_level'));
  }

  const updated = await medicineModel.update(id, payload);
  await activityLogModel.log({
    userId: req.user.id,
    action: 'UPDATE_MEDICINE',
    entityType: 'medicine',
    entityId: id,
    details: { name: updated.name },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: updated });
});

const deleteMedicine = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await medicineModel.findById(id);
  if (!existing) {
    throw new AppError('Medicine not found.', 404);
  }

  const refCount = await medicineModel.countReferences(id);
  if (refCount > 0) {
    throw new AppError(
      'Cannot delete this medicine because it has associated batches, purchases, or sales history.',
      409
    );
  }

  await medicineModel.remove(id);
  await activityLogModel.log({
    userId: req.user.id,
    action: 'DELETE_MEDICINE',
    entityType: 'medicine',
    entityId: id,
    details: { name: existing.name },
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Medicine deleted successfully.' });
});

module.exports = {
  listMedicines,
  getMedicineById,
  createMedicine,
  updateMedicine,
  deleteMedicine,
};
