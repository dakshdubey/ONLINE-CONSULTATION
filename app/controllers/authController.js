const pool = require('../models/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const register = async (req, res) => {
    const { name, email, phone, role, password, professionalDetails } = req.body;

    try {
        const [existingUser] = await pool.execute('SELECT * FROM users WHERE email = ? OR phone = ?', [email, phone]);
        if (existingUser.length > 0) {
            return res.status(400).json({ message: 'User already exists with this email or phone.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const userId = uuidv4();

        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            await connection.execute(
                'INSERT INTO users (id, name, email, phone, role, password) VALUES (?, ?, ?, ?, ?, ?)',
                [userId, name, email, phone, role, hashedPassword]
            );

            if (role === 'professional' && professionalDetails) {
                const { category, specialization, experience, price_per_session } = professionalDetails;
                await connection.execute(
                    'INSERT INTO professionals (user_id, category, specialization, experience, price_per_session) VALUES (?, ?, ?, ?, ?)',
                    [userId, category, specialization, experience, price_per_session]
                );
            }

            await connection.commit();
            res.status(201).json({ message: 'User registered successfully.' });
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error during registration.' });
    }
};

const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        const [users] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const user = users[0];
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const token = jwt.sign(
            { id: user.id, role: user.role, name: user.name },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.status(200).json({
            token,
            user: { id: user.id, name: user.name, role: user.role, email: user.email }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error during login.' });
    }
};

module.exports = { register, login };
