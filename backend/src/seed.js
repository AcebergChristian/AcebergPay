import bcrypt from 'bcryptjs';
import { pool } from './db.js';

/* 8 个行业区域 = 3D 空间 8 片不等大星群；每区 40 张名片（GitHub 真实 + 仿真补足） */
const CATS = [
  {
    main: '产品 · 设计', subs: ['产品经理', '交互设计', '视觉设计', '用户研究'],
    titles: ['产品经理', '交互设计师', '视觉设计师', '设计负责人', '用户研究员', '产品总监', '体验设计师', '设计系统负责人', '产品运营', '创意总监'],
    orgs: ['潮汐实验室', '白盒设计', '南山科技', '拾光工作室', '几何互联', '素白设计', '群岛产品', '明室科技'],
    bios: ['把复杂留给自己，把简单留给用户。', '相信克制是最好的设计语言。', '在像素与人心之间修桥。', '做经得起时间检验的产品。', '先理解人，再定义物。', '设计是看不见的秩序。', '少一点功能，多一点意义。', '和用户一起把产品养大。'],
  },
  {
    main: '工程 · 研发', subs: ['前端', '后端', '算法', '架构', '测试'],
    titles: ['前端工程师', '后端工程师', '算法工程师', '架构师', '全栈工程师', '技术负责人', 'SRE', '测试开发', '基础设施工程师', '开源维护者'],
    orgs: ['深流科技', '开源社区', '云脊网络', '矩阵智能', '底层实验室', '白箱工程', '海峡云', '磐石基础'],
    bios: ['代码是写给人读的，顺便能运行。', '喜欢把系统拆到不能再拆。', '在确定性与混沌之间找平衡。', '持续重构，持续交付。', '简单优于聪明。', '让失败成为设计的一部分。', '监控先于功能。', '把无聊的事自动化。'],
  },
  {
    main: '影像 · 创作', subs: ['摄影', '导演', '剪辑', '生成艺术'],
    titles: ['独立摄影师', '导演', '剪辑师', '生成艺术家', '影像创作者', '策展人', '调色师', '声音设计', '制片', '视觉艺术家'],
    orgs: ['浮光影像', '野岛工作室', '独立创作', '暗房计划', '逆光制片', '银盐社', '帧间工作室', '海雾影像'],
    bios: ['用光线写日记。', '镜头是我的第二双眼睛。', '在帧与帧之间藏情绪。', '让机器做梦，让人醒来。', '等待比按下快门更重要。', '影像是时间的标本。', '剪掉的都是舍不得的。', '把日常拍成奇迹。'],
  },
  {
    main: 'AI · 研究', subs: ['大模型', '多模态', 'Agent', '数据'],
    titles: ['研究员', '算法科学家', 'AI 工程师', '数据科学家', '实验室负责人', '博士候选人', '推理优化工程师', '评测负责人', '研究工程师', '博士后'],
    orgs: ['远望研究院', '星丛智能', '高校实验室', '深空 AI', '涌现实验室', '尺度智能', '回声研究', '观星台'],
    bios: ['研究智能，也研究无知。', '相信涌现，也相信工程。', '让模型学会说人话。', '数据里藏着世界的倒影。', '评测比训练更诚实。', '小模型也有大尊严。', '把论文复现成产品。', '在 loss 曲线里看人生。'],
  },
  {
    main: '运营 · 增长', subs: ['内容运营', '增长', '品牌', '市场'],
    titles: ['内容运营', '增长负责人', '品牌经理', '市场总监', '社区运营', '策划', '用户运营', '公关负责人', '活动运营', '主编'],
    orgs: ['涨潮文化', '回声传媒', '山海品牌', '岛屿社区', '白夜文化', '声量市场', '邻岛社区', '拾句编辑'],
    bios: ['好内容自己会走路。', '增长是科学，也是手艺。', '把品牌做成一种气质。', '和社区一起长大。', '先做对人，再做对事。', '流量会退潮，信任不会。', '把用户当朋友而非漏斗。', '慢慢来，比较快。'],
  },
  {
    main: '商业 · 投资', subs: ['创业', '投资', '咨询', '商务'],
    titles: ['创始人', '投资人', '咨询顾问', '商务负责人', 'CEO', '合伙人', 'COO', '战略负责人', 'FA', '独立董事'],
    orgs: ['早潮资本', '连续创业', '灯塔咨询', '北岸创投', '长坡资本', '厚雪咨询', '渡口创投', '实线战略'],
    bios: ['陪最早的人走最远的路。', '看人，再看事。', '把不确定变成期权。', '相信长期主义的复利。', '慢决策，快执行。', '现金流是尊严。', '投的是变化里的不变。', '先活下来，再改变世界。'],
  },
  {
    main: '学术 · 教育', subs: ['高校', '研究', '教学', '科普'],
    titles: ['副教授', '讲师', '研究员', '科普作者', '博士后', '教务负责人', '教授', '实验师', '课程设计师', '访问学者'],
    orgs: ['滨海大学', '开放课堂', '研究所', '知岛科普', '南屿大学', '问津书院', '澄明研究所', '灯塔课堂'],
    bios: ['教书，也教书以外的东西。', '把论文写在大地上。', '好奇心是唯一的学费。', '让知识流动起来。', '问题比答案值钱。', '把复杂讲简单是手艺。', '课堂是共同探险。', '学术是慢变量。'],
  },
  {
    main: '自由 · 跨界', subs: ['独立开发', '数字游民', '策展', '写作'],
    titles: ['独立开发者', '数字游民', '自由撰稿人', '策展人', '跨界创作者', '游牧设计师', '独立顾问', '播客主理人', '译者', '一人公司主理'],
    orgs: ['一人公司', '游牧计划', '自由职业', '跨界实验室', '时区之间', '岛语播客', '纸间译社', '野路径工作室'],
    bios: ['一个人也是一支队伍。', '在时区之间生活。', '把经历写成作品。', '不被定义，持续跨界。', '自由是自律的别名。', '作品即简历。', '把生活过成项目。', '小而美，慢而稳。'],
  },
];

/* 每区人数 = 前端该区域瓦片格数（40x40 网格精确剖分）→ 名片与瓦片一一对应 */
const AREAS = [286, 187, 160, 120, 200, 160, 253, 234];

const SURNAMES = ['林', '沈', '顾', '陆', '苏', '叶', '江', '秦', '许', '周', '温', '程', '裴', '宋', '唐', '方', '韩', '纪', '左', '阮', '祁', '邵', '湛', '缪', '谈'];
const GIVEN = ['知远', '晚晴', '屿', '清让', '望舒', '既明', '南絮', '听澜', '砚秋', '星野', '疏桐', '照君', '暮云', '拾一', '青崖', '未晞', '行舟', '念安', '栖迟', '观澜', '白露', '长风', '砚冰', '涉川', '照野', '闻笛', '停云', '渡', '昭', '隐', '穗', '桉', '洵', '澈', '昀', '樾', '淞', '旻', '珩', ''];
const SENIOR = ['资深', '高级', '', '', '', '初级', '首席', ''];
const NOTES = ['合作过', '前同事', '校友', 'mentor', '项目搭档', '社区认识', '联合创作', '客户', '同实验室', '老邻居'];
const LINK_KINDS = [
  ['site', '个人主页', 'https://example.com/'],
  ['github', 'GitHub', 'https://github.com/'],
  ['linkedin', 'LinkedIn', 'https://linkedin.com/in/'],
  ['wechat', '微信', ''],
  ['email', '邮箱', 'mailto:'],
  ['xhs', '小红书', 'https://xiaohongshu.com/user/'],
  ['x', 'X / Twitter', 'https://x.com/'],
];

const avatar = (seed) => `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seed)}&backgroundColor=141419`;
const photo = (pi) => `https://randomuser.me/api/portraits/${pi % 2 ? 'women' : 'men'}/${(pi * 7) % 100}.jpg`;
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/* ---- GitHub 公开真实用户（未认证 60 次/小时：1 次列表 + 55 次详情）---- */
const GH = 'https://api.github.com';
async function ghJson(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'tidecard-seed', Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw new Error(`github ${r.status}`);
  return r.json();
}
async function fetchGithub(n = 55) {
  try {
    const list = await ghJson(`${GH}/users?per_page=100&since=0`);
    const out = [];
    for (const u of list.slice(0, n)) {
      try { out.push(await ghJson(`${GH}/users/${u.login}`)); }
      catch { break; }
    }
    console.log(`[seed] github real profiles: ${out.length}`);
    return out;
  } catch (e) {
    console.log('[seed] github unavailable, fallback to demo data:', e.message);
    return [];
  }
}
const regionOfGithub = (d) => {
  const t = `${d.bio || ''} ${d.company || ''} ${d.login}`.toLowerCase();
  return regionOfText(t, d.login);
};
function regionOfText(t, key) {
  if (/ai|ml|machine|deep|llm|neural|nlp/.test(t)) return 3;
  if (/design|ui|ux|figma|brand/.test(t)) return 0;
  if (/photo|film|video|art|music|writer/.test(t)) return 2;
  if (/data|scien|research|phd|prof|teach|edu/.test(t)) return 6;
  if (/founder|ceo|invest|startup|vc/.test(t)) return 5;
  if (/market|growth|content|community|devrel/.test(t)) return 4;
  if (/front|web|react|vue|css|back|server|infra|devops|rust|golang|java|kernel/.test(t)) return 1;
  return hashStr(key) % 8;
}

/* ---- Hacker News 真实用户（GitHub 不可达时的真实数据回退）---- */
const HN = 'https://hacker-news.firebaseio.com/v0';
async function hnJson(path) {
  const r = await fetch(`${HN}/${path}`, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(`hn ${r.status}`);
  return r.json();
}
const cleanAbout = (s) => String(s || '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&#x2F;/g, '/').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ').trim();
async function fetchHN(n = 60) {
  try {
    const top = await hnJson('topstories.json');
    const authors = new Set();
    for (let i = 0; i < top.length && authors.size < n * 2; i += 10) {
      const items = await Promise.all(top.slice(i, i + 10).map(id => hnJson(`item/${id}.json`).catch(() => null)));
      for (const it of items) if (it?.by) authors.add(it.by);
    }
    const ids = [...authors].slice(0, n);
    const users = await Promise.all(ids.map(id => hnJson(`user/${id}.json`).catch(() => null)));
    const out = users.filter(u => u && u.id);
    console.log(`[seed] hackernews real profiles: ${out.length}`);
    return out;
  } catch (e) {
    console.log('[seed] hackernews unavailable:', e.message);
    return [];
  }
}

const INSERT_USER = `INSERT INTO users
  (phone, password_hash, hue, name, title, company, bio, avatar_url, tag_id, sub_tags, visibility, source)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`;

export async function runSeed() {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM users');
  if (n > 0) return;
  console.log('[seed] seeding constellation…');

  const hash = await bcrypt.hash('demo123456', 10);

  /* 标签树 */
  const subIdsByRegion = [];
  let sort = 0;
  for (const cat of CATS) {
    const [m] = await pool.query('INSERT INTO tags (name, parent_id, sort) VALUES (?,NULL,?)', [cat.main, sort++]);
    const subs = [];
    for (let s = 0; s < cat.subs.length; s++) {
      const [r] = await pool.query('INSERT INTO tags (name, parent_id, sort) VALUES (?,?,?)', [cat.subs[s], m.insertId, s]);
      subs.push(r.insertId);
    }
    subIdsByRegion.push({ mainId: m.insertId, subs });
  }
  const mainIds = subIdsByRegion.map(x => x.mainId);

  /* 演示账号 */
  const [demo] = await pool.query(INSERT_USER,
    ['13800000000', hash, 205, '浮光主理人', '生成艺术家 / 主理人', '潮汐实验室', '让机器做梦，让人醒来。', avatar('tidal-host'), null, '[]', 'public', 'demo']);
  const demoId = demo.insertId;

  const regionUsers = CATS.map(() => []);
  const usedNames = new Set(['浮光主理人']);

  /* 真实用户入库：GitHub 优先，HN 回退 */
  const realRecords = [];
  const gh = await fetchGithub(55);
  for (const d of gh) {
    const bio = String(d.bio || '').replace(/\s+/g, ' ').slice(0, 200);
    const links = [['github', 'GitHub', d.html_url]];
    if (d.blog) links.push(['site', '个人主页', String(d.blog).slice(0, 255)]);
    if (d.email) links.push(['email', '邮箱', `mailto:${d.email}`]);
    if (d.twitter_username) links.push(['x', 'X / Twitter', `https://x.com/${d.twitter_username}`]);
    realRecords.push({
      source: 'github', phone: `gh${d.id}`, hue: hashStr(d.login) % 360,
      name: String(d.name || d.login).slice(0, 40),
      title: bio ? bio.slice(0, 60) : 'Open Source Developer',
      company: String(d.company || '').slice(0, 60), bio,
      avatar: d.avatar_url, region: regionOfGithub(d), links, key: d.login,
    });
  }
  if (!realRecords.length) {
    const hn = await fetchHN(60);
    for (const u of hn) {
      const about = cleanAbout(u.about);
      const links = [['site', 'HN Profile', `https://news.ycombinator.com/user?id=${u.id}`]];
      const ghMatch = about.match(/github\.com\/([A-Za-z0-9-]+)/);
      if (ghMatch) links.push(['github', 'GitHub', `https://github.com/${ghMatch[1]}`]);
      realRecords.push({
        source: 'hackernews', phone: `hn${u.id}`, hue: hashStr(u.id) % 360,
        name: String(u.id).slice(0, 40),
        title: about ? about.slice(0, 60) : `Software Engineer · HN karma ${u.karma || 0}`,
        company: '', bio: (about || `Hacker News karma ${u.karma || 0} · member since ${new Date((u.created || 0) * 1000).getFullYear()}`).slice(0, 200),
        avatar: '', region: regionOfText(about.toLowerCase(), u.id), links, key: u.id,
      });
    }
  }
  for (const rec of realRecords) {
    const { mainId, subs } = subIdsByRegion[rec.region];
    const pickSubs = [...new Set([subs[hashStr(rec.key) % subs.length], subs[(hashStr(rec.key) >> 3) % subs.length]])];
    const [u] = await pool.query(INSERT_USER,
      [rec.phone, hash, rec.hue, rec.name, rec.title, rec.company, rec.bio, rec.avatar, mainId, JSON.stringify(pickSubs), 'public', rec.source]);
    regionUsers[rec.region].push(u.insertId);
    for (let l = 0; l < rec.links.length; l++) {
      await pool.query('INSERT INTO links (user_id, kind, label, url, sort) VALUES (?,?,?,?,?)', [u.insertId, rec.links[l][0], rec.links[l][1], rec.links[l][2], l]);
    }
  }
  const reals = realRecords;

  /* 仿真补足每区 40 */
  let pi = 0;
  for (let ri = 0; ri < CATS.length; ri++) {
    const cat = CATS[ri];
    const { mainId, subs } = subIdsByRegion[ri];
    const need = AREAS[ri] - regionUsers[ri].length;
    for (let i = 0; i < need; i++) {
      let name;
      for (let k = 0; k < 300; k++) {
        name = SURNAMES[(pi * 7 + k) % SURNAMES.length] + GIVEN[(pi * 13 + 3 + k * 5) % GIVEN.length] + (pi >= 900 ? GIVEN[(pi * 11 + k) % GIVEN.length] : '');
        if (!usedNames.has(name)) break;
      }
      usedNames.add(name);
      const title = (SENIOR[i % SENIOR.length] ? SENIOR[i % SENIOR.length] + ' ' : '') + cat.titles[(i * 3 + pi) % cat.titles.length] + (i % 7 === 0 ? ' · ' + cat.subs[i % cat.subs.length] : '');
      const org = cat.orgs[(i * 5 + pi) % cat.orgs.length];
      const bio = cat.bios[(i * 3 + pi * 2) % cat.bios.length] + (i % 3 === 0 ? ' ' + cat.bios[(i + pi) % cat.bios.length] : '');
      const pickSubs = [...new Set([subs[i % subs.length], subs[(i + 2) % subs.length], ...(i % 4 === 0 ? [subs[(i + 1) % subs.length]] : [])])];
      const av = pi % 8 === 0 ? avatar(name + pi) : '';
      const [u] = await pool.query(INSERT_USER,
        [`139${String(10000000 + pi).slice(0, 8)}`, hash, Math.round(pi * 137.508) % 360, name, title, org, bio, av, mainId, JSON.stringify(pickSubs), 'public', 'demo']);
      regionUsers[ri].push(u.insertId);
      const nl = 2 + (i % 3);
      for (let l = 0; l < nl; l++) {
        const [kind, label, base] = LINK_KINDS[(pi + l * 2) % LINK_KINDS.length];
        const url = kind === 'wechat' ? `wx_${name}${pi}` : kind === 'email' ? `hi${pi}@tide.field` : `${base}${encodeURIComponent(name + pi)}`;
        await pool.query('INSERT INTO links (user_id, kind, label, url, sort) VALUES (?,?,?,?,?)', [u.insertId, kind, label, url, l]);
      }
      pi++;
    }
  }

  /* 关联网络：区内环 + 弦 + 跨区 */
  let edges = 0;
  const addEdge = async (a, b, note) => {
    if (a === b) return;
    const [r] = await pool.query('INSERT IGNORE INTO connections (from_user_id, to_user_id, note) VALUES (?,?,?)', [a, b, note]);
    if (r.affectedRows) edges++;
  };
  for (const ids of regionUsers) {
    for (let i = 0; i < ids.length; i++) {
      await addEdge(ids[i], ids[(i + 1) % ids.length], NOTES[i % NOTES.length]);
      if (i % 2 === 0) await addEdge(ids[i], ids[(i + 4) % ids.length], NOTES[(i + 3) % NOTES.length]);
      if (i % 3 === 0) await addEdge(ids[i], ids[(i + 11) % ids.length], NOTES[(i + 5) % NOTES.length]);
    }
  }
  for (let r = 0; r < regionUsers.length; r++) {
    for (let k = 0; k < 4; k++) {
      const a = regionUsers[r][(r * 3 + k * 7) % regionUsers[r].length];
      const b = regionUsers[(r + 1 + k) % regionUsers.length][(r * 5 + k * 2) % regionUsers[(r + 1 + k) % regionUsers.length].length];
      await addEdge(a, b, NOTES[(r + k) % NOTES.length]);
    }
  }
  await addEdge(demoId, regionUsers[2][0], '联合创作');
  await addEdge(demoId, regionUsers[3][1], '合作过');
  await addEdge(demoId, regionUsers[0][4], '项目搭档');

  console.log(`[seed] done: ${pi + reals.length + 1} cards (${reals.length} real: ${reals[0]?.source || 'none'}), ${edges} connections. demo: 13800000000 / demo123456`);
}