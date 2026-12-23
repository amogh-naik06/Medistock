const express = require('express');
const saleController = require('../controllers/saleController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', saleController.listSales);
router.get('/preview-fefo', saleController.previewFefo);
router.get('/:id', saleController.getSaleById);
router.post('/', requireFields(['items']), saleController.createSale);

module.exports = router;
