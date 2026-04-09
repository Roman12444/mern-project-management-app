const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    participants: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ],
    lastMessage:   { type: String, default: '' },
    lastMessageAt: { type: Date,   default: Date.now },
    // Group chat support
    isGroup:       { type: Boolean, default: false },
    name:          { type: String, default: '' },
    linkedProject: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
  },
  { timestamps: true }
);

// Index for fast lookup of conversations a user participates in.
conversationSchema.index({ participants: 1 });

// Static: drop legacy 2-person unique index (safe no-op if already gone)
conversationSchema.statics.dropLegacyIndex = async function () {
  try {
    await this.collection.dropIndex('participants.0_1_participants.1_1');
    console.log('[DB] Dropped legacy conversation compound index');
  } catch {
    // Index already gone — expected after first run
  }
};

module.exports = mongoose.model('Conversation', conversationSchema);
