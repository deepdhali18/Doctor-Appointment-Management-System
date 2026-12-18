const express = require('express');
const router = express.Router();
const { getAllUsers, getUserById, getAccountEvidence, updateProfile, setUserStatus, deleteUser, restoreUser, deactivateMyAccount, deleteMyAccount } = require('../controllers/userController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/', protect, adminOnly, getAllUsers);
router.put('/profile', protect, updateProfile);
router.put('/me/deactivate', protect, deactivateMyAccount);
router.delete('/me', protect, deleteMyAccount);
router.get('/:id/evidence', protect, adminOnly, getAccountEvidence);
router.get('/:id', protect, getUserById);
router.put('/:id/status', protect, adminOnly, setUserStatus);
router.delete('/:id', protect, adminOnly, deleteUser);
router.put('/:id/restore', protect, adminOnly, restoreUser);

module.exports = router;