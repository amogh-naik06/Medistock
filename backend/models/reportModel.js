const { pool } = require('../config/db');

async function getDashboardStats() {
  const [[medicineStats]] = await pool.query(
    `SELECT COUNT(*) AS total_medicines
     FROM medicines
     WHERE is_active = 1`
  );

  const [[stockStats]] = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN expiry_date > CURDATE() THEN available_quantity ELSE 0 END), 0) AS total_sellable_quantity,
       COALESCE(SUM(available_quantity), 0) AS total_stock_quantity,
       COALESCE(SUM(CASE WHEN expiry_date > CURDATE() THEN available_quantity * purchase_price ELSE 0 END), 0) AS total_cost_value,
       COALESCE(SUM(CASE WHEN expiry_date > CURDATE() THEN available_quantity * selling_price ELSE 0 END), 0) AS total_retail_value,
       COUNT(CASE WHEN available_quantity > 0 AND expiry_date <= CURDATE() THEN 1 END) AS expired_batches_count,
       COUNT(CASE WHEN available_quantity > 0 AND DATEDIFF(expiry_date, CURDATE()) BETWEEN 1 AND 30 THEN 1 END) AS expiring_30_batches_count,
       COUNT(CASE WHEN available_quantity > 0 AND DATEDIFF(expiry_date, CURDATE()) BETWEEN 1 AND 7 THEN 1 END) AS expiring_7_batches_count
     FROM batches`
  );

  const [[lowStockCount]] = await pool.query(
    `SELECT COUNT(*) AS low_stock_count
     FROM (
       SELECT m.id, m.min_stock_level,
              COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS sellable_stock
       FROM medicines m
       LEFT JOIN batches b ON b.medicine_id = m.id
       WHERE m.is_active = 1
       GROUP BY m.id
       HAVING sellable_stock <= m.min_stock_level
     ) AS low_meds`
  );

  const [[expiredMedicinesCount]] = await pool.query(
    `SELECT COUNT(DISTINCT medicine_id) AS expired_medicines_count
     FROM batches
     WHERE available_quantity > 0 AND expiry_date <= CURDATE()`
  );

  const [[expiring30MedicinesCount]] = await pool.query(
    `SELECT COUNT(DISTINCT medicine_id) AS expiring_30_medicines_count
     FROM batches
     WHERE available_quantity > 0 AND DATEDIFF(expiry_date, CURDATE()) BETWEEN 1 AND 30`
  );

  const [[todaySales]] = await pool.query(
    `SELECT COUNT(*) AS today_orders, COALESCE(SUM(total_amount), 0) AS today_revenue
     FROM sales
     WHERE DATE(sale_date) = CURDATE()`
  );

  const [[monthlySales]] = await pool.query(
    `SELECT COUNT(*) AS monthly_orders, COALESCE(SUM(total_amount), 0) AS monthly_revenue
     FROM sales
     WHERE YEAR(sale_date) = YEAR(CURDATE()) AND MONTH(sale_date) = MONTH(CURDATE())`
  );

  const [salesTrend] = await pool.query(
    `SELECT DATE_FORMAT(sale_date, '%Y-%m-%d') AS date,
            DATE_FORMAT(sale_date, '%b %d') AS label,
            COUNT(*) AS orders,
            COALESCE(SUM(total_amount), 0) AS revenue
     FROM sales
     WHERE sale_date >= DATE_SUB(CURDATE(), INTERVAL 29 DAY)
     GROUP BY DATE_FORMAT(sale_date, '%Y-%m-%d'), DATE_FORMAT(sale_date, '%b %d')
     ORDER BY date ASC`
  );

  const [categoryDistribution] = await pool.query(
    `SELECT c.id, c.name,
            COUNT(DISTINCT m.id) AS medicine_count,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS stock_quantity,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity * b.purchase_price ELSE 0 END), 0) AS stock_value
     FROM categories c
     LEFT JOIN medicines m ON m.category_id = c.id AND m.is_active = 1
     LEFT JOIN batches b ON b.medicine_id = m.id
     GROUP BY c.id
     ORDER BY stock_quantity DESC, c.name ASC`
  );

  const [recentSales] = await pool.query(
    `SELECT s.id, s.invoice_number, s.sale_date, s.total_amount, s.payment_method,
            COALESCE(c.name, 'Walk-in Customer') AS customer_name,
            COALESCE(u.name, 'System') AS billed_by
     FROM sales s
     LEFT JOIN customers c ON c.id = s.customer_id
     LEFT JOIN users u ON u.id = s.user_id
     ORDER BY s.sale_date DESC, s.id DESC
     LIMIT 6`
  );

  const [recentPurchases] = await pool.query(
    `SELECT p.id, p.purchase_number, p.purchase_date, p.total_amount, p.status,
            s.name AS supplier_name, COALESCE(u.name, 'System') AS created_by
     FROM purchases p
     JOIN suppliers s ON s.id = p.supplier_id
     LEFT JOIN users u ON u.id = p.user_id
     ORDER BY p.purchase_date DESC, p.id DESC
     LIMIT 6`
  );

  const [expiryAlerts] = await pool.query(
    `SELECT b.id, b.batch_number, b.expiry_date, b.available_quantity,
            m.id AS medicine_id, m.name AS medicine_name, m.unit,
            DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
            CASE
              WHEN DATEDIFF(b.expiry_date, CURDATE()) <= 0 THEN 'EXPIRED'
              WHEN DATEDIFF(b.expiry_date, CURDATE()) <= 7 THEN 'CRITICAL_7'
              WHEN DATEDIFF(b.expiry_date, CURDATE()) <= 15 THEN 'WARNING_15'
              ELSE 'NOTICE_30'
            END AS expiry_status
     FROM batches b
     JOIN medicines m ON m.id = b.medicine_id
     WHERE b.available_quantity > 0
       AND DATEDIFF(b.expiry_date, CURDATE()) <= 30
     ORDER BY b.expiry_date ASC
     LIMIT 10`
  );

  return {
    summary: {
      total_medicines: medicineStats.total_medicines,
      total_stock_quantity: stockStats.total_sellable_quantity,
      total_physical_quantity: stockStats.total_stock_quantity,
      total_inventory_value: stockStats.total_cost_value,
      total_retail_value: stockStats.total_retail_value,
      low_stock_medicines: lowStockCount.low_stock_count,
      expired_medicines: expiredMedicinesCount.expired_medicines_count,
      expired_batches: stockStats.expired_batches_count,
      expiring_30_days_medicines: expiring30MedicinesCount.expiring_30_medicines_count,
      expiring_30_days_batches: stockStats.expiring_30_batches_count,
      expiring_7_days_batches: stockStats.expiring_7_batches_count,
      today_sales: todaySales.today_revenue,
      today_orders: todaySales.today_orders,
      monthly_sales: monthlySales.monthly_revenue,
      monthly_orders: monthlySales.monthly_orders,
    },
    salesTrend,
    categoryDistribution,
    recentSales,
    recentPurchases,
    expiryAlerts,
  };
}

async function getSalesReport({ period = 'daily', startDate = '', endDate = '' } = {}) {
  const conditions = [];
  const params = [];

  if (startDate) {
    conditions.push('DATE(s.sale_date) >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('DATE(s.sale_date) <= ?');
    params.push(endDate);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  let groupExpr = "DATE_FORMAT(s.sale_date, '%Y-%m-%d')";
  let labelExpr = "DATE_FORMAT(s.sale_date, '%Y-%m-%d')";
  if (period === 'weekly') {
    groupExpr = "YEARWEEK(s.sale_date, 1)";
    labelExpr = "CONCAT(DATE_FORMAT(DATE_SUB(s.sale_date, INTERVAL WEEKDAY(s.sale_date) DAY), '%Y-%m-%d'), ' (Wk ', WEEK(s.sale_date, 1), ')')";
  } else if (period === 'monthly') {
    groupExpr = "DATE_FORMAT(s.sale_date, '%Y-%m')";
    labelExpr = "DATE_FORMAT(s.sale_date, '%Y-%m')";
  }

  const [grouped] = await pool.query(
    `SELECT ${groupExpr} AS period_key,
            ${labelExpr} AS period_label,
            COUNT(DISTINCT s.id) AS invoice_count,
            COALESCE(SUM(s.subtotal), 0) AS gross_sales,
            COALESCE(SUM(s.discount_amount), 0) AS total_discount,
            COALESCE(SUM(s.tax_amount), 0) AS total_tax,
            COALESCE(SUM(s.total_amount), 0) AS net_revenue
     FROM sales s
     ${where}
     GROUP BY period_key, period_label
     ORDER BY period_key DESC`,
    params
  );

  const [[totals]] = await pool.query(
    `SELECT COUNT(*) AS invoice_count,
            COALESCE(SUM(s.subtotal), 0) AS gross_sales,
            COALESCE(SUM(s.discount_amount), 0) AS total_discount,
            COALESCE(SUM(s.tax_amount), 0) AS total_tax,
            COALESCE(SUM(s.total_amount), 0) AS net_revenue
     FROM sales s
     ${where}`,
    params
  );

  return { grouped, totals };
}

async function getPurchaseReport({ startDate = '', endDate = '' } = {}) {
  const conditions = ["p.status != 'CANCELLED'"];
  const params = [];

  if (startDate) {
    conditions.push('DATE(p.purchase_date) >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('DATE(p.purchase_date) <= ?');
    params.push(endDate);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const [rows] = await pool.query(
    `SELECT p.id, p.purchase_number, p.purchase_date, p.subtotal, p.tax_amount, p.discount_amount,
            p.total_amount, p.status, ANY_VALUE(s.name) AS supplier_name, ANY_VALUE(COALESCE(u.name, 'System')) AS created_by,
            COALESCE(SUM(pi.quantity), 0) AS total_units
     FROM purchases p
     JOIN suppliers s ON s.id = p.supplier_id
     LEFT JOIN users u ON u.id = p.user_id
     LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
     ${where}
     GROUP BY p.id
     ORDER BY p.purchase_date DESC`,
    params
  );

  const [[totals]] = await pool.query(
    `SELECT COUNT(*) AS purchase_count,
            COALESCE(SUM(p.subtotal), 0) AS total_subtotal,
            COALESCE(SUM(p.tax_amount), 0) AS total_tax,
            COALESCE(SUM(p.discount_amount), 0) AS total_discount,
            COALESCE(SUM(p.total_amount), 0) AS total_spent
     FROM purchases p
     ${where}`,
    params
  );

  return { rows, totals };
}

async function getInventoryValuationReport() {
  const [rows] = await pool.query(
    `SELECT m.id AS medicine_id, m.name AS medicine_name, m.generic_name, m.brand,
            ANY_VALUE(c.name) AS category_name, m.unit, m.min_stock_level,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS sellable_quantity,
            COALESCE(SUM(CASE WHEN b.expiry_date <= CURDATE() THEN b.available_quantity ELSE 0 END), 0) AS expired_quantity,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity * b.purchase_price ELSE 0 END), 0) AS cost_value,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity * b.selling_price ELSE 0 END), 0) AS retail_value,
            COALESCE(SUM(CASE WHEN b.expiry_date > CURDATE() THEN b.available_quantity * (b.selling_price - b.purchase_price) ELSE 0 END), 0) AS potential_profit,
            COALESCE(SUM(CASE WHEN b.expiry_date <= CURDATE() THEN b.available_quantity * b.purchase_price ELSE 0 END), 0) AS expired_loss_value
     FROM medicines m
     JOIN categories c ON c.id = m.category_id
     LEFT JOIN batches b ON b.medicine_id = m.id
     WHERE m.is_active = 1
     GROUP BY m.id
     ORDER BY cost_value DESC, m.name ASC`
  );

  const totals = rows.reduce(
    (acc, r) => ({
      total_sellable_units: acc.total_sellable_units + Number(r.sellable_quantity),
      total_expired_units: acc.total_expired_units + Number(r.expired_quantity),
      total_cost_value: acc.total_cost_value + Number(r.cost_value),
      total_retail_value: acc.total_retail_value + Number(r.retail_value),
      total_potential_profit: acc.total_potential_profit + Number(r.potential_profit),
      total_expired_loss: acc.total_expired_loss + Number(r.expired_loss_value),
    }),
    {
      total_sellable_units: 0,
      total_expired_units: 0,
      total_cost_value: 0,
      total_retail_value: 0,
      total_potential_profit: 0,
      total_expired_loss: 0,
    }
  );

  return { rows, totals };
}

async function getProfitAndLossReport({ startDate = '', endDate = '' } = {}) {
  const saleConditions = [];
  const saleParams = [];
  if (startDate) {
    saleConditions.push('DATE(s.sale_date) >= ?');
    saleParams.push(startDate);
  }
  if (endDate) {
    saleConditions.push('DATE(s.sale_date) <= ?');
    saleParams.push(endDate);
  }
  const saleWhere = saleConditions.length ? `WHERE ${saleConditions.join(' AND ')}` : '';

  const [dailyRows] = await pool.query(
    `SELECT DATE_FORMAT(s.sale_date, '%Y-%m-%d') AS date,
            COUNT(DISTINCT s.id) AS invoice_count,
            COALESCE(SUM(si.quantity), 0) AS units_sold,
            COALESCE(SUM(si.total_price), 0) AS item_revenue,
            COALESCE(SUM(si.quantity * si.cost_price), 0) AS cogs,
            COALESCE(SUM(si.total_price - (si.quantity * si.cost_price)), 0) AS gross_profit
     FROM sales s
     JOIN sale_items si ON si.sale_id = s.id
     ${saleWhere}
     GROUP BY DATE_FORMAT(s.sale_date, '%Y-%m-%d')
     ORDER BY date DESC`,
    saleParams
  );

  const [[salesSummary]] = await pool.query(
    `SELECT COALESCE(SUM(s.subtotal), 0) AS gross_sales,
            COALESCE(SUM(s.discount_amount), 0) AS total_discounts,
            COALESCE(SUM(s.tax_amount), 0) AS total_tax_collected,
            COALESCE(SUM(s.total_amount), 0) AS total_billed_revenue,
            COALESCE(SUM(s.subtotal - s.discount_amount), 0) AS net_sales_ex_tax
     FROM sales s
     ${saleWhere}`,
    saleParams
  );

  const [[cogsSummary]] = await pool.query(
    `SELECT COALESCE(SUM(si.quantity * si.cost_price), 0) AS total_cogs
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     ${saleWhere}`,
    saleParams
  );

  const purchaseConditions = ["p.status != 'CANCELLED'"];
  const purchaseParams = [];
  if (startDate) {
    purchaseConditions.push('DATE(p.purchase_date) >= ?');
    purchaseParams.push(startDate);
  }
  if (endDate) {
    purchaseConditions.push('DATE(p.purchase_date) <= ?');
    purchaseParams.push(endDate);
  }
  const [[purchaseSummary]] = await pool.query(
    `SELECT COALESCE(SUM(p.total_amount), 0) AS total_purchases
     FROM purchases p
     WHERE ${purchaseConditions.join(' AND ')}`,
    purchaseParams
  );

  const [[expiredLoss]] = await pool.query(
    `SELECT COALESCE(SUM(available_quantity * purchase_price), 0) AS expired_inventory_loss
     FROM batches
     WHERE available_quantity > 0 AND expiry_date <= CURDATE()`
  );

  const netSalesExTax = Number(salesSummary.net_sales_ex_tax || 0);
  const totalCogs = Number(cogsSummary.total_cogs || 0);
  const grossProfit = netSalesExTax - totalCogs;
  const expiredValue = Number(expiredLoss.expired_inventory_loss || 0);
  const netProfitAfterExpiryLoss = grossProfit - expiredValue;
  const marginPercent = netSalesExTax > 0 ? (grossProfit / netSalesExTax) * 100 : 0;

  return {
    summary: {
      gross_sales: Number(salesSummary.gross_sales || 0),
      total_discounts: Number(salesSummary.total_discounts || 0),
      net_sales_ex_tax: netSalesExTax,
      total_tax_collected: Number(salesSummary.total_tax_collected || 0),
      total_billed_revenue: Number(salesSummary.total_billed_revenue || 0),
      total_cogs: totalCogs,
      gross_profit: grossProfit,
      gross_margin_percent: Number(marginPercent.toFixed(2)),
      total_purchases: Number(purchaseSummary.total_purchases || 0),
      expired_inventory_loss: expiredValue,
      net_profit_after_expiry_loss: netProfitAfterExpiryLoss,
    },
    dailyBreakdown: dailyRows,
  };
}

module.exports = {
  getDashboardStats,
  getSalesReport,
  getPurchaseReport,
  getInventoryValuationReport,
  getProfitAndLossReport,
};
