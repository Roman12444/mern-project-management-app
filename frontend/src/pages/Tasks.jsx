import React, { useState, useEffect } from 'react';
import axios from 'axios';
import '../components/Layout.css';
import './Tasks.css';

const cols = [
  { key: 'todo',        label: 'To Do',       color: '#f3f4f6' },
  { key: 'in-progress', label: 'In Progress',  color: '#dbeafe' },
  { key: 'done',        label: 'Done',         color: '#d1fae5' },
];

const priorityMeta = {
  high:   { cls: 'badge-red',    label: 'High'   },
  medium: { cls: 'badge-yellow', label: 'Medium' },
  low:    { cls: 'badge-gray',   label: 'Low'    },
};

export default function Tasks() {
  const [tasks, setTasks]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [saving, setSaving]     = useState(false);
  const [moving, setMoving]     = useState(null); // task _id currently being moved

  // Fetch all tasks on mount
  useEffect(() => {
    axios.get('/api/tasks')
      .then(res => setTasks(res.data))
      .catch(() => setError('Failed to load tasks'))
      .finally(() => setLoading(false));
  }, []);

  // Add a new task → POST, prepend to local state
  const addTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await axios.post('/api/tasks', { title: newTitle.trim() });
      setTasks(prev => [res.data, ...prev]);
      setNewTitle('');
    } catch {
      setError('Failed to create task');
    } finally {
      setSaving(false);
    }
  };

  // Move a task to a different column → PUT, update in local state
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

  return (
    <div className="page tasks-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">{tasks.length} total tasks</p>
        </div>
      </div>

      {error && <div className="tasks-error">{error}</div>}

      <form className="card tasks-add-form" onSubmit={addTask}>
        <input
          placeholder="Add a new task and press Enter…"
          value={newTitle}
          onChange={e => setNewTitle(e.target.value)}
          className="proj-input"
        />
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
                      <div className="task-card-top">
                        <span className={`badge ${priorityMeta[task.priority].cls}`}>
                          {priorityMeta[task.priority].label}
                        </span>
                      </div>
                      <p className="task-title">{task.title}</p>
                      <p className="task-project">
                        {task.project ?? '—'}
                      </p>
                      <div className="task-actions">
                        {cols.filter(c => c.key !== col.key).map(c => (
                          <button
                            key={c.key}
                            className="task-move-btn"
                            disabled={moving === task._id}
                            onClick={() => move(task._id, c.key)}
                          >
                            {moving === task._id ? '…' : `→ ${c.label}`}
                          </button>
                        ))}
                      </div>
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
