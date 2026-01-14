const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

router.use(authenticateToken);
router.use(authorizeRoles('user'));

router.get('/browse', userController.browseProfessionals);
router.post('/book', userController.bookAppointment);
router.post('/pay/create-order', userController.createRazorpayOrder);
router.get('/appointments', userController.getUserAppointments);

module.exports = router;
