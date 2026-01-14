const pool = require('../models/db');

const getProfessionalsForVerification = async (req, res) => {
    try {
        const [professionals] = await pool.execute(
            'SELECT u.id, u.name, p.category, p.specialization, p.verified FROM users u JOIN professionals p ON u.id = p.user_id WHERE p.verified = FALSE'
        );
        res.status(200).json(professionals);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error retrieving professionals.' });
    }
};

const verifyProfessional = async (req, res) => {
    const { userId } = req.body;
    try {
        await pool.execute('UPDATE professionals SET verified = TRUE WHERE user_id = ?', [userId]);
        res.status(200).json({ message: 'Professional verified successfully.' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error verifying professional.' });
    }
};

const getStats = async (req, res) => {
    try {
        const [[{ user_count }]] = await pool.execute('SELECT COUNT(*) as user_count FROM users WHERE role = "user"');
        const [[{ professional_count }]] = await pool.execute('SELECT COUNT(*) as professional_count FROM users WHERE role = "professional"');
        const [[{ appointment_count }]] = await pool.execute('SELECT COUNT(*) as appointment_count FROM appointments');
        const [[{ total_earnings }]] = await pool.execute('SELECT SUM(amount) as total_earnings FROM payments WHERE status = "success"');

        res.status(200).json({
            users: user_count,
            professionals: professional_count,
            appointments: appointment_count,
            earnings: total_earnings || 0
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error retrieving stats.' });
    }
};

module.exports = { getProfessionalsForVerification, verifyProfessional, getStats };
