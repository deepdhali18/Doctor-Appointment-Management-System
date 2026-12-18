const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Notification = require('../models/Notification');
const { recordAudit } = require('../utils/audit');

exports.register = async (req, res) => {
  try {
    const { firstname, lastname, email, password, age, gender, mobile, address } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    const user = await User.create({
      firstname, lastname, email, password,
      role: 'user', age, gender, mobile, address,
    });

    req.session.userId = user._id;

    const userData = await User.findById(user._id).select('-password');
    res.status(201).json(userData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (user.isDeleted) {
      return res.status(403).json({
        code: 'ACCOUNT_DELETED',
        message: user.deletedBy === 'admin'
          ? 'This account has been deleted by an administrator.'
          : 'This account has been deleted.',
        reason: user.deletedReason || '',
        deletedBy: user.deletedBy || 'self',
      });
    }
    if (user.status === 'inactive') {
      if (user.deactivatedBy === 'self') {
        return res.status(403).json({
          code: 'SELF_DEACTIVATED',
          message: 'Your account is deactivated. You can reactivate it and log in again.',
          reason: user.statusReason || '',
        });
      }
      return res.status(403).json({
        code: 'ADMIN_DEACTIVATED',
        message: 'Your account has been deactivated by an administrator. Please contact support for assistance.',
        reason: user.statusReason || '',
      });
    }

    req.session.userId = user._id;

    user.lastLogin = new Date();
    await user.save();

    const userData = await User.findById(user._id).select('-password');
    res.json(userData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.reactivate = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (user.isDeleted) {
      return res.status(403).json({
        code: 'ACCOUNT_DELETED',
        message: user.deletedBy === 'admin'
          ? 'This account has been deleted by an administrator and cannot be reactivated.'
          : 'This account has been deleted and cannot be reactivated.',
        reason: user.deletedReason || '',
        deletedBy: user.deletedBy || 'self',
      });
    }
    if (user.status === 'active') {
      return res.status(400).json({ message: 'This account is already active. Please log in normally.' });
    }
    if (user.deactivatedBy !== 'self') {
      return res.status(403).json({
        code: 'ADMIN_DEACTIVATED',
        message: 'Your account was deactivated by an administrator and cannot be reactivated here. Please contact support.',
        reason: user.statusReason || '',
      });
    }

    user.status = 'active';
    user.deactivatedBy = undefined;
    user.statusReason = '';
    user.lastLogin = new Date();
    await user.save();

    if (user.role === 'doctor') {
      const doctor = await Doctor.findOne({ user: user._id, isDeleted: { $ne: true } });
      if (doctor && doctor.applicationStatus === 'approved') {
        doctor.isDoctor = true;
        await doctor.save();
      }
    }

    await Notification.create({
      user: user._id,
      message: 'Your account has been reactivated. Welcome back!',
      type: 'success',
      link: '/',
    });

    await recordAudit({
      actor: user._id,
      actorRole: user.role,
      source: 'self',
      action: 'reactivated',
      targetUser: user._id,
      targetName: `${user.firstname} ${user.lastname}`.trim(),
      targetEmail: user.email,
      targetRole: user.role,
      reason: 'Self-reactivated on login',
    });

    req.session.userId = user._id;

    const userData = await User.findById(user._id).select('-password');
    res.json(userData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ message: 'Logout failed' });
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out successfully' });
  });
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' });

    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email, newPassword } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'No account with that email' });

    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password reset successfully. Please login with your new password.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
