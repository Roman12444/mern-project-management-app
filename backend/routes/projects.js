const express  = require('express');
const mongoose = require('mongoose');
const Project  = require('../models/Project');
const Task     = require('../models/Task');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// Score weights used to compute project progress from linked task statuses.
// Kept in sync with the same constant in tasks.js.
const SCORE_MAP = { todo: 0, 'in-progress': 50, done: 100 };

/**
 * computedProgress is the authoritative progress value — always derived from
 * linked task statuses, never stored manually.
 *   - 0 linked tasks → 0
 *   - otherwise      → Math.round( sum(score per task) / taskCount )
 *
 * The schema's `progress` field is preserved in MongoDB for backward compatibility
 * but is intentionally excluded from all API responses. Use computedProgress only.
 */
function deriveProgress(statuses) {
  const total = statuses.length;
  if (total === 0) return { computedProgress: 0, taskCount: 0 };
  const sum = statuses.reduce((acc, s) => acc + (SCORE_MAP[s] ?? 0), 0);
  return { computedProgress: Math.round(sum / total), taskCount: total };
}

// GET /api/projects
// Returns all user projects enriched with computedProgress and taskCount.
router.get('/', async (req, res) => {
  try {
    const uid      = req.user.id;
    const projects = await Project.find({ owner: uid }).sort({ createdAt: -1 }).lean();

    if (projects.length === 0) return res.json([]);

    // Batch-fetch all tasks linked to any of this user's projects in one query.
    const linkedTasks = await Task.find({
      project: { $in: projects.map(p => p._id) },
      owner:   uid,
    }).select('project status').lean();

    // Group statuses by project ID string for O(1) lookup.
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
// Accepted: name, desc, status, due
// NOTE: `progress` is not accepted. computedProgress is always derived from tasks.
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
      // `progress` deliberately omitted — display uses computedProgress from GET
    });

    res.status(201).json({ ...project.toObject(), computedProgress: 0, taskCount: 0 });
  } catch (err) {
    console.error('Create project error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/projects/:id
// Accepted: name, desc, status, due
// NOTE: any `progress` value sent by the client is silently discarded here.
// computedProgress is derived exclusively from linked tasks and cannot be
// manually overridden through the API. Discarding it prevents stale stored
// values from diverging from reality.
router.put('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: 'Invalid project id' });

  try {
    const project = await Project.findOne({ _id: req.params.id, owner: req.user.id });
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const { name, desc, status, due } = req.body;
    // `progress` intentionally excluded — see note above
    if (name   !== undefined) project.name   = name.trim();
    if (desc   !== undefined) project.desc   = desc.trim();
    if (status !== undefined) project.status = status;
    if (due !== undefined) {
      const newDue = due.trim() || '—';
      if (newDue !== project.due) {
        project.due = newDue;
        project.dueReminderSent = false; // reset reminder when due date changes
      }
    }

    await project.save();

    // Re-derive progress so the response is immediately up to date.
    const linkedTasks = await Task.find({
      project: project._id,
      owner:   req.user.id,
    }).select('status').lean();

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
// Deletes the project. Tasks referencing it are NOT deleted — their project
// field is set to null so they remain as standalone unlinked tasks.
router.delete('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: 'Invalid project id' });

  try {
    const project = await Project.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
    if (!project) return res.status(404).json({ message: 'Project not found' });

    // Nullify task.project for all tasks that referenced the deleted project.
    // Tasks themselves are kept intact; only the project link is removed.
    await Task.updateMany(
      { project: req.params.id, owner: req.user.id },
      { $set: { project: null } }
    );

    res.json({ message: 'Project deleted' });
  } catch (err) {
    console.error('Delete project error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
