import React, { useState } from 'react';
import { Crown, Lock, Plus, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { api } from '../api.js';

const AVATARS = ['👑', '🌻', '🌙', '🦊', '🐻', '🌸', '🌊', '☕', '✨', '🎧'];
const COLORS = ['#d96b43', '#3d5a80', '#2a9d8f', '#b56576', '#6d597a', '#e09f3e'];

export default function Onboarding({ status, onAuthenticated }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Admin setup state
  const [spaceName, setSpaceName] = useState('Our Private Circle');
  const [adminName, setAdminName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPin, setAdminPin] = useState('');
  const [adminAvatar, setAdminAvatar] = useState('👑');
  const [adminColor, setAdminColor] = useState('#d96b43');
  const [initialMembers, setInitialMembers] = useState([]);

  // Login state
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');

  const addInitialMemberRow = () => {
    setInitialMembers((prev) => [
      ...prev,
      {
        name: '',
        username: '',
        email: '',
        pin: '',
        avatar: AVATARS[(prev.length + 2) % AVATARS.length],
        accentColor: COLORS[(prev.length + 1) % COLORS.length],
      },
    ]);
  };

  const updateMemberRow = (idx, field, value) => {
    setInitialMembers((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  const removeMemberRow = (idx) => {
    setInitialMembers((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSetup = async (e) => {
    e.preventDefault();
    setError('');
    if (!adminName.trim() || !adminUsername.trim() || !adminPin.trim()) {
      setError('Main admin name, username, and passcode are required.');
      return;
    }
    const validMembers = initialMembers.filter((m) => m.name.trim() || m.username.trim());
    for (const m of validMembers) {
      if (!m.name.trim() || !m.username.trim() || !m.pin.trim()) {
        setError('Each added member must have a name, username, and passcode.');
        return;
      }
    }

    setLoading(true);
    try {
      const data = await api.setupSpace({
        spaceName,
        admin: {
          name: adminName,
          username: adminUsername,
          email: adminEmail,
          pin: adminPin,
          avatar: adminAvatar,
          accentColor: adminColor,
        },
        initialMembers: validMembers,
      });
      onAuthenticated(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !pin.trim()) {
      setError('Please enter your username and passcode.');
      return;
    }
    setLoading(true);
    try {
      const data = await api.login({ username: username.trim(), pin });
      onAuthenticated(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!status.initialized) {
    return (
      <div className="auth-wrap">
        <div className="card auth-card" style={{ maxWidth: 680 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <div className="brand-badge">
              <Crown size={20} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Initialize Private Circle</h1>
              <div className="brand-sub">
                Set up the Main Admin account &amp; decide who gets access to your shared hub
              </div>
            </div>
          </div>

          {error && <div className="alert-error">{error}</div>}

          <form onSubmit={handleSetup} style={{ marginTop: 18, display: 'grid', gap: 16 }}>
            <div>
              <label className="label">Workspace / Circle Name</label>
              <input
                className="input"
                value={spaceName}
                onChange={(e) => setSpaceName(e.target.value)}
                placeholder="Our Private Circle"
              />
            </div>

            <div className="study-item" style={{ padding: 16 }}>
              <div style={{ fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Crown size={16} color="var(--primary)" /> Main Person (Admin)
              </div>
              <div className="day-grid" style={{ gap: 10 }}>
                <div>
                  <label className="label">Full Name</label>
                  <input
                    className="input"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="label">Login Username</label>
                  <input
                    className="input"
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="e.g. jange"
                  />
                </div>
              </div>
              <div className="day-grid" style={{ gap: 10, marginTop: 10 }}>
                <div>
                  <label className="label">Email (optional)</label>
                  <input
                    className="input"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label className="label">Passcode / Password</label>
                  <input
                    className="input"
                    type="password"
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value)}
                    placeholder="At least 3 characters"
                  />
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <label className="label">Avatar &amp; Accent Color</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  {AVATARS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      className={`mood-pill ${adminAvatar === a ? 'active' : ''}`}
                      onClick={() => setAdminAvatar(a)}
                      style={{ padding: '4px 8px' }}
                    >
                      {a}
                    </button>
                  ))}
                  <span style={{ width: 12 }} />
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAdminColor(c)}
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        background: c,
                        border: adminColor === c ? '3px solid var(--text)' : '2px solid transparent',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="study-item" style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                  Approved Members (Optional — you can also add them later in Settings)
                </div>
                <button type="button" className="btn btn-soft btn-sm" onClick={addInitialMemberRow}>
                  <Plus size={14} /> Add Member
                </button>
              </div>
              {initialMembers.length === 0 && (
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Only you (Admin) will have access initially. Click &ldquo;Add Member&rdquo; to invite specialized people now or manage them anytime in Settings.
                </div>
              )}
              <div style={{ display: 'grid', gap: 10 }}>
                {initialMembers.map((m, idx) => (
                  <div key={idx} className="task-item" style={{ display: 'grid', gap: 8, padding: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>Member #{idx + 1}</span>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => removeMemberRow(idx)}
                        title="Remove"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                      <input
                        className="input"
                        placeholder="Name"
                        value={m.name}
                        onChange={(e) => updateMemberRow(idx, 'name', e.target.value)}
                      />
                      <input
                        className="input"
                        placeholder="Username"
                        value={m.username}
                        onChange={(e) => updateMemberRow(idx, 'username', e.target.value)}
                      />
                      <input
                        className="input"
                        type="password"
                        placeholder="Passcode"
                        value={m.pin}
                        onChange={(e) => updateMemberRow(idx, 'pin', e.target.value)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              <ShieldCheck size={16} />
              {loading ? 'Creating Private Circle...' : 'Create Space & Sign In as Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card" style={{ maxWidth: 440 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div className="brand-badge">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.45rem' }}>{status.space?.name || 'Private Circle'}</h1>
            <div className="brand-sub">Invite-only access · Approved members only</div>
          </div>
        </div>

        <div
          style={{
            padding: '10px 12px',
            borderRadius: 12,
            background: 'var(--primary-soft)',
            fontSize: '0.84rem',
            marginBottom: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <UserCheck size={16} color="var(--primary)" style={{ flexShrink: 0 }} />
          <span>
            Only specialized people approved by the main admin can sign in. No public registration.
          </span>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleLogin} style={{ display: 'grid', gap: 14 }}>
          <div>
            <label className="label">Username</label>
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your approved username"
              autoFocus
            />
          </div>

          <div>
            <label className="label">Passcode / Password</label>
            <input
              className="input"
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter your passcode"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            <Lock size={15} /> {loading ? 'Verifying Access...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
