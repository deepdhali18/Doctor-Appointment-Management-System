const Doctor = require('../models/Doctor');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { recordAudit } = require('../utils/audit');

exports.submitApplication = async (req, res) => {
  try {
    const { specialization, registrationNo, fees, experience, qualifications, availableDays } = req.body;

    let doctor = await Doctor.findOne({ user: req.user._id });
    if (doctor) {
      if (doctor.isDeleted) return res.status(400).json({ message: 'Your doctor profile was removed by an administrator. Please contact support.' });
      if (doctor.isDoctor) return res.status(400).json({ message: 'You are already a doctor' });
      if (doctor.applicationStatus === 'pending') return res.status(400).json({ message: 'Application already pending' });
      doctor.specialization = specialization;
      doctor.registrationNo = registrationNo;
      doctor.fees = fees;
      doctor.experience = experience;
      doctor.qualifications = qualifications;
      doctor.availableDays = Array.isArray(availableDays) ? availableDays : [];
      doctor.applicationStatus = 'pending';
    } else {
      doctor = await Doctor.create({
        user: req.user._id, specialization, registrationNo, fees, experience, qualifications,
        availableDays: Array.isArray(availableDays) ? availableDays : [],
        isDoctor: false, applicationStatus: 'pending',
      });
    }

    await doctor.save();

    const admins = await User.find({ role: 'admin' });
    for (const admin of admins) {
      await Notification.create({
        user: admin._id,
        message: `New doctor application from ${req.user.firstname} ${req.user.lastname}`,
        type: 'info',
        link: '/admin?tab=applications&status=pending',
      });
    }

    res.status(201).json({ message: 'Application submitted successfully', doctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyApplication = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id, isDeleted: { $ne: true } }).populate('user', 'firstname lastname email');
    if (!doctor) return res.status(404).json({ message: 'No application found' });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAllApplications = async (req, res) => {
  try {
    const applications = await Doctor.find({ isDeleted: { $ne: true } })
      .populate('user', 'firstname lastname email age gender mobile address')
      .sort({ createdAt: -1 });
    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.approveApplication = async (req, res) => {
  try {
    const { reason } = req.body;
    const doctor = await Doctor.findById(req.params.id).populate('user', 'firstname lastname email');
    if (!doctor || doctor.isDeleted) return res.status(404).json({ message: 'Application not found' });

    doctor.isDoctor = true;
    doctor.applicationStatus = 'approved';
    doctor.adminMessage = reason || '';
    await doctor.save();

    await User.findByIdAndUpdate(doctor.user._id, { role: 'doctor' });

    await Notification.create({
      user: doctor.user._id,
      message: `Congratulations ${doctor.user.firstname}! Your doctor application has been approved.${reason ? ` Reason: ${reason}` : ''}`,
      type: 'success',
      link: '/profile',
    });

    await recordAudit({
      actor: req.user._id,
      actorRole: req.user.role,
      source: 'admin',
      action: 'application_approved',
      targetUser: doctor.user._id,
      targetDoctor: doctor._id,
      targetName: `${doctor.user.firstname} ${doctor.user.lastname}`.trim(),
      targetEmail: doctor.user.email,
      targetRole: 'doctor',
      reason: reason || '',
    });

    res.json({ message: 'Application approved', doctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.rejectApplication = async (req, res) => {
  try {
    const { reason } = req.body;
    const doctor = await Doctor.findById(req.params.id).populate('user', 'firstname lastname email');
    if (!doctor || doctor.isDeleted) return res.status(404).json({ message: 'Application not found' });
    if (!reason || !reason.trim()) return res.status(400).json({ message: 'Rejection reason is required' });

    doctor.applicationStatus = 'rejected';
    doctor.adminMessage = reason.trim();
    await doctor.save();

    await Notification.create({
      user: doctor.user._id,
      message: `Your doctor application has been rejected. Reason: ${doctor.adminMessage}. You can reapply with updated information.`,
      type: 'error',
      link: '/apply-doctor',
    });

    await recordAudit({
      actor: req.user._id,
      actorRole: req.user.role,
      source: 'admin',
      action: 'application_rejected',
      targetUser: doctor.user._id,
      targetDoctor: doctor._id,
      targetName: `${doctor.user.firstname} ${doctor.user.lastname}`.trim(),
      targetEmail: doctor.user.email,
      targetRole: doctor.isDoctor ? 'doctor' : 'user',
      reason: doctor.adminMessage,
    });

    res.json({ message: 'Application rejected', doctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};