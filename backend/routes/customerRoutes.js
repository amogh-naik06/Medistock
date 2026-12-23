const express = require('express');
const customerController = require('../controllers/customerController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', customerController.listCustomers);
router.get('/:id', customerController.getCustomerById);
router.post('/', requireFields(['name', 'phone']), customerController.createCustomer);
router.put('/:id', customerController.updateCustomer);

module.exports = router;
