const pool = require('../models/db');

const getProfessionalProfile = async (req, res) => {
    try {
        const [profile] = await pool.execute(
            'SELECT u.id, u.name, u.email, u.phone, p.category, p.specialization, p.experience, p.price_per_session, p.verified FROM users u JOIN professionals p ON u.id = p.user_id WHERE u.id = ?',
            [req.user.id]
        );

        if (profile.length === 0) {
            return res.status(404).json({ message: 'Professional profile not found.' });
        }

        res.status(200).json(profile[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error retrieving profile.' });
    }
};

const updateProfessionalProfile = async (req, res) => {
    const { category, specialization, experience, price_per_session } = req.body;

    try {
        await pool.execute(
            'UPDATE professionals SET category = ?, specialization = ?, experience = ?, price_per_session = ? WHERE user_id = ?',
            [category, specialization, experience, price_per_session, req.user.id]
        );

        res.status(200).json({ message: 'Profile updated successfully.' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error updating profile.' });
    }
};

const getAppointments = async (req, res) => {
    try {
        const [appointments] = await pool.execute(
            'SELECT a.*, u.name as client_name FROM appointments a JOIN users u ON a.user_id = u.id WHERE a.professional_id = ? ORDER BY a.appointment_date DESC, a.appointment_time DESC',
            [req.user.id]
        );

        res.status(200).json(appointments);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error retrieving appointments.' });
    }
};

const handleAppointmentRequest = async (req, res) => {
    const { appointmentId, status } = req.body; // status: confirmed, cancelled

    if (!['confirmed', 'cancelled'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status update.' });
    }

    try {
        await pool.execute(
            'UPDATE appointments SET status = ? WHERE id = ? AND professional_id = ?',
            [status, appointmentId, req.user.id]
        );

        res.status(200).json({ message: `Appointment ${status} successfully.` });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error updating appointment status.' });
    }
};

module.exports = { getProfessionalProfile, updateProfessionalProfile, getAppointments, handleAppointmentRequest };
