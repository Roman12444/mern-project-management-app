import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LayoutDashboard, FolderKanban, CheckSquare, MessageSquare, BarChart3, Settings, LogOut, PanelLeftClose, PanelLeft, Menu, X } from 'lucide-react';
import Avatar from './Avatar';
import './Layout.css';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/projects',  label: 'Projects',  Icon: FolderKanban },
  { to: '/tasks',     label: 'Tasks',     Icon: CheckSquare },
  { to: '/messages',  label: 'Messages',  Icon: MessageSquare },
  { to: '/reports',   label: 'Reports',   Icon: BarChart3 },
  { to: '/settings',  label: 'Settings',  Icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className={`layout${collapsed ? ' layout--collapsed' : ''}${mobileOpen ? ' layout--mobile-open' : ''}`}>
      {/* Mobile hamburger */}
      <button
        className="mobile-hamburger"
        onClick={() => setMobileOpen(true)}
        aria-label="Open menu"
      >
        <Menu size={22} />
      </button>

      {/* Overlay for mobile drawer */}
      {mobileOpen && (
        <div className="sidebar-overlay" onClick={() => setMobileOpen(false)} />
      )}

      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="sidebar-logo">{collapsed ? 'P' : 'ProjectHub'}</div>
          <button
            className="sidebar-toggle"
            onClick={() => setCollapsed(c => !c)}
            title="Toggle sidebar"
          >
            {collapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `sidebar-link${isActive ? ' sidebar-link--active' : ''}`}
            >
              <span className="sidebar-icon"><Icon size={18} strokeWidth={1.8} /></span>
              {!collapsed && <span className="sidebar-label">{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <Avatar
              avatar={user?.avatar}
              name={user?.name}
              size={34}
              className="sidebar-avatar"
              imgClassName="sidebar-avatar-img"
            />
            {!collapsed && (
              <div className="sidebar-user-info">
                <span className="sidebar-user-name">{user?.name}</span>
                <span className="sidebar-user-email">{user?.email}</span>
              </div>
            )}
          </div>
          <button onClick={handleLogout} className="sidebar-logout" title="Logout">
            {collapsed ? <LogOut size={16} /> : <><LogOut size={14} style={{ marginRight: 6 }} /> Logout</>}
          </button>
        </div>
      </aside>

      <main className="layout-main">
        <Outlet />
      </main>
    </div>
  );
}
