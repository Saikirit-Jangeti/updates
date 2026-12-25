import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../api.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarView({ users, todayIso, onSelectDate }) {
  const [yearMonth, setYearMonth] = useState(todayIso.slice(0, 7));
  const [daysData, setDaysData] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getCalendar(yearMonth)
      .then((res) => {
        if (active) setDaysData(res.days || {});
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [yearMonth]);

  const [year, month] = yearMonth.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const leadingBlanks = firstDay.getDay();

  const shiftMonth = (delta) => {
    const dt = new Date(year, month - 1 + delta, 1);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    setYearMonth(`${y}-${m}`);
  };

  const monthLabel = firstDay.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  return (
    <div className="card">
      <div className="date-bar" style={{ marginBottom: 14 }}>
        <div>
          <h2 className="date-heading" style={{ fontSize: '1.4rem' }}>
            {monthLabel}
          </h2>
          <div className="date-sub">Click any day to read or write your entries</div>
        </div>
        <div className="date-nav">
          <button className="btn btn-sm" onClick={() => shiftMonth(-1)}>
            <ChevronLeft size={16} />
          </button>
          <button className="btn btn-sm" onClick={() => setYearMonth(todayIso.slice(0, 7))}>
            This Month
          </button>
          <button className="btn btn-sm" onClick={() => shiftMonth(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 14, marginBottom: 14, flexWrap: 'wrap' }}>
        {users.map((u) => (
          <div key={u.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
            <span className="cal-dot" style={{ background: u.accent_color }} />
            <span>
              {u.avatar} {u.name}
            </span>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="empty-state">Loading calendar...</div>
      ) : (
        <div className="calendar-grid">
          {WEEKDAYS.map((w) => (
            <div key={w} className="cal-weekday">
              {w}
            </div>
          ))}

          {Array.from({ length: leadingBlanks }).map((_, idx) => (
            <div key={`blank-${idx}`} className="cal-cell empty" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNum = idx + 1;
            const iso = `${yearMonth}-${String(dayNum).padStart(2, '0')}`;
            const entries = daysData[iso] || [];
            return (
              <button
                key={iso}
                type="button"
                className={`cal-cell ${iso === todayIso ? 'today' : ''}`}
                onClick={() => onSelectDate(iso)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{dayNum}</span>
                  {entries.length > 0 && (
                    <span style={{ fontSize: '0.78rem' }}>
                      {entries[0].mood.split(' ')[0]}
                    </span>
                  )}
                </div>
                <div className="cal-dots">
                  {entries.map((e) => {
                    const u = userMap[e.user_id];
                    return (
                      <span
                        key={e.user_id}
                        className="cal-dot"
                        title={`${u?.name || ''}: ${e.mood}`}
                        style={{ background: u?.accent_color || 'var(--primary)' }}
                      />
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
