import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import '../components/Layout.css';
import './Settings.css';

export default function Settings() {
  const { user, updateUser } = useAuth();

  // Profile form state
  const [profile, setProfile]         = useState({ name: '', email: '' });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving]   = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError]     = useState('');

  // Password form state
  const [passwords, setPasswords]       = useState({ current: '', next: '', confirm: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError]     = useState('');

  // Notification toggles — local/demo only
  const [notifs, setNotifs] = useState({ email: true, push: false, weekly: true });

  // Load real profile from API on mount
  useEffect(() => {
    axios.get('/api/settings/profile')
      .then(res => setProfile({ name: res.data.name, email: res.data.email }))
      .catch(() => {
        // Fallback to JWT user data if the request fails
        setProfile({ name: user?.name || '', email: user?.email || '' });
      })
      .finally(() => setProfileLoading(false));
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    setProfileSaving(true);
    try {
      const res = await axios.put('/api/settings/profile', {
        name:  profile.name,
        email: profile.email,
      });
      updateUser(res.data.user);       // reflect change in sidebar/avatar immediately
      setProfileSuccess('Profile saved successfully.');
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setProfileSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (passwords.next !== passwords.confirm) {
      setPasswordError('New passwords do not match');
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await axios.put('/api/settings/password', {
        currentPassword: passwords.current,
        newPassword:     passwords.next,
        confirmPassword: passwords.confirm,
      });
      setPasswordSuccess(res.data.message);
      setPasswords({ current: '', next: '', confirm: '' });
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Failed to update password');
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage your account preferences</p>
        </div>
      </div>

      <div className="settings-grid">

        {/* ── Profile ── */}
        <div className="card">
          <h2 className="settings-section-title">Profile</h2>
          {profileLoading ? (
            <p className="settings-loading">Loading profile…</p>
          ) : (
            <form onSubmit={saveProfile} className="settings-form">
              <div className="settings-avatar-row">
                <div className="settings-avatar">{profile.name?.[0]?.toUpperCase()}</div>
                <div>
                  <div className="settings-avatar-name">{profile.name}</div>
                  <div className="settings-avatar-email">{profile.email}</div>
                </div>
              </div>

              <label>Full Name</label>
              <input
                value={profile.name}
                onChange={e => setProfile({ ...profile, name: e.target.value })}
                className="settings-input"
                placeholder="Your name"
                required
              />

              <label>Email Address</label>
              <input
                type="email"
                value={profile.email}
                onChange={e => setProfile({ ...profile, email: e.target.value })}
                className="settings-input"
                placeholder="you@example.com"
                required
              />

              {profileError   && <p className="settings-error">{profileError}</p>}
              {profileSuccess && <p className="settings-success">{profileSuccess}</p>}

              <button type="submit" className="btn btn-primary settings-save-btn" disabled={profileSaving}>
                {profileSaving ? 'Saving…' : 'Save Profile'}
              </button>
            </form>
          )}
        </div>

        {/* ── Password ── */}
        <div className="card">
          <h2 className="settings-section-title">Change Password</h2>
          <form onSubmit={savePassword} className="settings-form">
            <label>Current Password</label>
            <input
              type="password"
              value={passwords.current}
              onChange={e => setPasswords({ ...passwords, current: e.target.value })}
              className="settings-input"
              placeholder="••••••••"
              required
            />

            <label>New Password</label>
            <input
              type="password"
              value={passwords.next}
              onChange={e => setPasswords({ ...passwords, next: e.target.value })}
              className="settings-input"
              placeholder="••••••••"
              minLength={6}
              required
            />

            <label>Confirm New Password</label>
            <input
              type="password"
              value={passwords.confirm}
              onChange={e => setPasswords({ ...passwords, confirm: e.target.value })}
              className="settings-input"
              placeholder="••••••••"
              required
            />

            {passwordError   && <p className="settings-error">{passwordError}</p>}
            {passwordSuccess && <p className="settings-success">{passwordSuccess}</p>}

            <button type="submit" className="btn btn-primary settings-save-btn" disabled={passwordSaving}>
              {passwordSaving ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* ── Notifications (local/demo) ── */}
        <div className="card">
          <h2 className="settings-section-title">
            Notifications
            <span className="settings-demo-badge">saved locally</span>
          </h2>
          <div className="settings-toggles">
            {[
              { key: 'email',  label: 'Email notifications', desc: 'Receive updates via email'  },
              { key: 'push',   label: 'Push notifications',   desc: 'Browser push alerts'         },
              { key: 'weekly', label: 'Weekly digest',         desc: 'Summary email every Monday'  },
            ].map(({ key, label, desc }) => (
              <div key={key} className="settings-toggle-row">
                <div>
                  <div className="settings-toggle-label">{label}</div>
                  <div className="settings-toggle-desc">{desc}</div>
                </div>
                <button
                  className={`toggle-btn${notifs[key] ? ' toggle-btn--on' : ''}`}
                  onClick={() => setNotifs(n => ({ ...n, [key]: !n[key] }))}
                  type="button"
                >
                  <span className="toggle-thumb" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* ── Danger zone ── */}
        <div className="card settings-danger-card">
          <h2 className="settings-section-title settings-danger-title">Danger Zone</h2>
          <p className="settings-danger-desc">Permanently delete your account and all associated data.</p>
          <button className="btn settings-danger-btn">Delete Account</button>
        </div>

      </div>
    </div>
  );
}
