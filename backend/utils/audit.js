const AuditLog = require('../models/AuditLog');

const recordAudit = async ({
  actor,
  actorRole,
  source,
  action,
  targetUser,
  targetDoctor,
  targetName,
  targetEmail,
  targetRole,
  reason,
}) => {
  await AuditLog.create({
    actor,
    actorRole: actorRole || 'admin',
    source,
    action,
    targetUser,
    targetDoctor,
    targetName: targetName || '',
    targetEmail: targetEmail || '',
    targetRole: targetRole || 'user',
    reason: reason || '',
  });
};

module.exports = { recordAudit };
