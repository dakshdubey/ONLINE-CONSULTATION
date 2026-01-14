const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

router.use(authenticateToken);
router.use(authorizeRoles('admin'));

router.get('/pending-verifications', adminController.getProfessionalsForVerification);
router.post('/verify-pro', adminController.verifyProfessional);
router.get('/stats', adminController.getStats);

module.exports = router;
