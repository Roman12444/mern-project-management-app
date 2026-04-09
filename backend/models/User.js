const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    avatar: {
      type: String,
      default: '',
    },
    // Notification preferences — persisted, controlled from Settings page
    notificationPrefs: {
      messageEmails:    { type: Boolean, default: true },
      dueReminderEmails: { type: Boolean, default: true },
      weeklySummaryEmails: { type: Boolean, default: true },
    },
    // Tracks the ISO week string of the last weekly summary sent (e.g. "2026-W15")
    // Prevents duplicate weekly sends.
    lastWeeklySummary: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
