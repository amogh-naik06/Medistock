const express = require('express');
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', userController.listUsers);
router.post('/', requireFields(['name', 'email', 'password', 'role']), userController.createUser);
router.put('/:id', userController.updateUser);
router.delete('/:id', userController.deleteUser);

module.exports = router;
