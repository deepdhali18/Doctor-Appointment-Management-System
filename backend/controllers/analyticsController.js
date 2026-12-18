const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const AuditLog = require('../models/AuditLog');
const SupportRequest = require('../models/SupportRequest');

const notDeleted = { isDeleted: { $ne: true } };

const toCountMap = (rows) => rows.reduce((map, row) => {
  map[row._id] = row.count;
  return map;
}, {});

const lastMonths = (count) => {
  const now = new Date();
  const months = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    months.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
};

exports.getDashboardStats = async (req, res) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalUsers,
      totalPatients,
      totalDoctors,
      totalAdmins,
      totalAppointments,
      upcomingAppointments,
      newPatientsThisMonth,
      newDoctorsThisMonth,
      newAppointmentsThisMonth,
      newApplicationsThisMonth,
      doctorRegistrations,
      appointmentTrends,
      patientRegistrations,
      roleDistribution,
      statusDistribution,
      applicationStatusDistribution,
      specializationDistribution,
      topDoctors,
      slotDistribution,
      patientHealthDistribution,
      doctorHealthDistribution,
      accountActionTotals,
      accountActionThisMonth,
      accountActionSources,
      supportRequestStats,
    ] = await Promise.all([
      User.countDocuments(notDeleted),
      User.countDocuments({ ...notDeleted, role: 'user' }),
      Doctor.countDocuments({ isDoctor: true, isDeleted: { $ne: true } }),
      User.countDocuments({ ...notDeleted, role: 'admin' }),
      Appointment.countDocuments(),
      Appointment.countDocuments({ date: { $gte: startOfToday }, status: { $in: ['pending', 'approved'] } }),
      User.countDocuments({ ...notDeleted, role: 'user', createdAt: { $gte: startOfMonth } }),
      User.countDocuments({ ...notDeleted, role: 'doctor', createdAt: { $gte: startOfMonth } }),
      Appointment.countDocuments({ createdAt: { $gte: startOfMonth } }),
      Doctor.countDocuments({ ...notDeleted, createdAt: { $gte: startOfMonth } }),
      User.aggregate([
        { $match: { role: 'doctor', isDeleted: { $ne: true } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Appointment.aggregate([
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      User.aggregate([
        { $match: { role: 'user', isDeleted: { $ne: true } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      User.aggregate([
        { $match: notDeleted },
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]),
      Appointment.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Doctor.aggregate([
        { $match: notDeleted },
        { $group: { _id: '$applicationStatus', count: { $sum: 1 } } },
      ]),
      Doctor.aggregate([
        { $match: { isDoctor: true, isDeleted: { $ne: true } } },
        { $group: { _id: '$specialization', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ]),
      Appointment.aggregate([
        { $group: { _id: '$doctorUser', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'doctorUser' } },
        { $unwind: { path: '$doctorUser', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            doctorId: '$_id',
            count: 1,
            name: {
              $trim: {
                input: {
                  $concat: [
                    { $ifNull: ['$doctorUser.firstname', ''] },
                    ' ',
                    { $ifNull: ['$doctorUser.lastname', ''] },
                  ],
                },
              },
            },
          },
        },
      ]),
      Appointment.aggregate([
        { $match: { timeSlot: { $nin: [null, ''] } } },
        { $group: { _id: '$timeSlot', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 6 },
      ]),
      User.aggregate([
        { $match: { role: 'user' } },
        {
          $group: {
            _id: {
              $cond: [
                '$isDeleted',
                'deleted',
                { $cond: [{ $eq: ['$status', 'inactive'] }, 'inactive', 'active'] },
              ],
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Doctor.aggregate([
        { $match: { applicationStatus: 'approved' } },
        { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'account' } },
        { $unwind: { path: '$account', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: {
              $cond: [
                { $or: ['$isDeleted', { $eq: ['$account.isDeleted', true] }] },
                'deleted',
                {
                  $cond: [
                    { $and: [{ $eq: ['$isDoctor', true] }, { $eq: ['$account.status', 'active'] }] },
                    'active',
                    'inactive',
                  ],
                },
              ],
            },
            count: { $sum: 1 },
          },
        },
      ]),
      AuditLog.aggregate([
        { $group: { _id: '$action', count: { $sum: 1 } } },
      ]),
      AuditLog.aggregate([
        { $match: { createdAt: { $gte: startOfMonth } } },
        { $group: { _id: '$action', count: { $sum: 1 } } },
      ]),
      AuditLog.aggregate([
        { $match: { createdAt: { $gte: startOfMonth } } },
        { $group: { _id: { action: '$action', source: '$source' }, count: { $sum: 1 } } },
      ]),
      SupportRequest.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
            resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
            thisMonth: { $sum: { $cond: [{ $gte: ['$createdAt', startOfMonth] }, 1, 0] } },
            requesters: { $addToSet: '$accountEmail' },
          },
        },
        {
          $project: {
            _id: 0,
            total: 1,
            open: 1,
            resolved: 1,
            thisMonth: 1,
            uniqueRequesters: { $size: '$requesters' },
          },
        },
      ]),
    ]);

    const appointmentCounts = {
      pending: 0,
      approved: 0,
      rejected: 0,
      completed: 0,
      cancelled: 0,
      ...toCountMap(statusDistribution),
    };

    const applicationCounts = {
      pending: 0,
      approved: 0,
      rejected: 0,
      ...toCountMap(applicationStatusDistribution),
    };

    const totalApplications = applicationCounts.pending + applicationCounts.approved + applicationCounts.rejected;

    const completedAppointments = appointmentCounts.completed;
    const cancelledAppointments = appointmentCounts.cancelled;
    const rejectedAppointments = appointmentCounts.rejected;

    const completionRate = totalAppointments
      ? Math.round((completedAppointments / totalAppointments) * 100)
      : 0;
    const cancellationRate = totalAppointments
      ? Math.round(((cancelledAppointments + rejectedAppointments) / totalAppointments) * 100)
      : 0;
    const applicationApprovalRate = totalApplications
      ? Math.round((applicationCounts.approved / totalApplications) * 100)
      : 0;

    const appointmentMap = toCountMap(appointmentTrends);
    const doctorMap = toCountMap(doctorRegistrations);
    const patientMap = toCountMap(patientRegistrations);
    const activityTrend = lastMonths(6).map((month) => ({
      month,
      appointments: appointmentMap[month] || 0,
      doctors: doctorMap[month] || 0,
      patients: patientMap[month] || 0,
    }));

    const buildHealth = (rows) => {
      const health = { active: 0, inactive: 0, deleted: 0 };
      rows.forEach((row) => {
        if (Object.prototype.hasOwnProperty.call(health, row._id)) health[row._id] = row.count;
      });
      health.total = health.active + health.inactive + health.deleted;
      return health;
    };

    const actionKeys = ['deactivated', 'activated', 'deleted', 'restored', 'reactivated'];
    const emptyActions = () => actionKeys.reduce((map, key) => {
      map[key] = 0;
      return map;
    }, {});
    const actionTotals = emptyActions();
    const actionThisMonth = emptyActions();
    const actionSources = actionKeys.reduce((map, key) => {
      map[key] = { admin: 0, self: 0 };
      return map;
    }, {});

    accountActionTotals.forEach((row) => {
      if (Object.prototype.hasOwnProperty.call(actionTotals, row._id)) actionTotals[row._id] = row.count;
    });
    accountActionThisMonth.forEach((row) => {
      if (Object.prototype.hasOwnProperty.call(actionThisMonth, row._id)) actionThisMonth[row._id] = row.count;
    });
    accountActionSources.forEach((row) => {
      const action = row._id?.action;
      const source = row._id?.source;
      if (actionSources[action] && (source === 'admin' || source === 'self')) {
        actionSources[action][source] = row.count;
      }
    });

    const supportHealth = supportRequestStats[0] || {
      total: 0,
      open: 0,
      resolved: 0,
      thisMonth: 0,
      uniqueRequesters: 0,
    };
    const patientHealth = buildHealth(patientHealthDistribution);
    const doctorHealth = buildHealth(doctorHealthDistribution);

    res.json({
      totalUsers,
      totalPatients,
      totalDoctors,
      totalAdmins,
      totalAppointments,
      pendingAppointments: appointmentCounts.pending,
      approvedAppointments: appointmentCounts.approved,
      rejectedAppointments,
      completedAppointments,
      cancelledAppointments,
      upcomingAppointments,
      totalApplications,
      pendingApplications: applicationCounts.pending,
      approvedApplications: applicationCounts.approved,
      rejectedApplications: applicationCounts.rejected,
      newPatientsThisMonth,
      newDoctorsThisMonth,
      newAppointmentsThisMonth,
      newApplicationsThisMonth,
      completionRate,
      cancellationRate,
      applicationApprovalRate,
      doctorRegistrations,
      appointmentTrends,
      activityTrend,
      roleDistribution,
      statusDistribution,
      applicationStatusDistribution,
      specializationDistribution,
      topDoctors,
      slotDistribution,
      accountHealth: {
        patients: patientHealth,
        doctors: doctorHealth,
      },
      accountActions: {
        month: actionThisMonth,
        totals: actionTotals,
        sources: actionSources,
      },
      supportRequests: supportHealth,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
