const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Notification = require('../models/Notification');
const Appointment = require('../models/Appointment');
const AuditLog = require('../models/AuditLog');
const SupportRequest = require('../models/SupportRequest');
const { countUpcomingAppointments, upcomingAppointmentsMessage, adminUpcomingAppointmentsMessage } = require('../utils/accountGuard');
const { resolveAccountReason } = require('../utils/accountReason');
const { recordAudit } = require('../utils/audit');

const endSession = (req) => new Promise((resolve) => {
  if (!req.session) return resolve();
  req.session.destroy(() => resolve());
});

exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find({ role: { $ne: 'doctor' } }).select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user || user.isDeleted) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAccountEvidence = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password').lean();
    if (!user) return res.status(404).json({ message: 'Account not found' });

    const role = user.role === 'doctor' ? 'doctor' : 'user';
    const appointmentMatch = role === 'doctor' ? { doctorUser: user._id } : { user: user._id };

    const [statusRows, upcoming, openSupportRequests, auditLogs] = await Promise.all([
      Appointment.aggregate([
        { $match: appointmentMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      countUpcomingAppointments(user._id, role),
      SupportRequest.find({ accountEmail: user.email, status: 'open' })
        .select('name accountEmail message createdAt')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      AuditLog.find({ targetUser: user._id })
        .populate('actor', 'firstname lastname')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const appointments = {
      pending: 0,
      approved: 0,
      rejected: 0,
      completed: 0,
      cancelled: 0,
    };
    statusRows.forEach((row) => {
      if (Object.prototype.hasOwnProperty.call(appointments, row._id)) {
        appointments[row._id] = row.count;
      }
    });
    const total = Object.values(appointments).reduce((sum, count) => sum + count, 0);

    res.json({
      account: {
        _id: user._id,
        firstname: user.firstname,
        lastname: user.lastname,
        email: user.email,
        role: user.role,
        status: user.isDeleted ? 'deleted' : user.status,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin || null,
      },
      appointments: { ...appointments, total, upcoming },
      openSupportRequests,
      auditLogs,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { firstname, lastname, age, gender, mobile, address } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (firstname) user.firstname = firstname;
    if (lastname) user.lastname = lastname;
    if (age) user.age = age;
    if (gender) user.gender = gender;
    if (mobile) user.mobile = mobile;
    if (address) user.address = address;

    const updated = await user.save();
    res.json({ _id: updated._id, firstname: updated.firstname, lastname: updated.lastname,
      email: updated.email, role: updated.role, age: updated.age, gender: updated.gender,
      mobile: updated.mobile, address: updated.address });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deactivateMyAccount = async (req, res) => {
  try {
    const { password } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Admin accounts cannot be deactivated' });
    }
    if (!password) {
      return res.status(400).json({ message: 'Password is required to deactivate your account' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) return res.status(400).json({ message: 'Incorrect password' });

    const resolved = resolveAccountReason(req.body, 'selfDeactivate', user.role);
    if (resolved.error) return res.status(400).json({ message: resolved.error });
    const reason = resolved.reason;

    const upcoming = await countUpcomingAppointments(user._id, user.role);
    if (upcoming) {
      return res.status(400).json({ message: upcomingAppointmentsMessage(upcoming, user.role, 'deactivate') });
    }

    user.status = 'inactive';
    user.deactivatedBy = 'self';
    user.statusReason = reason;
    await user.save();

    const doctor = user.role === 'doctor'
      ? await Doctor.findOne({ user: user._id, isDeleted: { $ne: true }, applicationStatus: 'approved' })
      : null;
    if (doctor) {
      doctor.isDoctor = false;
      await doctor.save();
    }

    await Notification.create({
      user: user._id,
      message: `You deactivated your account.${reason ? ` Reason: ${reason}` : ''} Log in again to reactivate it.`,
      type: 'warning',
      link: '/',
    });

    await recordAudit({
      actor: user._id,
      actorRole: user.role,
      source: 'self',
      action: 'deactivated',
      targetUser: user._id,
      targetDoctor: doctor?._id,
      targetName: `${user.firstname} ${user.lastname}`.trim(),
      targetEmail: user.email,
      targetRole: user.role,
      reason,
    });

    await endSession(req);
    res.clearCookie('connect.sid');
    res.json({
      message: 'Your account has been deactivated. Log in again to reactivate it.',
      deactivatedBy: 'self',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteMyAccount = async (req, res) => {
  try {
    const { password } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Admin accounts cannot be deleted' });
    }
    if (!password) {
      return res.status(400).json({ message: 'Password is required to delete your account' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) return res.status(400).json({ message: 'Incorrect password' });

    const resolved = resolveAccountReason(req.body, 'selfDelete', user.role, { required: true });
    if (resolved.error) return res.status(400).json({ message: resolved.error });
    const reason = resolved.reason;

    const upcoming = await countUpcomingAppointments(user._id, user.role);
    if (upcoming) {
      return res.status(400).json({ message: upcomingAppointmentsMessage(upcoming, user.role, 'delete') });
    }

    const doctor = await Doctor.findOne({ user: user._id, isDeleted: { $ne: true } });

    user.isDeleted = true;
    user.deletedAt = new Date();
    user.deletedBy = 'self';
    user.deletedReason = reason;
    user.status = 'inactive';
    user.deactivatedBy = 'self';
    user.statusReason = reason;
    await user.save();

    if (doctor) {
      doctor.isDoctor = false;
      doctor.isDeleted = true;
      doctor.deletedAt = new Date();
      doctor.deletedBy = 'self';
      doctor.deletedReason = reason;
      await doctor.save();
    }

    await recordAudit({
      actor: user._id,
      actorRole: user.role,
      source: 'self',
      action: 'deleted',
      targetUser: user._id,
      targetDoctor: doctor?._id,
      targetName: `${user.firstname} ${user.lastname}`.trim(),
      targetEmail: user.email,
      targetRole: user.role,
      reason,
    });

    await endSession(req);
    res.clearCookie('connect.sid');
    res.json({ message: 'Your account has been deleted. You can no longer log in.', deletedBy: 'self' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.setUserStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Choose active or inactive.' });
    }

    const user = await User.findById(req.params.id);
    if (!user || user.isDeleted) return res.status(404).json({ message: 'User not found' });

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot change the status of your own account' });
    }
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Admin accounts cannot be deactivated' });
    }
    if (user.status === status) {
      return res.status(400).json({ message: `This account is already ${status}` });
    }

    const deactivated = status === 'inactive';
    const resolved = resolveAccountReason(
      req.body,
      deactivated ? 'adminDeactivate' : 'adminActivate',
      user.role,
      { required: deactivated }
    );
    if (resolved.error) return res.status(400).json({ message: resolved.error });
    const reason = resolved.reason;

    if (deactivated) {
      const upcoming = await countUpcomingAppointments(user._id, user.role);
      if (upcoming) {
        return res.status(400).json({ message: adminUpcomingAppointmentsMessage(upcoming, user.role, 'deactivate') });
      }
    }

    const previousReason = user.statusReason;
    const doctor = user.role === 'doctor'
      ? await Doctor.findOne({ user: user._id, isDeleted: { $ne: true } })
      : null;

    user.status = status;
    user.deactivatedBy = deactivated ? 'admin' : undefined;
    user.statusReason = deactivated ? reason : '';
    await user.save();

    if (doctor && doctor.applicationStatus === 'approved') {
      doctor.isDoctor = status === 'active';
      await doctor.save();
    }

    await Notification.create({
      user: user._id,
      message: deactivated
        ? `Your account has been deactivated by an administrator.${reason ? ` Reason: ${reason}` : ''}`
        : `Your account has been activated by an administrator.${reason ? ` Reason: ${reason}` : ''} You can log in and use the app again.`,
      type: deactivated ? 'warning' : 'success',
      link: '/',
    });

    await recordAudit({
      actor: req.user._id,
      actorRole: req.user.role,
      source: 'admin',
      action: deactivated ? 'deactivated' : 'activated',
      targetUser: user._id,
      targetDoctor: doctor?._id,
      targetName: `${user.firstname} ${user.lastname}`.trim(),
      targetEmail: user.email,
      targetRole: user.role,
      reason: deactivated ? reason : (reason || previousReason),
    });

    res.json({
      message: `Account ${deactivated ? 'deactivated' : 'activated'} successfully`,
      user,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.isDeleted) return res.status(404).json({ message: 'User not found' });

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Admin accounts cannot be deleted' });
    }

    const resolved = resolveAccountReason(req.body, 'adminDelete', user.role, { required: true });
    if (resolved.error) return res.status(400).json({ message: resolved.error });
    const reason = resolved.reason;

    const upcoming = await countUpcomingAppointments(user._id, user.role);
    if (upcoming) {
      return res.status(400).json({ message: adminUpcomingAppointmentsMessage(upcoming, user.role, 'delete') });
    }

    const doctor = await Doctor.findOne({ user: user._id, isDeleted: { $ne: true } });

    user.isDeleted = true;
    user.deletedAt = new Date();
    user.deletedBy = 'admin';
    user.deletedReason = reason;
    user.status = 'inactive';
    user.deactivatedBy = 'admin';
    user.statusReason = reason;
    await user.save();

    if (doctor) {
      doctor.isDoctor = false;
      doctor.isDeleted = true;
      doctor.deletedAt = new Date();
      doctor.deletedBy = 'admin';
      doctor.deletedReason = reason;
      await doctor.save();
    }

    await recordAudit({
      actor: req.user._id,
      actorRole: req.user.role,
      source: 'admin',
      action: 'deleted',
      targetUser: user._id,
      targetDoctor: doctor?._id,
      targetName: `${user.firstname} ${user.lastname}`.trim(),
      targetEmail: user.email,
      targetRole: user.role,
      reason,
    });

    await Notification.create({
      user: user._id,
      message: `Your account has been deleted by an administrator.${reason ? ` Reason: ${reason}` : ''}`,
      type: 'error',
      link: '/',
    });

    res.json({ message: 'User deleted successfully', id: user._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.restoreUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!user.isDeleted) return res.status(400).json({ message: 'This account is not deleted' });
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Admin accounts cannot be restored' });
    }

    user.isDeleted = false;
    user.deletedAt = undefined;
    user.deletedBy = undefined;
    user.deletedReason = '';
    user.status = 'active';
    user.deactivatedBy = undefined;
    user.statusReason = '';
    await user.save();

    const doctor = await Doctor.findOne({ user: user._id });
    let restoredDoctor = null;
    if (doctor && doctor.isDeleted) {
      doctor.isDeleted = false;
      doctor.deletedAt = undefined;
      doctor.deletedBy = undefined;
      doctor.deletedReason = '';
      doctor.isDoctor = doctor.applicationStatus === 'approved';
      await doctor.save();
      restoredDoctor = doctor;
      if (doctor.applicationStatus === 'approved' && user.role !== 'doctor') {
        user.role = 'doctor';
        await user.save();
      }
    }

    const note = (req.body.reason || '').trim();
    await recordAudit({
      actor: req.user._id,
      actorRole: req.user.role,
      source: 'admin',
      action: 'restored',
      targetUser: user._id,
      targetDoctor: restoredDoctor?._id,
      targetName: `${user.firstname} ${user.lastname}`.trim(),
      targetEmail: user.email,
      targetRole: user.role,
      reason: note,
    });

    await Notification.create({
      user: user._id,
      message: 'Your account has been restored by an administrator. You can log in again.',
      type: 'success',
      link: '/',
    });

    res.json({ message: 'Account restored successfully', user, doctor: restoredDoctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
