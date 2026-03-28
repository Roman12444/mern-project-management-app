const express  = require('express');
const mongoose = require('mongoose');
const Project  = require('../models/Project');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All routes require a valid JWT
router.use(authMiddleware);

// GET /api/projects — return all projects owned by the logged-in user
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find({ owner: req.user.id }).sort({ createdAt: -1 });
    res.json(projects);
  } catch (err) {
    console.error('Get projects error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/projects — create a new project
router.post('/', async (req, res) => {
  try {
    const { name, desc, status, progress, due } = req.body;

    if (!name || !name.trim())
      return res.status(400).json({ message: 'Project name is required' });

    const project = await Project.create({
      owner: req.user.id,
      name: name.trim(),
      desc: desc?.trim() || '',
      status: status || 'active',
      progress: progress ?? 0,
      due: due || '—',
    });

    res.status(201).json(project);
  } catch (err) {
    console.error('Create project error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/projects/:id — update a project (owner only)
router.put('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: 'Invalid project id' });

  try {
    const project = await Project.findOne({ _id: req.params.id, owner: req.user.id });
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const { name, desc, status, progress, due } = req.body;
    if (name !== undefined) project.name = name.trim();
    if (desc !== undefined) project.desc = desc.trim();
    if (status !== undefined) project.status = status;
    if (progress !== undefined) project.progress = progress;
    if (due !== undefined) project.due = due;

    await project.save();
    res.json(project);
  } catch (err) {
    console.error('Update project error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/projects/:id — delete a project (owner only)
router.delete('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: 'Invalid project id' });

  try {
    const project = await Project.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
    if (!project) return res.status(404).json({ message: 'Project not found' });

    res.json({ message: 'Project deleted' });
  } catch (err) {
    console.error('Delete project error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
