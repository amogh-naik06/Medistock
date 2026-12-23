const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/setup-status', authController.getSetupStatus);
router.post(
  '/setup-admin',
  requireFields(['name', 'email', 'password', 'confirmPassword']),
  authController.setupAdmin
);
router.post('/login', requireFields(['email', 'password']), authController.login);
router.get('/me', authenticate, authController.getProfile);
router.post('/logout', authenticate, authController.logout);
router.put(
  '/change-password',
  authenticate,
  requireFields(['currentPassword', 'newPassword']),
  authController.changePassword
);

module.exports = router;
