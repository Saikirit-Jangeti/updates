import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Flame,
  Link2,
  Lock,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api } from '../api.js';

const METRICS = [
  { id: 'activityScore', label: 'All Activity', color: '#d96b43' },
  { id: 'tasksDone', label: 'Tasks Done', color: '#2f855a' },
  { id: 'studiesCount', label: 'Studies', color: '#3d5a80' },
  { id: 'learnedCount', label: 'Learnings', color: '#b56576' },
];

export default function DashboardView({
  currentUser,
  users,
  onSelectDate,
  onNavigateTab,
}) {
  const [selectedUserId, setSelectedUserId] = useState(currentUser.id);
  const [daysWindow, setDaysWindow] = useState(30);
  const [metric, setMetric] = useState('activityScore');
  const [hoveredBar, setHoveredBar] = useState(null);
  const [hoveredHeat, setHoveredHeat] = useState(null);

  const [stats, setStats] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [posts, setPosts] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function loadOverview() {
      try {
        const [statsRes, profRes, postsRes] = await Promise.all([
          api.getStats(),
          api.getProfiles(),
          api.getPrivatePosts('all'),
        ]);
        if (!mounted) return;
        setStats(statsRes.statsByUser || []);
        setProfiles(profRes.profiles || []);
        setPosts((postsRes.posts || []).slice(0, 4));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadOverview();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadMemberAnalytics() {
      try {
        const res = await api.getProfileAnalytics(selectedUserId, 60);
        if (mounted) setAnalytics(res);
      } catch {
        // handled gracefully
      }
    }
    loadMemberAnalytics();
    return () => {
      mounted = false;
    };
  }, [selectedUserId]);

  const totalTasksDone = stats.reduce((s, u) => s + (u.tasksDone || 0), 0);
  const totalTasks = stats.reduce((s, u) => s + (u.tasksTotal || 0), 0);
  const totalStudies = stats.reduce((s, u) => s + (u.studiesCount || 0), 0);
  const totalLearned = stats.reduce((s, u) => s + (u.learnedCount || 0), 0);
  const bestStreak = stats.reduce((m, u) => Math.max(m, u.streak || 0), 0);
  const totalLinked = profiles.reduce((s, p) => s + (p.accounts?.length || 0), 0);

  const timelineFull = analytics?.timeline || [];
  const timelineWindow = timelineFull.slice(-daysWindow);
  const maxChartVal = Math.max(1, ...timelineWindow.map((d) => Number(d[metric] || 0)));
  const activeMetricMeta = METRICS.find((m) => m.id === metric) || METRICS[0];
  const chartColor =
    metric === 'activityScore'
      ? analytics?.user?.accent_color || activeMetricMeta.color
      : activeMetricMeta.color;

  const maxMemberScore = Math.max(
    1,
    ...stats.map((s) => (s.tasksDone || 0) + (s.studiesCount || 0) + (s.learnedCount || 0))
  );

  if (loading) {
    return <div className="card empty-state">Loading interactive dashboard...</div>;
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Hero Banner */}
      <div
        className="card"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
          background: 'linear-gradient(135deg, var(--surface) 0%, var(--primary-soft) 100%)',
        }}
      >
        <div>
          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={14} /> INTERACTIVE CIRCLE COMMAND CENTER
          </div>
          <h2 style={{ margin: '4px 0', fontSize: '1.5rem' }}>
            Welcome back, {currentUser.avatar} {currentUser.name}
          </h2>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            Track daily progress, compare circle momentum, inspect connected coding profiles, and share internal-only notes.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => onNavigateTab('today')}>
            Log Today <ArrowRight size={15} />
          </button>
          <button className="btn btn-soft" onClick={() => onNavigateTab('private')}>
            <Lock size={14} /> Private Post
          </button>
          <button className="btn btn-soft" onClick={() => onNavigateTab('profiles')}>
            <Link2 size={14} /> Profiles
          </button>
        </div>
      </div>

      {/* Circle KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Flame size={15} color="var(--primary)" /> Top Circle Streak
          </div>
          <div style={{ fontSize: '1.55rem', fontWeight: 800 }}>{bestStreak} days</div>
        </div>
        <div className="kpi-card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={15} color="#2f855a" /> Circle Tasks Done
          </div>
          <div style={{ fontSize: '1.55rem', fontWeight: 800 }}>
            {totalTasksDone}
            <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-muted)' }}>
              /{totalTasks}
            </span>
          </div>
        </div>
        <div className="kpi-card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <BookOpen size={15} color="#3d5a80" /> Studies &amp; Learnings
          </div>
          <div style={{ fontSize: '1.55rem', fontWeight: 800 }}>{totalStudies + totalLearned}</div>
        </div>
        <div className="kpi-card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Users size={15} color="#b56576" /> Approved Members
          </div>
          <div style={{ fontSize: '1.55rem', fontWeight: 800 }}>{users.length}</div>
        </div>
        <div className="kpi-card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Code2 size={15} color="var(--primary)" /> Linked Profiles
          </div>
          <div style={{ fontSize: '1.55rem', fontWeight: 800 }}>{totalLinked}</div>
        </div>
      </div>

      {/* Member Filter + Interactive Activity Chart */}
      <div className="card">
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={19} color="var(--primary)" />
            <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Interactive Activity &amp; Learning Velocity</h3>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {users.map((u) => (
              <button
                key={u.id}
                className={`nav-pill ${selectedUserId === u.id ? 'active' : ''}`}
                onClick={() => setSelectedUserId(u.id)}
              >
                {u.avatar} {u.name}
              </button>
            ))}
          </div>
        </div>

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
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {METRICS.map((m) => (
              <button
                key={m.id}
                className={`mood-pill ${metric === m.id ? 'active' : ''}`}
                onClick={() => setMetric(m.id)}
                style={{ padding: '4px 10px', fontSize: '0.82rem' }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {[14, 30, 60].map((d) => (
              <button
                key={d}
                className={`mood-pill ${daysWindow === d ? 'active' : ''}`}
                onClick={() => setDaysWindow(d)}
                style={{ padding: '4px 10px', fontSize: '0.82rem' }}
              >
                {d}D
              </button>
            ))}
          </div>
        </div>

        <div style={{ minHeight: 24, fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
          {hoveredBar ? (
            <span>
              <strong style={{ color: 'var(--text)' }}>{hoveredBar.date}</strong> ·{' '}
              {activeMetricMeta.label}: <strong>{hoveredBar[metric]}</strong> · Tasks:{' '}
              {hoveredBar.tasksDone}/{hoveredBar.tasksTotal} · Studies: {hoveredBar.studiesCount} ·
              Learned: {hoveredBar.learnedCount}
              {hoveredBar.mood ? ` · ${hoveredBar.mood}` : ''} (Click bar to open day)
            </span>
          ) : (
            <span>Hover any bar for details or click to open that day&apos;s log</span>
          )}
        </div>

        <svg viewBox="0 0 720 190" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {[0, 0.5, 1].map((frac) => {
            const y = 14 + 148 * (1 - frac);
            return (
              <g key={frac}>
                <line x1={28} x2={710} y1={y} y2={y} stroke="var(--border)" strokeDasharray="3 3" />
                <text x={22} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                  {Math.round(maxChartVal * frac)}
                </text>
              </g>
            );
          })}
          {timelineWindow.map((d, idx) => {
            const step = 682 / Math.max(1, timelineWindow.length);
            const barW = Math.max(5, Math.min(22, step * 0.66));
            const val = Number(d[metric] || 0);
            const barH = val > 0 ? Math.max(4, (val / maxChartVal) * 148) : 2;
            const x = 28 + idx * step + (step - barW) / 2;
            const y = 14 + 148 - barH;
            const showLabel =
              idx === 0 ||
              idx === timelineWindow.length - 1 ||
              idx % Math.max(2, Math.floor(timelineWindow.length / 6)) === 0;

            return (
              <g
                key={d.date}
                onMouseEnter={() => setHoveredBar(d)}
                onMouseLeave={() => setHoveredBar(null)}
                onClick={() => {
                  onSelectDate(d.date);
                  onNavigateTab('today');
                }}
                style={{ cursor: 'pointer' }}
              >
                <rect x={28 + idx * step} y={14} width={step} height={148} fill="transparent" />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={4}
                  fill={val > 0 ? chartColor : 'var(--border)'}
                  opacity={hoveredBar?.date === d.date ? 1 : val > 0 ? 0.85 : 0.4}
                />
                {showLabel && (
                  <text x={x + barW / 2} y={182} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Heatmap & Member Leaderboard */}
      <div className="day-grid">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Activity size={16} color="var(--primary)" /> 60-Day Consistency Heatmap
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {hoveredHeat
                ? `${hoveredHeat.date}: ${hoveredHeat.activityScore} pts`
                : 'Click a day to open'}
            </span>
          </div>

          <div className="heatmap-grid">
            {timelineFull.map((d) => {
              const score = d.activityScore || 0;
              let bg = 'var(--surface-muted)';
              if (score >= 5) bg = 'var(--primary)';
              else if (score >= 3) bg = 'color-mix(in srgb, var(--primary) 72%, var(--surface))';
              else if (score >= 1) bg = 'color-mix(in srgb, var(--primary) 38%, var(--surface))';

              return (
                <button
                  key={d.date}
                  type="button"
                  className="heatmap-cell"
                  style={{ background: bg }}
                  onMouseEnter={() => setHoveredHeat(d)}
                  onMouseLeave={() => setHoveredHeat(null)}
                  onClick={() => {
                    onSelectDate(d.date);
                    onNavigateTab('today');
                  }}
                  title={`${d.date}: ${score} activities`}
                />
              );
            })}
          </div>
        </div>

        <div className="card">
          <div style={{ fontWeight: 700, marginBottom: 12 }}>Circle Momentum Comparison</div>
          <div style={{ display: 'grid', gap: 10 }}>
            {stats.map((s) => {
              const totalScore = (s.tasksDone || 0) + (s.studiesCount || 0) + (s.learnedCount || 0);
              const pct = Math.max(4, Math.round((totalScore / maxMemberScore) * 100));
              return (
                <div
                  key={s.user.id}
                  className="study-item card-interactive"
                  style={{ padding: 10, cursor: 'pointer' }}
                  onClick={() => setSelectedUserId(s.user.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontWeight: 700 }}>
                      {s.user.avatar} {s.user.name}
                    </span>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      🔥 {s.streak}d · {s.tasksDone} tasks · {s.studiesCount + s.learnedCount} learned
                    </span>
                  </div>
                  <div style={{ height: 8, borderRadius: 999, background: 'var(--surface-muted)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: s.user.accent_color || 'var(--primary)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Private Posts & Connected Profiles Preview */}
      <div className="day-grid">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Lock size={15} color="var(--primary)" /> Recent Internal-Only Posts
            </div>
            <button className="btn btn-soft btn-sm" onClick={() => onNavigateTab('private')}>
              View All
            </button>
          </div>
          {posts.length === 0 ? (
            <div className="empty-state">No private posts yet.</div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {posts.map((p) => (
                <div
                  key={p.id}
                  className="task-item card-interactive"
                  style={{ padding: 10, cursor: 'pointer' }}
                  onClick={() => onNavigateTab('private')}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    <span>
                      {p.author?.avatar} <strong>{p.author?.name}</strong>
                    </span>
                    <span className="tag-chip">{p.category}</span>
                  </div>
                  {p.title && <div style={{ fontWeight: 700, marginTop: 4 }}>{p.title}</div>}
                  <div style={{ fontSize: '0.88rem', marginTop: 2, color: 'var(--text-muted)' }}>
                    {p.content.length > 110 ? `${p.content.slice(0, 110)}...` : p.content}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Link2 size={15} color="var(--primary)" /> Connected Platform Highlights
            </div>
            <button className="btn btn-soft btn-sm" onClick={() => onNavigateTab('profiles')}>
              Open Analytics
            </button>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {profiles.map(({ user, accounts }) => (
              <div
                key={user.id}
                className="task-item card-interactive"
                style={{ padding: 10, cursor: 'pointer' }}
                onClick={() => onNavigateTab('profiles')}
              >
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  {user.avatar} {user.name}
                </div>
                {accounts.length === 0 ? (
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No accounts linked</div>
                ) : (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {accounts.map((a) => (
                      <span key={a.id} className="tag-chip">
                        {a.platform_label}
                        {a.platform === 'leetcode' && a.stats?.total_solved !== undefined
                          ? `: ${a.stats.total_solved} solved`
                          : a.platform === 'github' && a.stats?.public_repos !== undefined
                          ? `: ${a.stats.public_repos} repos`
                          : a.platform === 'codeforces' && a.stats?.rating
                          ? `: ${a.stats.rating}`
                          : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
