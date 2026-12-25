import React, { useState } from 'react';
import {
  CheckSquare,
  BookOpen,
  Lightbulb,
  HeartHandshake,
  Plus,
  Trash2,
  Save,
  X,
  Sparkles,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';
import { api } from '../api.js';

const MOODS = [
  '😊 Happy',
  '🔥 Productive',
  '🥰 Loved',
  '🌿 Peaceful',
  '📚 Focused',
  '😴 Tired',
  '🌧️ Low',
  '🎉 Excited',
];

export default function EntryEditor({ initialEntry, initialMedia = [], user, date, onSave, onCancel, onMediaChanged }) {
  const [mood, setMood] = useState(initialEntry?.mood || '😊 Happy');
  const [highlight, setHighlight] = useState(initialEntry?.highlight || '');
  const [tasks, setTasks] = useState(initialEntry?.tasks || []);
  const [studies, setStudies] = useState(initialEntry?.studies || []);
  const [learned, setLearned] = useState(initialEntry?.learned || []);
  const [lifeNotes, setLifeNotes] = useState(initialEntry?.life_notes || '');
  const [saving, setSaving] = useState(false);

  // Media upload state for this day
  const [mediaList, setMediaList] = useState(initialMedia || initialEntry?.media || []);
  const [selectedFile, setSelectedFile] = useState(null);
  const [mediaCaption, setMediaCaption] = useState('');
  const [mediaVisibility, setMediaVisibility] = useState('space');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaError, setMediaError] = useState('');

  // Draft inputs
  const [taskText, setTaskText] = useState('');
  const [taskTag, setTaskTag] = useState('');
  const [studyTopic, setStudyTopic] = useState('');
  const [studyDuration, setStudyDuration] = useState('');
  const [studyNotes, setStudyNotes] = useState('');
  const [learnedText, setLearnedText] = useState('');

  const addTask = () => {
    if (!taskText.trim()) return;
    setTasks((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, text: taskText.trim(), done: false, tag: taskTag.trim() },
    ]);
    setTaskText('');
    setTaskTag('');
  };

  const addStudy = () => {
    if (!studyTopic.trim()) return;
    setStudies((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        topic: studyTopic.trim(),
        duration: studyDuration.trim(),
        notes: studyNotes.trim(),
      },
    ]);
    setStudyTopic('');
    setStudyDuration('');
    setStudyNotes('');
  };

  const addLearned = () => {
    if (!learnedText.trim()) return;
    setLearned((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, text: learnedText.trim() },
    ]);
    setLearnedText('');
  };

  const handleUploadMedia = async () => {
    if (!selectedFile) return;
    setMediaError('');
    setUploadingMedia(true);
    try {
      const res = await api.uploadMedia({
        file: selectedFile,
        caption: mediaCaption.trim(),
        entryDate: date,
        visibility: mediaVisibility,
      });
      setMediaList((prev) => [...prev, res.media]);
      setSelectedFile(null);
      setMediaCaption('');
      if (onMediaChanged) onMediaChanged();
    } catch (err) {
      setMediaError(err.message);
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleUpdateCaption = async (mediaId, caption) => {
    try {
      const res = await api.updateMedia(mediaId, { caption });
      setMediaList((prev) => prev.map((m) => (m.id === mediaId ? res.media : m)));
      if (onMediaChanged) onMediaChanged();
    } catch (err) {
      setMediaError(err.message);
    }
  };

  const handleDeleteMedia = async (mediaId) => {
    try {
      await api.deleteMedia(mediaId);
      setMediaList((prev) => prev.filter((m) => m.id !== mediaId));
      if (onMediaChanged) onMediaChanged();
    } catch (err) {
      setMediaError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        mood,
        highlight,
        tasks,
        studies,
        learned,
        life_notes: lifeNotes,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card partner-card" onSubmit={handleSubmit}>
      <div className="partner-accent-bar" style={{ background: user.accent_color }} />

      <div className="partner-header">
        <div className="partner-identity">
          <div
            className="partner-avatar-lg"
            style={{ background: `${user.accent_color}22` }}
          >
            {user.avatar}
          </div>
          <div>
            <h3 className="partner-name">{user.name}&apos;s Log</h3>
            <div className="brand-sub">Editing {date}</div>
          </div>
        </div>
        {onCancel && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            <X size={15} /> Cancel
          </button>
        )}
      </div>

      {/* Mood */}
      <div>
        <label className="label">How did today feel?</label>
        <div className="mood-grid">
          {MOODS.map((m) => (
            <button
              key={m}
              type="button"
              className={`mood-pill ${mood === m ? 'active' : ''}`}
              onClick={() => setMood(m)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Highlight */}
      <div className="section-block">
        <div className="section-title">
          <span className="section-title-left">
            <Sparkles size={14} /> Highlight of the Day
          </span>
        </div>
        <input
          className="input"
          value={highlight}
          onChange={(e) => setHighlight(e.target.value)}
          placeholder="One best moment or win from today..."
        />
      </div>

      {/* Tasks */}
      <div className="section-block">
        <div className="section-title">
          <span className="section-title-left">
            <CheckSquare size={14} /> Tasks &amp; What I Did
          </span>
        </div>
        <div className="task-list">
          {tasks.map((t) => (
            <div key={t.id} className={`task-row ${t.done ? 'done' : ''}`}>
              <input
                type="checkbox"
                checked={t.done}
                onChange={() =>
                  setTasks((prev) =>
                    prev.map((item) => (item.id === t.id ? { ...item, done: !item.done } : item))
                  )
                }
              />
              <span className="task-text" style={{ flex: 1 }}>
                {t.text}
              </span>
              {t.tag && <span className="task-tag">{t.tag}</span>}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setTasks((prev) => prev.filter((item) => item.id !== t.id))}
                aria-label="Remove task"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        <div className="inline-add">
          <input
            className="input"
            value={taskText}
            onChange={(e) => setTaskText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTask();
              }
            }}
            placeholder="Add a task or activity..."
          />
          <input
            className="input"
            style={{ maxWidth: 110 }}
            value={taskTag}
            onChange={(e) => setTaskTag(e.target.value)}
            placeholder="Tag"
          />
          <button type="button" className="btn" onClick={addTask}>
            <Plus size={16} />
          </button>
        </div>
      </div>

      {/* What we studied */}
      <div className="section-block">
        <div className="section-title">
          <span className="section-title-left">
            <BookOpen size={14} /> What I Studied
          </span>
        </div>
        <div className="item-list">
          {studies.map((s) => (
            <div key={s.id} className="study-item">
              <div className="study-item-head">
                <span>{s.topic}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {s.duration && <span className="study-duration">{s.duration}</span>}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setStudies((prev) => prev.filter((item) => item.id !== s.id))}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              {s.notes && <p className="study-notes">{s.notes}</p>}
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={studyTopic}
              onChange={(e) => setStudyTopic(e.target.value)}
              placeholder="Subject or topic studied..."
            />
            <input
              className="input"
              style={{ maxWidth: 120 }}
              value={studyDuration}
              onChange={(e) => setStudyDuration(e.target.value)}
              placeholder="e.g. 1.5 hrs"
            />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={studyNotes}
              onChange={(e) => setStudyNotes(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addStudy();
                }
              }}
              placeholder="Key notes or chapters covered (optional)..."
            />
            <button type="button" className="btn" onClick={addStudy}>
              <Plus size={16} /> Add
            </button>
          </div>
        </div>
      </div>

      {/* What we learned / known */}
      <div className="section-block">
        <div className="section-title">
          <span className="section-title-left">
            <Lightbulb size={14} /> What I Learned / New Things Known
          </span>
        </div>
        <div className="item-list">
          {learned.map((l) => (
            <div key={l.id} className="learned-item">
              <span style={{ flex: 1 }}>💡 {l.text}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setLearned((prev) => prev.filter((item) => item.id !== l.id))}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        <div className="inline-add">
          <input
            className="input"
            value={learnedText}
            onChange={(e) => setLearnedText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addLearned();
              }
            }}
            placeholder="Something new you realized, discovered, or got to know..."
          />
          <button type="button" className="btn" onClick={addLearned}>
            <Plus size={16} />
          </button>
        </div>
      </div>

      {/* Life happenings */}
      <div className="section-block">
        <div className="section-title">
          <span className="section-title-left">
            <HeartHandshake size={14} /> Everything That Happened Today
          </span>
        </div>
        <textarea
          className="textarea"
          rows={4}
          value={lifeNotes}
          onChange={(e) => setLifeNotes(e.target.value)}
          placeholder="Tell each other about your day — people you met, places you went, funny moments, feelings, or anything on your mind..."
        />
      </div>

      {/* Personal Photos & Videos for this day */}
      <div className="section-block">
        <div className="section-title">
          <span className="section-title-left">
            <ImageIcon size={14} /> Personal Photos &amp; Videos ({mediaList.length})
          </span>
        </div>

        {mediaError && <div className="alert-error">{mediaError}</div>}

        <div className="study-item" style={{ padding: 12, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              style={{ fontSize: '0.86rem', flex: 1, minWidth: 180 }}
            />
            <select
              className="input"
              style={{ width: 'auto' }}
              value={mediaVisibility}
              onChange={(e) => setMediaVisibility(e.target.value)}
            >
              <option value="space">Circle Only</option>
              <option value="self">Only Me</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 200 }}
              value={mediaCaption}
              onChange={(e) => setMediaCaption(e.target.value)}
              placeholder="Describe this photo or video (e.g. Evening walk, Whiteboard DSA notes...)"
            />
            <button
              type="button"
              className="btn btn-soft"
              disabled={!selectedFile || uploadingMedia}
              onClick={handleUploadMedia}
            >
              <Upload size={14} /> {uploadingMedia ? 'Uploading...' : 'Add to Day'}
            </button>
          </div>
        </div>

        {mediaList.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, marginTop: 10 }}>
            {mediaList.map((m) => (
              <div key={m.id} className="study-item" style={{ padding: 8, display: 'grid', gap: 6 }}>
                {m.media_type === 'video' ? (
                  <video
                    src={api.mediaUrl(m.id)}
                    controls
                    style={{ width: '100%', maxHeight: 170, borderRadius: 10, background: '#000' }}
                  />
                ) : (
                  <img
                    src={api.mediaUrl(m.id)}
                    alt={m.caption || m.original_name}
                    style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 10 }}
                  />
                )}
                <input
                  className="input"
                  style={{ fontSize: '0.84rem', padding: '6px 8px' }}
                  defaultValue={m.caption || ''}
                  placeholder="Add description..."
                  onBlur={(e) => {
                    if (e.target.value.trim() !== (m.caption || '').trim()) {
                      handleUpdateCaption(m.id, e.target.value);
                    }
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  <span className="tag-chip">{m.visibility === 'self' ? 'Only Me' : 'Circle'}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleDeleteMedia(m.id)}
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button className="btn btn-primary" type="submit" disabled={saving}>
          <Save size={16} />
          {saving ? 'Saving...' : 'Save Today’s Post'}
        </button>
      </div>
    </form>
  );
}
