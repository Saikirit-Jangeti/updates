import React, { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { api } from '../api.js';
import EntryCard from './EntryCard.jsx';
import EntryEditor from './EntryEditor.jsx';

function formatReadableDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function shiftDate(iso, deltaDays) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export default function DayView({ date, onChangeDate, todayIso, currentUser }) {
  const [data, setData] = useState(null);
  const [stats, setStats] = useState([]);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDay = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dayRes, statsRes] = await Promise.all([api.getDay(date), api.getStats()]);
      setData(dayRes);
      setStats(statsRes.statsByUser || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    setEditing(false);
    loadDay();
  }, [loadDay]);

  const handleSave = async (payload) => {
    const res = await api.saveDay(date, payload);
    setData((prev) => ({
      ...prev,
      entriesByUser: { ...prev.entriesByUser, [currentUser.id]: res.entry },
    }));
    setEditing(false);
    const statsRes = await api.getStats();
    setStats(statsRes.statsByUser || []);
  };

  const handleToggleTask = async (taskId) => {
    const entry = data?.entriesByUser?.[currentUser.id];
    if (!entry) return;
    const nextTasks = entry.tasks.map((t) =>
      t.id === taskId ? { ...t, done: !t.done } : t
    );
    const res = await api.saveDay(date, {
      mood: entry.mood,
      highlight: entry.highlight,
      tasks: nextTasks,
      studies: entry.studies,
      learned: entry.learned,
      life_notes: entry.life_notes,
    });
    setData((prev) => ({
      ...prev,
      entriesByUser: { ...prev.entriesByUser, [currentUser.id]: res.entry },
    }));
  };

  const updateEntryInState = (updatedEntry) => {
    setData((prev) => ({
      ...prev,
      entriesByUser: { ...prev.entriesByUser, [updatedEntry.user_id]: updatedEntry },
    }));
  };

  const handleToggleReaction = async (entryId, emoji) => {
    const res = await api.toggleReaction(entryId, emoji);
    updateEntryInState(res.entry);
  };

  const handleAddComment = async (entryId, body) => {
    const res = await api.addComment(entryId, body);
    updateEntryInState(res.entry);
  };

  const handleDeleteComment = async (commentId) => {
    const res = await api.deleteComment(commentId);
    updateEntryInState(res.entry);
  };

  return (
    <div>
      <div className="date-bar">
        <div>
          <h2 className="date-heading">{formatReadableDate(date)}</h2>
          <div className="date-sub">
            {date === todayIso ? 'Today — share what you did, studied, learned & lived' : date}
          </div>
        </div>

        <div className="date-nav">
          <button className="btn btn-sm" onClick={() => onChangeDate(shiftDate(date, -1))}>
            <ChevronLeft size={16} />
          </button>
          <button
            className="btn btn-sm"
            onClick={() => onChangeDate(todayIso)}
            disabled={date === todayIso}
          >
            Today
          </button>
          <button className="btn btn-sm" onClick={() => onChangeDate(shiftDate(date, 1))}>
            <ChevronRight size={16} />
          </button>
          <input
            type="date"
            className="input"
            style={{ width: 'auto', padding: '6px 10px' }}
            value={date}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
          />
        </div>
      </div>

      {stats.length > 0 && (
        <div className="stats-strip" style={{ marginBottom: 20 }}>
          {stats.map((s) => (
            <div key={s.user.id} className="stat-pill">
              <span>{s.user.avatar}</span>
              <span>{s.user.name}:</span>
              <span style={{ color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <Flame size={14} /> {s.streak}d streak
              </span>
              <span style={{ color: 'var(--text-muted)' }}>· {s.totalDays} days</span>
            </div>
          ))}
        </div>
      )}

      {error && <div className="alert-error">{error}</div>}

      {loading || !data ? (
        <div className="card empty-state">Loading your daily logs...</div>
      ) : (
        <div className="day-grid">
          {data.users.map((u) => {
            const isOwner = u.id === currentUser.id;
            const entry = data.entriesByUser[u.id];
            const media = data.mediaByUser?.[u.id] || [];
            if (isOwner && editing) {
              return (
                <EntryEditor
                  key={u.id}
                  user={u}
                  date={date}
                  initialEntry={entry}
                  initialMedia={media}
                  onSave={handleSave}
                  onCancel={() => setEditing(false)}
                  onMediaChanged={loadDay}
                />
              );
            }
            return (
              <EntryCard
                key={u.id}
                user={u}
                entry={entry}
                media={media}
                isOwner={isOwner}
                currentUserId={currentUser.id}
                onEdit={() => setEditing(true)}
                onToggleTask={handleToggleTask}
                onToggleReaction={handleToggleReaction}
                onAddComment={handleAddComment}
                onDeleteComment={handleDeleteComment}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
