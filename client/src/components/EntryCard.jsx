import React, { useState } from 'react';
import {
  CheckSquare,
  BookOpen,
  Lightbulb,
  HeartHandshake,
  Edit3,
  Send,
  Trash2,
  Sparkles,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { api } from '../api.js';

const REACTION_EMOJIS = ['❤️', '🔥', '👏', '🥰', '💡'];

export default function EntryCard({
  user,
  entry,
  media = [],
  isOwner,
  currentUserId,
  onEdit,
  onToggleTask,
  onToggleReaction,
  onAddComment,
  onDeleteComment,
}) {
  const [commentBody, setCommentBody] = useState('');
  const [sending, setSending] = useState(false);
  const [zoomedImg, setZoomedImg] = useState(null);
  const mediaItems = entry?.media?.length ? entry.media : media;

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!commentBody.trim() || !entry) return;
    setSending(true);
    try {
      await onAddComment(entry.id, commentBody.trim());
      setCommentBody('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="card partner-card">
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
            <h3 className="partner-name">{user.name}</h3>
            {entry ? (
              <span className="mood-badge">{entry.mood}</span>
            ) : (
              <div className="brand-sub">No post yet for this day</div>
            )}
          </div>
        </div>

        {isOwner && (
          <button className="btn btn-sm" onClick={onEdit}>
            <Edit3 size={14} /> {entry ? 'Edit' : 'Write Post'}
          </button>
        )}
      </div>

      {!entry && mediaItems.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: '0 0 12px' }}>
            {isOwner
              ? "You haven't shared your day yet."
              : `${user.name} hasn't posted for this day yet.`}
          </p>
          {isOwner && (
            <button className="btn btn-primary btn-sm" onClick={onEdit}>
              Write Today&apos;s Entry
            </button>
          )}
        </div>
      ) : (
        <>
          {entry?.highlight && (
            <div className="highlight-box" style={{ borderLeftColor: user.accent_color }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, marginRight: 6 }}>
                <Sparkles size={14} /> Highlight:
              </span>
              {entry.highlight}
            </div>
          )}

          {entry?.tasks?.length > 0 && (
            <div className="section-block">
              <div className="section-title">
                <span className="section-title-left">
                  <CheckSquare size={14} /> Tasks &amp; Activities
                </span>
                <span>
                  {entry.tasks.filter((t) => t.done).length}/{entry.tasks.length} done
                </span>
              </div>
              <div className="task-list">
                {entry.tasks.map((t) => (
                  <div key={t.id} className={`task-row ${t.done ? 'done' : ''}`}>
                    <input
                      type="checkbox"
                      checked={t.done}
                      disabled={!isOwner}
                      onChange={() => isOwner && onToggleTask(t.id)}
                    />
                    <span className="task-text">{t.text}</span>
                    {t.tag && <span className="task-tag">{t.tag}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {entry?.studies?.length > 0 && (
            <div className="section-block">
              <div className="section-title">
                <span className="section-title-left">
                  <BookOpen size={14} /> Studied
                </span>
              </div>
              <div className="item-list">
                {entry.studies.map((s) => (
                  <div key={s.id} className="study-item">
                    <div className="study-item-head">
                      <span>{s.topic}</span>
                      {s.duration && <span className="study-duration">{s.duration}</span>}
                    </div>
                    {s.notes && <p className="study-notes">{s.notes}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {entry?.learned?.length > 0 && (
            <div className="section-block">
              <div className="section-title">
                <span className="section-title-left">
                  <Lightbulb size={14} /> Learned / Known
                </span>
              </div>
              <div className="item-list">
                {entry.learned.map((l) => (
                  <div key={l.id} className="learned-item">
                    <span>💡</span>
                    <span>{l.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {entry?.life_notes && (
            <div className="section-block">
              <div className="section-title">
                <span className="section-title-left">
                  <HeartHandshake size={14} /> Life Today
                </span>
              </div>
              <div className="life-prose">{entry.life_notes}</div>
            </div>
          )}

          {mediaItems.length > 0 && (
            <div className="section-block">
              <div className="section-title">
                <span className="section-title-left">
                  <ImageIcon size={14} /> Photos &amp; Videos ({mediaItems.length})
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                {mediaItems.map((m) => (
                  <div key={m.id} className="study-item" style={{ padding: 8, display: 'grid', gap: 6 }}>
                    {m.media_type === 'video' ? (
                      <video
                        src={api.mediaUrl(m.id)}
                        controls
                        style={{ width: '100%', maxHeight: 200, borderRadius: 10, background: '#000' }}
                      />
                    ) : (
                      <img
                        src={api.mediaUrl(m.id)}
                        alt={m.caption || m.original_name}
                        onClick={() => setZoomedImg(m)}
                        style={{
                          width: '100%',
                          height: 165,
                          objectFit: 'cover',
                          borderRadius: 10,
                          cursor: 'zoom-in',
                        }}
                      />
                    )}
                    {m.caption && (
                      <div style={{ fontSize: '0.86rem', color: 'var(--text)' }}>{m.caption}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {zoomedImg && (
            <div
              onClick={() => setZoomedImg(null)}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.8)',
                zIndex: 100,
                display: 'grid',
                placeItems: 'center',
                padding: 20,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{ maxWidth: '90vw', maxHeight: '90vh', display: 'grid', gap: 8 }}
              >
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-sm" onClick={() => setZoomedImg(null)}>
                    <X size={15} /> Close
                  </button>
                </div>
                <img
                  src={api.mediaUrl(zoomedImg.id)}
                  alt={zoomedImg.caption || zoomedImg.original_name}
                  style={{ maxWidth: '100%', maxHeight: '78vh', borderRadius: 12 }}
                />
                {zoomedImg.caption && (
                  <div style={{ color: '#fff', textAlign: 'center', fontSize: '0.95rem' }}>
                    {zoomedImg.caption}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Reactions & Comments */}
          {entry && (
            <div className="social-bar">
            <div className="reaction-row">
              {REACTION_EMOJIS.map((emoji) => {
                const matching = (entry.reactions || []).filter((r) => r.emoji === emoji);
                const mine = matching.some((r) => r.user_id === currentUserId);
                return (
                  <button
                    key={emoji}
                    type="button"
                    className={`reaction-chip ${mine ? 'active' : ''}`}
                    onClick={() => onToggleReaction(entry.id, emoji)}
                  >
                    <span>{emoji}</span>
                    {matching.length > 0 && <span>{matching.length}</span>}
                  </button>
                );
              })}
            </div>

            {entry.comments && entry.comments.length > 0 && (
              <div className="comments-list">
                {entry.comments.map((c) => (
                  <div key={c.id} className="comment-item">
                    <div>
                      <strong>
                        {c.user_avatar} {c.user_name}:{' '}
                      </strong>
                      <span>{c.body}</span>
                    </div>
                    {c.user_id === currentUserId && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onDeleteComment(c.id)}
                        aria-label="Delete comment"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form className="comment-form" onSubmit={handleCommentSubmit}>
              <input
                className="input"
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder={`Leave a sweet note for ${user.name}...`}
              />
              <button className="btn btn-sm" type="submit" disabled={sending || !commentBody.trim()}>
                <Send size={14} />
              </button>
            </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
