const express  = require('express');
const mongoose = require('mongoose');
const Project  = require('../models/Project');
const Task     = require('../models/Task');
const Conversation = require('../models/Conversation');
const Message      = require('../models/Message');
const User         = require('../models/User');
const authMiddleware = require('../middleware/auth');
const { projectAccessFilter, canAccessProject, isProjectOwner } = require('../helpers/access');

const router = express.Router();
router.use(authMiddleware);

// Score weights used to compute project progress from linked task statuses.
const SCORE_MAP = { todo: 0, 'in-progress': 50, done: 100 };

function deriveProgress(statuses) {
  const total = statuses.length;
  if (total === 0) return { computedProgress: 0, taskCount: 0 };
  const sum = statuses.reduce((acc, s) => acc + (SCORE_MAP[s] ?? 0), 0);
  return { computedProgress: Math.round(sum / total), taskCount: total };
}

// GET /api/projects
// Returns projects the user owns OR is a member of.
router.get('/', async (req, res) => {
  try {
    const uid = req.user.id;
    const projects = await Project
      .find(projectAccessFilter(uid))
      .populate('members', 'name email avatar')
      .populate('owner', 'name email avatar')
      .sort({ createdAt: -1 })
      .lean();

    if (projects.length === 0) return res.json([]);

    // Batch-fetch ALL tasks linked to these projects (not filtered by owner —
    // team members' tasks also count toward progress).
    const linkedTasks = await Task.find({
      project: { $in: projects.map(p => p._id) },
    }).select('project status').lean();

    const tasksByProject = {};
    for (const t of linkedTasks) {
      const pid = t.project.toString();
      if (!tasksByProject[pid]) tasksByProject[pid] = [];
      tasksByProject[pid].push(t.status);
    }

    const enriched = projects.map(p => ({
      ...p,
      ...deriveProgress(tasksByProject[p._id.toString()] || []),
    }));

    res.json(enriched);
  } catch (err) {
    console.error('Get projects error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/projects
router.post('/', async (req, res) => {
  try {
    const { name, desc, status, due } = req.body;

    if (!name || !name.trim())
      return res.status(400).json({ message: 'Project name is required' });

    const project = await Project.create({
      owner:  req.user.id,
      name:   name.trim(),
      desc:   desc?.trim()  || '',
      status: status        || 'active',
      due:    due?.trim()   || '—',
    });

    // Populate owner for consistent response shape
    await project.populate('owner', 'name email avatar');

    res.status(201).json({ ...project.toObject(), members: [], computedProgress: 0, taskCount: 0 });
  } catch (err) {
    console.error('Create project error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/projects/:id
// Owner-only: members cannot edit project details.
router.put('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: 'Invalid project id' });

  try {
    const project = await Project.findById(req.params.id);
    if (!project || !canAccessProject(project, req.user.id))
      return res.status(404).json({ message: 'Project not found' });

    if (!isProjectOwner(project, req.user.id))
      return res.status(403).json({ message: 'Only the project owner can edit project details' });

    const { name, desc, status, due } = req.body;
    if (name   !== undefined) project.name   = name.trim();
    if (desc   !== undefined) project.desc   = desc.trim();
    if (status !== undefined) project.status = status;
    if (due !== undefined) {
      const newDue = due.trim() || '—';
      if (newDue !== project.due) {
        project.due = newDue;
        project.dueReminderSent = false;
      }
    }

    await project.save();

    // Re-derive progress from ALL tasks in this project (team-wide).
    const linkedTasks = await Task.find({ project: project._id }).select('status').lean();

    await project.populate('members', 'name email avatar');
    await project.populate('owner', 'name email avatar');

    res.json({
      ...project.toObject(),
      ...deriveProgress(linkedTasks.map(t => t.status)),
    });
  } catch (err) {
    console.error('Update project error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/projects/:id
// Owner-only. Cleans up linked group chat and its messages.
// Tasks are unlinked (project set to null), not deleted.
router.delete('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: 'Invalid project id' });

  try {
    const project = await Project.findById(req.params.id);
    if (!project || !isProjectOwner(project, req.user.id))
      return res.status(404).json({ message: 'Project not found' });

    // 1. Nullify task.project for ALL tasks linked to this project (team-wide)
    await Task.updateMany(
      { project: project._id },
      { $set: { project: null } }
    );

    // 2. Delete linked group conversation and its messages
    const linkedConv = await Conversation.findOne({ linkedProject: project._id });
    if (linkedConv) {
      await Message.deleteMany({ conversation: linkedConv._id });
      await Conversation.findByIdAndDelete(linkedConv._id);
    }

    // 3. Delete the project
    await Project.findByIdAndDelete(project._id);

    res.json({ message: 'Project deleted' });
  } catch (err) {
    console.error('Delete project error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── Member management (owner-only) ──────────────────────────────────────────

// POST /api/projects/:id/members
// Add a member by email. Owner-only.
router.post('/:id/members', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: 'Invalid project id' });

  try {
    const project = await Project.findById(req.params.id);
    if (!project || !isProjectOwner(project, req.user.id))
      return res.status(404).json({ message: 'Project not found' });

    const { email } = req.body;
    if (!email || !email.trim())
      return res.status(400).json({ message: 'Email is required' });

    const userToAdd = await User.findOne({ email: email.trim().toLowerCase() }).select('name email avatar');
    if (!userToAdd)
      return res.status(404).json({ message: 'User not found' });

    const addId = userToAdd._id.toString();

    if (addId === req.user.id)
      return res.status(400).json({ message: 'You are already the owner' });

    if (project.members.some(m => m.toString() === addId))
      return res.status(400).json({ message: 'User is already a member' });

    project.members.push(userToAdd._id);
    await project.save();

    // If a linked group chat exists, add the new member to it
    const linkedConv = await Conversation.findOne({ linkedProject: project._id });
    if (linkedConv && !linkedConv.participants.some(p => p.toString() === addId)) {
      linkedConv.participants.push(userToAdd._id);
      await linkedConv.save();
    }

    await project.populate('members', 'name email avatar');
    await project.populate('owner', 'name email avatar');

    res.json(project.toObject());
  } catch (err) {
    console.error('Add member error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/projects/:id/members/:userId
// Remove a member. Owner-only. Cannot remove self.
router.delete('/:id/members/:userId', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id) ||
      !mongoose.Types.ObjectId.isValid(req.params.userId))
    return res.status(400).json({ message: 'Invalid id' });

  try {
    const project = await Project.findById(req.params.id);
    if (!project || !isProjectOwner(project, req.user.id))
      return res.status(404).json({ message: 'Project not found' });

    const removeId = req.params.userId;

    if (removeId === req.user.id)
      return res.status(400).json({ message: 'Cannot remove yourself as owner' });

    if (!project.members.some(m => m.toString() === removeId))
      return res.status(400).json({ message: 'User is not a member' });

    project.members = project.members.filter(m => m.toString() !== removeId);
    await project.save();

    // Also remove from linked group chat
    const linkedConv = await Conversation.findOne({ linkedProject: project._id });
    if (linkedConv) {
      linkedConv.participants = linkedConv.participants.filter(p => p.toString() !== removeId);
      await linkedConv.save();
    }

    await project.populate('members', 'name email avatar');
    await project.populate('owner', 'name email avatar');

    res.json(project.toObject());
  } catch (err) {
    console.error('Remove member error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
