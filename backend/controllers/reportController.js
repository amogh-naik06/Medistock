const reportModel = require('../models/reportModel');
const medicineModel = require('../models/medicineModel');
const batchModel = require('../models/batchModel');
const activityLogModel = require('../models/activityLogModel');
const { toCsv } = require('../utils/csvHelper');
const asyncHandler = require('../utils/asyncHandler');

function sendCsvResponse(res, filename, headers, rows) {
  const csv = toCsv(headers, rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
}

const getSalesReport = asyncHandler(async (req, res) => {
  const { period = 'daily', startDate = '', endDate = '', format = 'json' } = req.query;
  const data = await reportModel.getSalesReport({ period, startDate, endDate });

  if (format === 'csv') {
    return sendCsvResponse(
      res,
      `medistock-sales-${period}-report.csv`,
      [
        { label: 'Period', key: 'period_label' },
        { label: 'Invoices', key: 'invoice_count' },
        { label: 'Gross Sales', key: 'gross_sales' },
        { label: 'Discounts', key: 'total_discount' },
        { label: 'Tax', key: 'total_tax' },
        { label: 'Net Revenue', key: 'net_revenue' },
      ],
      data.grouped
    );
  }

  res.json({ success: true, data });
});

const getPurchaseReport = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '', format = 'json' } = req.query;
  const data = await reportModel.getPurchaseReport({ startDate, endDate });

  if (format === 'csv') {
    return sendCsvResponse(
      res,
      'medistock-purchase-report.csv',
      [
        { label: 'Purchase #', key: 'purchase_number' },
        { label: 'Date', accessor: (r) => new Date(r.purchase_date).toISOString().slice(0, 10) },
        { label: 'Supplier', key: 'supplier_name' },
        { label: 'Total Units', key: 'total_units' },
        { label: 'Subtotal', key: 'subtotal' },
        { label: 'Tax', key: 'tax_amount' },
        { label: 'Discount', key: 'discount_amount' },
        { label: 'Total Amount', key: 'total_amount' },
        { label: 'Status', key: 'status' },
      ],
      data.rows
    );
  }

  res.json({ success: true, data });
});

const getCurrentInventoryReport = asyncHandler(async (req, res) => {
  const { format = 'json' } = req.query;
  const rows = await medicineModel.findAll();

  if (format === 'csv') {
    return sendCsvResponse(
      res,
      'medistock-current-inventory.csv',
      [
        { label: 'Medicine ID', key: 'id' },
        { label: 'Medicine Name', key: 'name' },
        { label: 'Generic Name', key: 'generic_name' },
        { label: 'Brand', key: 'brand' },
        { label: 'Category', key: 'category_name' },
        { label: 'Unit', key: 'unit' },
        { label: 'Sellable Stock', key: 'sellable_stock' },
        { label: 'Expired Stock', key: 'expired_stock' },
        { label: 'Min Stock Level', key: 'min_stock_level' },
      ],
      rows
    );
  }

  res.json({ success: true, data: rows });
});

const getLowStockReport = asyncHandler(async (req, res) => {
  const { format = 'json' } = req.query;
  const rows = await medicineModel.getLowStockMedicines();

  if (format === 'csv') {
    return sendCsvResponse(
      res,
      'medistock-low-stock-report.csv',
      [
        { label: 'Medicine ID', key: 'id' },
        { label: 'Medicine Name', key: 'name' },
        { label: 'Generic Name', key: 'generic_name' },
        { label: 'Category', key: 'category_name' },
        { label: 'Sellable Stock', key: 'sellable_stock' },
        { label: 'Min Stock Level', key: 'min_stock_level' },
        { label: 'Unit', key: 'unit' },
      ],
      rows
    );
  }

  res.json({ success: true, data: rows });
});

const getExpiredReport = asyncHandler(async (req, res) => {
  const { format = 'json' } = req.query;
  const rows = await batchModel.findAll({ expiryFilter: 'expired', onlyInStock: true });

  if (format === 'csv') {
    return sendCsvResponse(
      res,
      'medistock-expired-medicines.csv',
      [
        { label: 'Batch #', key: 'batch_number' },
        { label: 'Medicine', key: 'medicine_name' },
        { label: 'Supplier', key: 'supplier_name' },
        { label: 'Expiry Date', accessor: (r) => new Date(r.expiry_date).toISOString().slice(0, 10) },
        { label: 'Available Qty', key: 'available_quantity' },
        { label: 'Cost Price', key: 'purchase_price' },
        { label: 'Loss Value', accessor: (r) => (Number(r.available_quantity) * Number(r.purchase_price)).toFixed(2) },
      ],
      rows
    );
  }

  res.json({ success: true, data: rows });
});

const getNearExpiryReport = asyncHandler(async (req, res) => {
  const { days = '30', format = 'json' } = req.query;
  const filter = ['7', '15', '30'].includes(String(days)) ? String(days) : '30';
  const rows = await batchModel.findAll({ expiryFilter: filter, onlyInStock: true });

  if (format === 'csv') {
    return sendCsvResponse(
      res,
      `medistock-near-expiry-${filter}d.csv`,
      [
        { label: 'Batch #', key: 'batch_number' },
        { label: 'Medicine', key: 'medicine_name' },
        { label: 'Expiry Date', accessor: (r) => new Date(r.expiry_date).toISOString().slice(0, 10) },
        { label: 'Days Remaining', key: 'days_to_expiry' },
        { label: 'Available Qty', key: 'available_quantity' },
        { label: 'Selling Price', key: 'selling_price' },
      ],
      rows
    );
  }

  res.json({ success: true, data: rows });
});

const getValuationReport = asyncHandler(async (req, res) => {
  const { format = 'json' } = req.query;
  const data = await reportModel.getInventoryValuationReport();

  if (format === 'csv') {
    return sendCsvResponse(
      res,
      'medistock-inventory-valuation.csv',
      [
        { label: 'Medicine', key: 'medicine_name' },
        { label: 'Category', key: 'category_name' },
        { label: 'Sellable Qty', key: 'sellable_quantity' },
        { label: 'Expired Qty', key: 'expired_quantity' },
        { label: 'Cost Value', key: 'cost_value' },
        { label: 'Retail Value', key: 'retail_value' },
        { label: 'Potential Profit', key: 'potential_profit' },
        { label: 'Expired Loss Value', key: 'expired_loss_value' },
      ],
      data.rows
    );
  }

  res.json({ success: true, data });
});

const getProfitLossReport = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '', format = 'json' } = req.query;
  const data = await reportModel.getProfitAndLossReport({ startDate, endDate });

  if (format === 'csv') {
    return sendCsvResponse(
      res,
      'medistock-profit-loss.csv',
      [
        { label: 'Date', key: 'date' },
        { label: 'Invoices', key: 'invoice_count' },
        { label: 'Units Sold', key: 'units_sold' },
        { label: 'Item Revenue', key: 'item_revenue' },
        { label: 'COGS', key: 'cogs' },
        { label: 'Gross Profit', key: 'gross_profit' },
      ],
      data.dailyBreakdown
    );
  }

  res.json({ success: true, data });
});

const getActivityLogs = asyncHandler(async (req, res) => {
  const { limit = 50 } = req.query;
  const logs = await activityLogModel.findRecent(limit);
  res.json({ success: true, data: logs });
});

module.exports = {
  getSalesReport,
  getPurchaseReport,
  getCurrentInventoryReport,
  getLowStockReport,
  getExpiredReport,
  getNearExpiryReport,
  getValuationReport,
  getProfitLossReport,
  getActivityLogs,
};
