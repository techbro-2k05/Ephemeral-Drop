const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

export function createDrop(payload, delayMinutes, ttlHours) {
  return request('/api/drops', {
    method: 'POST',
    body: JSON.stringify({ payload, delayMinutes, ttlHours }),
  });
}

export function getDropStatus(id) {
  return request(`/api/drops/${id}/status`);
}

export function revealDrop(id) {
  return request(`/api/drops/${id}/reveal`, { method: 'POST' });
}
