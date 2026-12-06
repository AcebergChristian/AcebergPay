const TOKEN_KEY = 'tidal_token';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);

async function req(method, url, body) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `请求失败 (${res.status})`);
  return data;
}

export const api = {
  register: (b) => req('POST', '/api/auth/register', b),
  login: (b) => req('POST', '/api/auth/login', b),
  me: () => req('GET', '/api/me'),
  tags: () => req('GET', '/api/tags'),
  publicCards: (tagId) => req('GET', `/api/cards${tagId ? `?tag_id=${tagId}` : ''}`),
  card: (id) => req('GET', `/api/cards/${id}`),
  saveCard: (b) => req('PATCH', '/api/me/card', b),
  graph: () => req('GET', '/api/graph'),
  stats: () => req('GET', '/api/stats'),
  connect: (to_user_id, note) => req('POST', '/api/connections', { to_user_id, note }),
  disconnect: (id) => req('DELETE', `/api/connections/${id}`),
};

export const LINK_KINDS = [
  ['site', '个人主页'],
  ['github', 'GitHub'],
  ['linkedin', 'LinkedIn'],
  ['wechat', '微信'],
  ['email', '邮箱'],
  ['xhs', '小红书'],
  ['x', 'X / Twitter'],
];

export const dicebear = (seed) =>
  `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seed)}&backgroundColor=141419`;