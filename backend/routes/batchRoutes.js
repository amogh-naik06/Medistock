const express = require('express');
const batchController = require('../controllers/batchController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', batchController.listBatches);
router.get('/movements', batchController.listStockMovements);
router.get('/:id', batchController.getBatchById);
router.post(
  '/',
  authorize('admin', 'staff'),
  requireFields([
    'medicine_id',
    'batch_number',
    'manufacturing_date',
    'expiry_date',
    'purchase_price',
    'selling_price',
    'quantity',
  ]),
  batchController.createBatch
);
router.put('/:id', authorize('admin', 'staff'), batchController.updateBatch);
router.post(
  '/:id/adjust',
  authorize('admin', 'staff'),
  requireFields(['adjustment_type', 'quantity', 'reason']),
  batchController.adjustBatchStock
);

module.exports = router;
