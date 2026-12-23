const { withTransaction } = require('../config/db');
const saleModel = require('../models/saleModel');
const customerModel = require('../models/customerModel');
const fefoService = require('../services/fefoService');
const activityLogModel = require('../models/activityLogModel');
const { generateInvoiceNumber } = require('../utils/invoiceGenerator');
const { parsePositiveInt, parseNonNegativeNumber } = require('../middleware/validateMiddleware');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listSales = asyncHandler(async (req, res) => {
  const { search = '', customerId = '', paymentMethod = '', startDate = '', endDate = '' } = req.query;
  const sales = await saleModel.findAll({ search, customerId, paymentMethod, startDate, endDate });
  res.json({ success: true, data: sales });
});

const getSaleById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const sale = await saleModel.findById(id);
  if (!sale) {
    throw new AppError('Invoice not found.', 404);
  }
  res.json({ success: true, data: sale });
});

const previewFefo = asyncHandler(async (req, res) => {
  const medicineId = parsePositiveInt(req.query.medicineId, 'medicineId');
  const quantity = parsePositiveInt(req.query.quantity || 1, 'quantity');
  const preview = await fefoService.previewAllocation(medicineId, quantity);
  res.json({ success: true, data: preview });
});

const createSale = asyncHandler(async (req, res) => {
  const {
    customer_id = null,
    discount_percent = 0,
    tax_percent = 0,
    payment_method = 'CASH',
    notes = null,
    items,
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('Cart cannot be empty.', 400);
  }

  const allowedMethods = ['CASH', 'CARD', 'UPI', 'INSURANCE'];
  if (!allowedMethods.includes(payment_method)) {
    throw new AppError('Invalid payment method.', 400);
  }

  const discPct = parseNonNegativeNumber(discount_percent, 'discount_percent');
  const taxPct = parseNonNegativeNumber(tax_percent, 'tax_percent');
  if (discPct > 100) {
    throw new AppError('Discount percentage cannot exceed 100%.', 400);
  }

  if (customer_id) {
    const customer = await customerModel.findById(Number(customer_id));
    if (!customer) {
      throw new AppError('Selected customer does not exist.', 404);
    }
  }

  // Merge duplicate medicine_id entries in cart so FEFO sees aggregate quantity
  const mergedMap = new Map();
  for (const rawItem of items) {
    const medId = parsePositiveInt(rawItem.medicine_id, 'medicine_id');
    const qty = parsePositiveInt(rawItem.quantity, 'quantity');
    mergedMap.set(medId, (mergedMap.get(medId) || 0) + qty);
  }
  const normalizedItems = Array.from(mergedMap.entries()).map(([medicine_id, quantity]) => ({
    medicine_id,
    quantity,
  }));

  const createdSaleId = await withTransaction(async (conn) => {
    const seq = await saleModel.getNextSequenceNumber(conn);
    const invoiceNumber = generateInvoiceNumber(seq);

    // Insert placeholder sale row first to get saleId for FK references
    const [saleResult] = await conn.query(
      `INSERT INTO sales
        (invoice_number, customer_id, user_id, sale_date, subtotal, discount_percent, discount_amount, tax_percent, tax_amount, total_amount, payment_method, notes)
       VALUES (?, ?, ?, NOW(), 0, ?, 0, ?, 0, 0, ?, ?)`,
      [
        invoiceNumber,
        customer_id ? Number(customer_id) : null,
        req.user.id,
        discPct,
        taxPct,
        payment_method,
        notes ? String(notes).trim() : null,
      ]
    );

    const saleId = saleResult.insertId;

    const allocatedLines = await fefoService.allocateAndDeductInTransaction(
      conn,
      normalizedItems,
      saleId,
      invoiceNumber,
      req.user.id
    );

    const subtotal = Number(
      allocatedLines.reduce((sum, line) => sum + Number(line.total_price), 0).toFixed(2)
    );
    const discountAmount = Number(((subtotal * discPct) / 100).toFixed(2));
    const taxableBase = Math.max(0, subtotal - discountAmount);
    const taxAmount = Number(((taxableBase * taxPct) / 100).toFixed(2));
    const totalAmount = Number((taxableBase + taxAmount).toFixed(2));

    await conn.query(
      `UPDATE sales
       SET subtotal = ?, discount_amount = ?, tax_amount = ?, total_amount = ?
       WHERE id = ?`,
      [subtotal, discountAmount, taxAmount, totalAmount, saleId]
    );

    await activityLogModel.log(
      {
        userId: req.user.id,
        action: 'CREATE_SALE',
        entityType: 'sale',
        entityId: saleId,
        details: { invoiceNumber, subtotal, discountAmount, taxAmount, totalAmount, payment_method },
        ipAddress: req.ip,
      },
      conn
    );

    return saleId;
  });

  const fullSale = await saleModel.findById(createdSaleId);
  res.status(201).json({ success: true, data: fullSale });
});

module.exports = {
  listSales,
  getSaleById,
  previewFefo,
  createSale,
};
