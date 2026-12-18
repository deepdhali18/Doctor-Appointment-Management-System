const SupportRequest = require('../models/SupportRequest');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Notification = require('../models/Notification');
const support = require('../config/support');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT = 5;
const RATE_WINDOW = 15 * 60 * 1000;
const DUPLICATE_WINDOW = 10 * 60 * 1000;
const submissions = new Map();

const genericMessage = 'Your message has been sent to the admin team. They will reply using the contact details you provided.';

const isRateLimited = (key) => {
  const now = Date.now();
  const entry = submissions.get(key);
  if (!entry || now - entry.start > RATE_WINDOW) {
    submissions.set(key, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  if (submissions.size > 500) {
    submissions.forEach((value, mapKey) => {
      if (now - value.start > RATE_WINDOW) submissions.delete(mapKey);
    });
  }
  return entry.count > RATE_LIMIT;
};

exports.getContact = (req, res) => {
  res.json({
    email: support.email,
    phone: support.phone,
    hours: support.hours,
  });
};

exports.createRequest = async (req, res) => {
  try {
    if (String(req.body.website || '').trim()) {
      return res.status(201).json({ message: genericMessage });
    }

    const name = String(req.body.name || '').trim();
    const accountEmail = String(req.body.accountEmail || '').trim().toLowerCase();
    const contact = String(req.body.contact || '').trim();
    const message = String(req.body.message || '').trim();

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ message: 'Please enter your name (2 to 80 characters).' });
    }
    if (!EMAIL_PATTERN.test(accountEmail) || accountEmail.length > 120) {
      return res.status(400).json({ message: 'Please enter the email address used for your account.' });
    }
    if (contact.length > 120) {
      return res.status(400).json({ message: 'Contact details must be 120 characters or fewer.' });
    }
    if (message.length < 10 || message.length > 1000) {
      return res.status(400).json({ message: 'Please describe your issue in 10 to 1000 characters.' });
    }

    if (isRateLimited(req.ip || req.socket.remoteAddress || 'unknown')) {
      return res.status(429).json({ message: 'Too many messages sent. Please wait a few minutes and try again.' });
    }

    const duplicate = await SupportRequest.findOne({
      accountEmail,
      message,
      createdAt: { $gte: new Date(Date.now() - DUPLICATE_WINDOW) },
    });
    if (duplicate) {
      return res.status(201).json({ message: genericMessage });
    }

    await SupportRequest.create({ name, accountEmail, contact, message });

    const admins = await User.find({ role: 'admin' });
    const summary = message.length > 140 ? `${message.slice(0, 140)}...` : message;
    for (const admin of admins) {
      await Notification.create({
        user: admin._id,
        message: `Support request from ${name} (${accountEmail}): ${summary}`,
        type: 'warning',
        link: '/admin?tab=support',
      });
    }

    res.status(201).json({ message: genericMessage });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getRequests = async (req, res) => {
  try {
    const requests = await SupportRequest.find().sort({ status: 1, createdAt: -1 }).lean();
    const emails = [...new Set(requests.map((item) => item.accountEmail))];
    const users = await User.find({ email: { $in: emails } })
      .select('firstname lastname email role status statusReason deactivatedBy isDeleted deletedReason deletedBy')
      .lean();
    const userByEmail = new Map(users.map((user) => [user.email, user]));
    const doctors = await Doctor.find({ user: { $in: users.map((user) => user._id) } })
      .populate('user', 'firstname lastname email mobile status role statusReason deactivatedBy isDeleted deletedReason deletedBy')
      .lean();
    const doctorByUserId = new Map(doctors.map((doctor) => [String(doctor.user?._id), doctor]));

    const data = requests.map((request) => {
      const user = userByEmail.get(request.accountEmail) || null;
      const doctor = user ? doctorByUserId.get(String(user._id)) || null : null;
      const hasDoctorAccount = Boolean(doctor)
        && (user?.role === 'doctor' || Boolean(doctor.isDoctor) || Boolean(doctor.isDeleted));
      return {
        ...request,
        account: user ? {
          kind: hasDoctorAccount ? 'doctor' : 'user',
          user,
          doctor: hasDoctorAccount ? doctor : null,
        } : null,
      };
    });

    res.json({ requests: data });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateRequest = async (req, res) => {
  try {
    const { status, adminNote } = req.body;
    if (!['open', 'resolved'].includes(status)) {
      return res.status(400).json({ message: 'Invalid request status.' });
    }

    const request = await SupportRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ message: 'Support request not found' });

    request.status = status;
    if (adminNote !== undefined) {
      request.adminNote = String(adminNote).trim().slice(0, 500);
    }
    if (status === 'resolved') {
      request.handledBy = req.user._id;
      request.handledAt = new Date();
    } else {
      request.handledBy = undefined;
      request.handledAt = undefined;
    }
    await request.save();

    res.json({
      message: status === 'resolved' ? 'Support request marked as resolved' : 'Support request reopened',
      request,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
