const express = require('express');
const purchaseController = require('../controllers/purchaseController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', purchaseController.listPurchases);
router.get('/:id', purchaseController.getPurchaseById);
router.post(
  '/',
  authorize('admin', 'staff'),
  requireFields(['supplier_id', 'items']),
  purchaseController.createPurchase
);

module.exports = router;
