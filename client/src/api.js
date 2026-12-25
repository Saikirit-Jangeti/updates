const TOKEN_KEY = 'daily_tracker_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data.detail === 'string'
        ? data.detail
        : data.error || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  spaceStatus: () => request('/api/space/status'),
  setupSpace: (payload) =>
    request('/api/space/setup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),

  // Admin access control
  adminListMembers: () => request('/api/admin/members'),
  adminAddMember: (payload) =>
    request('/api/admin/members', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateMember: (id, payload) =>
    request(`/api/admin/members/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  adminDeleteMember: (id) =>
    request(`/api/admin/members/${id}`, { method: 'DELETE' }),

  // Daily tracker
  getDay: (date) => request(`/api/day/${date}`),
  saveDay: (date, payload) =>
    request(`/api/day/${date}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleReaction: (entryId, emoji) =>
    request(`/api/entries/${entryId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    }),
  addComment: (entryId, body) =>
    request(`/api/entries/${entryId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  deleteComment: (commentId) =>
    request(`/api/comments/${commentId}`, { method: 'DELETE' }),
  getCalendar: (yearMonth) => request(`/api/calendar/${yearMonth}`),
  search: ({ q = '', userId = '', category = 'all' }) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (userId) params.set('userId', userId);
    if (category) params.set('category', category);
    return request(`/api/search?${params.toString()}`);
  },
  getStats: () => request('/api/stats'),
  updateProfile: (payload) =>
    request('/api/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  updateSpace: (name) =>
    request('/api/space', { method: 'PUT', body: JSON.stringify({ name }) }),
  exportAll: () => request('/api/export'),

  // Connected Profiles (LinkedIn, LeetCode, GitHub, etc.)
  getProfiles: () => request('/api/profiles'),
  getProfileAnalytics: (userId, days = 30) =>
    request(`/api/profiles/${userId}/analytics?days=${days}`),
  upsertAccount: (payload) =>
    request('/api/profiles/accounts', { method: 'PUT', body: JSON.stringify(payload) }),
  syncAccount: (accountId) =>
    request(`/api/profiles/accounts/${accountId}/sync`, { method: 'POST' }),
  deleteAccount: (accountId) =>
    request(`/api/profiles/accounts/${accountId}`, { method: 'DELETE' }),

  // Private / Internal-only posts (never cross-posted)
  getPrivatePosts: (category = 'all') =>
    request(`/api/private-posts?category=${encodeURIComponent(category)}`),
  createPrivatePost: (payload) =>
    request('/api/private-posts', { method: 'POST', body: JSON.stringify(payload) }),
  deletePrivatePost: (postId) =>
    request(`/api/private-posts/${postId}`, { method: 'DELETE' }),
  togglePrivatePostReaction: (postId, emoji) =>
    request(`/api/private-posts/${postId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    }),
  addPrivatePostComment: (postId, body) =>
    request(`/api/private-posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  deletePrivatePostComment: (commentId) =>
    request(`/api/private-posts/comments/${commentId}`, { method: 'DELETE' }),

  // Personal Photos & Videos Vault
  mediaUrl: (mediaId) => {
    const token = getToken();
    return `/api/media/file/${mediaId}?token=${encodeURIComponent(token || '')}`;
  },
  listMedia: ({ entryDate = '', mediaType = 'all' } = {}) => {
    const params = new URLSearchParams();
    if (entryDate) params.set('entry_date', entryDate);
    if (mediaType) params.set('media_type', mediaType);
    return request(`/api/media?${params.toString()}`);
  },
  uploadMedia: async ({ file, caption = '', entryDate = '', visibility = 'space' }) => {
    const token = getToken();
    const form = new FormData();
    form.append('file', file);
    form.append('caption', caption);
    form.append('entry_date', entryDate);
    form.append('visibility', visibility);

    const res = await fetch('/api/media/upload', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = typeof data.detail === 'string' ? data.detail : data.error || `Upload failed (${res.status})`;
      throw new Error(msg);
    }
    return data;
  },
  updateMedia: (mediaId, payload) =>
    request(`/api/media/${mediaId}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMedia: (mediaId) =>
    request(`/api/media/${mediaId}`, { method: 'DELETE' }),
};
