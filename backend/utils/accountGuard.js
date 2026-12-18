const Appointment = require('../models/Appointment');

const ACTIVE_STATUSES = ['pending', 'approved'];

const countUpcomingAppointments = async (userId, role) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const query = role === 'doctor' ? { doctorUser: userId } : { user: userId };
  query.status = { $in: ACTIVE_STATUSES };
  query.date = { $gte: startOfToday };

  return Appointment.countDocuments(query);
};

const upcomingAppointmentsMessage = (count, role, action) => {
  if (!count) return '';
  const appointmentWord = count === 1 ? 'appointment' : 'appointments';
  const pronoun = count === 1 ? 'it' : 'them';
  const audience = role === 'doctor' ? ' with patients' : '';
  return `You have ${count} upcoming ${appointmentWord}${audience}. Please cancel or reschedule ${pronoun} before you ${action} your account.`;
};

const adminUpcomingAppointmentsMessage = (count, role, action) => {
  if (!count) return '';
  const appointmentWord = count === 1 ? 'appointment' : 'appointments';
  const pronoun = count === 1 ? 'it' : 'them';
  const audience = role === 'doctor' ? ' with patients' : '';
  return `This account has ${count} upcoming ${appointmentWord}${audience}. Cancel or reschedule ${pronoun} before you ${action} the account.`;
};

module.exports = { countUpcomingAppointments, upcomingAppointmentsMessage, adminUpcomingAppointmentsMessage };
