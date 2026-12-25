import React, { useEffect, useState } from 'react';
import { Calendar, Eye, EyeOff, Film, Image as ImageIcon, Lock, Trash2, Upload, X } from 'lucide-react';
import { api } from '../api.js';

export default function MediaVaultView({ currentUser, onSelectDate }) {
  const [items, setItems] = useState([]);
  const [filterType, setFilterType] = useState('all');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [zoomed, setZoomed] = useState(null);

  // Upload form
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState('');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [visibility, setVisibility] = useState('space');

  const loadMedia = async (type = filterType) => {
    try {
      const res = await api.listMedia({ mediaType: type });
      setItems(res.media || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMedia(filterType);
  }, [filterType]);

  const handleUpload = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!file) {
      setError('Please select a photo or video file.');
      return;
    }
    setUploading(true);
    try {
      const res = await api.uploadMedia({
        file,
        caption: caption.trim(),
        entryDate,
        visibility,
      });
      setItems((prev) => [res.media, ...prev]);
      setFile(null);
      setCaption('');
      setMessage('Photo/Video saved to your private database!');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleCaptionSave = async (id, nextCaption) => {
    try {
      const res = await api.updateMedia(id, { caption: nextCaption });
      setItems((prev) => prev.map((m) => (m.id === id ? res.media : m)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteMedia(id);
      setItems((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ImageIcon size={20} color="var(--primary)" /> Personal Photos &amp; Videos Vault
            </h2>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Upload personal photos and videos with descriptions, linked to your database and Daily Logs. Never shared externally.
            </p>
          </div>
          <span className="tag-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Lock size={13} /> Private Database Storage
          </span>
        </div>

        {message && <div className="alert-success">{message}</div>}
        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleUpload} style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <div>
              <label className="label">Photo or Video File</label>
              <input
                type="file"
                accept="image/*,video/*"
                className="input"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>
            <div>
              <label className="label">Link to Daily Log Date (optional)</label>
              <input
                type="date"
                className="input"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Visibility</label>
              <select className="input" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
                <option value="space">Approved Circle Only</option>
                <option value="self">Only Me (Private Vault)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Describe this photo or video..."
            />
            <button type="submit" className="btn btn-primary" disabled={uploading}>
              <Upload size={15} /> {uploading ? 'Uploading...' : 'Upload to Vault'}
            </button>
          </div>
        </form>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          className={`nav-pill ${filterType === 'all' ? 'active' : ''}`}
          onClick={() => setFilterType('all')}
        >
          All Media
        </button>
        <button
          className={`nav-pill ${filterType === 'image' ? 'active' : ''}`}
          onClick={() => setFilterType('image')}
        >
          <ImageIcon size={14} /> Photos
        </button>
        <button
          className={`nav-pill ${filterType === 'video' ? 'active' : ''}`}
          onClick={() => setFilterType('video')}
        >
          <Film size={14} /> Videos
        </button>
      </div>

      {loading ? (
        <div className="card empty-state">Loading personal gallery...</div>
      ) : items.length === 0 ? (
        <div className="card empty-state">No personal photos or videos uploaded yet.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {items.map((m) => {
            const canEdit = m.user_id === currentUser.id || currentUser.role === 'admin';
            return (
              <div key={m.id} className="card card-interactive" style={{ padding: 12, display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                  <span>
                    {m.author?.avatar} <strong>{m.author?.name || 'Member'}</strong>
                  </span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {m.entry_date && (
                      <button
                        type="button"
                        className="tag-chip"
                        onClick={() => onSelectDate && onSelectDate(m.entry_date)}
                        style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        title="Open this Daily Log"
                      >
                        <Calendar size={11} /> {m.entry_date}
                      </button>
                    )}
                    <span className="tag-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      {m.visibility === 'self' ? <EyeOff size={11} /> : <Eye size={11} />}
                      {m.visibility === 'self' ? 'Only Me' : 'Circle'}
                    </span>
                  </div>
                </div>

                {m.media_type === 'video' ? (
                  <video
                    src={api.mediaUrl(m.id)}
                    controls
                    style={{ width: '100%', height: 190, borderRadius: 12, background: '#000' }}
                  />
                ) : (
                  <img
                    src={api.mediaUrl(m.id)}
                    alt={m.caption || m.original_name}
                    onClick={() => setZoomed(m)}
                    style={{
                      width: '100%',
                      height: 190,
                      objectFit: 'cover',
                      borderRadius: 12,
                      cursor: 'zoom-in',
                    }}
                  />
                )}

                {canEdit ? (
                  <input
                    className="input"
                    style={{ fontSize: '0.86rem', padding: '6px 10px' }}
                    defaultValue={m.caption || ''}
                    placeholder="Add a description..."
                    onBlur={(e) => {
                      if (e.target.value.trim() !== (m.caption || '').trim()) {
                        handleCaptionSave(m.id, e.target.value);
                      }
                    }}
                  />
                ) : (
                  <div style={{ fontSize: '0.88rem' }}>{m.caption || 'No description'}</div>
                )}

                {canEdit && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(m.id)}>
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {zoomed && (
        <div
          onClick={() => setZoomed(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.82)',
            zIndex: 100,
            display: 'grid',
            placeItems: 'center',
            padding: 20,
          }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: '90vw', maxHeight: '90vh', display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-sm" onClick={() => setZoomed(null)}>
                <X size={15} /> Close
              </button>
            </div>
            <img
              src={api.mediaUrl(zoomed.id)}
              alt={zoomed.caption || zoomed.original_name}
              style={{ maxWidth: '100%', maxHeight: '78vh', borderRadius: 12 }}
            />
            {zoomed.caption && (
              <div style={{ color: '#fff', textAlign: 'center', fontSize: '0.95rem' }}>{zoomed.caption}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
