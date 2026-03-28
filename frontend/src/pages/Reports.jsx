import React, { useState } from 'react';
import '../components/Layout.css';
import './Reports.css';

const reports = [
  { id: 1, title: 'Q1 2026 Summary',       type: 'Quarterly', date: '2026-03-31', status: 'ready'   },
  { id: 2, title: 'March Metrics',          type: 'Monthly',   date: '2026-03-28', status: 'ready'   },
  { id: 3, title: 'Website Traffic Report', type: 'Custom',    date: '2026-03-20', status: 'ready'   },
  { id: 4, title: 'Q2 2026 Forecast',       type: 'Quarterly', date: '2026-04-01', status: 'pending' },
];

const metrics = [
  { label: 'Total Visitors',   value: '24,530', change: '+12%', up: true  },
  { label: 'New Sign-ups',     value: '1,204',  change: '+8%',  up: true  },
  { label: 'Active Projects',  value: '12',     change: '-2',   up: false },
  { label: 'Tasks Completed',  value: '186',    change: '+23%', up: true  },
];

const bars = [
  { month: 'Oct', value: 60 },
  { month: 'Nov', value: 75 },
  { month: 'Dec', value: 50 },
  { month: 'Jan', value: 80 },
  { month: 'Feb', value: 65 },
  { month: 'Mar', value: 90 },
];

export default function Reports() {
  const [activeReport, setActiveReport] = useState(null);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Analytics and insights overview</p>
        </div>
        <button className="btn btn-primary">Generate Report</button>
      </div>

      {/* KPI row */}
      <div className="rep-metrics">
        {metrics.map(m => (
          <div key={m.label} className="card rep-metric-card">
            <div className="rep-metric-value">{m.value}</div>
            <div className="rep-metric-label">{m.label}</div>
            <div className={`rep-metric-change ${m.up ? 'rep-up' : 'rep-down'}`}>
              {m.up ? '▲' : '▼'} {m.change}
            </div>
          </div>
        ))}
      </div>

      {/* Bar chart */}
      <div className="card rep-chart-card">
        <h2 className="rep-section-title">Monthly Activity (last 6 months)</h2>
        <div className="rep-bar-chart">
          {bars.map(b => (
            <div key={b.month} className="rep-bar-col">
              <div className="rep-bar-wrap">
                <div className="rep-bar" style={{ height: `${b.value}%` }} title={`${b.value}%`} />
              </div>
              <span className="rep-bar-label">{b.month}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Report list */}
      <div className="card">
        <h2 className="rep-section-title">Available Reports</h2>
        <table className="rep-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Type</th>
              <th>Date</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {reports.map(r => (
              <tr key={r.id} className={activeReport === r.id ? 'rep-row--active' : ''}>
                <td>{r.title}</td>
                <td><span className="badge badge-blue">{r.type}</span></td>
                <td>{r.date}</td>
                <td>
                  <span className={`badge ${r.status === 'ready' ? 'badge-green' : 'badge-yellow'}`}>
                    {r.status === 'ready' ? 'Ready' : 'Pending'}
                  </span>
                </td>
                <td>
                  {r.status === 'ready' && (
                    <button className="rep-view-btn" onClick={() => setActiveReport(r.id === activeReport ? null : r.id)}>
                      {r.id === activeReport ? 'Close' : 'View'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {activeReport && (
          <div className="rep-preview">
            <strong>{reports.find(r => r.id === activeReport)?.title}</strong> — preview not available in demo mode.
          </div>
        )}
      </div>
    </div>
  );
}
