const express = require('express');
const router = express.Router();
const { register, login, logout, getMe, changePassword, forgotPassword, reactivate } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.post('/reactivate', reactivate);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.put('/change-password', protect, changePassword);
router.post('/forgot-password', forgotPassword);

module.exports = router;
