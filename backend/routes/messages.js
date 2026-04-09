const express = require('express');
const authMiddleware = require('../middleware/auth');
const ctrl = require('../controllers/messages');

const router = express.Router();

router.use(authMiddleware);

router.get('/conversations',                   ctrl.getConversations);
router.get('/conversations/:id',               ctrl.getMessages);
router.post('/conversations',                  ctrl.createOrGetConversation);
router.post('/conversations/group',            ctrl.createGroupConversation);
router.post('/conversations/:id/messages',     ctrl.sendMessage);
router.patch('/conversations/:id/read',        ctrl.markRead);

module.exports = router;
