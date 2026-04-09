import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { FolderKanban, CheckSquare, MessageSquare, BarChart3, Layers, ArrowRight, Clock } from 'lucide-react';
import Avatar from '../components/Avatar';
import '../components/Layout.css';
import './Dashboard.css';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  useEffect(() => {
    axios.get('/api/dashboard/summary')
      .then(res => setSummary(res.data))
      .catch(() => setError('Failed to load dashboard data'))
      .finally(() => setLoading(false));
  }, []);

  const completionRate = summary && summary.totalTasks > 0
    ? `${Math.round((summary.tasksDone / summary.totalTasks) * 100)}%`
    : '—';

  const stats = summary
    ? [
        { label: 'Projects', value: String(summary.totalProjects),             Icon: FolderKanban, to: '/projects', color: '#ede9fe', badge: false },
        { label: 'Tasks',    value: String(summary.totalTasks),                Icon: CheckSquare,  to: '/tasks',    color: '#d1fae5', badge: false },
        { label: 'Messages', value: String(summary.unreadConversationsCount),  Icon: MessageSquare, to: '/messages', color: '#dbeafe', badge: summary.unreadConversationsCount > 0 },
        { label: 'Done rate', value: completionRate,                           Icon: BarChart3,    to: '/reports',  color: '#fef3c7', badge: false },
      ]
    : [];

  const activityIconMap = {
    '📁': <FolderKanban size={16} />,
    '✅': <CheckSquare size={16} />,
    '📋': <Layers size={16} />,
    '💬': <MessageSquare size={16} />,
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.name}!</h1>
          <p className="page-subtitle">Here's what's happening today.</p>
        </div>
        <Avatar
          avatar={user?.avatar}
          name={user?.name}
          size={44}
          className="dash-avatar"
          imgClassName="dash-avatar-img"
        />
      </div>

      {error && <div className="dash-error">{error}</div>}

      {/* Stat cards */}
      <section className="dash-stats">
        {loading
          ? [1, 2, 3, 4].map(n => <div key={n} className="dash-stat-card dash-stat-skeleton" />)
          : stats.map(({ label, value, Icon, to, color, badge }) => (
              <button
                key={label}
                className="dash-stat-card"
                style={{ '--card-bg': color }}
                onClick={() => navigate(to)}
              >
                <span className="dash-stat-icon"><Icon size={26} strokeWidth={1.8} /></span>
                <div>
                  <div className="dash-stat-value">{value}</div>
                  <div className="dash-stat-label">{label}</div>
                </div>
                {badge && <span className="dash-unread-dot" aria-label="unread messages" />}
              </button>
            ))
        }
      </section>

      {/* Task breakdown */}
      {!loading && summary && (
        <section className="dash-breakdown card">
          <h2 className="dash-section-title">Task Breakdown</h2>
          <div className="dash-breakdown-row">
            <div className="dash-breakdown-item">
              <span className="dash-breakdown-value">{summary.tasksTodo}</span>
              <span className="badge badge-gray">To Do</span>
            </div>
            <div className="dash-breakdown-item">
              <span className="dash-breakdown-value">{summary.tasksInProgress}</span>
              <span className="badge badge-blue">In Progress</span>
            </div>
            <div className="dash-breakdown-item">
              <span className="dash-breakdown-value">{summary.tasksDone}</span>
              <span className="badge badge-green">Done</span>
            </div>
          </div>
        </section>
      )}

      {/* Recent activity */}
      <div className="card">
        <h2 className="dash-section-title">Recent Activity</h2>
        {loading ? (
          <p className="dash-loading">Loading activity...</p>
        ) : summary?.recentActivity?.length > 0 ? (
          <div className="dash-activity">
            {summary.recentActivity.map((item, i) => (
              <div key={i} className="dash-activity-item">
                <span className="dash-activity-icon">
                  {activityIconMap[item.icon] || <Clock size={16} />}
                </span>
                <span className="dash-activity-text">{item.text}</span>
                <span className="dash-activity-time">{item.time}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="dash-empty">
            No activity yet. Create a project or task to get started.
          </p>
        )}
      </div>
    </div>
  );
}
