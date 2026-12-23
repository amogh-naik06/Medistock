const express = require('express');
const supplierController = require('../controllers/supplierController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', supplierController.listSuppliers);
router.get('/:id', supplierController.getSupplierById);
router.post(
  '/',
  authorize('admin', 'staff'),
  requireFields(['name', 'contact_person', 'phone']),
  supplierController.createSupplier
);
router.put('/:id', authorize('admin', 'staff'), supplierController.updateSupplier);
router.delete('/:id', authorize('admin'), supplierController.deleteSupplier);

module.exports = router;
