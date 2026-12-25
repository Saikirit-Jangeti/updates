import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, MessageCircle, Send, ShieldAlert, Trash2 } from 'lucide-react';
import { api } from '../api.js';

const CATEGORIES = [
  { id: 'all', label: 'All Posts' },
  { id: 'learning', label: 'What I Learned' },
  { id: 'dsa', label: 'DSA & Coding' },
  { id: 'project', label: 'Projects' },
  { id: 'life', label: 'Life & Moments' },
  { id: 'note', label: 'Private Note' },
];

const QUICK_EMOJIS = ['🔥', '❤️', '👏', '💡', '🚀'];

export default function PrivateFeedView({ currentUser }) {
  const [posts, setPosts] = useState([]);
  const [filterCat, setFilterCat] = useState('all');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  // Composer state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('learning');
  const [visibility, setVisibility] = useState('space'); // 'space' | 'self'
  const [tagsInput, setTagsInput] = useState('');
  const [commentDrafts, setCommentDrafts] = useState({});

  const loadPosts = async (cat = filterCat) => {
    try {
      const res = await api.getPrivatePosts(cat);
      setPosts(res.posts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts(filterCat);
  }, [filterCat]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setError('');
    if (!content.trim()) {
      setError('Write something to post.');
      return;
    }
    setPosting(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await api.createPrivatePost({
        title: title.trim(),
        content: content.trim(),
        category,
        tags,
        visibility,
        internal_only: true,
      });
      setPosts((prev) => [res.post, ...prev]);
      setTitle('');
      setContent('');
      setTagsInput('');
    } catch (err) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  };

  const handleDeletePost = async (postId) => {
    try {
      await api.deletePrivatePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReact = async (postId, emoji) => {
    try {
      const res = await api.togglePrivatePostReaction(postId, emoji);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddComment = async (postId) => {
    const body = (commentDrafts[postId] || '').trim();
    if (!body) return;
    try {
      const res = await api.addPrivatePostComment(postId, body);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 12,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lock size={19} color="var(--primary)" /> Internal-Only Circle Feed
            </h2>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Post learnings, DSA breakthroughs, or personal updates strictly inside this website.
            </p>
          </div>
          <div
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              background: 'var(--success-soft)',
              color: 'var(--success)',
              fontSize: '0.82rem',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <ShieldAlert size={14} /> Never Cross-Posted to LinkedIn / External Platforms
          </div>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleCreatePost} style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Post title (optional)"
            />
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <select className="input" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
              <option value="space">Visible to Approved Circle Only</option>
              <option value="self">Visible Only to Me (Personal Vault)</option>
            </select>
          </div>

          <textarea
            className="input"
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share what you learned today, a DSA pattern, or an update that stays strictly inside this private space..."
          />

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 200 }}
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Tags (comma separated, e.g. dp, react, career)"
            />
            <button type="submit" className="btn btn-primary" disabled={posting}>
              <Lock size={14} /> {posting ? 'Posting...' : 'Post Privately Here'}
            </button>
          </div>
        </form>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            className={`nav-pill ${filterCat === c.id ? 'active' : ''}`}
            onClick={() => setFilterCat(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card empty-state">Loading private posts...</div>
      ) : posts.length === 0 ? (
        <div className="card empty-state">
          No internal-only posts yet in this category. Create your first private post above!
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {posts.map((post) => {
            const canDelete = post.user_id === currentUser.id || currentUser.role === 'admin';
            return (
              <div key={post.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      className="user-avatar"
                      style={{ background: `${post.author?.accent_color || '#d96b43'}25` }}
                    >
                      {post.author?.avatar || '✨'}
                    </span>
                    <div>
                      <div style={{ fontWeight: 700 }}>{post.author?.name || 'Member'}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {post.created_at ? new Date(post.created_at).toLocaleString() : ''}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="tag-chip">{post.category}</span>
                    <span
                      className="tag-chip"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      title="Internal-only post: never cross-posted"
                    >
                      {post.visibility === 'self' ? <EyeOff size={12} /> : <Eye size={12} />}
                      {post.visibility === 'self' ? 'Only Me' : 'Circle Only'}
                    </span>
                    {canDelete && (
                      <button
                        className="icon-btn"
                        onClick={() => handleDeletePost(post.id)}
                        title="Delete post"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {post.title && <h3 style={{ margin: '12px 0 6px', fontSize: '1.15rem' }}>{post.title}</h3>}
                <p style={{ margin: '8px 0', whiteSpace: 'pre-wrap' }}>{post.content}</p>

                {post.tags?.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    {post.tags.map((t, i) => (
                      <span key={i} className="tag-chip">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginTop: 14,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {QUICK_EMOJIS.map((emoji) => {
                      const matches = (post.reactions || []).filter((r) => r.emoji === emoji);
                      const mine = matches.some((r) => r.user_id === currentUser.id);
                      return (
                        <button
                          key={emoji}
                          type="button"
                          className={`mood-pill ${mine ? 'active' : ''}`}
                          onClick={() => handleReact(post.id, emoji)}
                          style={{ padding: '4px 10px', fontSize: '0.85rem' }}
                        >
                          {emoji} {matches.length > 0 ? matches.length : ''}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <MessageCircle size={14} /> {(post.comments || []).length} comments
                  </div>
                </div>

                {(post.comments || []).length > 0 && (
                  <div style={{ display: 'grid', gap: 6, marginTop: 10 }}>
                    {post.comments.map((c) => (
                      <div key={c.id} className="task-item" style={{ padding: '8px 10px', fontSize: '0.88rem' }}>
                        <strong>
                          {c.user_avatar} {c.user_name}:
                        </strong>{' '}
                        {c.body}
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <input
                    className="input"
                    value={commentDrafts[post.id] || ''}
                    onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                    placeholder="Write a private comment..."
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddComment(post.id);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-soft"
                    onClick={() => handleAddComment(post.id)}
                  >
                    <Send size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
