import React, { useEffect, useState } from 'react';
import {
  Calendar,
  BookHeart,
  Search,
  Settings,
  LogOut,
  Moon,
  Sun,
  ShieldCheck,
  Link2,
  Lock,
  LayoutDashboard,
  Image as ImageIcon,
} from 'lucide-react';
import { api, getToken, setToken } from './api.js';
import Onboarding from './components/Onboarding.jsx';
import DashboardView from './components/DashboardView.jsx';
import DayView from './components/DayView.jsx';
import CalendarView from './components/CalendarView.jsx';
import SearchView from './components/SearchView.jsx';
import SettingsView from './components/SettingsView.jsx';
import ProfilesView from './components/ProfilesView.jsx';
import PrivateFeedView from './components/PrivateFeedView.jsx';
import MediaVaultView from './components/MediaVaultView.jsx';

function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [spaceStatus, setSpaceStatus] = useState(null);
  const [session, setSession] = useState(null); // { space, currentUser, users }
  const [tab, setTab] = useState('dashboard');
  const [selectedDate, setSelectedDate] = useState(getLocalTodayIso);
  const [theme, setTheme] = useState(() => localStorage.getItem('dt_theme') || 'light');

  const todayIso = getLocalTodayIso();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('dt_theme', theme);
  }, [theme]);

  useEffect(() => {
    async function init() {
      try {
        const status = await api.spaceStatus();
        setSpaceStatus(status);
        if (status.initialized && getToken()) {
          try {
            const me = await api.me();
            setSession(me);
          } catch {
            setToken(null);
          }
        }
      } finally {
        setBooting(false);
      }
    }
    init();
  }, []);

  const handleAuthenticated = (data) => {
    setToken(data.token);
    setSession({ space: data.space, currentUser: data.currentUser, users: data.users });
    setSpaceStatus({ initialized: true, space: data.space });
  };

  const handleLogout = () => {
    setToken(null);
    setSession(null);
  };

  if (booting) {
    return (
      <div className="auth-wrap">
        <div className="card empty-state">Loading your Private Circle...</div>
      </div>
    );
  }

  if (!session) {
    return (
      <Onboarding
        status={spaceStatus || { initialized: false, space: null }}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-badge">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h1 className="brand-title">{session.space.name}</h1>
              <div className="brand-sub">
                {session.users.length} approved member{session.users.length === 1 ? '' : 's'} ·{' '}
                {session.users.slice(0, 4).map((u) => `${u.avatar} ${u.name}`).join(' · ')}
                {session.users.length > 4 ? ` +${session.users.length - 4}` : ''}
              </div>
            </div>
          </div>

          <nav className="nav-pills">
            <button
              className={`nav-pill ${tab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setTab('dashboard')}
            >
              <LayoutDashboard size={15} /> Dashboard
            </button>
            <button
              className={`nav-pill ${tab === 'today' ? 'active' : ''}`}
              onClick={() => setTab('today')}
            >
              <BookHeart size={15} /> Daily Log
            </button>
            <button
              className={`nav-pill ${tab === 'private' ? 'active' : ''}`}
              onClick={() => setTab('private')}
            >
              <Lock size={15} /> Private Feed
            </button>
            <button
              className={`nav-pill ${tab === 'gallery' ? 'active' : ''}`}
              onClick={() => setTab('gallery')}
            >
              <ImageIcon size={15} /> Gallery
            </button>
            <button
              className={`nav-pill ${tab === 'profiles' ? 'active' : ''}`}
              onClick={() => setTab('profiles')}
            >
              <Link2 size={15} /> Profiles
            </button>
            <button
              className={`nav-pill ${tab === 'calendar' ? 'active' : ''}`}
              onClick={() => setTab('calendar')}
            >
              <Calendar size={15} /> Calendar
            </button>
            <button
              className={`nav-pill ${tab === 'search' ? 'active' : ''}`}
              onClick={() => setTab('search')}
            >
              <Search size={15} /> Search
            </button>
            <button
              className={`nav-pill ${tab === 'settings' ? 'active' : ''}`}
              onClick={() => setTab('settings')}
            >
              <Settings size={15} /> {session.currentUser.role === 'admin' ? 'Admin & Settings' : 'Settings'}
            </button>
          </nav>

          <div className="topbar-actions">
            <div className="user-chip">
              <span
                className="user-avatar"
                style={{ background: `${session.currentUser.accent_color}25` }}
              >
                {session.currentUser.avatar}
              </span>
              <span>{session.currentUser.name}</span>
            </div>

            <button
              className="icon-btn"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              title="Toggle theme"
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            <button className="icon-btn" onClick={handleLogout} title="Log out">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {tab === 'dashboard' && (
          <DashboardView
            currentUser={session.currentUser}
            users={session.users}
            onSelectDate={setSelectedDate}
            onNavigateTab={setTab}
          />
        )}
        {tab === 'today' && (
          <DayView
            date={selectedDate}
            onChangeDate={setSelectedDate}
            todayIso={todayIso}
            currentUser={session.currentUser}
          />
        )}
        {tab === 'private' && <PrivateFeedView currentUser={session.currentUser} />}
        {tab === 'gallery' && (
          <MediaVaultView
            currentUser={session.currentUser}
            onSelectDate={(d) => {
              setSelectedDate(d);
              setTab('today');
            }}
          />
        )}
        {tab === 'profiles' && <ProfilesView currentUser={session.currentUser} />}
        {tab === 'calendar' && (
          <CalendarView
            users={session.users}
            todayIso={todayIso}
            onSelectDate={(d) => {
              setSelectedDate(d);
              setTab('today');
            }}
          />
        )}
        {tab === 'search' && (
          <SearchView
            users={session.users}
            onSelectDate={(d) => {
              setSelectedDate(d);
              setTab('today');
            }}
          />
        )}
        {tab === 'settings' && (
          <SettingsView
            currentUser={session.currentUser}
            space={session.space}
            onUpdated={(next) => setSession(next)}
          />
        )}
      </main>
    </div>
  );
}
