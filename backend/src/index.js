import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { pool, waitDb } from './db.js';
import { runSeed } from './seed.js';

const SECRET = process.env.JWT_SECRET || 'tidal-dev-secret';
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json());

/* async 路由统一捕错，避免单条 SQL 错误击坠进程 */
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ---------- auth ---------- */
const sign = (u) => jwt.sign({ id: u.id, phone: u.phone }, SECRET, { expiresIn: '7d' });
const publicUser = (u) => ({ id: u.id, phone: u.phone, nickname: u.name || `创作者${u.phone.slice(-4)}`, hue: u.hue });

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: '未登录' });
  try { req.uid = jwt.verify(token, SECRET).id; next(); }
  catch { res.status(401).json({ error: '登录已过期' }); }
}

app.post('/api/auth/register', ah(async (req, res) => {
  const { phone, password, nickname } = req.body || {};
  if (!/^1\d{10}$/.test(phone || '')) return res.status(400).json({ error: '请输入 11 位手机号' });
  if (!password || password.length < 6) return res.status(400).json({ error: '密码至少 6 位' });
  const [[exist]] = await pool.query('SELECT id FROM users WHERE phone=?', [phone]);
  if (exist) return res.status(409).json({ error: '该手机号已注册' });
  const hash = await bcrypt.hash(password, 10);
  const name = (nickname || '').trim() || `创作者${phone.slice(-4)}`;
  const hue = Math.floor(Math.random() * 360);
  const avatar = `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(phone)}&backgroundColor=141419`;
  // 注册即随机落入一个行业星群 + 随机 1-2 个子标签
  const [mains] = await pool.query('SELECT id FROM tags WHERE parent_id IS NULL ORDER BY sort');
  const main = mains.length ? mains[Math.floor(Math.random() * mains.length)] : null;
  let subs = [];
  if (main) {
    const [ss] = await pool.query('SELECT id FROM tags WHERE parent_id=?', [main.id]);
    subs = ss.sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 2)).map(x => x.id);
  }
  const [r] = await pool.query(
    'INSERT INTO users (phone, password_hash, hue, name, avatar_url, visibility, tag_id, sub_tags) VALUES (?,?,?,?,?,?,?,?)',
    [phone, hash, hue, name, avatar, 'private', main ? main.id : null, JSON.stringify(subs)]);
  const user = { id: r.insertId, phone, nickname: name, hue };
  res.json({ token: sign(user), user });
}));

app.post('/api/auth/login', ah(async (req, res) => {
  const { phone, password } = req.body || {};
  const [[u]] = await pool.query('SELECT * FROM users WHERE phone=?', [phone || '']);
  if (!u || !(await bcrypt.compare(password || '', u.password_hash)))
    return res.status(401).json({ error: '手机号或密码错误' });
  res.json({ token: sign(u), user: publicUser(u) });
}));

app.get('/api/me', auth, ah(async (req, res) => {
  const [[u]] = await pool.query('SELECT * FROM users WHERE id=?', [req.uid]);
  if (!u) return res.status(401).json({ error: '用户不存在' });
  res.json({ user: publicUser(u) });
}));

/* ---------- 头像代理（绕开第三方 CORS，白名单 + 内存缓存）---------- */
const AV_HOSTS = ['randomuser.me', 'api.dicebear.com', 'picsum.photos', 'i.pravatar.cc', 'images.unsplash.com', 'cdn.jsdelivr.net', 'raw.githubusercontent.com', 'avatars.githubusercontent.com'];
const avCache = new Map();
app.get('/api/avatar', ah(async (req, res) => {
  const u = String(req.query.u || '');
  let url;
  try { url = new URL(u); } catch { return res.status(400).end(); }
  if (url.protocol !== 'https:' || !AV_HOSTS.includes(url.hostname)) return res.status(403).end();
  const hit = avCache.get(u);
  if (hit) {
    res.set('Content-Type', hit.type);
    res.set('Cache-Control', 'public, max-age=604800');
    return res.end(hit.buf);
  }
  const r = await fetch(u);
  if (!r.ok) return res.status(502).end();
  const buf = Buffer.from(await r.arrayBuffer());
  const type = r.headers.get('content-type') || 'image/jpeg';
  if (avCache.size > 600) avCache.clear();
  avCache.set(u, { buf, type });
  res.set('Content-Type', type);
  res.set('Cache-Control', 'public, max-age=604800');
  res.end(buf);
}));

/* ---------- tags ---------- */
app.get('/api/tags', ah(async (_req, res) => {
  const [rows] = await pool.query('SELECT id, name, parent_id, sort FROM tags ORDER BY sort, id');
  res.json({
    tags: rows.filter(r => !r.parent_id).map(r => ({
      id: r.id, name: r.name,
      subs: rows.filter(s => s.parent_id === r.id).map(s => ({ id: s.id, name: s.name })),
    })),
  });
}));

/* ---------- cards ---------- */
const CARD_SELECT = `
  SELECT u.id, u.name, u.title, u.company, u.bio, u.avatar_url, u.hue, u.tag_id, u.sub_tags, u.visibility, u.source, u.created_at,
         t.name AS tag_name,
         (SELECT COUNT(*) FROM connections c WHERE c.from_user_id=u.id OR c.to_user_id=u.id) AS conn_count
  FROM users u LEFT JOIN tags t ON t.id=u.tag_id`;

async function tagMap() {
  const [rows] = await pool.query('SELECT id, name FROM tags');
  return new Map(rows.map(r => [r.id, r.name]));
}
/* mysql2 的 JSON 列可能返回对象或字符串，统一归一 */
const parseSubs = (v) => {
  try {
    const arr = typeof v === 'string' ? JSON.parse(v) : (v || []);
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
};
const shape = (r, tm) => ({
  id: r.id, name: r.name, title: r.title, company: r.company, bio: r.bio,
  avatar_url: r.avatar_url, hue: r.hue, tag_id: r.tag_id, tag_name: r.tag_name,
  visibility: r.visibility, created_at: r.created_at, conn_count: r.conn_count, source: r.source,
  sub_tags: parseSubs(r.sub_tags).map(id => ({ id, name: tm.get(id) })).filter(x => x.name),
});

app.get('/api/cards', ah(async (req, res) => {
  const { scope, tag_id } = req.query;
  const tm = await tagMap();
  let rows;
  if (scope === 'mine') {
    const h = req.headers.authorization || '';
    try { req.uid = jwt.verify(h.slice(7), SECRET).id; } catch { return res.status(401).json({ error: '未登录' }); }
    [rows] = await pool.query(`${CARD_SELECT} WHERE u.id=?`, [req.uid]);
  } else {
    const where = tag_id ? 'WHERE u.visibility="public" AND u.tag_id=?' : 'WHERE u.visibility="public"';
    [rows] = await pool.query(`${CARD_SELECT} ${where} ORDER BY u.id`, tag_id ? [tag_id] : []);
  }
  res.json({ cards: rows.map(r => shape(r, tm)) });
}));

app.get('/api/cards/:id', ah(async (req, res) => {
  const id = Number(req.params.id);
  const tm = await tagMap();
  const [[r]] = await pool.query(`${CARD_SELECT} WHERE u.id=?`, [id]);
  if (!r) return res.status(404).json({ error: '名片不存在' });
  const [links] = await pool.query('SELECT id, kind, label, url FROM links WHERE user_id=? ORDER BY sort, id', [id]);
  const [conns] = await pool.query(`
    SELECT c.id, c.note, c.from_user_id,
           o.id AS oid, o.name AS oname, o.title AS otitle, o.avatar_url AS oavatar, o.hue AS ohue
    FROM connections c
    JOIN users o ON o.id = IF(c.from_user_id=?, c.to_user_id, c.from_user_id)
    WHERE c.from_user_id=? OR c.to_user_id=?
    ORDER BY c.id`, [id, id, id]);
  res.json({
    card: shape(r, tm),
    links,
    connections: conns.map(c => ({
      id: c.id, note: c.note, mine: c.from_user_id === id,
      user: { id: c.oid, name: c.oname, title: c.otitle, avatar_url: c.oavatar, hue: c.ohue },
    })),
  });
}));

app.patch('/api/me/card', auth, ah(async (req, res) => {
  const { name, title, company, bio, avatar_url, tag_id, sub_tag_ids, visibility, links } = req.body || {};
  const [[u]] = await pool.query('SELECT * FROM users WHERE id=?', [req.uid]);
  const subs = Array.isArray(sub_tag_ids)
    ? JSON.stringify(sub_tag_ids.slice(0, 6))
    : JSON.stringify(parseSubs(u.sub_tags));
  await pool.query(
    `UPDATE users SET name=?, title=?, company=?, bio=?, avatar_url=?, tag_id=?, sub_tags=?, visibility=? WHERE id=?`,
    [String(name ?? u.name).slice(0, 40), String(title ?? u.title).slice(0, 60),
     String(company ?? u.company).slice(0, 60), String(bio ?? u.bio).slice(0, 200),
     String(avatar_url ?? u.avatar_url).slice(0, 255), tag_id !== undefined ? (tag_id || null) : u.tag_id,
     subs, visibility === 'public' ? 'public' : visibility === 'private' ? 'private' : u.visibility, req.uid]);
  if (Array.isArray(links)) {
    await pool.query('DELETE FROM links WHERE user_id=?', [req.uid]);
    for (let i = 0; i < links.slice(0, 8); i++) {
      const l = links[i];
      if (!l?.url) continue;
      await pool.query('INSERT INTO links (user_id, kind, label, url, sort) VALUES (?,?,?,?,?)',
        [req.uid, String(l.kind || 'site').slice(0, 20), String(l.label || '').slice(0, 40), String(l.url).slice(0, 255), i]);
    }
  }
  const tm = await tagMap();
  const [[r]] = await pool.query(`${CARD_SELECT} WHERE u.id=?`, [req.uid]);
  const [ls] = await pool.query('SELECT id, kind, label, url FROM links WHERE user_id=? ORDER BY sort, id', [req.uid]);
  res.json({ card: shape(r, tm), links: ls });
}));

/* ---------- connections ---------- */
app.post('/api/connections', auth, ah(async (req, res) => {
  const { to_user_id, note } = req.body || {};
  const to = Number(to_user_id);
  if (!to || to === req.uid) return res.status(400).json({ error: '不能关联自己' });
  const [[t]] = await pool.query('SELECT id FROM users WHERE id=?', [to]);
  if (!t) return res.status(404).json({ error: '对方不存在' });
  const [[ex]] = await pool.query(
    'SELECT id FROM connections WHERE (from_user_id=? AND to_user_id=?) OR (from_user_id=? AND to_user_id=?)',
    [req.uid, to, to, req.uid]);
  if (ex) return res.json({ ok: true, existing: true });
  await pool.query('INSERT IGNORE INTO connections (from_user_id, to_user_id, note) VALUES (?,?,?)',
    [req.uid, to, String(note || '').slice(0, 40)]);
  res.json({ ok: true });
}));

app.delete('/api/connections/:id', auth, ah(async (req, res) => {
  const id = Number(req.params.id);
  const [r] = await pool.query('DELETE FROM connections WHERE id=? AND (from_user_id=? OR to_user_id=?)', [id, req.uid, req.uid]);
  if (!r.affectedRows) return res.status(404).json({ error: '关联不存在' });
  res.json({ ok: true });
}));

app.get('/api/graph', ah(async (_req, res) => {
  const [rows] = await pool.query(`
    SELECT c.from_user_id AS a, c.to_user_id AS b FROM connections c
    JOIN users ua ON ua.id=c.from_user_id AND ua.visibility='public'
    JOIN users ub ON ub.id=c.to_user_id AND ub.visibility='public'`);
  res.json({ edges: rows });
}));

app.get('/api/stats', ah(async (_req, res) => {
  const [[s]] = await pool.query(`
    SELECT (SELECT COUNT(*) FROM users WHERE visibility='public') AS cards,
           (SELECT COUNT(*) FROM connections) AS connections`);
  res.json(s);
}));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || '服务器错误' });
});

await waitDb();
await runSeed();
app.listen(PORT, () => console.log(`[tidal] api on :${PORT}`));