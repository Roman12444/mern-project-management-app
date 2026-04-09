const express  = require('express');
const mongoose = require('mongoose');
const Project      = require('../models/Project');
const Task         = require('../models/Task');
const Conversation = require('../models/Conversation');
const Message      = require('../models/Message');
const authMiddleware = require('../middleware/auth');
const { projectAccessFilter, projectAccessMatchStage } = require('../helpers/access');

const router = express.Router();
router.use(authMiddleware);

// GET /api/reports/summary
router.get('/summary', async (req, res) => {
  try {
    const uid = req.user.id;
    const oid = new mongoose.Types.ObjectId(uid);
    const accessFilter = projectAccessFilter(uid);
    const accessMatch  = projectAccessMatchStage(uid);

    // Get accessible project IDs for task queries
    const accessibleProjects = await Project.find(accessFilter).select('_id').lean();
    const accessibleProjIds = accessibleProjects.map(p => p._id);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    // Task match: own tasks + tasks in accessible projects
    const taskAccessMatch = {
      $or: [
        { owner: oid },
        { project: { $in: accessibleProjIds } },
      ],
    };

    const [
      totalProjects,
      totalTasks,
      tasksByStatusArr,
      tasksByPriorityArr,
      projectsByStatusArr,
      convIdsWithUnread,
      userConvDocs,
      taskTrendArr,
    ] = await Promise.all([
      Project.countDocuments(accessFilter),
      Task.countDocuments({
        $or: [
          { owner: uid },
          { project: { $in: accessibleProjIds } },
        ],
      }),

      Task.aggregate([
        { $match: taskAccessMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),

      Task.aggregate([
        { $match: taskAccessMatch },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),

      Project.aggregate([
        { $match: accessMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),

      Message.distinct('conversation', {
        sender:  { $ne: oid },
        readBy:  { $ne: oid },
      }),

      Conversation.find({ participants: oid }).select('_id'),

      Task.aggregate([
        {
          $match: {
            ...taskAccessMatch,
            createdAt: { $gte: sevenDaysAgo },
          },
        },
        {
          $group: {
            _id:   { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const unreadConversations = await Conversation.countDocuments({
      _id:          { $in: convIdsWithUnread },
      participants: oid,
    });

    const tasksByStatus = { todo: 0, 'in-progress': 0, done: 0 };
    tasksByStatusArr.forEach(({ _id, count }) => {
      if (_id in tasksByStatus) tasksByStatus[_id] = count;
    });

    const tasksByPriority = { low: 0, medium: 0, high: 0 };
    tasksByPriorityArr.forEach(({ _id, count }) => {
      if (_id in tasksByPriority) tasksByPriority[_id] = count;
    });

    const projectsByStatus = { active: 0, completed: 0, 'on-hold': 0 };
    projectsByStatusArr.forEach(({ _id, count }) => {
      if (_id in projectsByStatus) projectsByStatus[_id] = count;
    });

    const completionRate = totalTasks > 0
      ? Math.round((tasksByStatus.done / totalTasks) * 100)
      : 0;

    const trendMap = {};
    taskTrendArr.forEach(({ _id, count }) => { trendMap[_id] = count; });

    const now = new Date();
    const tasksTrend = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key   = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      tasksTrend.push({ date: label, count: trendMap[key] || 0 });
    }

    res.json({
      totalProjects,
      projectsByStatus,
      totalTasks,
      tasksByStatus,
      tasksByPriority,
      completionRate,
      unreadConversations,
      tasksTrend,
    });
  } catch (err) {
    console.error('Reports summary error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
