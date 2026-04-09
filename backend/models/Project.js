const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    }],
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
    },
    desc: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'on-hold'],
      default: 'active',
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    due: {
      type: String,
      default: '—',
    },
    // Tracks whether the 24-hour due-date reminder email has been sent.
    // Reset to false if the due date is changed.
    dueReminderSent: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Project', projectSchema);
