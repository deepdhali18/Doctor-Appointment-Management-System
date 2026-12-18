const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorRole: { type: String, enum: ['user', 'doctor', 'admin'], default: 'admin' },
    source: { type: String, enum: ['admin', 'self'], required: true },
    action: {
      type: String,
      enum: ['deactivated', 'activated', 'deleted', 'restored', 'reactivated', 'application_approved', 'application_rejected'],
      required: true,
    },
    targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    targetDoctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
    targetName: { type: String, trim: true, default: '' },
    targetEmail: { type: String, trim: true, default: '' },
    targetRole: { type: String, enum: ['user', 'doctor', 'admin'], default: 'user' },
    reason: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AuditLog', auditLogSchema);
