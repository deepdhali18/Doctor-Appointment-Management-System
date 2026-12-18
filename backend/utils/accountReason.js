const reasons = require('../config/reasons');

const MAX_REASON_LENGTH = 300;

const getRoleKey = (role) => (role === 'doctor' ? 'doctor' : 'user');

const getAccountOptions = (action, role) => {
  const group = reasons.account?.[action];
  if (!group) return [];
  return group[getRoleKey(role)] || [];
};

const resolveAccountReason = (payload = {}, action, role, { required = false } = {}) => {
  const options = getAccountOptions(action, role);
  const choice = String(payload.reasonChoice || '').trim();
  const custom = String(payload.customReason || '').trim();
  const legacy = String(payload.reason || '').trim();

  if (choice === 'Other') {
    if (!custom) {
      return { error: required ? 'Please provide a reason.' : '', reason: '' };
    }
    if (custom.length > MAX_REASON_LENGTH) {
      return { error: `Reason must be ${MAX_REASON_LENGTH} characters or fewer.` };
    }
    return { reason: custom };
  }

  if (choice) {
    if (!options.includes(choice)) {
      return { error: 'Please choose a valid reason from the list.' };
    }
    return { reason: choice };
  }

  if (legacy) {
    if (!options.includes(legacy)) {
      return { error: 'Please choose a valid reason from the list.' };
    }
    return { reason: legacy };
  }

  if (required) {
    return { error: 'A reason is required for this action.' };
  }

  return { reason: '' };
};

module.exports = { getAccountOptions, resolveAccountReason };
