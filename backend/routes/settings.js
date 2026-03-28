const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// GET /api/settings/profile
router.get('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('name email');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ name: user.name, email: user.email });
  } catch (err) {
    console.error('Get profile error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/settings/profile
router.put('/profile', async (req, res) => {
  try {
    const { name, email } = req.body;

    if (!name || !name.trim())
      return res.status(400).json({ message: 'Name is required' });

    if (!email || !email.trim())
      return res.status(400).json({ message: 'Email is required' });

    if (!EMAIL_RE.test(email.trim()))
      return res.status(400).json({ message: 'Invalid email format' });

    // Reject if another account already uses this email
    const duplicate = await User.findOne({
      email: email.trim().toLowerCase(),
      _id: { $ne: req.user.id },
    });
    if (duplicate)
      return res.status(400).json({ message: 'Email is already in use by another account' });

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { name: name.trim(), email: email.trim().toLowerCase() },
      { new: true }
    ).select('name email');

    res.json({ message: 'Profile updated', user: { name: user.name, email: user.email } });
  } catch (err) {
    console.error('Update profile error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/settings/password
router.put('/password', async (req, res) => {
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

module.exports = router;
