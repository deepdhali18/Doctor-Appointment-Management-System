const mongoose = require('mongoose');

const supportRequestSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    accountEmail: { type: String, required: true, lowercase: true, trim: true },
    contact: { type: String, trim: true, default: '' },
    message: { type: String, required: true, trim: true },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    adminNote: { type: String, trim: true, default: '' },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    handledAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SupportRequest', supportRequestSchema);
