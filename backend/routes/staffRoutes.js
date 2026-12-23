const express = require('express');
const staffController = require('../controllers/staffController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', staffController.listStaff);
router.get('/activity-logs', staffController.listActivityLogs);
router.post('/', requireFields(['name', 'email', 'password']), staffController.createStaff);
router.put('/:id', staffController.updateStaff);
router.patch('/:id/status', staffController.updateStaffStatus);
router.post('/:id/reset-password', requireFields(['password']), staffController.resetStaffPassword);

module.exports = router;
