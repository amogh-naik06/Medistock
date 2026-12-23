const { withTransaction } = require('../config/db');
const purchaseModel = require('../models/purchaseModel');
const supplierModel = require('../models/supplierModel');
const batchModel = require('../models/batchModel');
const stockMovementModel = require('../models/stockMovementModel');
const notificationModel = require('../models/notificationModel');
const activityLogModel = require('../models/activityLogModel');
const { generatePurchaseNumber } = require('../utils/invoiceGenerator');
const { parsePositiveInt, parseNonNegativeNumber, isValidDateString } = require('../middleware/validateMiddleware');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listPurchases = asyncHandler(async (req, res) => {
  const { search = '', supplierId = '', startDate = '', endDate = '' } = req.query;
  const purchases = await purchaseModel.findAll({ search, supplierId, startDate, endDate });
  res.json({ success: true, data: purchases });
});

const getPurchaseById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const purchase = await purchaseModel.findById(id);
  if (!purchase) {
    throw new AppError('Purchase order not found.', 404);
  }
  res.json({ success: true, data: purchase });
});

const createPurchase = asyncHandler(async (req, res) => {
  const {
    supplier_id,
    purchase_date = null,
    tax_amount = 0,
    discount_amount = 0,
    notes = null,
    items,
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('Purchase order must contain at least one item.', 400);
  }

  const supplierId = parsePositiveInt(supplier_id, 'supplier_id');
  const supplier = await supplierModel.findById(supplierId);
  if (!supplier) {
    throw new AppError('Selected supplier does not exist.', 404);
  }

  const taxAmt = parseNonNegativeNumber(tax_amount, 'tax_amount');
  const discountAmt = parseNonNegativeNumber(discount_amount, 'discount_amount');

  const createdPurchase = await withTransaction(async (conn) => {
    const seq = await purchaseModel.getNextSequenceNumber(conn);
    const purchaseNumber = generatePurchaseNumber(seq);

    let subtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const medicineId = parsePositiveInt(item.medicine_id, 'medicine_id');
      const quantity = parsePositiveInt(item.quantity, 'quantity');
      const unitCost = parseNonNegativeNumber(item.purchase_price, 'purchase_price');
      const sellingPrice = parseNonNegativeNumber(item.selling_price, 'selling_price');
      const batchNumber = String(item.batch_number || '').trim();

      if (!batchNumber) {
        throw new AppError('Every purchase item requires a batch number.', 400);
      }
      if (!isValidDateString(item.manufacturing_date) || !isValidDateString(item.expiry_date)) {
        throw new AppError('Every purchase item requires valid YYYY-MM-DD manufacturing and expiry dates.', 400);
      }
      if (new Date(item.expiry_date) <= new Date(item.manufacturing_date)) {
        throw new AppError(`Expiry date must be after manufacturing date for batch ${batchNumber}.`, 400);
      }

      const [[medicine]] = await conn.query('SELECT id, name FROM medicines WHERE id = ? LIMIT 1', [medicineId]);
      if (!medicine) {
        throw new AppError(`Medicine #${medicineId} does not exist.`, 404);
      }

      const lineCost = Number((quantity * unitCost).toFixed(2));
      subtotal += lineCost;

      validatedItems.push({
        medicineId,
        medicineName: medicine.name,
        batchNumber,
        manufacturingDate: item.manufacturing_date,
        expiryDate: item.expiry_date,
        quantity,
        unitCost,
        sellingPrice,
        lineCost,
      });
    }

    const totalAmount = Number(Math.max(0, subtotal + taxAmt - discountAmt).toFixed(2));

    const [purchaseResult] = await conn.query(
      `INSERT INTO purchases
        (purchase_number, supplier_id, user_id, purchase_date, subtotal, tax_amount, discount_amount, total_amount, status, notes)
       VALUES (?, ?, ?, COALESCE(?, NOW()), ?, ?, ?, ?, 'RECEIVED', ?)`,
      [
        purchaseNumber,
        supplierId,
        req.user.id,
        purchase_date || null,
        Number(subtotal.toFixed(2)),
        taxAmt,
        discountAmt,
        totalAmount,
        notes ? String(notes).trim() : null,
      ]
    );

    const purchaseId = purchaseResult.insertId;

    for (const item of validatedItems) {
      const existingBatch = await batchModel.findByMedicineAndBatchNumber(item.medicineId, item.batchNumber, conn);
      let batchId;
      let prevQty = 0;
      let newQty = item.quantity;

      if (existingBatch) {
        // Lock existing batch and increment stock
        const [[locked]] = await conn.query('SELECT * FROM batches WHERE id = ? FOR UPDATE', [existingBatch.id]);
        prevQty = Number(locked.available_quantity);
        newQty = prevQty + item.quantity;
        batchId = locked.id;

        await conn.query(
          `UPDATE batches
           SET available_quantity = ?,
               initial_quantity = initial_quantity + ?,
               purchase_price = ?,
               selling_price = ?,
               supplier_id = ?
           WHERE id = ?`,
          [newQty, item.quantity, item.unitCost, item.sellingPrice, supplierId, batchId]
        );
      } else {
        const createdBatch = await batchModel.create(
          {
            medicine_id: item.medicineId,
            supplier_id: supplierId,
            batch_number: item.batchNumber,
            manufacturing_date: item.manufacturingDate,
            expiry_date: item.expiryDate,
            purchase_price: item.unitCost,
            selling_price: item.sellingPrice,
            initial_quantity: item.quantity,
            available_quantity: item.quantity,
            notes: `Added via ${purchaseNumber}`,
          },
          conn
        );
        batchId = createdBatch.id;
      }

      await conn.query(
        `INSERT INTO purchase_items (purchase_id, medicine_id, batch_id, quantity, unit_cost, total_cost)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [purchaseId, item.medicineId, batchId, item.quantity, item.unitCost, item.lineCost]
      );

      await stockMovementModel.record(
        {
          medicineId: item.medicineId,
          batchId,
          userId: req.user.id,
          movementType: 'PURCHASE',
          quantityChange: item.quantity,
          previousQuantity: prevQty,
          newQuantity: newQty,
          referenceType: 'purchase',
          referenceId: purchaseId,
          reason: `Purchase ${purchaseNumber} from ${supplier.name}`,
        },
        conn
      );
    }

    await notificationModel.createUnique(
      {
        type: 'PURCHASE',
        title: `Purchase Recorded: ${purchaseNumber}`,
        message: `Received ${validatedItems.length} item line(s) from ${supplier.name} totaling ${totalAmount.toFixed(2)}.`,
      },
      conn
    );

    await activityLogModel.log(
      {
        userId: req.user.id,
        action: 'CREATE_PURCHASE',
        entityType: 'purchase',
        entityId: purchaseId,
        details: { purchaseNumber, supplierId, totalAmount, itemsCount: validatedItems.length },
        ipAddress: req.ip,
      },
      conn
    );

    return purchaseId;
  });

  const fullPurchase = await purchaseModel.findById(createdPurchase);
  res.status(201).json({ success: true, data: fullPurchase });
});

module.exports = {
  listPurchases,
  getPurchaseById,
  createPurchase,
};
