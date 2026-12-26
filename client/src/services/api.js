const rawEnvUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE = rawEnvUrl
  ? (rawEnvUrl.endsWith('/api') ? rawEnvUrl : `${rawEnvUrl}/api`)
  : '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/health'),

  getSymptoms: (query = '') =>
    request(`/symptoms${query ? `?q=${encodeURIComponent(query)}` : ''}`),

  getDiseases: (query = '') =>
    request(`/diseases${query ? `?q=${encodeURIComponent(query)}` : ''}`),

  predictDiseases: (symptomIds) =>
    request('/predict', {
      method: 'POST',
      body: JSON.stringify({ symptomIds })
    }),

  getChecks: () => request('/checks'),

  createCheck: (payload) =>
    request('/checks', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateCheck: (id, payload) =>
    request(`/checks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  deleteCheck: (id) =>
    request(`/checks/${id}`, {
      method: 'DELETE'
    }),

  async streamChat({ messages, context, onToken, signal }) {
    const res = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, context }),
      signal
    });

    if (!res.ok || !res.body) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `Chat service failed (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = JSON.parse(line.slice(5).trim());
        if (payload.error) throw new Error(payload.error);
        if (payload.token && onToken) onToken(payload.token);
      }
    }
  }
};
