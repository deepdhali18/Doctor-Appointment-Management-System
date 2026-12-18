const support = {
  email: process.env.SUPPORT_EMAIL || 'support@mediconnect.com',
  phone: process.env.SUPPORT_PHONE || '',
  hours: process.env.SUPPORT_HOURS || 'Monday to Friday, 9:00 AM - 6:00 PM',
};

module.exports = support;
