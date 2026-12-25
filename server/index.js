import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, parseEntryRow } from './db.js';
import { hashPin, verifyPin, signToken, requireAuth } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

function getSpaceUsers(spaceId) {
  return db
    .prepare(
      'SELECT id, space_id, name, avatar, accent_color, role_order FROM users WHERE space_id = ? ORDER BY role_order ASC, id ASC'
    )
    .all(spaceId);
}

function hydrateEntry(rawEntry) {
  if (!rawEntry) return null;
  const entry = parseEntryRow(rawEntry);
  const reactions = db
    .prepare(
      `SELECT r.id, r.emoji, r.user_id, u.name AS user_name, u.avatar AS user_avatar
       FROM reactions r
       JOIN users u ON u.id = r.user_id
       WHERE r.entry_id = ?
       ORDER BY r.id ASC`
    )
    .all(entry.id);
  const comments = db
    .prepare(
      `SELECT c.id, c.body, c.user_id, c.created_at, u.name AS user_name, u.avatar AS user_avatar, u.accent_color
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.entry_id = ?
       ORDER BY c.id ASC`
    )
    .all(entry.id);
  return { ...entry, reactions, comments };
}

function computeStreak(userId) {
  const rows = db
    .prepare('SELECT entry_date FROM entries WHERE user_id = ? ORDER BY entry_date DESC')
    .all(userId);
  if (rows.length === 0) return 0;

  const dates = new Set(rows.map((r) => r.entry_date));
  const today = new Date();
  const toIso = (d) => d.toISOString().slice(0, 10);

  let cursor = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  // If today isn't logged yet, allow streak to start from yesterday
  if (!dates.has(toIso(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  let streak = 0;
  while (dates.has(toIso(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/space/status', (_req, res) => {
  const space = db.prepare('SELECT id, name FROM spaces ORDER BY id ASC LIMIT 1').get();
  if (!space) {
    return res.json({ initialized: false, space: null, users: [] });
  }
  const users = getSpaceUsers(space.id);
  res.json({ initialized: users.length > 0, space, users });
});

app.post('/api/space/setup', (req, res) => {
  const existing = db.prepare('SELECT id FROM spaces LIMIT 1').get();
  if (existing) {
    return res.status(409).json({ error: 'Space is already set up. Please log in.' });
  }

  const { spaceName, partner1, partner2 } = req.body || {};
  if (!partner1?.name?.trim() || !partner1?.pin || !partner2?.name?.trim() || !partner2?.pin) {
    return res.status(400).json({ error: 'Both partner names and PINs are required.' });
  }

  const spaceInsert = db
    .prepare('INSERT INTO spaces (name) VALUES (?)')
    .run((spaceName || 'Our Daily Space').trim());
  const spaceId = Number(spaceInsert.lastInsertRowid);

  const insertUser = db.prepare(
    'INSERT INTO users (space_id, name, avatar, accent_color, pin_hash, role_order) VALUES (?, ?, ?, ?, ?, ?)'
  );

  const u1 = insertUser.run(
    spaceId,
    partner1.name.trim(),
    partner1.avatar || '🌻',
    partner1.accentColor || '#e07a5f',
    hashPin(partner1.pin),
    1
  );
  insertUser.run(
    spaceId,
    partner2.name.trim(),
    partner2.avatar || '🌙',
    partner2.accentColor || '#3d5a80',
    hashPin(partner2.pin),
    2
  );

  const users = getSpaceUsers(spaceId);
  const firstUser = users.find((u) => u.id === Number(u1.lastInsertRowid)) || users[0];
  const token = signToken({ userId: firstUser.id, spaceId });

  res.status(201).json({
    token,
    space: { id: spaceId, name: (spaceName || 'Our Daily Space').trim() },
    currentUser: firstUser,
    users,
  });
});

app.post('/api/auth/login', (req, res) => {
  const { userId, pin } = req.body || {};
  if (!userId || !pin) {
    return res.status(400).json({ error: 'Profile and PIN are required.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(userId));
  if (!user || !verifyPin(pin, user.pin_hash)) {
    return res.status(401).json({ error: 'Incorrect PIN. Please try again.' });
  }
  const space = db.prepare('SELECT id, name FROM spaces WHERE id = ?').get(user.space_id);
  const users = getSpaceUsers(user.space_id);
  const currentUser = users.find((u) => u.id === user.id);
  const token = signToken({ userId: user.id, spaceId: user.space_id });

  res.json({ token, space, currentUser, users });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const space = db.prepare('SELECT id, name FROM spaces WHERE id = ?').get(req.auth.spaceId);
  const users = getSpaceUsers(req.auth.spaceId);
  const currentUser = users.find((u) => u.id === req.auth.userId);
  if (!space || !currentUser) {
    return res.status(401).json({ error: 'Session no longer valid.' });
  }
  res.json({ space, currentUser, users });
});

app.get('/api/day/:date', requireAuth, (req, res) => {
  const { date } = req.params;
  if (!DATE_RE.test(date)) {
    return res.status(400).json({ error: 'Invalid date format (expected YYYY-MM-DD).' });
  }
  const users = getSpaceUsers(req.auth.spaceId);
  const entriesByUser = {};
  for (const u of users) {
    const row = db
      .prepare('SELECT * FROM entries WHERE user_id = ? AND entry_date = ?')
      .get(u.id, date);
    entriesByUser[u.id] = hydrateEntry(row);
  }
  res.json({ date, users, entriesByUser });
});

app.put('/api/day/:date', requireAuth, (req, res) => {
  const { date } = req.params;
  if (!DATE_RE.test(date)) {
    return res.status(400).json({ error: 'Invalid date format (expected YYYY-MM-DD).' });
  }

  const { mood, highlight, tasks, studies, learned, life_notes } = req.body || {};

  const cleanTasks = Array.isArray(tasks)
    ? tasks
        .filter((t) => t && String(t.text || '').trim())
        .map((t) => ({
          id: String(t.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
          text: String(t.text).trim(),
          done: Boolean(t.done),
          tag: t.tag ? String(t.tag).trim() : '',
        }))
    : [];

  const cleanStudies = Array.isArray(studies)
    ? studies
        .filter((s) => s && String(s.topic || s.text || '').trim())
        .map((s) => ({
          id: String(s.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
          topic: String(s.topic || s.text).trim(),
          notes: String(s.notes || '').trim(),
          duration: String(s.duration || '').trim(),
        }))
    : [];

  const cleanLearned = Array.isArray(learned)
    ? learned
        .filter((l) => l && String(l.text || l.title || '').trim())
        .map((l) => ({
          id: String(l.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
          text: String(l.text || l.title).trim(),
        }))
    : [];

  db.prepare(
    `INSERT INTO entries (user_id, entry_date, mood, highlight, tasks_json, studies_json, learned_json, life_notes, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, entry_date) DO UPDATE SET
       mood = excluded.mood,
       highlight = excluded.highlight,
       tasks_json = excluded.tasks_json,
       studies_json = excluded.studies_json,
       learned_json = excluded.learned_json,
       life_notes = excluded.life_notes,
       updated_at = datetime('now')`
  ).run(
    req.auth.userId,
    date,
    String(mood || '😊 Happy').trim(),
    String(highlight || '').trim(),
    JSON.stringify(cleanTasks),
    JSON.stringify(cleanStudies),
    JSON.stringify(cleanLearned),
    String(life_notes || '').trim()
  );

  const saved = db
    .prepare('SELECT * FROM entries WHERE user_id = ? AND entry_date = ?')
    .get(req.auth.userId, date);
  res.json({ entry: hydrateEntry(saved) });
});

app.post('/api/entries/:entryId/reactions', requireAuth, (req, res) => {
  const entryId = Number(req.params.entryId);
  const emoji = String(req.body?.emoji || '').trim();
  if (!emoji) {
    return res.status(400).json({ error: 'Emoji is required.' });
  }

  const entry = db
    .prepare(
      `SELECT e.id FROM entries e
       JOIN users u ON u.id = e.user_id
       WHERE e.id = ? AND u.space_id = ?`
    )
    .get(entryId, req.auth.spaceId);
  if (!entry) {
    return res.status(404).json({ error: 'Entry not found.' });
  }

  const existing = db
    .prepare('SELECT id FROM reactions WHERE entry_id = ? AND user_id = ? AND emoji = ?')
    .get(entryId, req.auth.userId, emoji);

  if (existing) {
    db.prepare('DELETE FROM reactions WHERE id = ?').run(existing.id);
  } else {
    db.prepare('INSERT INTO reactions (entry_id, user_id, emoji) VALUES (?, ?, ?)').run(
      entryId,
      req.auth.userId,
      emoji
    );
  }

  const updated = db.prepare('SELECT * FROM entries WHERE id = ?').get(entryId);
  res.json({ entry: hydrateEntry(updated) });
});

app.post('/api/entries/:entryId/comments', requireAuth, (req, res) => {
  const entryId = Number(req.params.entryId);
  const body = String(req.body?.body || '').trim();
  if (!body) {
    return res.status(400).json({ error: 'Comment text is required.' });
  }

  const entry = db
    .prepare(
      `SELECT e.id FROM entries e
       JOIN users u ON u.id = e.user_id
       WHERE e.id = ? AND u.space_id = ?`
    )
    .get(entryId, req.auth.spaceId);
  if (!entry) {
    return res.status(404).json({ error: 'Entry not found.' });
  }

  db.prepare('INSERT INTO comments (entry_id, user_id, body) VALUES (?, ?, ?)').run(
    entryId,
    req.auth.userId,
    body
  );

  const updated = db.prepare('SELECT * FROM entries WHERE id = ?').get(entryId);
  res.status(201).json({ entry: hydrateEntry(updated) });
});

app.delete('/api/comments/:commentId', requireAuth, (req, res) => {
  const commentId = Number(req.params.commentId);
  const comment = db
    .prepare('SELECT id, entry_id, user_id FROM comments WHERE id = ?')
    .get(commentId);
  if (!comment || comment.user_id !== req.auth.userId) {
    return res.status(404).json({ error: 'Comment not found.' });
  }
  db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);
  const updated = db.prepare('SELECT * FROM entries WHERE id = ?').get(comment.entry_id);
  res.json({ entry: hydrateEntry(updated) });
});

app.get('/api/calendar/:yearMonth', requireAuth, (req, res) => {
  const { yearMonth } = req.params;
  if (!MONTH_RE.test(yearMonth)) {
    return res.status(400).json({ error: 'Invalid month format (expected YYYY-MM).' });
  }
  const rows = db
    .prepare(
      `SELECT e.* FROM entries e
       JOIN users u ON u.id = e.user_id
       WHERE u.space_id = ? AND e.entry_date LIKE ?
       ORDER BY e.entry_date ASC`
    )
    .all(req.auth.spaceId, `${yearMonth}-%`);

  const days = {};
  for (const row of rows) {
    const parsed = parseEntryRow(row);
    if (!days[parsed.entry_date]) days[parsed.entry_date] = [];
    days[parsed.entry_date].push({
      user_id: parsed.user_id,
      mood: parsed.mood,
      highlight: parsed.highlight,
      taskCount: parsed.tasks.length,
      doneCount: parsed.tasks.filter((t) => t.done).length,
      studyCount: parsed.studies.length,
      learnedCount: parsed.learned.length,
    });
  }
  res.json({ yearMonth, days });
});

app.get('/api/search', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const filterUserId = req.query.userId ? Number(req.query.userId) : null;
  const category = String(req.query.category || 'all');

  const rows = db
    .prepare(
      `SELECT e.*, u.name AS user_name, u.avatar AS user_avatar, u.accent_color
       FROM entries e
       JOIN users u ON u.id = e.user_id
       WHERE u.space_id = ?
       ORDER BY e.entry_date DESC
       LIMIT 300`
    )
    .all(req.auth.spaceId);

  const results = [];
  for (const row of rows) {
    if (filterUserId && row.user_id !== filterUserId) continue;
    const entry = parseEntryRow(row);

    let haystack = '';
    if (category === 'all' || category === 'tasks') {
      haystack += ' ' + entry.tasks.map((t) => `${t.text} ${t.tag || ''}`).join(' ');
    }
    if (category === 'all' || category === 'studies') {
      haystack += ' ' + entry.studies.map((s) => `${s.topic} ${s.notes}`).join(' ');
    }
    if (category === 'all' || category === 'learned') {
      haystack += ' ' + entry.learned.map((l) => l.text).join(' ');
    }
    if (category === 'all' || category === 'life') {
      haystack += ' ' + entry.life_notes + ' ' + entry.highlight + ' ' + entry.mood;
    }

    if (category !== 'all') {
      const hasCategoryContent =
        (category === 'tasks' && entry.tasks.length > 0) ||
        (category === 'studies' && entry.studies.length > 0) ||
        (category === 'learned' && entry.learned.length > 0) ||
        (category === 'life' && (entry.life_notes.trim() || entry.highlight.trim()));
      if (!hasCategoryContent) continue;
    }

    if (!q || haystack.toLowerCase().includes(q)) {
      results.push({
        ...entry,
        user_name: row.user_name,
        user_avatar: row.user_avatar,
        accent_color: row.accent_color,
      });
    }
  }

  res.json({ results: results.slice(0, 80) });
});

app.get('/api/stats', requireAuth, (req, res) => {
  const users = getSpaceUsers(req.auth.spaceId);
  const statsByUser = users.map((u) => {
    const rows = db.prepare('SELECT * FROM entries WHERE user_id = ?').all(u.id);
    let tasksTotal = 0;
    let tasksDone = 0;
    let studiesCount = 0;
    let learnedCount = 0;
    for (const r of rows) {
      const p = parseEntryRow(r);
      tasksTotal += p.tasks.length;
      tasksDone += p.tasks.filter((t) => t.done).length;
      studiesCount += p.studies.length;
      learnedCount += p.learned.length;
    }
    return {
      user: u,
      totalDays: rows.length,
      streak: computeStreak(u.id),
      tasksTotal,
      tasksDone,
      studiesCount,
      learnedCount,
    };
  });
  res.json({ statsByUser });
});

app.put('/api/profile', requireAuth, (req, res) => {
  const { name, avatar, accent_color, newPin } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.auth.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const nextName = name && name.trim() ? name.trim() : user.name;
  const nextAvatar = avatar && avatar.trim() ? avatar.trim() : user.avatar;
  const nextColor = accent_color && accent_color.trim() ? accent_color.trim() : user.accent_color;
  const nextPinHash = newPin && String(newPin).trim() ? hashPin(String(newPin).trim()) : user.pin_hash;

  db.prepare(
    'UPDATE users SET name = ?, avatar = ?, accent_color = ?, pin_hash = ? WHERE id = ?'
  ).run(nextName, nextAvatar, nextColor, nextPinHash, user.id);

  const users = getSpaceUsers(req.auth.spaceId);
  const currentUser = users.find((u) => u.id === user.id);
  res.json({ currentUser, users });
});

app.put('/api/space', requireAuth, (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Space name is required.' });
  db.prepare('UPDATE spaces SET name = ? WHERE id = ?').run(name, req.auth.spaceId);
  const space = db.prepare('SELECT id, name FROM spaces WHERE id = ?').get(req.auth.spaceId);
  res.json({ space });
});

app.get('/api/export', requireAuth, (req, res) => {
  const space = db.prepare('SELECT id, name, created_at FROM spaces WHERE id = ?').get(req.auth.spaceId);
  const users = getSpaceUsers(req.auth.spaceId);
  const rows = db
    .prepare(
      `SELECT e.* FROM entries e
       JOIN users u ON u.id = e.user_id
       WHERE u.space_id = ?
       ORDER BY e.entry_date DESC`
    )
    .all(req.auth.spaceId);
  const entries = rows.map(hydrateEntry);
  res.json({ exportedAt: new Date().toISOString(), space, users, entries });
});

// Serve built React app in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Daily Tracker server running on http://localhost:${PORT}`);
});
