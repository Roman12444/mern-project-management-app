const express  = require('express');
const mongoose = require('mongoose');
const Task     = require('../models/Task');
const Project  = require('../models/Project');
const authMiddleware = require('../middleware/auth');
const { projectAccessFilter, canAccessProject } = require('../helpers/access');

const router = express.Router();
router.use(authMiddleware);

/**
 * After any task create/update/delete, recompute and sync the owning project's
 * status so it stays consistent with its linked tasks.
 *
 * Team-aware: counts ALL tasks in the project, not just the current user's.
 */
async function syncProjectStatus(projectId) {
  if (!projectId) return;

  const [tasks, project] = await Promise.all([
    Task.find({ project: projectId }).select('status').lean(),
    Project.findById(projectId),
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
}

/**
 * Check if user can access a task:
 * - they own it, OR
 * - the task belongs to a project where they are owner or member
 */
async function canAccessTask(task, userId) {
  if (task.owner.toString() === userId) return true;
  if (!task.project) return false;
  const project = await Project.findById(task.project).lean();
  return project ? canAccessProject(project, userId) : false;
}

/**
 * Get IDs of projects the user is a member of (not owner).
 * Used to find team tasks the user didn't create but has access to.
 */
async function getMemberProjectIds(userId) {
  const projects = await Project.find({ members: userId }).select('_id').lean();
  return projects.map(p => p._id);
}

// GET /api/tasks
// Returns user's own tasks + tasks in projects where user is a member.
router.get('/', async (req, res) => {
  try {
    const uid = req.user.id;
    const memberProjIds = await getMemberProjectIds(uid);

    const tasks = await Task
      .find({
        $or: [
          { owner: uid },
          { project: { $in: memberProjIds } },
        ],
      })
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

    // Verify the user is owner or member of the project before linking
    if (project) {
      if (!mongoose.Types.ObjectId.isValid(project))
        return res.status(400).json({ message: 'Invalid project id' });

      const proj = await Project.findById(project).lean();
      if (!proj || !canAccessProject(proj, req.user.id))
        return res.status(403).json({ message: 'Project not found or access denied' });
    }

    const task = await Task.create({
      owner:       req.user.id,
      title:       title.trim(),
      description: description?.trim() || '',
      status:      status   || 'todo',
      priority:    priority || 'medium',
      project:     project  || null,
    });

    if (project) await syncProjectStatus(project);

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
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    // Access check: own task or task in a project the user is part of
    if (!(await canAccessTask(task, req.user.id)))
      return res.status(403).json({ message: 'Access denied' });

    const { title, description, status, priority, project } = req.body;

    // Verify access to the target project when re-linking
    if (project !== undefined && project) {
      if (!mongoose.Types.ObjectId.isValid(project))
        return res.status(400).json({ message: 'Invalid project id' });

      const proj = await Project.findById(project).lean();
      if (!proj || !canAccessProject(proj, req.user.id))
        return res.status(403).json({ message: 'Project not found or access denied' });
    }

    const prevProjectId = task.project?.toString() || null;

    if (title       !== undefined) task.title       = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (status      !== undefined) task.status      = status;
    if (priority    !== undefined) task.priority    = priority;
    if (project     !== undefined) task.project     = project || null;

    await task.save();

    // Sync both old and new projects
    const newProjectId = task.project?.toString() || null;
    const toSync = new Set([prevProjectId, newProjectId].filter(Boolean));
    await Promise.all([...toSync].map(pid => syncProjectStatus(pid)));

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
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    if (!(await canAccessTask(task, req.user.id)))
      return res.status(403).json({ message: 'Access denied' });

    const projectId = task.project?.toString() || null;
    await Task.findByIdAndDelete(task._id);

    if (projectId) await syncProjectStatus(projectId);

    res.json({ message: 'Task deleted' });
  } catch (err) {
    console.error('Delete task error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
