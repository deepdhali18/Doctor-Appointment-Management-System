const Doctor = require('../models/Doctor');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { countUpcomingAppointments, adminUpcomingAppointmentsMessage } = require('../utils/accountGuard');
const { resolveAccountReason } = require('../utils/accountReason');
const { recordAudit } = require('../utils/audit');

exports.getAllDoctors = async (req, res) => {
  try {
    const { search, specialization } = req.query;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 8;

    const query = { isDoctor: true, isDeleted: { $ne: true } };
    if (specialization) query.specialization = specialization;

    let doctors = await Doctor.find(query)
      .populate('user', 'firstname lastname email age gender mobile address status isDeleted')
      .sort({ createdAt: -1 });

    doctors = doctors.filter((d) => d.user && d.user.status === 'active' && !d.user.isDeleted);

    if (search) {
      const term = search.toLowerCase();
      doctors = doctors.filter((d) => {
        const name = `${d.user?.firstname || ''} ${d.user?.lastname || ''}`.toLowerCase();
        return name.includes(term) || (d.specialization || '').toLowerCase().includes(term);
      });
    }

    const total = doctors.length;
    const pages = Math.ceil(total / limit) || 1;
    const start = (page - 1) * limit;
    const paginated = doctors.slice(start, start + limit);

    res.json({ doctors: paginated, total, page, pages });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAdminDoctors = async (req, res) => {
  try {
    const doctors = await Doctor.find({ applicationStatus: 'approved' })
      .populate('user', 'firstname lastname email mobile status role statusReason deactivatedBy isDeleted deletedReason deletedBy lastLogin')
      .sort({ createdAt: -1 });
    res.json({ doctors });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.setDoctorStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Choose active or inactive.' });
    }

    const doctor = await Doctor.findById(req.params.id).populate('user', 'firstname lastname email status role statusReason');
    if (!doctor || doctor.isDeleted) return res.status(404).json({ message: 'Doctor not found' });
    if (!doctor.user) return res.status(404).json({ message: 'Doctor account not found' });
    if (doctor.applicationStatus !== 'approved') {
      return res.status(400).json({ message: 'Only approved doctors can be activated or deactivated' });
    }
    if (doctor.user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot change the status of your own account' });
    }
    if (doctor.user.role === 'admin') {
      return res.status(400).json({ message: 'Admin accounts cannot be deactivated' });
    }

    const user = await User.findById(doctor.user._id);
    if (!user) return res.status(404).json({ message: 'Doctor account not found' });

    const activating = status === 'active';
    if (doctor.isDoctor === activating && user.status === status) {
      return res.status(400).json({ message: `This doctor is already ${status}` });
    }

    const resolved = resolveAccountReason(
      req.body,
      activating ? 'adminActivate' : 'adminDeactivate',
      'doctor',
      { required: !activating }
    );
    if (resolved.error) return res.status(400).json({ message: resolved.error });
    const reason = resolved.reason;

    if (!activating) {
      const upcoming = await countUpcomingAppointments(user._id, 'doctor');
      if (upcoming) {
        return res.status(400).json({ message: adminUpcomingAppointmentsMessage(upcoming, 'doctor', 'deactivate') });
      }
    }

    const previousReason = user.statusReason;

    doctor.isDoctor = activating;
    await doctor.save();

    user.status = status;
    user.deactivatedBy = activating ? undefined : 'admin';
    user.statusReason = activating ? '' : reason;
    await user.save();

    await Notification.create({
      user: user._id,
      message: activating
        ? `Your doctor account has been activated by an administrator.${reason ? ` Reason: ${reason}` : ''} You are visible to patients and can log in again.`
        : `Your doctor account has been deactivated by an administrator. You are no longer visible to patients.${reason ? ` Reason: ${reason}` : ''}`,
      type: activating ? 'success' : 'warning',
      link: '/',
    });

    await recordAudit({
      actor: req.user._id,
      actorRole: req.user.role,
      source: 'admin',
      action: activating ? 'activated' : 'deactivated',
      targetUser: user._id,
      targetDoctor: doctor._id,
      targetName: `${user.firstname} ${user.lastname}`.trim(),
      targetEmail: user.email,
      targetRole: 'doctor',
      reason: activating ? (reason || previousReason) : reason,
    });

    res.json({
      message: `Doctor ${activating ? 'activated' : 'deactivated'} successfully`,
      doctor,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id).populate('user', 'firstname lastname email role');
    if (!doctor || doctor.isDeleted) return res.status(404).json({ message: 'Doctor not found' });
    if (!doctor.user) return res.status(404).json({ message: 'Doctor account not found' });
    if (doctor.user.role === 'admin') {
      return res.status(400).json({ message: 'Admin accounts cannot be deleted' });
    }
    if (doctor.user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }

    const resolved = resolveAccountReason(req.body, 'adminDelete', 'doctor', { required: true });
    if (resolved.error) return res.status(400).json({ message: resolved.error });
    const reason = resolved.reason;

    const user = await User.findById(doctor.user._id);
    if (!user) return res.status(404).json({ message: 'Doctor account not found' });

    const upcoming = await countUpcomingAppointments(user._id, 'doctor');
    if (upcoming) {
      return res.status(400).json({ message: adminUpcomingAppointmentsMessage(upcoming, 'doctor', 'delete') });
    }

    doctor.isDeleted = true;
    doctor.deletedAt = new Date();
    doctor.deletedBy = 'admin';
    doctor.deletedReason = reason;
    doctor.isDoctor = false;
    await doctor.save();

    user.isDeleted = true;
    user.deletedAt = new Date();
    user.deletedBy = 'admin';
    user.deletedReason = reason;
    user.status = 'inactive';
    user.deactivatedBy = 'admin';
    user.statusReason = reason;
    await user.save();

    await recordAudit({
      actor: req.user._id,
      actorRole: req.user.role,
      source: 'admin',
      action: 'deleted',
      targetUser: user._id,
      targetDoctor: doctor._id,
      targetName: `${user.firstname} ${user.lastname}`.trim(),
      targetEmail: user.email,
      targetRole: user.role,
      reason,
    });

    await Notification.create({
      user: user._id,
      message: `Your account has been deleted by an administrator.${reason ? ` Reason: ${reason}` : ''} You can no longer log in until an administrator restores the account.`,
      type: 'error',
      link: '/',
    });

    res.json({ message: 'Doctor deleted successfully', id: doctor._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.restoreDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    if (!doctor.isDeleted) return res.status(400).json({ message: 'This doctor is not deleted' });

    doctor.isDeleted = false;
    doctor.deletedAt = undefined;
    doctor.deletedBy = undefined;
    doctor.deletedReason = '';
    doctor.isDoctor = doctor.applicationStatus === 'approved';
    await doctor.save();

    const user = await User.findById(doctor.user);
    if (!user) return res.status(404).json({ message: 'Doctor account not found' });

    user.isDeleted = false;
    user.deletedAt = undefined;
    user.deletedBy = undefined;
    user.deletedReason = '';
    user.status = 'active';
    user.deactivatedBy = undefined;
    user.statusReason = '';
    if (doctor.applicationStatus === 'approved') user.role = 'doctor';
    await user.save();

    const note = (req.body.reason || '').trim();
    await recordAudit({
      actor: req.user._id,
      actorRole: req.user.role,
      source: 'admin',
      action: 'restored',
      targetUser: user._id,
      targetDoctor: doctor._id,
      targetName: `${user.firstname} ${user.lastname}`.trim(),
      targetEmail: user.email,
      targetRole: 'doctor',
      reason: note,
    });

    await Notification.create({
      user: user._id,
      message: 'Your doctor account has been restored by an administrator. You can log in again.',
      type: 'success',
      link: '/',
    });

    res.json({ message: 'Doctor restored successfully', doctor, user });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getDoctorById = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id)
      .populate('user', 'firstname lastname email age gender mobile address status isDeleted');
    if (!doctor || !doctor.isDoctor || doctor.isDeleted || doctor.user?.status === 'inactive' || doctor.user?.isDeleted) {
      return res.status(404).json({ message: 'Doctor not found' });
    }
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyDoctorProfile = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id, isDeleted: { $ne: true } })
      .populate('user', 'firstname lastname email age gender mobile address');
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateMyDoctorProfile = async (req, res) => {
  try {
    const { fees, availableDays } = req.body;
    const doctor = await Doctor.findOne({ user: req.user._id, isDeleted: { $ne: true } });
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });

    if (fees !== undefined) doctor.fees = fees;
    if (availableDays !== undefined) {
      doctor.availableDays = Array.isArray(availableDays) ? availableDays : [];
    }
    await doctor.save();
    res.json({ message: 'Doctor details updated successfully', doctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
