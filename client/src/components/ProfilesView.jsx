import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Code2,
  ExternalLink,
  Flame,
  Globe,
  Link2,
  Linkedin,
  Lock,
  RefreshCw,
  Shield,
  Star,
  Terminal,
  Trash2,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { api } from '../api.js';

const PLATFORMS = [
  { id: 'leetcode', label: 'LeetCode', placeholder: 'e.g. neetcoder', syncable: true },
  { id: 'linkedin', label: 'LinkedIn', placeholder: 'e.g. john-doe or full URL', syncable: false },
  { id: 'github', label: 'GitHub', placeholder: 'e.g. octocat', syncable: true },
  { id: 'codeforces', label: 'Codeforces', placeholder: 'e.g. tourist', syncable: true },
  { id: 'hackerrank', label: 'HackerRank', placeholder: 'username', syncable: false },
  { id: 'gfg', label: 'GeeksforGeeks', placeholder: 'username', syncable: false },
  { id: 'x', label: 'X / Twitter', placeholder: '@handle', syncable: false },
  { id: 'portfolio', label: 'Portfolio / Blog', placeholder: 'https://...', syncable: false },
  { id: 'custom', label: 'Other Platform', placeholder: 'handle or URL', syncable: false },
];

const METRIC_OPTIONS = [
  { id: 'activityScore', label: 'All Activity', color: '#d96b43' },
  { id: 'tasksDone', label: 'Tasks Done', color: '#2f855a' },
  { id: 'studiesCount', label: 'Studies', color: '#3d5a80' },
  { id: 'learnedCount', label: 'Learnings', color: '#b56576' },
];

function PlatformIcon({ platform }) {
  if (platform === 'linkedin') return <Linkedin size={16} />;
  if (['leetcode', 'codeforces', 'hackerrank', 'gfg'].includes(platform)) {
    return <Code2 size={16} />;
  }
  if (platform === 'github') return <Terminal size={16} />;
  return <Globe size={16} />;
}

function StatsBadges({ account }) {
  const s = account.stats || {};
  if (account.platform === 'leetcode' && s.total_solved !== undefined) {
    return (
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        <span className="tag-chip" style={{ fontWeight: 700 }}>
          Solved: {s.total_solved}
        </span>
        <span className="tag-chip" style={{ color: '#2f855a' }}>Easy: {s.easy_solved ?? 0}</span>
        <span className="tag-chip" style={{ color: '#d97706' }}>Med: {s.medium_solved ?? 0}</span>
        <span className="tag-chip" style={{ color: '#dc2626' }}>Hard: {s.hard_solved ?? 0}</span>
      </div>
    );
  }
  if (account.platform === 'github' && s.public_repos !== undefined) {
    return (
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        <span className="tag-chip">Repos: {s.public_repos}</span>
        <span className="tag-chip">Followers: {s.followers}</span>
        {s.total_stars !== undefined && <span className="tag-chip">Stars: {s.total_stars}</span>}
      </div>
    );
  }
  if (account.platform === 'codeforces' && s.rating !== undefined) {
    return (
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        <span className="tag-chip">Rating: {s.rating}</span>
        <span className="tag-chip">Max: {s.max_rating}</span>
        <span className="tag-chip">{s.rank}</span>
      </div>
    );
  }
  return null;
}

function InteractiveActivityChart({ timeline, metric, accentColor }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const meta = METRIC_OPTIONS.find((m) => m.id === metric) || METRIC_OPTIONS[0];
  const barColor = metric === 'activityScore' ? accentColor || meta.color : meta.color;

  const maxVal = Math.max(1, ...timeline.map((d) => Number(d[metric] || 0)));
  const width = 680;
  const height = 190;
  const padLeft = 28;
  const padBottom = 26;
  const padTop = 14;
  const chartW = width - padLeft - 10;
  const chartH = height - padTop - padBottom;
  const step = chartW / Math.max(1, timeline.length);
  const barW = Math.max(6, Math.min(24, step * 0.65));

  const hovered = hoveredIdx !== null ? timeline[hoveredIdx] : null;

  return (
    <div style={{ position: 'relative' }}>
      <div
        style={{
          minHeight: 28,
          marginBottom: 6,
          fontSize: '0.84rem',
          color: 'var(--text-muted)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        {hovered ? (
          <span>
            <strong style={{ color: 'var(--text)' }}>{hovered.date}</strong> ·{' '}
            {meta.label}: <strong>{hovered[metric]}</strong> · Tasks: {hovered.tasksDone}/{hovered.tasksTotal} · Studies: {hovered.studiesCount} · Learned: {hovered.learnedCount}
            {hovered.mood ? ` · ${hovered.mood}` : ''}
          </span>
        ) : (
          <span>Hover over any bar to inspect daily details</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
      >
        {[0, 0.5, 1].map((frac) => {
          const y = padTop + chartH * (1 - frac);
          const val = Math.round(maxVal * frac);
          return (
            <g key={frac}>
              <line
                x1={padLeft}
                x2={width - 10}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <text x={padLeft - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                {val}
              </text>
            </g>
          );
        })}

        {timeline.map((d, idx) => {
          const val = Number(d[metric] || 0);
          const barH = val > 0 ? Math.max(4, (val / maxVal) * chartH) : 2;
          const x = padLeft + idx * step + (step - barW) / 2;
          const y = padTop + chartH - barH;
          const isHovered = hoveredIdx === idx;
          const showLabel =
            timeline.length <= 14 || idx === 0 || idx === timeline.length - 1 || idx % 5 === 0;

          return (
            <g
              key={d.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={padLeft + idx * step}
                y={padTop}
                width={step}
                height={chartH}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={4}
                fill={val > 0 ? barColor : 'var(--border)'}
                opacity={isHovered ? 1 : val > 0 ? 0.85 : 0.45}
              />
              {showLabel && (
                <text
                  x={x + barW / 2}
                  y={height - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--text-muted)"
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function InteractiveDonut({ segments, centerLabel, centerValue }) {
  const [hovered, setHovered] = useState(null);
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
      <svg width="144" height="144" viewBox="0 0 144 144" style={{ flexShrink: 0 }}>
        <circle cx="72" cy="72" r={radius} fill="none" stroke="var(--border)" strokeWidth="16" />
        {total > 0 &&
          segments.map((seg) => {
            const dash = (seg.value / total) * circumference;
            const currentOffset = offset;
            offset += dash;
            const isActive = hovered === seg.label;
            return (
              <circle
                key={seg.label}
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? 20 : 16}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-currentOffset}
                transform="rotate(-90 72 72)"
                style={{ transition: 'stroke-width 0.15s ease', cursor: 'pointer' }}
                onMouseEnter={() => setHovered(seg.label)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
        <text x="72" y="68" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--text)">
          {hovered
            ? segments.find((s) => s.label === hovered)?.value ?? centerValue
            : centerValue}
        </text>
        <text x="72" y="86" textAnchor="middle" fontSize="11" fill="var(--text-muted)">
          {hovered || centerLabel}
        </text>
      </svg>

      <div style={{ display: 'grid', gap: 8, flex: 1, minWidth: 140 }}>
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div
              key={seg.label}
              onMouseEnter={() => setHovered(seg.label)}
              onMouseLeave={() => setHovered(null)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 10px',
                borderRadius: 10,
                background: hovered === seg.label ? 'var(--surface-muted)' : 'transparent',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: seg.color,
                    display: 'inline-block',
                  }}
                />
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{seg.label}</span>
              </div>
              <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--text)' }}>{seg.value}</strong> ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HorizontalBarList({ items, labelKey, valueKey, color = 'var(--primary)' }) {
  if (!items || items.length === 0) {
    return <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>No data recorded yet.</div>;
  }
  const max = Math.max(1, ...items.map((i) => Number(i[valueKey] || 0)));
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {items.map((item, idx) => {
        const val = Number(item[valueKey] || 0);
        const pct = Math.max(4, Math.round((val / max) * 100));
        return (
          <div key={idx} style={{ display: 'grid', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
              <span style={{ fontWeight: 600 }}>{item[labelKey]}</span>
              <span style={{ color: 'var(--text-muted)' }}>{val}</span>
            </div>
            <div style={{ height: 8, borderRadius: 999, background: 'var(--surface-muted)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: color,
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ProfilesView({ currentUser }) {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingId, setSyncingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Selected member & analytics state
  const [selectedUserId, setSelectedUserId] = useState(currentUser.id);
  const [analyticsDays, setAnalyticsDays] = useState(30);
  const [activeMetric, setActiveMetric] = useState('activityScore');
  const [activePlatformTab, setActivePlatformTab] = useState('overview');
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const dashboardRef = useRef(null);

  // Connect form state
  const [platform, setPlatform] = useState('leetcode');
  const [customLabel, setCustomLabel] = useState('');
  const [handle, setHandle] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [notes, setNotes] = useState('');

  const loadProfiles = async () => {
    try {
      const data = await api.getProfiles();
      setProfiles(data.profiles || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadAnalytics = async (uid = selectedUserId, days = analyticsDays) => {
    setAnalyticsLoading(true);
    try {
      const data = await api.getProfileAnalytics(uid, days);
      setAnalytics(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  useEffect(() => {
    loadAnalytics(selectedUserId, analyticsDays);
  }, [selectedUserId, analyticsDays]);

  const selectedMeta = PLATFORMS.find((p) => p.id === platform) || PLATFORMS[0];

  const handleInspectProfile = (userId, platformTab = 'overview') => {
    setSelectedUserId(userId);
    setActivePlatformTab(platformTab);
    dashboardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    if (!handle.trim() && !profileUrl.trim()) {
      setError('Please enter a username/handle or profile URL.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.upsertAccount({
        platform,
        platform_label: platform === 'custom' ? customLabel.trim() || 'Custom' : selectedMeta.label,
        username_or_handle: handle.trim(),
        profile_url: profileUrl.trim(),
        headline_or_notes: notes.trim(),
        sync: true,
      });
      await Promise.all([loadProfiles(), loadAnalytics(currentUser.id, analyticsDays)]);
      setSelectedUserId(currentUser.id);
      if (['leetcode', 'github', 'codeforces'].includes(platform)) {
        setActivePlatformTab(platform);
      }
      setHandle('');
      setProfileUrl('');
      setNotes('');
      setCustomLabel('');
      if (res.syncResult && res.syncResult.synced === false && res.syncResult.error) {
        setMessage(`Account saved! Note: ${res.syncResult.error}`);
      } else {
        setMessage(`${selectedMeta.label} account connected & synced!`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async (accountId, userId, accPlatform) => {
    setSyncingId(accountId);
    setError('');
    setMessage('');
    try {
      const res = await api.syncAccount(accountId);
      await Promise.all([loadProfiles(), loadAnalytics(userId, analyticsDays)]);
      if (['leetcode', 'github', 'codeforces'].includes(accPlatform)) {
        setSelectedUserId(userId);
        setActivePlatformTab(accPlatform);
      }
      if (res.syncResult?.error) {
        setError(res.syncResult.error);
      } else {
        setMessage('Profile stats synced!');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncingId(null);
    }
  };

  const handleDelete = async (accountId) => {
    setError('');
    try {
      await api.deleteAccount(accountId);
      await Promise.all([loadProfiles(), loadAnalytics(selectedUserId, analyticsDays)]);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return <div className="card empty-state">Loading connected profiles...</div>;
  }

  const leetcodeAcc = analytics?.accounts?.find((a) => a.platform === 'leetcode');
  const githubAcc = analytics?.accounts?.find((a) => a.platform === 'github');
  const codeforcesAcc = analytics?.accounts?.find((a) => a.platform === 'codeforces');

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Member Cards Grid (Click any member or account to open their interactive dashboard) */}
      <div className="day-grid">
        {profiles.map(({ user, accounts }) => {
          const isMe = user.id === currentUser.id;
          const isSelected = user.id === selectedUserId;
          return (
            <div
              key={user.id}
              className="card"
              onClick={() => handleInspectProfile(user.id, 'overview')}
              style={{
                borderTop: `4px solid ${user.accent_color}`,
                cursor: 'pointer',
                outline: isSelected ? `2px solid ${user.accent_color}` : 'none',
                transition: 'transform 0.12s ease',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    className="user-avatar"
                    style={{
                      width: 38,
                      height: 38,
                      fontSize: '1.2rem',
                      background: `${user.accent_color}25`,
                    }}
                  >
                    {user.avatar}
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                      {user.name} {isMe && <span className="tag-chip">You</span>}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      @{user.username} · {user.role === 'admin' ? 'Admin' : 'Member'}
                    </div>
                  </div>
                </div>
                <span className="tag-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <BarChart3 size={12} /> {isSelected ? 'Viewing Analytics' : `${accounts.length} linked`}
                </span>
              </div>

              {accounts.length === 0 ? (
                <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', padding: '10px 0' }}>
                  No external profiles connected yet. Click to view Daily Log analytics.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {accounts.map((acc) => {
                    const canSync = ['leetcode', 'github', 'codeforces'].includes(acc.platform);
                    return (
                      <div
                        key={acc.id}
                        className="study-item"
                        style={{ padding: 12 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleInspectProfile(
                            user.id,
                            canSync ? acc.platform : 'overview'
                          );
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                              <PlatformIcon platform={acc.platform} />
                              <span>{acc.platform_label}</span>
                              {acc.username_or_handle && (
                                <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                                  @{acc.username_or_handle}
                                </span>
                              )}
                            </div>
                            {acc.headline_or_notes && (
                              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: 4 }}>
                                {acc.headline_or_notes}
                              </div>
                            )}
                          </div>

                          <div style={{ display: 'flex', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                            {canSync && (
                              <button
                                className="icon-btn"
                                onClick={() => handleSync(acc.id, user.id, acc.platform)}
                                disabled={syncingId === acc.id}
                                title="Sync live stats"
                              >
                                <RefreshCw size={14} className={syncingId === acc.id ? 'spin' : ''} />
                              </button>
                            )}
                            {acc.profile_url && (
                              <a
                                className="icon-btn"
                                href={acc.profile_url}
                                target="_blank"
                                rel="noreferrer"
                                title="Open profile"
                              >
                                <ExternalLink size={14} />
                              </a>
                            )}
                            {isMe && (
                              <button
                                className="icon-btn"
                                onClick={() => handleDelete(acc.id)}
                                title="Disconnect"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>

                        <StatsBadges account={acc} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Interactive Profile Analytics Dashboard */}
      <div ref={dashboardRef} className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <TrendingUp size={20} color="var(--primary)" />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.35rem' }}>
                {analytics?.user?.avatar} {analytics?.user?.name || 'Member'} — Analytics Dashboard
              </h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Interactive daily activity, learning velocity &amp; connected platform metrics
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                className={`nav-pill ${analyticsDays === d ? 'active' : ''}`}
                onClick={() => setAnalyticsDays(d)}
              >
                {d}D
              </button>
            ))}
          </div>
        </div>

        {/* Platform Analytics Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          <button
            className={`nav-pill ${activePlatformTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActivePlatformTab('overview')}
          >
            <Activity size={14} /> Overview &amp; Daily Activity
          </button>
          <button
            className={`nav-pill ${activePlatformTab === 'leetcode' ? 'active' : ''}`}
            onClick={() => setActivePlatformTab('leetcode')}
          >
            <Code2 size={14} /> LeetCode {leetcodeAcc ? `(${leetcodeAcc.stats?.total_solved ?? 0})` : ''}
          </button>
          <button
            className={`nav-pill ${activePlatformTab === 'github' ? 'active' : ''}`}
            onClick={() => setActivePlatformTab('github')}
          >
            <Terminal size={14} /> GitHub {githubAcc ? `(${githubAcc.stats?.public_repos ?? 0})` : ''}
          </button>
          <button
            className={`nav-pill ${activePlatformTab === 'codeforces' ? 'active' : ''}`}
            onClick={() => setActivePlatformTab('codeforces')}
          >
            <Award size={14} /> Codeforces {codeforcesAcc?.stats?.rating ? `(${codeforcesAcc.stats.rating})` : ''}
          </button>
        </div>

        {analyticsLoading || !analytics ? (
          <div className="empty-state">Loading analytics...</div>
        ) : (
          <div style={{ display: 'grid', gap: 18 }}>
            {/* KPI Summary Row */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 10,
              }}
            >
              <div className="study-item" style={{ padding: 12 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Flame size={14} color="var(--primary)" /> Current Streak
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4 }}>
                  {analytics.summary.streak} days
                </div>
              </div>

              <div className="study-item" style={{ padding: 12 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <CheckCircle2 size={14} color="#2f855a" /> Tasks Completed
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4 }}>
                  {analytics.summary.tasksDone}/{analytics.summary.tasksTotal}{' '}
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    ({analytics.summary.completionRate}%)
                  </span>
                </div>
              </div>

              <div className="study-item" style={{ padding: 12 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <BookOpen size={14} color="#3d5a80" /> Studies &amp; Learned
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4 }}>
                  {analytics.summary.studiesCount + analytics.summary.learnedCount}
                </div>
              </div>

              <div className="study-item" style={{ padding: 12 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Lock size={14} color="#b56576" /> Private Posts
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4 }}>
                  {analytics.summary.privatePostsCount}
                </div>
              </div>

              <div className="study-item" style={{ padding: 12 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Link2 size={14} color="var(--primary)" /> Linked Accounts
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4 }}>
                  {analytics.summary.connectedCount}
                </div>
              </div>
            </div>

            {activePlatformTab === 'overview' && (
              <>
                <div className="study-item" style={{ padding: 16 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                      marginBottom: 10,
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>
                      {analyticsDays}-Day Activity Trend
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {METRIC_OPTIONS.map((m) => (
                        <button
                          key={m.id}
                          className={`mood-pill ${activeMetric === m.id ? 'active' : ''}`}
                          onClick={() => setActiveMetric(m.id)}
                          style={{ padding: '4px 10px', fontSize: '0.82rem' }}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <InteractiveActivityChart
                    timeline={analytics.timeline}
                    metric={activeMetric}
                    accentColor={analytics.user.accent_color}
                  />
                </div>

                <div className="day-grid">
                  <div className="study-item" style={{ padding: 16 }}>
                    <div style={{ fontWeight: 700, marginBottom: 10 }}>Mood Distribution</div>
                    <HorizontalBarList
                      items={analytics.moodBreakdown}
                      labelKey="mood"
                      valueKey="count"
                      color={analytics.user.accent_color || 'var(--primary)'}
                    />
                  </div>
                  <div className="study-item" style={{ padding: 16 }}>
                    <div style={{ fontWeight: 700, marginBottom: 10 }}>Private Posts by Category</div>
                    <HorizontalBarList
                      items={analytics.postCategories}
                      labelKey="category"
                      valueKey="count"
                      color="#3d5a80"
                    />
                  </div>
                </div>
              </>
            )}

            {activePlatformTab === 'leetcode' && (
              !leetcodeAcc ? (
                <div className="empty-state">
                  No LeetCode account connected for {analytics.user.name} yet. Connect it below to see interactive DSA graphs!
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 16 }}>
                  <div className="day-grid">
                    <div className="study-item" style={{ padding: 16 }}>
                      <div style={{ fontWeight: 700, marginBottom: 12 }}>
                        Problems Solved Breakdown
                        {leetcodeAcc.stats?.ranking ? (
                          <span className="tag-chip" style={{ marginLeft: 8 }}>
                            Rank #{leetcodeAcc.stats.ranking.toLocaleString()}
                          </span>
                        ) : null}
                      </div>
                      <InteractiveDonut
                        centerLabel="Total Solved"
                        centerValue={leetcodeAcc.stats?.total_solved ?? 0}
                        segments={[
                          { label: 'Easy', value: leetcodeAcc.stats?.easy_solved ?? 0, color: '#2f855a' },
                          { label: 'Medium', value: leetcodeAcc.stats?.medium_solved ?? 0, color: '#d97706' },
                          { label: 'Hard', value: leetcodeAcc.stats?.hard_solved ?? 0, color: '#dc2626' },
                        ]}
                      />
                    </div>

                    <div className="study-item" style={{ padding: 16 }}>
                      <div style={{ fontWeight: 700, marginBottom: 12 }}>Top DSA Topics Solved</div>
                      <HorizontalBarList
                        items={leetcodeAcc.stats?.top_topics || []}
                        labelKey="topic"
                        valueKey="solved"
                        color="#d96b43"
                      />
                    </div>
                  </div>

                  {leetcodeAcc.stats?.recent_calendar?.length > 0 && (
                    <div className="study-item" style={{ padding: 16 }}>
                      <div style={{ fontWeight: 700, marginBottom: 8 }}>
                        Recent LeetCode Submissions
                      </div>
                      <InteractiveActivityChart
                        timeline={leetcodeAcc.stats.recent_calendar.map((d) => ({
                          date: d.date,
                          label: d.date.slice(5),
                          submissions: d.submissions,
                          tasksDone: d.submissions,
                          tasksTotal: d.submissions,
                          studiesCount: 0,
                          learnedCount: 0,
                          activityScore: d.submissions,
                        }))}
                        metric="activityScore"
                        accentColor="#d97706"
                      />
                    </div>
                  )}
                </div>
              )
            )}

            {activePlatformTab === 'github' && (
              !githubAcc ? (
                <div className="empty-state">
                  No GitHub account connected for {analytics.user.name} yet.
                </div>
              ) : (
                <div className="day-grid">
                  <div className="study-item" style={{ padding: 16 }}>
                    <div style={{ fontWeight: 700, marginBottom: 12 }}>
                      Top Languages ({githubAcc.stats?.public_repos ?? 0} Public Repos ·{' '}
                      {githubAcc.stats?.followers ?? 0} Followers)
                    </div>
                    <HorizontalBarList
                      items={githubAcc.stats?.languages || []}
                      labelKey="language"
                      valueKey="repos"
                      color="#2a9d8f"
                    />
                  </div>

                  <div className="study-item" style={{ padding: 16 }}>
                    <div style={{ fontWeight: 700, marginBottom: 12 }}>Top Repositories</div>
                    {(githubAcc.stats?.top_repos || []).length === 0 ? (
                      <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                        Click Sync on the GitHub card to load repositories.
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gap: 8 }}>
                        {githubAcc.stats.top_repos.map((r) => (
                          <a
                            key={r.name}
                            href={r.url}
                            target="_blank"
                            rel="noreferrer"
                            className="task-item"
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '8px 10px',
                              textDecoration: 'none',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 700 }}>{r.name}</div>
                              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.language}</div>
                            </div>
                            <span className="tag-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Star size={12} /> {r.stars}
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}

            {activePlatformTab === 'codeforces' && (
              !codeforcesAcc ? (
                <div className="empty-state">
                  No Codeforces account connected for {analytics.user.name} yet.
                </div>
              ) : (
                <div className="study-item" style={{ padding: 16 }}>
                  <div style={{ fontWeight: 700, marginBottom: 10 }}>
                    Codeforces Profile — @{codeforcesAcc.stats?.username || codeforcesAcc.username_or_handle}
                  </div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span className="tag-chip">Current Rating: {codeforcesAcc.stats?.rating ?? 'Unrated'}</span>
                    <span className="tag-chip">Max Rating: {codeforcesAcc.stats?.max_rating ?? 'N/A'}</span>
                    <span className="tag-chip">Rank: {codeforcesAcc.stats?.rank ?? 'unrated'}</span>
                    <span className="tag-chip">Max Rank: {codeforcesAcc.stats?.max_rank ?? 'N/A'}</span>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Connect / Update Account Form */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Link2 size={18} color="var(--primary)" /> Connect Your Accounts &amp; Profiles
            </h2>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Link LeetCode, LinkedIn, GitHub, Codeforces &amp; more. Read-only tracking — nothing is ever auto-posted externally.
            </p>
          </div>
          <span className="tag-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Shield size={13} /> Read-Only / No Auto-Posting
          </span>
        </div>

        {message && <div className="alert-success" style={{ marginTop: 12 }}>{message}</div>}
        {error && <div className="alert-error" style={{ marginTop: 12 }}>{error}</div>}

        <form onSubmit={handleSaveAccount} style={{ marginTop: 14, display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <div>
              <label className="label">Platform</label>
              <select className="input" value={platform} onChange={(e) => setPlatform(e.target.value)}>
                {PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} {p.syncable ? '(Auto-Sync Stats)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {platform === 'custom' && (
              <div>
                <label className="label">Platform Name</label>
                <input
                  className="input"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="e.g. Kaggle, Medium..."
                />
              </div>
            )}

            <div>
              <label className="label">Username / Handle</label>
              <input
                className="input"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder={selectedMeta.placeholder}
              />
            </div>

            <div>
              <label className="label">Profile URL (optional, auto-filled for known platforms)</label>
              <input
                className="input"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div>
            <label className="label">Headline / Current Focus / Notes</label>
            <input
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Grinding Dynamic Programming & Graphs, or Software Engineer @ ..."
            />
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <UserPlus size={15} /> {saving ? 'Connecting & Syncing...' : 'Connect / Update Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
