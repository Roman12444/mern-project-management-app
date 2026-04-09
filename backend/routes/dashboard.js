const express = require('express');
const Project      = require('../models/Project');
const Task         = require('../models/Task');
const Conversation = require('../models/Conversation');
const Message      = require('../models/Message');
const authMiddleware = require('../middleware/auth');
const { projectAccessFilter } = require('../helpers/access');

const router = express.Router();

router.use(authMiddleware);

function timeAgo(date) {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60)     return 'Just now';
  if (seconds < 3600)   return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400)  return `${Math.floor(seconds / 3600)} hr ago`;
  if (seconds < 172800) return 'Yesterday';
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
  return new Date(date).toLocaleDateString();
}

// GET /api/dashboard/summary
router.get('/summary', async (req, res) => {
  try {
    const uid = req.user.id;
    const accessFilter = projectAccessFilter(uid);

    // Get project IDs the user can access (for task queries)
    const accessibleProjects = await Project.find(accessFilter).select('_id').lean();
    const accessibleProjIds = accessibleProjects.map(p => p._id);

    // Task filter: own tasks + tasks in accessible projects
    const taskFilter = {
      $or: [
        { owner: uid },
        { project: { $in: accessibleProjIds } },
      ],
    };

    const [
      totalProjects,
      totalTasks,
      tasksTodo,
      tasksInProgress,
      tasksDone,
      recentProjects,
      recentTasks,
      convIdsWithUnread,
      userConvDocs,
    ] = await Promise.all([
      Project.countDocuments(accessFilter),
      Task.countDocuments(taskFilter),
      Task.countDocuments({ ...taskFilter, status: 'todo' }),
      Task.countDocuments({ ...taskFilter, status: 'in-progress' }),
      Task.countDocuments({ ...taskFilter, status: 'done' }),
      Project.find(accessFilter).sort({ updatedAt: -1 }).limit(5).select('name updatedAt createdAt'),
      Task.find(taskFilter).sort({ updatedAt: -1 }).limit(5).select('title status updatedAt createdAt'),
      Message.distinct('conversation', { sender: { $ne: uid }, readBy: { $ne: uid } }),
      Conversation.find({ participants: uid }).select('_id'),
    ]);

    const userConvIds = userConvDocs.map(c => c._id);

    const [unreadConversationsCount, recentMessages] = await Promise.all([
      Conversation.countDocuments({ _id: { $in: convIdsWithUnread }, participants: uid }),
      Message
        .find({ conversation: { $in: userConvIds }, sender: { $ne: uid } })
        .sort({ createdAt: -1 })
        .limit(3)
        .populate('sender', 'name')
        .select('sender createdAt'),
    ]);

    const projectItems = recentProjects.map(p => ({
      text:  `Project "${p.name}" was ${p.createdAt.getTime() === p.updatedAt.getTime() ? 'created' : 'updated'}`,
      time:  timeAgo(p.updatedAt),
      icon:  '📁',
      _sort: p.updatedAt,
    }));

    const taskItems = recentTasks.map(t => ({
      text:  `Task "${t.title}" ${t.status === 'done' ? 'marked as done' : t.createdAt.getTime() === t.updatedAt.getTime() ? 'created' : `moved to ${t.status}`}`,
      time:  timeAgo(t.updatedAt),
      icon:  t.status === 'done' ? '✅' : '📋',
      _sort: t.updatedAt,
    }));

    const messageItems = recentMessages.map(m => ({
      text:  `New message from ${m.sender.name}`,
      time:  timeAgo(m.createdAt),
      icon:  '💬',
      _sort: m.createdAt,
    }));

    const recentActivity = [...projectItems, ...taskItems, ...messageItems]
      .sort((a, b) => new Date(b._sort) - new Date(a._sort))
      .slice(0, 5)
      .map(({ text, time, icon }) => ({ text, time, icon }));

    res.json({
      totalProjects,
      totalTasks,
      tasksTodo,
      tasksInProgress,
      tasksDone,
      unreadConversationsCount,
      recentActivity,
    });
  } catch (err) {
    console.error('Dashboard summary error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
