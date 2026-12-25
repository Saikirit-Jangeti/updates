import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api.js';

export default function SearchView({ users, onSelectDate }) {
  const [q, setQ] = useState('');
  const [userId, setUserId] = useState('');
  const [category, setCategory] = useState('all');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .search({ q, userId, category })
        .then((res) => setResults(res.results || []))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(timer);
  }, [q, userId, category]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card">
        <h2 style={{ margin: '0 0 12px', fontSize: '1.35rem' }}>Search Memories &amp; Notes</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 240px', position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-muted)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 36 }}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search tasks, what you studied, learned, or life moments..."
            />
          </div>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 140 }}
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
          >
            <option value="">Both of us</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.avatar} {u.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 140 }}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All sections</option>
            <option value="tasks">Tasks &amp; Activities</option>
            <option value="studies">What We Studied</option>
            <option value="learned">What We Learned</option>
            <option value="life">Life Stories</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card empty-state">Searching...</div>
      ) : results.length === 0 ? (
        <div className="card empty-state">No matching entries found.</div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {results.map((r) => (
            <div
              key={r.id}
              className="card"
              style={{ cursor: 'pointer', padding: 16 }}
              onClick={() => onSelectDate(r.entry_date)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                  <span>{r.user_avatar}</span>
                  <span>{r.user_name}</span>
                  <span className="mood-badge">{r.mood}</span>
                </div>
                <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {r.entry_date}
                </span>
              </div>

              {r.highlight && (
                <div style={{ fontWeight: 600, marginBottom: 6 }}>✨ {r.highlight}</div>
              )}
              {r.tasks.length > 0 && (
                <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                  <strong>Tasks:</strong> {r.tasks.map((t) => `${t.done ? '✓' : '○'} ${t.text}`).join(' · ')}
                </div>
              )}
              {r.studies.length > 0 && (
                <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                  <strong>Studied:</strong> {r.studies.map((s) => s.topic).join(' · ')}
                </div>
              )}
              {r.learned.length > 0 && (
                <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                  <strong>Learned:</strong> {r.learned.map((l) => l.text).join(' · ')}
                </div>
              )}
              {r.life_notes && (
                <div style={{ fontSize: '0.88rem', marginTop: 6 }}>
                  {r.life_notes.length > 220 ? `${r.life_notes.slice(0, 220)}...` : r.life_notes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
