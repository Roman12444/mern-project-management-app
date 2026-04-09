import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import '../components/Layout.css';
import './Reports.css';

const REFRESH_MS = 60_000; // auto-refresh every 60 seconds

export default function Reports() {
  const [data, setData]             = useState(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchReports = useCallback(async () => {
    try {
      const res = await axios.get('/api/reports/summary');
      setData(res.data);
      setLastUpdated(new Date());
      setError('');
    } catch {
      setError('Failed to load report data. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch on mount + refresh every 60 s
  useEffect(() => {
    fetchReports();
    const timer = setInterval(fetchReports, REFRESH_MS);
    return () => clearInterval(timer);
  }, [fetchReports]);

  // Refetch when the tab becomes visible again
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') fetchReports();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [fetchReports]);

  // Normalise trend for bar heights (max count = 100%)
  const trendMax = data
    ? Math.max(...data.tasksTrend.map(t => t.count), 1)
    : 1;

  const fmtTime = d =>
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">
            Live analytics from your projects and tasks
            {lastUpdated && (
              <span className="rep-last-updated"> · Updated {fmtTime(lastUpdated)}</span>
            )}
          </p>
        </div>
        <button className="btn btn-primary" onClick={fetchReports} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {error && <div className="rep-error">{error}</div>}

      {loading && !data ? (
        <div className="rep-loading">Loading reports…</div>
      ) : data && (
        <>
          {/* ── KPI row ──────────────────────────────────────────────────── */}
          <div className="rep-metrics">
            <div className="card rep-metric-card">
              <div className="rep-metric-value">{data.totalProjects}</div>
              <div className="rep-metric-label">Total Projects</div>
              <div className="rep-metric-sub">
                {data.projectsByStatus.active} active &middot; {data.projectsByStatus.completed} completed
              </div>
            </div>

            <div className="card rep-metric-card">
              <div className="rep-metric-value">{data.tasksByStatus.done}</div>
              <div className="rep-metric-label">Tasks Done</div>
              <div className="rep-metric-sub rep-up">
                {data.completionRate}% completion rate
              </div>
            </div>

            <div className="card rep-metric-card">
              <div className="rep-metric-value">{data.tasksByStatus['in-progress']}</div>
              <div className="rep-metric-label">In Progress</div>
              <div className="rep-metric-sub">
                {data.tasksByStatus.todo} still to do
              </div>
            </div>

            <div className="card rep-metric-card">
              <div className="rep-metric-value">{data.unreadConversations}</div>
              <div className="rep-metric-label">Unread Conversations</div>
              <div className="rep-metric-sub">
                {data.totalTasks} total tasks
              </div>
            </div>
          </div>

          {/* ── 7-day task creation trend ─────────────────────────────────── */}
          <div className="card rep-chart-card">
            <h2 className="rep-section-title">Tasks Created — Last 7 Days</h2>
            <div className="rep-bar-chart">
              {data.tasksTrend.map(t => (
                <div key={t.date} className="rep-bar-col">
                  <div className="rep-bar-wrap">
                    <div
                      className="rep-bar"
                      style={{ height: `${(t.count / trendMax) * 100}%` }}
                      title={`${t.count} task${t.count !== 1 ? 's' : ''}`}
                    />
                  </div>
                  <span className="rep-bar-count">{t.count > 0 ? t.count : ''}</span>
                  <span className="rep-bar-label">{t.date}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Breakdown tables ──────────────────────────────────────────── */}
          <div className="rep-breakdown-row">
            {/* Tasks by status */}
            <div className="card rep-breakdown-card">
              <h2 className="rep-section-title">Tasks by Status</h2>
              <table className="rep-table">
                <thead>
                  <tr><th>Status</th><th>Count</th><th>Share</th></tr>
                </thead>
                <tbody>
                  {[
                    { label: 'To Do',       key: 'todo',        badge: 'badge-yellow' },
                    { label: 'In Progress', key: 'in-progress', badge: 'badge-blue'   },
                    { label: 'Done',        key: 'done',        badge: 'badge-green'  },
                  ].map(({ label, key, badge }) => (
                    <tr key={key}>
                      <td><span className={`badge ${badge}`}>{label}</span></td>
                      <td>{data.tasksByStatus[key]}</td>
                      <td>
                        {data.totalTasks > 0
                          ? Math.round((data.tasksByStatus[key] / data.totalTasks) * 100)
                          : 0}%
                      </td>
                    </tr>
                  ))}
                  <tr className="rep-total-row">
                    <td><strong>Total</strong></td>
                    <td><strong>{data.totalTasks}</strong></td>
                    <td>—</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Projects by status */}
            <div className="card rep-breakdown-card">
              <h2 className="rep-section-title">Projects by Status</h2>
              <table className="rep-table">
                <thead>
                  <tr><th>Status</th><th>Count</th><th>Share</th></tr>
                </thead>
                <tbody>
                  {[
                    { label: 'Active',    key: 'active',    badge: 'badge-blue'   },
                    { label: 'Completed', key: 'completed', badge: 'badge-green'  },
                    { label: 'On Hold',   key: 'on-hold',   badge: 'badge-yellow' },
                  ].map(({ label, key, badge }) => (
                    <tr key={key}>
                      <td><span className={`badge ${badge}`}>{label}</span></td>
                      <td>{data.projectsByStatus[key]}</td>
                      <td>
                        {data.totalProjects > 0
                          ? Math.round((data.projectsByStatus[key] / data.totalProjects) * 100)
                          : 0}%
                      </td>
                    </tr>
                  ))}
                  <tr className="rep-total-row">
                    <td><strong>Total</strong></td>
                    <td><strong>{data.totalProjects}</strong></td>
                    <td>—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
