const express = require('express');
const expiryController = require('../controllers/expiryController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

// Secured by CRON_SECRET (for Vercel Cron or external scheduler)
router.get('/cron', expiryController.runScheduledExpiryCheck);
router.post('/cron', expiryController.runScheduledExpiryCheck);

router.use(authenticate);

router.get('/', expiryController.getExpiryMonitor);
router.post('/check-now', authorize('admin'), expiryController.triggerExpiryCheck);

module.exports = router;
