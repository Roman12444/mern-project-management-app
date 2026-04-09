const express   = require('express');
const bcrypt    = require('bcryptjs');
const multer    = require('multer');
const path      = require('path');
const fs        = require('fs');
const rateLimit = require('express-rate-limit');
const User         = require('../models/User');
const Project      = require('../models/Project');
const Task         = require('../models/Task');
const Conversation = require('../models/Conversation');
const Message      = require('../models/Message');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Rate limit sensitive operations (password change + account deletion)
const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts, please try again later.' },
});

// ── Avatar upload config ────────────────────────────────────────────────────
const AVATAR_DIR = path.join(__dirname, '..', 'uploads', 'avatars');
const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_EXTS  = ['.jpg', '.jpeg', '.png', '.webp'];
const MAX_SIZE      = 2 * 1024 * 1024; // 2 MB

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, AVATAR_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    // Include timestamp so every upload produces a unique filename.
    // This forces browsers to fetch the new image instead of serving cache.
    cb(null, `${req.user.id}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIMES.includes(file.mimetype) || !ALLOWED_EXTS.includes(ext)) {
      return cb(new Error('Only JPG, PNG, and WebP images are allowed'));
    }
    cb(null, true);
  },
});

/** Remove all existing avatar files for this user.
 *  Handles both old naming ({userId}{ext}) and new naming ({userId}-{ts}{ext}). */
function removeAvatarFiles(userId, exceptPath) {
  try {
    const files = fs.readdirSync(AVATAR_DIR);
    for (const f of files) {
      if (f === '.gitkeep') continue;
      if (f.startsWith(userId)) {
        const full = path.join(AVATAR_DIR, f);
        if (full !== exceptPath) {
          try { fs.unlinkSync(full); } catch { /* ignore */ }
        }
      }
    }
  } catch { /* directory read failed — ignore */ }
}

// ── GET /api/settings/profile ───────────────────────────────────────────────
router.get('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('name email avatar');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ name: user.name, email: user.email, avatar: user.avatar || '' });
  } catch (err) {
    console.error('Get profile error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── PUT /api/settings/profile ───────────────────────────────────────────────
router.put('/profile', async (req, res) => {
  try {
    const { name, email } = req.body;

    if (!name || !name.trim())
      return res.status(400).json({ message: 'Name is required' });

    const trimmedName = name.trim();
    if (trimmedName.length > 100)
      return res.status(400).json({ message: 'Name must be 100 characters or fewer' });

    if (!email || !email.trim())
      return res.status(400).json({ message: 'Email is required' });

    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedEmail.length > 254)
      return res.status(400).json({ message: 'Email is too long' });

    if (!EMAIL_RE.test(trimmedEmail))
      return res.status(400).json({ message: 'Invalid email format' });

    const duplicate = await User.findOne({
      email: trimmedEmail,
      _id: { $ne: req.user.id },
    });
    if (duplicate)
      return res.status(400).json({ message: 'Email is already in use by another account' });

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { name: trimmedName, email: trimmedEmail },
      { new: true }
    ).select('name email avatar');

    res.json({ message: 'Profile updated', user: { name: user.name, email: user.email, avatar: user.avatar || '' } });
  } catch (err) {
    console.error('Update profile error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── PUT /api/settings/password ──────────────────────────────────────────────
router.put('/password', sensitiveLimiter, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword)
      return res.status(400).json({ message: 'All password fields are required' });

    if (newPassword !== confirmPassword)
      return res.status(400).json({ message: 'New passwords do not match' });

    if (newPassword.length < 6)
      return res.status(400).json({ message: 'New password must be at least 6 characters' });

    if (currentPassword === newPassword)
      return res.status(400).json({ message: 'New password must differ from current password' });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const match = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!match)
      return res.status(400).json({ message: 'Current password is incorrect' });

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error('Update password error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /api/settings/notifications ──────────────────────────────────────────
router.get('/notifications', async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('notificationPrefs');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user.notificationPrefs || {});
  } catch (err) {
    console.error('Get notifications error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── PUT /api/settings/notifications ─────────────────────────────────────────
router.put('/notifications', async (req, res) => {
  try {
    const { messageEmails, dueReminderEmails, weeklySummaryEmails } = req.body;
    const update = {};
    if (typeof messageEmails === 'boolean')       update['notificationPrefs.messageEmails'] = messageEmails;
    if (typeof dueReminderEmails === 'boolean')   update['notificationPrefs.dueReminderEmails'] = dueReminderEmails;
    if (typeof weeklySummaryEmails === 'boolean')  update['notificationPrefs.weeklySummaryEmails'] = weeklySummaryEmails;

    const user = await User.findByIdAndUpdate(req.user.id, { $set: update }, { new: true }).select('notificationPrefs');
    res.json({ message: 'Notification preferences updated', prefs: user.notificationPrefs });
  } catch (err) {
    console.error('Update notifications error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── POST /api/settings/avatar ───────────────────────────────────────────────
router.post('/avatar', (req, res) => {
  upload.single('avatar')(req, res, async (err) => {
    if (err) {
      const msg = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
        ? 'File too large. Maximum size is 2 MB.'
        : err.message || 'Upload failed';
      return res.status(400).json({ message: msg });
    }

    if (!req.file)
      return res.status(400).json({ message: 'No file uploaded' });

    try {
      const filename = req.file.filename;

      // Remove all previous avatar files for this user (keeps only the new one)
      removeAvatarFiles(req.user.id, req.file.path);

      await User.findByIdAndUpdate(req.user.id, { avatar: filename });
      res.json({ message: 'Avatar updated', avatar: filename });
    } catch (uploadErr) {
      console.error('Avatar upload error:', uploadErr.message);
      res.status(500).json({ message: 'Server error' });
    }
  });
});

// ── DELETE /api/settings/avatar ─────────────────────────────────────────────
router.delete('/avatar', async (req, res) => {
  try {
    removeAvatarFiles(req.user.id);
    await User.findByIdAndUpdate(req.user.id, { avatar: '' });
    res.json({ message: 'Avatar removed' });
  } catch (err) {
    console.error('Avatar delete error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── DELETE /api/settings/account ────────────────────────────────────────────
// Requires current password for confirmation.
// Cascades: deletes all user data permanently.
router.delete('/account', sensitiveLimiter, async (req, res) => {
  try {
    const { password } = req.body;

    if (!password)
      return res.status(400).json({ message: 'Password is required to delete your account' });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match)
      return res.status(400).json({ message: 'Incorrect password' });

    const uid = req.user.id;

    // ── 1. Remove user from projects they are a MEMBER of (not owner) ────
    await Project.updateMany(
      { members: uid },
      { $pull: { members: uid } }
    );

    // ── 2. Handle group conversations ────────────────────────────────────
    // Remove user from group chats they participate in.
    // If a group drops below 2 participants, delete it and its messages.
    const groupConvs = await Conversation.find({ participants: uid, isGroup: true });
    for (const gc of groupConvs) {
      gc.participants = gc.participants.filter(p => p.toString() !== uid);
      if (gc.participants.length < 2) {
        await Message.deleteMany({ conversation: gc._id });
        await Conversation.findByIdAndDelete(gc._id);
      } else {
        await gc.save();
      }
    }

    // ── 3. Handle direct conversations (delete entirely) ─────────────────
    const directConvs = await Conversation.find({ participants: uid, isGroup: { $ne: true } }).select('_id');
    const directConvIds = directConvs.map(c => c._id);
    await Message.deleteMany({ conversation: { $in: directConvIds } });
    await Conversation.deleteMany({ _id: { $in: directConvIds } });

    // ── 4. Delete owned projects and clean up linked group chats ─────────
    const ownedProjects = await Project.find({ owner: uid }).select('_id');
    const ownedProjIds = ownedProjects.map(p => p._id);

    // Delete linked group conversations for owned projects
    const linkedConvs = await Conversation.find({ linkedProject: { $in: ownedProjIds } }).select('_id');
    const linkedConvIds = linkedConvs.map(c => c._id);
    await Message.deleteMany({ conversation: { $in: linkedConvIds } });
    await Conversation.deleteMany({ _id: { $in: linkedConvIds } });

    // Nullify project references on other users' tasks before deleting projects
    await Task.updateMany(
      { project: { $in: ownedProjIds }, owner: { $ne: uid } },
      { $set: { project: null } }
    );

    // ── 5. Delete user's own tasks and projects ──────────────────────────
    await Task.deleteMany({ owner: uid });
    await Project.deleteMany({ owner: uid });

    // ── 6. Avatar files ──────────────────────────────────────────────────
    removeAvatarFiles(uid);

    // ── 7. Delete the user account ───────────────────────────────────────
    await User.findByIdAndDelete(uid);

    res.json({ message: 'Account deleted successfully' });
  } catch (err) {
    console.error('Delete account error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
