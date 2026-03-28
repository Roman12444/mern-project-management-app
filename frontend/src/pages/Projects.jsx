import React, { useState, useEffect } from 'react';
import axios from 'axios';
import '../components/Layout.css';
import './Projects.css';

const statusMeta = {
  active:    { label: 'Active',    cls: 'badge-green'  },
  completed: { label: 'Completed', cls: 'badge-blue'   },
  'on-hold': { label: 'On Hold',   cls: 'badge-yellow' },
};

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [filter, setFilter]   = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [newName, setNewName]   = useState('');
  const [saving, setSaving]     = useState(false);

  // Fetch all projects on mount
  useEffect(() => {
    axios.get('/api/projects')
      .then(res => setProjects(res.data))
      .catch(() => setError('Failed to load projects'))
      .finally(() => setLoading(false));
  }, []);

  const visible = filter === 'all'
    ? projects
    : projects.filter(p => p.status === filter);

  const addProject = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const res = await axios.post('/api/projects', { name: newName.trim() });
      setProjects(prev => [res.data, ...prev]);
      setNewName('');
      setShowForm(false);
    } catch {
      setError('Failed to create project');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">{projects.length} total projects</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(s => !s)}>
          + New Project
        </button>
      </div>

      {error && <div className="proj-error">{error}</div>}

      {showForm && (
        <form className="card proj-new-form" onSubmit={addProject}>
          <input
            autoFocus
            placeholder="Project name"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            className="proj-input"
          />
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Adding…' : 'Add'}
            </button>
            <button
              type="button"
              className="btn"
              style={{ background: '#f3f4f6' }}
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Filter tabs */}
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
          {visible.length === 0 && (
            <p className="proj-empty">No projects found.</p>
          )}
          {visible.map(p => (
            <div key={p._id} className="card proj-card">
              <div className="proj-card-top">
                <h3 className="proj-name">{p.name}</h3>
                <span className={`badge ${statusMeta[p.status]?.cls}`}>
                  {statusMeta[p.status]?.label}
                </span>
              </div>
              <p className="proj-desc">{p.desc || 'No description yet.'}</p>
              <div className="proj-progress-bar">
                <div className="proj-progress-fill" style={{ width: `${p.progress}%` }} />
              </div>
              <div className="proj-meta">
                <span>{p.progress}% complete</span>
                <span>Due: {p.due}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
