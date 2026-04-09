import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Pencil, ArrowRight } from 'lucide-react';
import '../components/Layout.css';
import './Tasks.css';

const cols = [
  { key: 'todo',        label: 'To Do',      color: '#f3f4f6' },
  { key: 'in-progress', label: 'In Progress', color: '#dbeafe' },
  { key: 'done',        label: 'Done',        color: '#d1fae5' },
];

const priorityMeta = {
  high:   { cls: 'badge-red',    label: 'High'   },
  medium: { cls: 'badge-yellow', label: 'Medium' },
  low:    { cls: 'badge-gray',   label: 'Low'    },
};

const EMPTY_NEW = { title: '', priority: 'medium', project: '' };

export default function Tasks() {
  const [tasks, setTasks]       = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  // New task form
  const [newTask, setNewTask] = useState(EMPTY_NEW);
  const [saving, setSaving]   = useState(false);

  // Inline edit
  const [editingId, setEditingId]   = useState(null);
  const [editForm, setEditForm]     = useState({});
  const [editSaving, setEditSaving] = useState(false);

  // Quick-move (arrow buttons)
  const [moving, setMoving] = useState(null);

  // Fetch tasks and projects in parallel on mount
  useEffect(() => {
    Promise.all([
      axios.get('/api/tasks'),
      axios.get('/api/projects'),
    ])
      .then(([taskRes, projRes]) => {
        setTasks(taskRes.data);
        setProjects(projRes.data);
      })
      .catch(() => setError('Failed to load data'))
      .finally(() => setLoading(false));
  }, []);

  // ── Add task ──────────────────────────────────────────────────────────────
  const addTask = async (e) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await axios.post('/api/tasks', {
        title:    newTask.title.trim(),
        priority: newTask.priority,
        project:  newTask.project || null,
      });
      setTasks(prev => [res.data, ...prev]);
      setNewTask(EMPTY_NEW);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create task');
    } finally {
      setSaving(false);
    }
  };

  // ── Quick-move via arrow buttons ──────────────────────────────────────────
  const move = async (id, status) => {
    setMoving(id);
    setError('');
    try {
      const res = await axios.put(`/api/tasks/${id}`, { status });
      setTasks(prev => prev.map(t => t._id === id ? res.data : t));
    } catch {
      setError('Failed to move task');
    } finally {
      setMoving(null);
    }
  };

  // ── Inline edit ───────────────────────────────────────────────────────────
  const startEdit = (task) => {
    setEditingId(task._id);
    setEditForm({
      title:    task.title,
      status:   task.status,
      priority: task.priority,
      project:  task.project?._id ?? '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEdit = async (id) => {
    if (!editForm.title?.trim()) return;
    setEditSaving(true);
    setError('');
    try {
      const res = await axios.put(`/api/tasks/${id}`, {
        title:    editForm.title.trim(),
        status:   editForm.status,
        priority: editForm.priority,
        project:  editForm.project || null,
      });
      // Update local state — task may move columns if status changed
      setTasks(prev => prev.map(t => t._id === id ? res.data : t));
      setEditingId(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save task');
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div className="page tasks-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">{tasks.length} total tasks</p>
        </div>
      </div>

      {error && <div className="tasks-error">{error}</div>}

      {/* ── Add task form ──────────────────────────────────────────────────── */}
      <form className="card tasks-add-form" onSubmit={addTask}>
        <input
          placeholder="Task title…"
          value={newTask.title}
          onChange={e => setNewTask(f => ({ ...f, title: e.target.value }))}
          className="proj-input tasks-title-input"
        />
        <select
          value={newTask.priority}
          onChange={e => setNewTask(f => ({ ...f, priority: e.target.value }))}
          className="tasks-select"
          aria-label="Priority"
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <select
          value={newTask.project}
          onChange={e => setNewTask(f => ({ ...f, project: e.target.value }))}
          className="tasks-select"
          aria-label="Project"
        >
          <option value="">No project</option>
          {projects.map(p => (
            <option key={p._id} value={p._id}>{p.name}</option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Adding…' : 'Add Task'}
        </button>
      </form>

      {loading ? (
        <p className="tasks-loading">Loading tasks…</p>
      ) : (
        <div className="tasks-board">
          {cols.map(col => {
            const colTasks = tasks.filter(t => t.status === col.key);
            return (
              <div key={col.key} className="tasks-col">
                <div className="tasks-col-header" style={{ background: col.color }}>
                  <span>{col.label}</span>
                  <span className="tasks-col-count">{colTasks.length}</span>
                </div>
                <div className="tasks-col-body">
                  {colTasks.map(task => (
                    <div key={task._id} className="task-card card">
                      {editingId === task._id ? (
                        /* ── Inline edit form ─────────────────────────────── */
                        <div className="task-edit-form">
                          <input
                            autoFocus
                            className="proj-input task-edit-input"
                            value={editForm.title}
                            onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))}
                            placeholder="Task title"
                          />
                          <div className="task-edit-row">
                            <select
                              className="tasks-select"
                              value={editForm.status}
                              onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))}
                            >
                              <option value="todo">To Do</option>
                              <option value="in-progress">In Progress</option>
                              <option value="done">Done</option>
                            </select>
                            <select
                              className="tasks-select"
                              value={editForm.priority}
                              onChange={e => setEditForm(f => ({ ...f, priority: e.target.value }))}
                            >
                              <option value="low">Low</option>
                              <option value="medium">Medium</option>
                              <option value="high">High</option>
                            </select>
                          </div>
                          <select
                            className="tasks-select tasks-select--full"
                            value={editForm.project}
                            onChange={e => setEditForm(f => ({ ...f, project: e.target.value }))}
                          >
                            <option value="">No project</option>
                            {projects.map(p => (
                              <option key={p._id} value={p._id}>{p.name}</option>
                            ))}
                          </select>
                          <div className="task-edit-actions">
                            <button
                              className="btn btn-primary task-edit-save"
                              onClick={() => saveEdit(task._id)}
                              disabled={editSaving}
                            >
                              {editSaving ? '…' : 'Save'}
                            </button>
                            <button className="task-move-btn" onClick={cancelEdit}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* ── Normal card view ─────────────────────────────── */
                        <>
                          <div className="task-card-top">
                            <span className={`badge ${priorityMeta[task.priority]?.cls}`}>
                              {priorityMeta[task.priority]?.label}
                            </span>
                            <button
                              className="task-edit-btn"
                              onClick={() => startEdit(task)}
                              title="Edit task"
                            >
                              <Pencil size={13} />
                            </button>
                          </div>
                          <p className="task-title">{task.title}</p>
                          {/* project.name from populate — never a raw ObjectId */}
                          <p className="task-project">
                            {task.project?.name ?? '—'}
                          </p>
                          <div className="task-actions">
                            {cols
                              .filter(c => c.key !== col.key)
                              .map(c => (
                                <button
                                  key={c.key}
                                  className="task-move-btn"
                                  disabled={moving === task._id}
                                  onClick={() => move(task._id, c.key)}
                                >
                                  {moving === task._id ? '…' : <><ArrowRight size={12} style={{ marginRight: 3 }} /> {c.label}</>}
                                </button>
                              ))}
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                  {colTasks.length === 0 && (
                    <p className="tasks-empty">No tasks here</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
