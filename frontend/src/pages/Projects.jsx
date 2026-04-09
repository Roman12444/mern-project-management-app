import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Pencil, X } from 'lucide-react';
import '../components/Layout.css';
import './Projects.css';

const statusMeta = {
  active:    { label: 'Active',    cls: 'badge-green'  },
  completed: { label: 'Completed', cls: 'badge-blue'   },
  'on-hold': { label: 'On Hold',   cls: 'badge-yellow' },
};

const EMPTY_NEW = { name: '', desc: '', status: 'active', due: '' };

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [filter, setFilter]     = useState('all');

  // New project form
  const [showForm, setShowForm] = useState(false);
  const [newForm, setNewForm]   = useState(EMPTY_NEW);
  const [saving, setSaving]     = useState(false);

  // Inline card edit
  const [editingId, setEditingId]   = useState(null);
  const [editForm, setEditForm]     = useState({});
  const [editSaving, setEditSaving] = useState(false);

  // Delete
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    axios.get('/api/projects')
      .then(res => setProjects(res.data))
      .catch(() => setError('Failed to load projects'))
      .finally(() => setLoading(false));
  }, []);

  const visible = filter === 'all'
    ? projects
    : projects.filter(p => p.status === filter);

  // ── Create ────────────────────────────────────────────────────────────────
  const addProject = async (e) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await axios.post('/api/projects', {
        name:   newForm.name.trim(),
        desc:   newForm.desc.trim(),
        status: newForm.status,
        due:    newForm.due || '—',
        // `progress` intentionally not sent — always derived from tasks
      });
      setProjects(prev => [res.data, ...prev]);
      setNewForm(EMPTY_NEW);
      setShowForm(false);
    } catch {
      setError('Failed to create project');
    } finally {
      setSaving(false);
    }
  };

  // ── Edit ──────────────────────────────────────────────────────────────────
  const startEdit = (p) => {
    setEditingId(p._id);
    setEditForm({
      name:   p.name,
      desc:   p.desc   || '',
      status: p.status,
      due:    p.due === '—' ? '' : p.due,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEdit = async (id) => {
    if (!editForm.name?.trim()) return;
    setEditSaving(true);
    setError('');
    try {
      const res = await axios.put(`/api/projects/${id}`, {
        name:   editForm.name.trim(),
        desc:   editForm.desc.trim(),
        status: editForm.status,
        due:    editForm.due || '—',
        // `progress` intentionally not sent — backend computes it from tasks
      });
      setProjects(prev => prev.map(p => p._id === id ? res.data : p));
      setEditingId(null);
    } catch {
      setError('Failed to update project');
    } finally {
      setEditSaving(false);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const deleteProject = async (id) => {
    if (!window.confirm('Delete this project? Linked tasks will be kept but unlinked from it.')) return;
    setDeleting(id);
    setError('');
    try {
      await axios.delete(`/api/projects/${id}`);
      setProjects(prev => prev.filter(p => p._id !== id));
    } catch {
      setError('Failed to delete project');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">{projects.length} total projects</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => { setShowForm(s => !s); setNewForm(EMPTY_NEW); }}
        >
          {showForm ? 'Cancel' : '+ New Project'}
        </button>
      </div>

      {error && <div className="proj-error">{error}</div>}

      {/* ── New project form ── */}
      {showForm && (
        <form className="card proj-new-form" onSubmit={addProject}>
          <div className="proj-form-row">
            <input
              autoFocus
              placeholder="Project name *"
              value={newForm.name}
              onChange={e => setNewForm(f => ({ ...f, name: e.target.value }))}
              className="proj-input"
              required
            />
            <select
              value={newForm.status}
              onChange={e => setNewForm(f => ({ ...f, status: e.target.value }))}
              className="proj-select"
            >
              <option value="active">Active</option>
              <option value="on-hold">On Hold</option>
              <option value="completed">Completed</option>
            </select>
            <input
              type="date"
              value={newForm.due}
              onChange={e => setNewForm(f => ({ ...f, due: e.target.value }))}
              className="proj-input proj-date-input"
              title="Due date (optional)"
            />
          </div>
          <textarea
            placeholder="Description (optional)"
            value={newForm.desc}
            onChange={e => setNewForm(f => ({ ...f, desc: e.target.value }))}
            className="proj-textarea"
            rows={2}
          />
          <div className="proj-form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Adding…' : 'Add Project'}
            </button>
            <button
              type="button"
              className="btn"
              style={{ background: '#f3f4f6' }}
              onClick={() => { setShowForm(false); setNewForm(EMPTY_NEW); }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ── Filter tabs ── */}
      <div className="proj-tabs">
        {['all', 'active', 'completed', 'on-hold'].map(f => (
          <button
            key={f}
            className={`proj-tab${filter === f ? ' proj-tab--active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? 'All' : statusMeta[f]?.label ?? f}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="proj-loading">Loading projects…</p>
      ) : (
        <div className="proj-grid">
          {visible.length === 0 && <p className="proj-empty">No projects found.</p>}

          {visible.map(p => (
            <div key={p._id} className="card proj-card">
              {editingId === p._id ? (
                /* ── Inline edit form ─────────────────────────────────── */
                <div className="proj-edit-form">
                  <input
                    autoFocus
                    className="proj-input"
                    value={editForm.name}
                    onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="Project name"
                  />
                  <div className="proj-form-row">
                    <select
                      className="proj-select"
                      value={editForm.status}
                      onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))}
                    >
                      <option value="active">Active</option>
                      <option value="on-hold">On Hold</option>
                      <option value="completed">Completed</option>
                    </select>
                    <input
                      type="date"
                      className="proj-input proj-date-input"
                      value={editForm.due}
                      onChange={e => setEditForm(f => ({ ...f, due: e.target.value }))}
                    />
                  </div>
                  <textarea
                    className="proj-textarea"
                    rows={2}
                    placeholder="Description"
                    value={editForm.desc}
                    onChange={e => setEditForm(f => ({ ...f, desc: e.target.value }))}
                  />
                  {/* Progress is not editable here — it is derived from linked tasks */}
                  <div className="proj-form-actions">
                    <button
                      className="btn btn-primary proj-edit-save"
                      onClick={() => saveEdit(p._id)}
                      disabled={editSaving}
                    >
                      {editSaving ? 'Saving…' : 'Save'}
                    </button>
                    <button className="task-move-btn" onClick={cancelEdit}>Cancel</button>
                  </div>
                </div>
              ) : (
                /* ── Normal card view ─────────────────────────────────── */
                <>
                  <div className="proj-card-top">
                    <h3 className="proj-name">{p.name}</h3>
                    <div className="proj-card-actions">
                      <span className={`badge ${statusMeta[p.status]?.cls}`}>
                        {statusMeta[p.status]?.label}
                      </span>
                      <button
                        className="proj-icon-btn"
                        title="Edit project"
                        onClick={() => startEdit(p)}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className="proj-icon-btn proj-icon-btn--danger"
                        title="Delete project"
                        disabled={deleting === p._id}
                        onClick={() => deleteProject(p._id)}
                      >
                        {deleting === p._id ? '…' : <X size={14} />}
                      </button>
                    </div>
                  </div>

                  <p className="proj-desc">{p.desc || 'No description yet.'}</p>

                  <div className="proj-progress-bar">
                    <div
                      className="proj-progress-fill"
                      style={{ width: `${p.computedProgress ?? 0}%` }}
                    />
                  </div>

                  <div className="proj-meta">
                    <span>{p.computedProgress ?? 0}% complete</span>
                    <span className="proj-task-count">
                      {p.taskCount ?? 0} task{p.taskCount !== 1 ? 's' : ''}
                    </span>
                    <span>Due: {p.due}</span>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
