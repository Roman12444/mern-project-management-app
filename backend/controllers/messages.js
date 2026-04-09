const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message      = require('../models/Message');
const User         = require('../models/User');
const Project      = require('../models/Project');
const { sendMail, isConfigured: mailConfigured } = require('../services/mailer');
const emailTemplates = require('../services/emailTemplates');
const { canAccessProject } = require('../helpers/access');

// ─── helpers ────────────────────────────────────────────────────────────────

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// Sort two user ID strings for deterministic direct-chat lookup.
function sortedPair(a, b) {
  return [a, b].sort();
}

// Shape a DIRECT conversation for the client.
function shapeDirect(conv, myId, unreadCount = 0) {
  const other = conv.participants.find(p => p._id.toString() !== myId.toString());
  return {
    _id:           conv._id,
    isGroup:       false,
    participant:   other ? { _id: other._id, name: other.name, email: other.email, avatar: other.avatar } : null,
    lastMessage:   conv.lastMessage,
    lastMessageAt: conv.lastMessageAt,
    unreadCount,
  };
}

// Shape a GROUP conversation for the client.
function shapeGroup(conv, myId, unreadCount = 0) {
  return {
    _id:           conv._id,
    isGroup:       true,
    name:          conv.name,
    linkedProject: conv.linkedProject || null,
    participants:  conv.participants.map(p => ({
      _id: p._id, name: p.name, email: p.email, avatar: p.avatar,
    })),
    lastMessage:   conv.lastMessage,
    lastMessageAt: conv.lastMessageAt,
    unreadCount,
  };
}

// ─── controllers ────────────────────────────────────────────────────────────

// GET /api/messages/conversations
// Returns both direct and group conversations.
exports.getConversations = async (req, res) => {
  try {
    const conversations = await Conversation
      .find({ participants: req.user.id })
      .populate('participants', 'name email avatar')
      .populate('linkedProject', 'name')
      .sort({ lastMessageAt: -1 });

    const shaped = await Promise.all(
      conversations.map(async conv => {
        const unread = await Message.countDocuments({
          conversation: conv._id,
          sender:       { $ne: req.user.id },
          readBy:       { $ne: req.user.id },
        });
        return conv.isGroup
          ? shapeGroup(conv, req.user.id, unread)
          : shapeDirect(conv, req.user.id, unread);
      })
    );

    res.json(shaped);
  } catch (err) {
    console.error('getConversations:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/messages/conversations/:id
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
      .populate('sender', 'name email avatar')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit);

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

// POST /api/messages/conversations — find or create a DIRECT conversation
exports.createOrGetConversation = async (req, res) => {
  try {
    const { recipientEmail } = req.body;

    if (!recipientEmail || !recipientEmail.trim())
      return res.status(400).json({ message: 'Recipient email is required' });

    const recipient = await User
      .findOne({ email: recipientEmail.trim().toLowerCase() })
      .select('name email avatar');

    if (!recipient)
      return res.status(404).json({ message: 'User not found' });

    if (recipient._id.toString() === req.user.id)
      return res.status(400).json({ message: 'Cannot start a conversation with yourself' });

    const pair = sortedPair(req.user.id, recipient._id.toString());

    // Uniqueness for direct chats: find existing non-group conversation with these exact participants
    let conv = await Conversation.findOne({
      participants: pair,
      isGroup: { $ne: true },
    });

    if (!conv) {
      conv = await Conversation.create({ participants: pair, isGroup: false });
    }

    await conv.populate('participants', 'name email avatar');
    res.json(shapeDirect(conv, req.user.id, 0));
  } catch (err) {
    console.error('createOrGetConversation:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/messages/conversations/group — create a GROUP conversation
exports.createGroupConversation = async (req, res) => {
  try {
    const { name, participantIds, linkedProjectId } = req.body;

    if (!name || !name.trim())
      return res.status(400).json({ message: 'Group name is required' });

    if (!Array.isArray(participantIds) || participantIds.length < 1)
      return res.status(400).json({ message: 'At least one other participant is required' });

    // Validate all participant IDs
    for (const pid of participantIds) {
      if (!isValidId(pid))
        return res.status(400).json({ message: `Invalid participant ID: ${pid}` });
    }

    // Build unique participant set including the creator
    const allIds = [...new Set([req.user.id, ...participantIds])];

    // Verify all participants exist
    const users = await User.find({ _id: { $in: allIds } }).select('_id').lean();
    if (users.length !== allIds.length)
      return res.status(400).json({ message: 'One or more participants not found' });

    // If linked to a project, validate all participants are project owner or members
    let linkedProject = null;
    if (linkedProjectId) {
      if (!isValidId(linkedProjectId))
        return res.status(400).json({ message: 'Invalid project ID' });

      const project = await Project.findById(linkedProjectId).lean();
      if (!project)
        return res.status(404).json({ message: 'Project not found' });

      // Every group participant must be the project owner or a member
      for (const uid of allIds) {
        if (!canAccessProject(project, uid))
          return res.status(403).json({
            message: 'All group participants must be members of the linked project',
          });
      }

      // Only one group chat per project
      const existing = await Conversation.findOne({ linkedProject: linkedProjectId });
      if (existing)
        return res.status(400).json({ message: 'A group chat already exists for this project' });

      linkedProject = linkedProjectId;
    }

    const conv = await Conversation.create({
      participants: allIds,
      isGroup: true,
      name: name.trim(),
      linkedProject,
    });

    await conv.populate('participants', 'name email avatar');
    await conv.populate('linkedProject', 'name');

    res.status(201).json(shapeGroup(conv, req.user.id, 0));
  } catch (err) {
    console.error('createGroupConversation:', err.message);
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

    const message = await Message.create({
      conversation: conv._id,
      sender:       req.user.id,
      text,
      readBy:       [req.user.id],
    });

    await message.populate('sender', 'name email avatar');

    const preview = text.slice(0, 100);
    await Conversation.findByIdAndUpdate(conv._id, {
      lastMessage:   preview,
      lastMessageAt: message.createdAt,
    });

    // Emit to every participant's room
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

    // Email notifications — all recipients (not just one)
    if (mailConfigured) {
      const recipientIds = conv.participants.filter(pid => pid.toString() !== req.user.id);
      const emailContext = conv.isGroup
        ? { isGroup: true, groupName: conv.name || 'Group Chat', projectName: null }
        : {};

      // Resolve linked project name for group chats (non-blocking)
      const contextReady = conv.isGroup && conv.linkedProject
        ? Project.findById(conv.linkedProject).select('name').lean()
            .then(p => { if (p) emailContext.projectName = p.name; })
            .catch(() => {})
        : Promise.resolve();

      contextReady.then(() => {
        for (const recipientId of recipientIds) {
          User.findById(recipientId).select('name email notificationPrefs').lean()
            .then(recipient => {
              if (recipient && (recipient.notificationPrefs?.messageEmails !== false)) {
                const safePreview = text.slice(0, 200);
                const { subject, html } = emailTemplates.newMessage(recipient.name, req.user.name, safePreview, emailContext);
                sendMail({ to: recipient.email, subject, html });
              }
            })
            .catch(err => console.error('[MAIL] Message notification error:', err.message));
        }
      });
    }

    res.status(201).json(message);
  } catch (err) {
    console.error('sendMessage:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

// PATCH /api/messages/conversations/:id/read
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
