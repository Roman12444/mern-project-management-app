const express  = require('express');
const mongoose = require('mongoose');
const Task     = require('../models/Task');
const Project  = require('../models/Project');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

/**
 * After any task create/update/delete, recompute and sync the owning project's
 * status so it stays consistent with its linked tasks.
 *
 * Rules (explicit and predictable):
 *   1. All tasks done (≥1 task)   → set status to 'completed'
 *      Applies even when project is 'on-hold': a project where every task is
 *      done is objectively complete regardless of hold status.
 *   2. Not all done + was 'completed' → revert status to 'active'
 *      Prevents a stale 'completed' badge when tasks are added or re-opened.
 *   3. Not all done + is 'on-hold'   → no change
 *      User-set hold intent is preserved unless rule 1 fires.
 *   4. 0 linked tasks               → no change (no evidence either way).
 */
async function syncProjectStatus(projectId, userId) {
  if (!projectId) return;

  const [tasks, project] = await Promise.all([
    Task.find({ project: projectId, owner: userId }).select('status').lean(),
    Project.findOne({ _id: projectId, owner: userId }),
  ]);

  if (!project || tasks.length === 0) return;

  const allDone = tasks.every(t => t.status === 'done');

  if (allDone && project.status !== 'completed') {
    project.status = 'completed';
    await project.save();
  } else if (!allDone && project.status === 'completed') {
    project.status = 'active';
    await project.save();
  }
  // on-hold + not-all-done: no change (rule 3)
}

// GET /api/tasks
// project is populated with { _id, name } — the frontend never sees a raw ObjectId.
router.get('/', async (req, res) => {
  try {
    const tasks = await Task
      .find({ owner: req.user.id })
      .sort({ createdAt: -1 })
      .populate('project', 'name');
    res.json(tasks);
  } catch (err) {
    console.error('Get tasks error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/tasks
router.post('/', async (req, res) => {
  try {
    const { title, description, status, priority, project } = req.body;

    if (!title || !title.trim())
      return res.status(400).json({ message: 'Task title is required' });

    // Verify the user owns the project before linking
    if (project) {
      if (!mongoose.Types.ObjectId.isValid(project))
        return res.status(400).json({ message: 'Invalid project id' });

      const owned = await Project.exists({ _id: project, owner: req.user.id });
      if (!owned)
        return res.status(403).json({ message: 'Project not found or not yours' });
    }

    const task = await Task.create({
      owner:       req.user.id,
      title:       title.trim(),
      description: description?.trim() || '',
      status:      status   || 'todo',
      priority:    priority || 'medium',
      project:     project  || null,
    });

    if (project) await syncProjectStatus(project, req.user.id);

    await task.populate('project', 'name');
    res.status(201).json(task);
  } catch (err) {
    console.error('Create task error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/tasks/:id
router.put('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: 'Invalid task id' });

  try {
    const task = await Task.findOne({ _id: req.params.id, owner: req.user.id });
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const { title, description, status, priority, project } = req.body;

    // Verify ownership when the project link is being changed to a non-null value
    if (project !== undefined && project) {
      if (!mongoose.Types.ObjectId.isValid(project))
        return res.status(400).json({ message: 'Invalid project id' });

      const owned = await Project.exists({ _id: project, owner: req.user.id });
      if (!owned)
        return res.status(403).json({ message: 'Project not found or not yours' });
    }

    // Record the old project so we can sync it even if the link changes
    const prevProjectId = task.project?.toString() || null;

    if (title       !== undefined) task.title       = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (status      !== undefined) task.status      = status;
    if (priority    !== undefined) task.priority    = priority;
    if (project     !== undefined) task.project     = project || null;

    await task.save();

    // Sync both the previous project (task left it) and the new project (task joined it)
    const newProjectId = task.project?.toString() || null;
    const toSync = new Set([prevProjectId, newProjectId].filter(Boolean));
    await Promise.all([...toSync].map(pid => syncProjectStatus(pid, req.user.id)));

    await task.populate('project', 'name');
    res.json(task);
  } catch (err) {
    console.error('Update task error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: 'Invalid task id' });

  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
    if (!task) return res.status(404).json({ message: 'Task not found' });

    // Removing a task may un-complete a project — sync its status.
    if (task.project) await syncProjectStatus(task.project.toString(), req.user.id);

    res.json({ message: 'Task deleted' });
  } catch (err) {
    console.error('Delete task error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
