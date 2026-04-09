import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import Avatar from '../components/Avatar';
import '../components/Layout.css';
import './Settings.css';

export default function Settings() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // Profile form state
  const [profile, setProfile]         = useState({ name: '', email: '' });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving]   = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError]     = useState('');

  // Avatar state
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError]         = useState('');

  // Password form state
  const [passwords, setPasswords]       = useState({ current: '', next: '', confirm: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError]     = useState('');

  // Notification preferences — persisted on backend
  const [notifs, setNotifs] = useState({
    messageEmails: true,
    dueReminderEmails: true,
    weeklySummaryEmails: true,
  });
  const [notifsLoading, setNotifsLoading] = useState(true);
  const [notifsSaving, setNotifsSaving]   = useState(null); // key currently saving

  // Push notifications — local placeholder (not yet implemented)
  const [pushEnabled, setPushEnabled] = useState(false);

  // Delete account modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteLoading, setDeleteLoading]   = useState(false);
  const [deleteError, setDeleteError]       = useState('');

  // Load real profile + notification prefs from API on mount
  useEffect(() => {
    axios.get('/api/settings/profile')
      .then(res => setProfile({ name: res.data.name, email: res.data.email }))
      .catch(() => {
        setProfile({ name: user?.name || '', email: user?.email || '' });
      })
      .finally(() => setProfileLoading(false));

    axios.get('/api/settings/notifications')
      .then(res => {
        setNotifs({
          messageEmails: res.data.messageEmails ?? true,
          dueReminderEmails: res.data.dueReminderEmails ?? true,
          weeklySummaryEmails: res.data.weeklySummaryEmails ?? true,
        });
      })
      .catch(() => {})
      .finally(() => setNotifsLoading(false));
  }, []);

  // ── Profile save ──────────────────────────────────────────────────────────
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
      updateUser(res.data.user);
      setProfileSuccess('Profile saved successfully.');
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setProfileSaving(false);
    }
  };

  // ── Avatar upload ─────────────────────────────────────────────────────────
  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarError('');
    setAvatarUploading(true);

    const formData = new FormData();
    formData.append('avatar', file);

    try {
      const res = await axios.post('/api/settings/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUser({ avatar: res.data.avatar });
    } catch (err) {
      setAvatarError(err.response?.data?.message || 'Upload failed');
    } finally {
      setAvatarUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeAvatar = async () => {
    setAvatarError('');
    try {
      await axios.delete('/api/settings/avatar');
      updateUser({ avatar: '' });
    } catch {
      setAvatarError('Failed to remove avatar');
    }
  };

  // ── Password change ───────────────────────────────────────────────────────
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

  // ── Toggle a notification pref ──────────────────────────────────────────
  const toggleNotif = async (key) => {
    const newVal = !notifs[key];
    setNotifs(prev => ({ ...prev, [key]: newVal }));
    setNotifsSaving(key);
    try {
      await axios.put('/api/settings/notifications', { [key]: newVal });
    } catch {
      // Revert on failure
      setNotifs(prev => ({ ...prev, [key]: !newVal }));
    } finally {
      setNotifsSaving(null);
    }
  };

  // ── Delete account ────────────────────────────────────────────────────────
  const openDeleteModal = () => {
    setShowDeleteModal(true);
    setDeleteConfirmText('');
    setDeletePassword('');
    setDeleteError('');
  };

  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setDeleteConfirmText('');
    setDeletePassword('');
    setDeleteError('');
  };

  const confirmDelete = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    if (!deletePassword) {
      setDeleteError('Password is required');
      return;
    }

    setDeleteLoading(true);
    setDeleteError('');
    try {
      await axios.delete('/api/settings/account', { data: { password: deletePassword } });
      // Fully clear auth state and redirect
      logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete account');
    } finally {
      setDeleteLoading(false);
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
        <div className="card settings-card">
          <h2 className="settings-section-title">Profile</h2>
          {profileLoading ? (
            <p className="settings-loading">Loading profile...</p>
          ) : (
            <form onSubmit={saveProfile} className="settings-form">
              <div className="settings-avatar-row">
                <Avatar
                  avatar={user?.avatar}
                  name={profile.name}
                  size={56}
                  className="settings-avatar"
                  imgClassName="settings-avatar-img"
                />
                <div>
                  <div className="settings-avatar-name">{profile.name}</div>
                  <div className="settings-avatar-email">{profile.email}</div>
                  <div className="settings-avatar-actions">
                    <button
                      type="button"
                      className="settings-avatar-btn"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={avatarUploading}
                    >
                      {avatarUploading ? 'Uploading...' : user?.avatar ? 'Change photo' : 'Upload photo'}
                    </button>
                    {user?.avatar && (
                      <button
                        type="button"
                        className="settings-avatar-btn settings-avatar-btn--remove"
                        onClick={removeAvatar}
                      >
                        Remove
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={handleAvatarChange}
                      style={{ display: 'none' }}
                    />
                  </div>
                  {avatarError && <p className="settings-error settings-avatar-error">{avatarError}</p>}
                </div>
              </div>

              <label>Full Name</label>
              <input
                value={profile.name}
                onChange={e => setProfile({ ...profile, name: e.target.value })}
                className="settings-input"
                placeholder="Your name"
                maxLength={100}
                required
              />

              <label>Email Address</label>
              <input
                type="email"
                value={profile.email}
                onChange={e => setProfile({ ...profile, email: e.target.value })}
                className="settings-input"
                placeholder="you@example.com"
                maxLength={254}
                required
              />

              {profileError   && <p className="settings-error">{profileError}</p>}
              {profileSuccess && <p className="settings-success">{profileSuccess}</p>}

              <button type="submit" className="btn btn-primary settings-save-btn" disabled={profileSaving}>
                {profileSaving ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          )}
        </div>

        {/* ── Password ── */}
        <div className="card settings-card">
          <h2 className="settings-section-title">Change Password</h2>
          <form onSubmit={savePassword} className="settings-form">
            <label>Current Password</label>
            <input
              type="password"
              value={passwords.current}
              onChange={e => setPasswords({ ...passwords, current: e.target.value })}
              className="settings-input"
              placeholder="Enter current password"
              required
            />

            <label>New Password</label>
            <input
              type="password"
              value={passwords.next}
              onChange={e => setPasswords({ ...passwords, next: e.target.value })}
              className="settings-input"
              placeholder="At least 6 characters"
              minLength={6}
              required
            />

            <label>Confirm New Password</label>
            <input
              type="password"
              value={passwords.confirm}
              onChange={e => setPasswords({ ...passwords, confirm: e.target.value })}
              className="settings-input"
              placeholder="Repeat new password"
              required
            />

            {passwordError   && <p className="settings-error">{passwordError}</p>}
            {passwordSuccess && <p className="settings-success">{passwordSuccess}</p>}

            <button type="submit" className="btn btn-primary settings-save-btn" disabled={passwordSaving}>
              {passwordSaving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* ── Notifications ── */}
        <div className="card settings-card">
          <h2 className="settings-section-title">Email Notifications</h2>
          {notifsLoading ? (
            <p className="settings-loading">Loading preferences...</p>
          ) : (
            <div className="settings-toggles">
              {[
                { key: 'messageEmails',       label: 'New message emails',    desc: 'Get notified when someone sends you a message' },
                { key: 'dueReminderEmails',   label: 'Due date reminders',   desc: 'Receive a reminder 24 hours before a project is due' },
                { key: 'weeklySummaryEmails', label: 'Weekly summary',       desc: 'Stats overview email every Monday morning' },
              ].map(({ key, label, desc }) => (
                <div key={key} className="settings-toggle-row">
                  <div>
                    <div className="settings-toggle-label">{label}</div>
                    <div className="settings-toggle-desc">{desc}</div>
                  </div>
                  <button
                    className={`toggle-btn${notifs[key] ? ' toggle-btn--on' : ''}${notifsSaving === key ? ' toggle-btn--saving' : ''}`}
                    onClick={() => toggleNotif(key)}
                    disabled={notifsSaving === key}
                    type="button"
                  >
                    <span className="toggle-thumb" />
                  </button>
                </div>
              ))}

              {/* Push — placeholder */}
              <div className="settings-toggle-row">
                <div>
                  <div className="settings-toggle-label">
                    Push notifications
                    <span className="settings-demo-badge">coming soon</span>
                  </div>
                  <div className="settings-toggle-desc">Browser push alerts (not yet available)</div>
                </div>
                <button
                  className={`toggle-btn${pushEnabled ? ' toggle-btn--on' : ''}`}
                  onClick={() => setPushEnabled(v => !v)}
                  type="button"
                  disabled
                >
                  <span className="toggle-thumb" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── Danger zone ── */}
        <div className="card settings-danger-card">
          <h2 className="settings-section-title settings-danger-title">Danger Zone</h2>
          <p className="settings-danger-desc">
            Permanently delete your account and all associated data. This action cannot be undone.
          </p>
          <button className="btn settings-danger-btn" onClick={openDeleteModal}>
            Delete Account
          </button>
        </div>

      </div>

      {/* ── Delete account modal ── */}
      {showDeleteModal && (
        <div className="modal-overlay" onClick={closeDeleteModal}>
          <div className="modal-content modal-danger" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title modal-title--danger">Delete Account</h2>

            <div className="modal-warning">
              <p><strong>This will permanently delete:</strong></p>
              <ul>
                <li>Your account and profile</li>
                <li>All your projects</li>
                <li>All your tasks</li>
                <li>All your messages and conversations</li>
                <li>Your profile photo</li>
              </ul>
              <p className="modal-warning-final">This action cannot be undone.</p>
            </div>

            <label className="modal-label">
              Type <strong>DELETE</strong> to confirm
            </label>
            <input
              className="settings-input modal-input"
              value={deleteConfirmText}
              onChange={e => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              spellCheck={false}
            />

            <label className="modal-label">Enter your password</label>
            <input
              type="password"
              className="settings-input modal-input"
              value={deletePassword}
              onChange={e => setDeletePassword(e.target.value)}
              placeholder="Current password"
            />

            {deleteError && <p className="settings-error">{deleteError}</p>}

            <div className="modal-actions">
              <button
                className="btn settings-danger-btn modal-delete-btn"
                onClick={confirmDelete}
                disabled={deleteConfirmText !== 'DELETE' || !deletePassword || deleteLoading}
              >
                {deleteLoading ? 'Deleting...' : 'Permanently Delete Account'}
              </button>
              <button className="btn modal-cancel-btn" onClick={closeDeleteModal}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
