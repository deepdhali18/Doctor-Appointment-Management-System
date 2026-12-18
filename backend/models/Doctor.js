const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    specialization: { type: String, required: true, trim: true },
    registrationNo: { type: String, required: true, trim: true },
    fees: { type: Number, required: true },
    experience: { type: Number, default: 0 },
    qualifications: { type: String, trim: true },
    availableDays: { type: [String], default: [] },
    isDoctor: { type: Boolean, default: false },
    applicationStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    adminMessage: { type: String, trim: true, default: '' },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    deletedBy: { type: String, enum: ['self', 'admin'] },
    deletedReason: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Doctor', doctorSchema);