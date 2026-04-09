const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message      = require('../models/Message');
const User         = require('../models/User');
const { sendMail, isConfigured: mailConfigured } = require('../services/mailer');
const emailTemplates = require('../services/emailTemplates');

// ─── helpers ────────────────────────────────────────────────────────────────

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// Sort two user ID strings so storage order is always deterministic.
// This makes the compound unique index on (participants.0, participants.1) work.
function sortedPair(a, b) {
  return [a, b].sort();
}

// Shape a conversation document for the client.
// Exposes only public user fields; never exposes passwordHash.
function shapeConversation(conv, myId, unreadCount = 0) {
  const other = conv.participants.find(p => p._id.toString() !== myId.toString());
  return {
    _id:           conv._id,
    participant:   { _id: other._id, name: other.name, email: other.email },
    lastMessage:   conv.lastMessage,
    lastMessageAt: conv.lastMessageAt,
    unreadCount,
  };
}

// ─── controllers ────────────────────────────────────────────────────────────

// GET /api/messages/conversations
exports.getConversations = async (req, res) => {
  try {
    const conversations = await Conversation
      .find({ participants: req.user.id })
      .populate('participants', 'name email')
      .sort({ lastMessageAt: -1 });

    const shaped = await Promise.all(
      conversations.map(async conv => {
        const unread = await Message.countDocuments({
          conversation: conv._id,
          sender:       { $ne: req.user.id },
          readBy:       { $ne: req.user.id },
        });
        return shapeConversation(conv, req.user.id, unread);
      })
    );

    res.json(shaped);
  } catch (err) {
    console.error('getConversations:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/messages/conversations/:id
// Also marks incoming messages as read (consistent auto-read on open).
// Pagination-ready: accepts ?page=1&limit=50 — add UI controls later with no model changes.
exports.getMessages = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id))
      return res.status(400).json({ message: 'Invalid conversation ID' });

    const conv = await Conversation.findOne({ _id: id, participants: req.user.id });
    if (!conv)
      return res.status(403).json({ message: 'Conversation not found or access denied' });

    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 50);
    const skip  = (page - 1) * limit;

    const messages = await Message
      .find({ conversation: conv._id })
      .populate('sender', 'name email')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit);

    // Auto-mark incoming messages as read when the conversation is opened
    await Message.updateMany(
      { conversation: conv._id, sender: { $ne: req.user.id }, readBy: { $ne: req.user.id } },
      { $addToSet: { readBy: req.user.id } }
    );

    res.json({ messages, page, limit });
  } catch (err) {
    console.error('getMessages:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/messages/conversations  — find or create a direct conversation
exports.createOrGetConversation = async (req, res) => {
  try {
    const { recipientEmail } = req.body;

    if (!recipientEmail || !recipientEmail.trim())
      return res.status(400).json({ message: 'Recipient email is required' });

    const recipient = await User
      .findOne({ email: recipientEmail.trim().toLowerCase() })
      .select('name email');

    if (!recipient)
      return res.status(404).json({ message: 'User not found' });

    if (recipient._id.toString() === req.user.id)
      return res.status(400).json({ message: 'Cannot start a conversation with yourself' });

    // Always store/query with participants sorted — enforces the unique index
    const pair = sortedPair(req.user.id, recipient._id.toString());

    let conv = await Conversation.findOne({ participants: pair });

    if (!conv) {
      conv = await Conversation.create({ participants: pair });
    }

    await conv.populate('participants', 'name email');
    res.json(shapeConversation(conv, req.user.id, 0));
  } catch (err) {
    console.error('createOrGetConversation:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/messages/conversations/:id/messages
exports.sendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id))
      return res.status(400).json({ message: 'Invalid conversation ID' });

    const conv = await Conversation.findOne({ _id: id, participants: req.user.id });
    if (!conv)
      return res.status(403).json({ message: 'Conversation not found or access denied' });

    const text = req.body.text?.trim();
    if (!text)
      return res.status(400).json({ message: 'Message cannot be empty' });

    // Sender has implicitly read their own message
    const message = await Message.create({
      conversation: conv._id,
      sender:       req.user.id,
      text,
      readBy:       [req.user.id],
    });

    await message.populate('sender', 'name email');

    // Atomically update conversation preview
    const preview = text.slice(0, 100);
    await Conversation.findByIdAndUpdate(conv._id, {
      lastMessage:   preview,
      lastMessageAt: message.createdAt,
    });

    // Emit to every participant's room (including sender for multi-tab support)
    const io = req.app.get('io');
    const payload = {
      conversationId: conv._id,
      message: {
        _id:       message._id,
        text:      message.text,
        sender:    message.sender,
        readBy:    message.readBy,
        createdAt: message.createdAt,
      },
      lastMessage:   preview,
      lastMessageAt: message.createdAt,
    };
    conv.participants.forEach(pid => io.to(pid.toString()).emit('new_message', payload));

    // Send email notification to the other participant (non-blocking)
    if (mailConfigured) {
      const recipientId = conv.participants.find(pid => pid.toString() !== req.user.id);
      if (recipientId) {
        User.findById(recipientId).select('name email notificationPrefs').lean()
          .then(recipient => {
            if (recipient && recipient.notificationPrefs?.messageEmails) {
              const safePreview = text.slice(0, 200);
              const { subject, html } = emailTemplates.newMessage(recipient.name, req.user.name, safePreview);
              sendMail({ to: recipient.email, subject, html });
            }
          })
          .catch(err => console.error('[MAIL] Message notification error:', err.message));
      }
    }

    res.status(201).json(message);
  } catch (err) {
    console.error('sendMessage:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// PATCH /api/messages/conversations/:id/read  — explicit mark-as-read
exports.markRead = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id))
      return res.status(400).json({ message: 'Invalid conversation ID' });

    const conv = await Conversation.findOne({ _id: id, participants: req.user.id });
    if (!conv)
      return res.status(403).json({ message: 'Conversation not found or access denied' });

    await Message.updateMany(
      { conversation: conv._id, sender: { $ne: req.user.id }, readBy: { $ne: req.user.id } },
      { $addToSet: { readBy: req.user.id } }
    );

    res.json({ message: 'Marked as read' });
  } catch (err) {
    console.error('markRead:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
};
