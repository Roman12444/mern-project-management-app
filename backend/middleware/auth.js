const jwt  = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async function (req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ message: 'No token, access denied' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch fresh user from DB so profile changes and deletions are reflected
    // immediately — stale JWT payloads can't mask a deleted or modified account.
    const user = await User.findById(decoded.id).select('name email avatar');
    if (!user) return res.status(401).json({ message: 'Account no longer exists' });

    req.user = { id: user._id.toString(), name: user.name, email: user.email, avatar: user.avatar };
    next();
  } catch {
    res.status(401).json({ message: 'Token is not valid' });
  }
};
