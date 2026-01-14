const express = require('express');
const router = express.Router();
const professionalController = require('../controllers/professionalController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

router.use(authenticateToken);
router.use(authorizeRoles('professional'));

router.get('/profile', professionalController.getProfessionalProfile);
router.put('/profile', professionalController.updateProfessionalProfile);
router.get('/appointments', professionalController.getAppointments);
router.post('/appointments/handle', professionalController.handleAppointmentRequest);

module.exports = router;
