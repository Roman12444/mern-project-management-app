const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    // Always stored sorted (ascending by string) to enforce uniqueness via compound index
    participants: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ],
    lastMessage:   { type: String, default: '' },
    lastMessageAt: { type: Date,   default: Date.now },
  },
  { timestamps: true }
);

// Compound unique index on the two sorted participant slots.
// Participants are always sorted before create/query so [A,B] and [B,A]
// both become the same document — duplicates are impossible.
conversationSchema.index(
  { 'participants.0': 1, 'participants.1': 1 },
  { unique: true }
);

module.exports = mongoose.model('Conversation', conversationSchema);
