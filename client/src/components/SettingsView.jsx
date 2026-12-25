import React, { useEffect, useState } from 'react';
import { Crown, Download, Save, ShieldCheck, Trash2, UserCheck, UserPlus, UserX } from 'lucide-react';
import { api } from '../api.js';

const AVATARS = ['👑', '🌻', '🌙', '🦊', '🐻', '🌸', '🌊', '☕', '✨', '🎧'];
const COLORS = ['#d96b43', '#3d5a80', '#2a9d8f', '#b56576', '#6d597a', '#e09f3e'];

export default function SettingsView({ currentUser, space, onUpdated }) {
  const isAdmin = currentUser.role === 'admin';

  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email || '');
  const [avatar, setAvatar] = useState(currentUser.avatar);
  const [accentColor, setAccentColor] = useState(currentUser.accent_color);
  const [newPin, setNewPin] = useState('');
  const [spaceName, setSpaceName] = useState(space.name);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Admin member management state
  const [members, setMembers] = useState([]);
  const [mName, setMName] = useState('');
  const [mUsername, setMUsername] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mPin, setMPin] = useState('');
  const [mRole, setMRole] = useState('member');
  const [mAvatar, setMAvatar] = useState('🌸');
  const [mColor, setMColor] = useState('#3d5a80');
  const [adminMsg, setAdminMsg] = useState('');
  const [adminErr, setAdminErr] = useState('');

  const loadMembers = async () => {
    if (!isAdmin) return;
    try {
      const res = await api.adminListMembers();
      setMembers(res.members || []);
    } catch (err) {
      setAdminErr(err.message);
    }
  };

  useEffect(() => {
    loadMembers();
  }, [isAdmin]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const profRes = await api.updateProfile({
        name,
        email,
        avatar,
        accent_color: accentColor,
        newPin: newPin.trim() || undefined,
      });
      let nextSpace = space;
      if (isAdmin && spaceName.trim() && spaceName.trim() !== space.name) {
        const spaceRes = await api.updateSpace(spaceName.trim());
        nextSpace = spaceRes.space;
      }
      setNewPin('');
      onUpdated({
        currentUser: profRes.currentUser,
        users: profRes.users,
        space: nextSpace,
      });
      setMessage('Settings saved!');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setAdminMsg('');
    setAdminErr('');
    if (!mName.trim() || !mUsername.trim() || !mPin.trim()) {
      setAdminErr('Name, username, and passcode are required.');
      return;
    }
    try {
      const res = await api.adminAddMember({
        name: mName.trim(),
        username: mUsername.trim(),
        email: mEmail.trim(),
        pin: mPin.trim(),
        role: mRole,
        avatar: mAvatar,
        accent_color: mColor,
      });
      setMName('');
      setMUsername('');
      setMEmail('');
      setMPin('');
      await loadMembers();
      onUpdated({ currentUser, space, users: res.users });
      setAdminMsg(`Approved member "${res.member.name}" (@${res.member.username}) added!`);
    } catch (err) {
      setAdminErr(err.message);
    }
  };

  const handleToggleAccess = async (member) => {
    setAdminErr('');
    setAdminMsg('');
    try {
      const res = await api.adminUpdateMember(member.id, { is_active: !member.is_active });
      await loadMembers();
      onUpdated({ currentUser, space, users: res.users });
      setAdminMsg(
        res.member.is_active
          ? `Restored access for ${res.member.name}.`
          : `Revoked access for ${res.member.name}.`
      );
    } catch (err) {
      setAdminErr(err.message);
    }
  };

  const handleDeleteMember = async (member) => {
    setAdminErr('');
    setAdminMsg('');
    try {
      const res = await api.adminDeleteMember(member.id);
      await loadMembers();
      onUpdated({ currentUser, space, users: res.users });
      setAdminMsg(`Removed ${member.name} from the circle.`);
    } catch (err) {
      setAdminErr(err.message);
    }
  };

  const handleExport = async () => {
    const data = await api.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'grid', gap: 18, maxWidth: 820 }}>
      {isAdmin && (
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Crown size={20} color="var(--primary)" /> Access Control (Main Admin)
              </h2>
              <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                Only people you approve here can sign in to this website. You can grant, revoke, or remove access anytime.
              </p>
            </div>
            <span className="tag-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <ShieldCheck size={13} /> Admin Only
            </span>
          </div>

          {adminMsg && <div className="alert-success">{adminMsg}</div>}
          {adminErr && <div className="alert-error">{adminErr}</div>}

          <form onSubmit={handleAddMember} className="study-item" style={{ padding: 14, display: 'grid', gap: 10, marginTop: 10 }}>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <UserPlus size={15} /> Approve &amp; Add Specialized Member
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
              <input
                className="input"
                placeholder="Full Name"
                value={mName}
                onChange={(e) => setMName(e.target.value)}
              />
              <input
                className="input"
                placeholder="Login Username"
                value={mUsername}
                onChange={(e) => setMUsername(e.target.value)}
              />
              <input
                className="input"
                type="email"
                placeholder="Email (optional)"
                value={mEmail}
                onChange={(e) => setMEmail(e.target.value)}
              />
              <input
                className="input"
                type="password"
                placeholder="Initial Passcode"
                value={mPin}
                onChange={(e) => setMPin(e.target.value)}
              />
              <select className="input" value={mRole} onChange={(e) => setMRole(e.target.value)}>
                <option value="member">Member</option>
                <option value="admin">Co-Admin</option>
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                {AVATARS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    className={`mood-pill ${mAvatar === a ? 'active' : ''}`}
                    onClick={() => setMAvatar(a)}
                    style={{ padding: '3px 7px' }}
                  >
                    {a}
                  </button>
                ))}
                <span style={{ width: 8 }} />
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setMColor(c)}
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: c,
                      border: mColor === c ? '2px solid var(--text)' : '2px solid transparent',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                <UserPlus size={14} /> Grant Access
              </button>
            </div>
          </form>

          <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
            {members.map((m) => (
              <div
                key={m.id}
                className="task-item"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  gap: 10,
                  flexWrap: 'wrap',
                  opacity: m.is_active ? 1 : 0.65,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="user-avatar" style={{ background: `${m.accent_color}25` }}>
                    {m.avatar}
                  </span>
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {m.name}{' '}
                      <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        @{m.username}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {m.role === 'admin' ? 'Admin' : 'Member'} ·{' '}
                      {m.is_active ? 'Active Access' : 'Access Revoked'}
                      {m.email ? ` · ${m.email}` : ''}
                    </div>
                  </div>
                </div>

                {m.id !== currentUser.id && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => handleToggleAccess(m)}
                    >
                      {m.is_active ? (
                        <>
                          <UserX size={14} /> Revoke Access
                        </>
                      ) : (
                        <>
                          <UserCheck size={14} /> Restore Access
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => handleDeleteMember(m)}
                      title="Delete member"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.35rem' }}>Profile &amp; Space Settings</h2>
        {message && <div className="alert-success">{message}</div>}
        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: 14 }}>
          {isAdmin && (
            <div>
              <label className="label">Shared Space Name</label>
              <input
                className="input"
                value={spaceName}
                onChange={(e) => setSpaceName(e.target.value)}
              />
            </div>
          )}

          <div className="day-grid" style={{ gap: 10 }}>
            <div>
              <label className="label">Your Display Name</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label">Email (optional)</label>
              <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="label">Avatar</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {AVATARS.map((a) => (
                <button
                  key={a}
                  type="button"
                  className={`mood-pill ${avatar === a ? 'active' : ''}`}
                  onClick={() => setAvatar(a)}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Accent Color</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAccentColor(c)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: c,
                    border: accentColor === c ? '3px solid var(--text)' : '2px solid transparent',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="label">Change Passcode (leave blank to keep current)</label>
            <input
              className="input"
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="New passcode..."
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ justifySelf: 'start' }}>
            <Save size={15} /> Save Settings
          </button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 8px' }}>Backup &amp; Export</h3>
        <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
          Download a complete JSON backup of all daily logs, connected profiles, and internal-only private posts.
        </p>
        <button className="btn btn-soft" onClick={handleExport}>
          <Download size={15} /> Download JSON Backup
        </button>
      </div>
    </div>
  );
}
