const express = require('express');
const medicineController = require('../controllers/medicineController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', medicineController.listMedicines);
router.get('/:id', medicineController.getMedicineById);
router.post(
  '/',
  authorize('admin', 'staff'),
  requireFields(['name', 'generic_name', 'brand', 'category_id', 'dosage_form', 'strength']),
  medicineController.createMedicine
);
router.put('/:id', authorize('admin', 'staff'), medicineController.updateMedicine);
router.delete('/:id', authorize('admin'), medicineController.deleteMedicine);

module.exports = router;
