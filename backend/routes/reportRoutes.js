const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authenticate);

// Restricted financial & audit reports (Admin only)
router.get('/sales', authorize('admin'), reportController.getSalesReport);
router.get('/purchases', authorize('admin'), reportController.getPurchaseReport);
router.get('/valuation', authorize('admin'), reportController.getValuationReport);
router.get('/profit-loss', authorize('admin'), reportController.getProfitLossReport);
router.get('/activity-logs', authorize('admin'), reportController.getActivityLogs);

// Operational inventory & expiry reports (Admin + Staff)
router.get('/inventory', reportController.getCurrentInventoryReport);
router.get('/low-stock', reportController.getLowStockReport);
router.get('/expired', reportController.getExpiredReport);
router.get('/near-expiry', reportController.getNearExpiryReport);

module.exports = router;
