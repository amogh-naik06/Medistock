const batchModel = require('../models/batchModel');
const stockMovementModel = require('../models/stockMovementModel');
const stockAlertService = require('./stockAlertService');
const AppError = require('../utils/AppError');

/**
 * Preview FEFO batch allocation without modifying stock.
 */
async function previewAllocation(medicineId, requestedQty) {
  const batches = await batchModel.findFefoEligibleBatches(medicineId);
  const totalAvailable = batches.reduce((sum, b) => sum + Number(b.available_quantity), 0);

  let remaining = Number(requestedQty);
  const allocations = [];

  for (const batch of batches) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, Number(batch.available_quantity));
    allocations.push({
      batch_id: batch.id,
      batch_number: batch.batch_number,
      expiry_date: batch.expiry_date,
      days_to_expiry: batch.days_to_expiry,
      available_quantity: Number(batch.available_quantity),
      allocated_quantity: take,
      unit_price: Number(batch.selling_price),
      line_total: Number((take * Number(batch.selling_price)).toFixed(2)),
    });
    remaining -= take;
  }

  return {
    medicine_id: Number(medicineId),
    requested_quantity: Number(requestedQty),
    total_available_sellable: totalAvailable,
    sufficient: remaining === 0,
    shortfall: Math.max(0, remaining),
    allocations,
  };
}

/**
 * Authoritative FEFO allocation & deduction inside an active MySQL transaction.
 * Locks candidate batches with FOR UPDATE and strictly blocks expired or insufficient stock.
 */
async function allocateAndDeductInTransaction(conn, items, saleId, invoiceNumber, userId) {
  const allocatedLineItems = [];
  const touchedMedicineIds = new Set();

  for (const item of items) {
    const medicineId = Number(item.medicine_id);
    const requestedQty = Number(item.quantity);

    if (!Number.isInteger(requestedQty) || requestedQty <= 0) {
      throw new AppError('Each cart item quantity must be a positive integer.', 400);
    }

    const [[medicine]] = await conn.query(
      'SELECT id, name, unit, is_active FROM medicines WHERE id = ? LIMIT 1',
      [medicineId]
    );

    if (!medicine || !medicine.is_active) {
      throw new AppError(`Medicine #${medicineId} is not available.`, 404);
    }

    // Lock eligible non-expired batches in earliest-expiry-first order
    const eligibleBatches = await batchModel.findFefoEligibleBatches(medicineId, conn, true);
    const totalSellable = eligibleBatches.reduce((sum, b) => sum + Number(b.available_quantity), 0);

    if (totalSellable < requestedQty) {
      const [[expiredRow]] = await conn.query(
        `SELECT COALESCE(SUM(available_quantity), 0) AS expired_qty
         FROM batches
         WHERE medicine_id = ? AND available_quantity > 0 AND expiry_date <= CURDATE()`,
        [medicineId]
      );
      const expiredNote =
        Number(expiredRow.expired_qty) > 0
          ? ` (${expiredRow.expired_qty} ${medicine.unit} in expired batches are blocked from sale)`
          : '';
      throw new AppError(
        `Insufficient sellable stock for ${medicine.name}. Requested: ${requestedQty}, Available: ${totalSellable}${expiredNote}.`,
        400
      );
    }

    let remaining = requestedQty;
    for (const batch of eligibleBatches) {
      if (remaining <= 0) break;

      const prevQty = Number(batch.available_quantity);
      const take = Math.min(remaining, prevQty);
      const newQty = prevQty - take;
      const unitPrice = item.unit_price !== undefined ? Number(item.unit_price) : Number(batch.selling_price);
      const costPrice = Number(batch.purchase_price);
      const lineTotal = Number((take * unitPrice).toFixed(2));

      await conn.query(
        'UPDATE batches SET available_quantity = ? WHERE id = ? AND available_quantity >= ?',
        [newQty, batch.id, take]
      );

      await conn.query(
        `INSERT INTO sale_items (sale_id, medicine_id, batch_id, quantity, unit_price, cost_price, total_price)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [saleId, medicineId, batch.id, take, unitPrice, costPrice, lineTotal]
      );

      await stockMovementModel.record(
        {
          medicineId,
          batchId: batch.id,
          userId,
          movementType: 'SALE',
          quantityChange: -take,
          previousQuantity: prevQty,
          newQuantity: newQty,
          referenceType: 'sale',
          referenceId: saleId,
          reason: `FEFO Sale ${invoiceNumber}`,
        },
        conn
      );

      allocatedLineItems.push({
        medicine_id: medicineId,
        medicine_name: medicine.name,
        batch_id: batch.id,
        batch_number: batch.batch_number,
        expiry_date: batch.expiry_date,
        quantity: take,
        unit_price: unitPrice,
        cost_price: costPrice,
        total_price: lineTotal,
      });

      remaining -= take;
    }

    touchedMedicineIds.add(medicineId);
  }

  for (const medicineId of touchedMedicineIds) {
    await stockAlertService.checkLowStockForMedicine(medicineId, conn);
  }

  return allocatedLineItems;
}

module.exports = {
  previewAllocation,
  allocateAndDeductInTransaction,
};
