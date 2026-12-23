const { withTransaction } = require('../config/db');
const batchModel = require('../models/batchModel');
const medicineModel = require('../models/medicineModel');
const stockMovementModel = require('../models/stockMovementModel');
const stockAlertService = require('../services/stockAlertService');
const activityLogModel = require('../models/activityLogModel');
const { parsePositiveInt, parseNonNegativeNumber, isValidDateString } = require('../middleware/validateMiddleware');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listBatches = asyncHandler(async (req, res) => {
  const { search = '', medicineId = '', supplierId = '', expiryFilter = '', onlyInStock = '' } = req.query;
  const batches = await batchModel.findAll({
    search,
    medicineId,
    supplierId,
    expiryFilter,
    onlyInStock: onlyInStock === 'true' || onlyInStock === '1',
  });
  res.json({ success: true, data: batches });
});

const getBatchById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const batch = await batchModel.findById(id);
  if (!batch) {
    throw new AppError('Batch not found.', 404);
  }
  const movements = await stockMovementModel.findAll({ batchId: id, limit: 50 });
  res.json({ success: true, data: { ...batch, movements } });
});

const createBatch = asyncHandler(async (req, res) => {
  const {
    medicine_id,
    supplier_id = null,
    batch_number,
    manufacturing_date,
    expiry_date,
    purchase_price,
    selling_price,
    quantity,
    notes = null,
  } = req.body;

  const medId = parsePositiveInt(medicine_id, 'medicine_id');
  const medicine = await medicineModel.findById(medId);
  if (!medicine) {
    throw new AppError('Medicine not found.', 404);
  }

  if (!isValidDateString(manufacturing_date) || !isValidDateString(expiry_date)) {
    throw new AppError('Manufacturing and expiry dates must be valid YYYY-MM-DD dates.', 400);
  }
  if (new Date(expiry_date) <= new Date(manufacturing_date)) {
    throw new AppError('Expiry date must be after manufacturing date.', 400);
  }

  const purchasePrice = parseNonNegativeNumber(purchase_price, 'purchase_price');
  const sellingPrice = parseNonNegativeNumber(selling_price, 'selling_price');
  const qty = Math.floor(parseNonNegativeNumber(quantity, 'quantity'));

  const existingBatch = await batchModel.findByMedicineAndBatchNumber(medId, String(batch_number).trim());
  if (existingBatch) {
    throw new AppError(`Batch "${batch_number}" already exists for ${medicine.name}.`, 409);
  }

  const createdBatch = await withTransaction(async (conn) => {
    const batch = await batchModel.create(
      {
        medicine_id: medId,
        supplier_id: supplier_id ? Number(supplier_id) : null,
        batch_number: String(batch_number).trim(),
        manufacturing_date,
        expiry_date,
        purchase_price: purchasePrice,
        selling_price: sellingPrice,
        initial_quantity: qty,
        available_quantity: qty,
        notes: notes ? String(notes).trim() : null,
      },
      conn
    );

    if (qty > 0) {
      await stockMovementModel.record(
        {
          medicineId: medId,
          batchId: batch.id,
          userId: req.user.id,
          movementType: 'INITIAL',
          quantityChange: qty,
          previousQuantity: 0,
          newQuantity: qty,
          referenceType: 'batch',
          referenceId: batch.id,
          reason: `Initial batch entry (${batch.batch_number})`,
        },
        conn
      );
    }

    await activityLogModel.log(
      {
        userId: req.user.id,
        action: 'CREATE_BATCH',
        entityType: 'batch',
        entityId: batch.id,
        details: { medicine: medicine.name, batch_number: batch.batch_number, quantity: qty },
        ipAddress: req.ip,
      },
      conn
    );

    return batch;
  });

  res.status(201).json({ success: true, data: createdBatch });
});

const updateBatch = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await batchModel.findById(id);
  if (!existing) {
    throw new AppError('Batch not found.', 404);
  }

  const { supplier_id, batch_number, manufacturing_date, expiry_date, purchase_price, selling_price, notes } = req.body;

  if (manufacturing_date && !isValidDateString(manufacturing_date)) {
    throw new AppError('Invalid manufacturing date format.', 400);
  }
  if (expiry_date && !isValidDateString(expiry_date)) {
    throw new AppError('Invalid expiry date format.', 400);
  }

  const mfgToCheck = manufacturing_date || new Date(existing.manufacturing_date).toISOString().slice(0, 10);
  const expToCheck = expiry_date || new Date(existing.expiry_date).toISOString().slice(0, 10);
  if (new Date(expToCheck) <= new Date(mfgToCheck)) {
    throw new AppError('Expiry date must be after manufacturing date.', 400);
  }

  const updated = await batchModel.updateDetails(id, {
    supplier_id: supplier_id !== undefined ? (supplier_id ? Number(supplier_id) : null) : undefined,
    batch_number: batch_number !== undefined ? String(batch_number).trim() : undefined,
    manufacturing_date,
    expiry_date,
    purchase_price: purchase_price !== undefined ? parseNonNegativeNumber(purchase_price, 'purchase_price') : undefined,
    selling_price: selling_price !== undefined ? parseNonNegativeNumber(selling_price, 'selling_price') : undefined,
    notes,
  });

  await activityLogModel.log({
    userId: req.user.id,
    action: 'UPDATE_BATCH',
    entityType: 'batch',
    entityId: id,
    details: { batch_number: updated.batch_number },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: updated });
});

const adjustBatchStock = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { adjustment_type, quantity, reason } = req.body;

  const qty = parsePositiveInt(quantity, 'quantity');
  if (!['ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'EXPIRED_WRITEOFF'].includes(adjustment_type)) {
    throw new AppError('Invalid adjustment type.', 400);
  }
  if (!reason || String(reason).trim().length < 3) {
    throw new AppError('A clear reason (at least 3 characters) is required for stock adjustments.', 400);
  }

  const updatedBatch = await withTransaction(async (conn) => {
    const [[batch]] = await conn.query('SELECT * FROM batches WHERE id = ? FOR UPDATE', [id]);
    if (!batch) {
      throw new AppError('Batch not found.', 404);
    }

    const prevQty = Number(batch.available_quantity);
    const delta = adjustment_type === 'ADJUSTMENT_IN' ? qty : -qty;
    const newQty = prevQty + delta;

    if (newQty < 0) {
      throw new AppError(
        `Adjustment would result in negative stock. Current available quantity is ${prevQty}.`,
        400
      );
    }

    await conn.query('UPDATE batches SET available_quantity = ? WHERE id = ?', [newQty, id]);

    await stockMovementModel.record(
      {
        medicineId: batch.medicine_id,
        batchId: id,
        userId: req.user.id,
        movementType: adjustment_type,
        quantityChange: delta,
        previousQuantity: prevQty,
        newQuantity: newQty,
        referenceType: 'adjustment',
        referenceId: id,
        reason: String(reason).trim(),
      },
      conn
    );

    await stockAlertService.checkLowStockForMedicine(batch.medicine_id, conn);

    await activityLogModel.log(
      {
        userId: req.user.id,
        action: 'ADJUST_STOCK',
        entityType: 'batch',
        entityId: id,
        details: { adjustment_type, delta, prevQty, newQty, reason },
        ipAddress: req.ip,
      },
      conn
    );

    return batchModel.findById(id, conn);
  });

  res.json({ success: true, data: updatedBatch });
});

const listStockMovements = asyncHandler(async (req, res) => {
  const { medicineId = '', batchId = '', movementType = '', limit = 100 } = req.query;
  const movements = await stockMovementModel.findAll({ medicineId, batchId, movementType, limit });
  res.json({ success: true, data: movements });
});

module.exports = {
  listBatches,
  getBatchById,
  createBatch,
  updateBatch,
  adjustBatchStock,
  listStockMovements,
};
