const pool = require('../models/db');
const { v4: uuidv4 } = require('uuid');
const Razorpay = require('razorpay');

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const browseProfessionals = async (req, res) => {
    const { category } = req.query;
    try {
        let query = 'SELECT u.id, u.name, p.category, p.specialization, p.experience, p.price_per_session FROM users u JOIN professionals p ON u.id = p.user_id WHERE p.verified = TRUE';
        let params = [];

        if (category) {
            query += ' AND p.category = ?';
            params.push(category);
        }

        const [professionals] = await pool.execute(query, params);
        res.status(200).json(professionals);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error browsing professionals.' });
    }
};

const bookAppointment = async (req, res) => {
    const { professionalId, appointmentDate, appointmentTime, mode } = req.body;
    const userId = req.user.id;
    const appointmentId = uuidv4();

    try {
        // Simple conflict check (basic version: check if professional is booked at exact same time)
        const [existing] = await pool.execute(
            'SELECT * FROM appointments WHERE professional_id = ? AND appointment_date = ? AND appointment_time = ? AND status != "cancelled"',
            [professionalId, appointmentDate, appointmentTime]
        );

        if (existing.length > 0) {
            return res.status(400).json({ message: 'Professional is already booked for this slot.' });
        }

        await pool.execute(
            'INSERT INTO appointments (id, user_id, professional_id, appointment_date, appointment_time, mode) VALUES (?, ?, ?, ?, ?, ?)',
            [appointmentId, userId, professionalId, appointmentDate, appointmentTime, mode]
        );

        res.status(201).json({ message: 'Appointment booked successfully. Please proceed to payment.', appointmentId });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error booking appointment.' });
    }
};

const createRazorpayOrder = async (req, res) => {
    const { appointmentId } = req.body;

    try {
        const [appointmentData] = await pool.execute(
            'SELECT a.id, p.price_per_session FROM appointments a JOIN professionals p ON a.professional_id = p.user_id WHERE a.id = ?',
            [appointmentId]
        );

        if (appointmentData.length === 0) {
            return res.status(404).json({ message: 'Appointment not found.' });
        }

        const amount = appointmentData[0].price_per_session * 100; // In paise
        const options = {
            amount: amount,
            currency: "INR",
            receipt: `receipt_${appointmentId}`,
        };

        const order = await razorpay.orders.create(options);
        res.status(200).json(order);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Error creating Razorpay order.' });
    }
};

const getUserAppointments = async (req, res) => {
    try {
        const [appointments] = await pool.execute(
            'SELECT a.*, u.name as professional_name, p.category FROM appointments a JOIN users u ON a.professional_id = u.id JOIN professionals p ON u.id = p.user_id WHERE a.user_id = ? ORDER BY a.appointment_date DESC',
            [req.user.id]
        );

        res.status(200).json(appointments);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error retrieving your appointments.' });
    }
};

module.exports = { browseProfessionals, bookAppointment, createRazorpayOrder, getUserAppointments };
