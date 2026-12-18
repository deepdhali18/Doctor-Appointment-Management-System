const express = require('express');
const router = express.Router();
const { getAllDoctors, getDoctorById, getMyDoctorProfile, updateMyDoctorProfile, getAdminDoctors, setDoctorStatus, deleteDoctor, restoreDoctor } = require('../controllers/doctorController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/', getAllDoctors);
router.get('/my-profile', protect, getMyDoctorProfile);
router.get('/admin/all', protect, adminOnly, getAdminDoctors);
router.put('/my-profile', protect, updateMyDoctorProfile);
router.put('/:id/status', protect, adminOnly, setDoctorStatus);
router.delete('/:id', protect, adminOnly, deleteDoctor);
router.put('/:id/restore', protect, adminOnly, restoreDoctor);
router.get('/:id', getDoctorById);

module.exports = router;