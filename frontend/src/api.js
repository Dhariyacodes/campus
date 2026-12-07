const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://campus-1-dfu0.onrender.com').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const raw = await response.text();
  let payload = null;
  try { payload = raw ? JSON.parse(raw) : null; } catch { payload = raw; }
  if (!response.ok) {
    const message = payload?.message || payload?.error || (typeof payload === 'string' ? payload : `Request failed (${response.status})`);
    throw new Error(message);
  }
  return payload;
}

export const api = {
  baseUrl: API_BASE,
  events: () => request('/api/events'),
  event: (id) => request(`/api/events/${encodeURIComponent(id)}`),
  myRegistrations: (userId) => request(`/api/me/registrations${userId ? `?user_id=${encodeURIComponent(userId)}` : ''}`),
  roster: (id) => request(`/api/events/${encodeURIComponent(id)}/registrations`),
  register: (userId, eventId) => request('/api/registrations', { method: 'POST', body: JSON.stringify({ user_id: userId, event_id: eventId }) }),
};

export function unwrapList(data, keys = []) {
  if (Array.isArray(data)) return data;
  for (const key of keys) if (Array.isArray(data?.[key])) return data[key];
  return [];
}
