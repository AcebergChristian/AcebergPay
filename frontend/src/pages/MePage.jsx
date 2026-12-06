import React, { useEffect, useState } from 'react';
import { Save, Shuffle, Plus, X, Globe2, Lock, UserPlus, Check, Link2, Github, Linkedin, MessageCircle, Mail, BookOpen, Twitter } from 'lucide-react';
import { api, LINK_KINDS, dicebear } from '../api';
import { useAuth } from '../store';

const KIND_ICON = { site: Globe2, github: Github, linkedin: Linkedin, wechat: MessageCircle, email: Mail, xhs: BookOpen, x: Twitter };
const Avatar = ({ url, name, hue, className }) => url
  ? <img src={url} alt="" className={`${className} object-cover bg-panel`} />
  : <div className={`${className} grid place-items-center font-serif`} style={{ background: `hsl(${hue ?? 200} 30% 24%)`, color: `hsl(${hue ?? 200} 45% 80%)` }}>{(name || '?')[0]}</div>;
const field = 'w-full bg-transparent border-b border-white/15 focus:border-accent py-2.5 text-sm tracking-wide placeholder-white/20 transition-colors';
const label = 'block font-mono text-[9px] tracking-widest2 text-white/40 mb-1';

export default function MePage({ onOpenCard }) {
  const { user } = useAuth();
  const [tags, setTags] = useState([]);
  const [people, setPeople] = useState([]);
  const [f, setF] = useState({ name: '', title: '', company: '', bio: '', avatar_url: '', tag_id: null, visibility: 'private' });
  const [subIds, setSubIds] = useState([]);
  const [links, setLinks] = useState([]);
  const [conns, setConns] = useState([]);
  const [pick, setPick] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');

  const load = () => api.card(user.id).then(d => {
    setF({
      name: d.card.name, title: d.card.title, company: d.card.company, bio: d.card.bio,
      avatar_url: d.card.avatar_url, tag_id: d.card.tag_id, visibility: d.card.visibility,
    });
    setSubIds(d.card.sub_tags.map(s => s.id));
    setLinks(d.links.map(l => ({ kind: l.kind, label: l.label, url: l.url })));
    setConns(d.connections);
  }).catch(e => setErr(e.message));

  useEffect(() => {
    load();
    api.tags().then(d => setTags(d.tags));
    api.publicCards().then(d => setPeople(d.cards));
  }, []);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const main = tags.find(t => t.id === f.tag_id);
  const candidates = people.filter(p => p.id !== user.id && !conns.some(c => c.user.id === p.id));

  const save = async () => {
    setBusy(true); setErr('');
    try {
      const d = await api.saveCard({ ...f, sub_tag_ids: subIds, links });
      setF({ ...f, name: d.card.name, title: d.card.title, company: d.card.company, bio: d.card.bio, avatar_url: d.card.avatar_url, tag_id: d.card.tag_id, visibility: d.card.visibility });
      setSaved(true); setTimeout(() => setSaved(false), 2000);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const addConn = async () => {
    if (!pick) return;
    setBusy(true);
    try { await api.connect(Number(pick), note || '认识'); setPick(''); setNote(''); load(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const delConn = async (id) => { await api.disconnect(id); setConns(conns.filter(c => c.id !== id)); };

  return (
    <div className="absolute inset-0 overflow-y-auto bg-ink">
      <div className="px-6 md:px-10 pt-24 pb-16 max-w-[1400px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-6 rise">
          <div>
            <div className="font-mono text-[9px] tracking-widest2 text-accent/60 mb-3">MY CARD / 我的名片</div>
            <h1 className="font-serif text-4xl md:text-5xl tracking-[0.15em] text-white/90">把自己挂进星群</h1>
            <div className="mt-4 font-mono text-[10px] tracking-[0.25em] text-white/35">
              {conns.length} 条关联 · {links.length} 条链接 · {f.visibility === 'public' ? '公开中' : '未公开'}
            </div>
          </div>
          <button onClick={save} disabled={busy}
            className="flex items-center gap-2 bg-accent text-ink px-6 py-3 text-sm tracking-[0.3em] hover:bg-white transition-colors disabled:opacity-40">
            {saved ? <Check size={15} /> : <Save size={15} />} {saved ? '已保存' : busy ? '保存中…' : '保存名片'}
          </button>
        </div>

        <div className="mt-10 h-px bg-white/[0.07]" />
        {err && <div className="mt-4 text-xs text-rose-300/90">{err}</div>}

        <div className="mt-10 grid lg:grid-cols-[360px,1fr] gap-10 items-start">
          {/* 实时预览 */}
          <div className="border border-white/10 bg-panel p-8 rise lg:sticky lg:top-24">
            <div className="font-mono text-[9px] tracking-widest2 text-white/30 mb-6">LIVE PREVIEW</div>
            <div className="flex items-center gap-5">
              <Avatar url={f.avatar_url} name={f.name} hue={user?.hue} className="w-20 h-20 rounded-full border border-accent/30 text-3xl" />
              <div className="min-w-0">
                <div className="font-serif text-2xl tracking-[0.1em] text-white/90 truncate">{f.name || '未命名'}</div>
                <div className="mt-1 text-xs text-accent/90 truncate">{f.title || '职位'}</div>
                <div className="mt-0.5 font-mono text-[9px] tracking-[0.2em] text-white/35 truncate">{f.company || '公司 / 组织'}</div>
              </div>
            </div>
            {f.bio && <p className="mt-5 font-serif text-sm leading-6 text-white/60">「{f.bio}」</p>}
            <div className="mt-5 font-mono text-[9px] tracking-[0.2em] text-white/40">{main?.name || '未分区'}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {main?.subs.filter(s => subIds.includes(s.id)).map(s => (
                <span key={s.id} className="px-2 py-0.5 border border-white/10 text-[9px] tracking-[0.15em] text-white/50">{s.name}</span>
              ))}
            </div>
            <div className="mt-6 flex gap-3">
              {links.filter(l => l.url).map((l, i) => {
                const Icon = KIND_ICON[l.kind] || Link2;
                return <Icon key={i} size={14} className="text-white/40" />;
              })}
            </div>
            <button onClick={() => onOpenCard(user.id)}
              className="mt-7 w-full border border-white/15 hover:border-accent text-white/60 hover:text-accent py-2 text-xs tracking-[0.3em] transition-colors">
              查看完整名片
            </button>
          </div>

          {/* 编辑区 */}
          <div className="space-y-10">
            <section className="space-y-6">
              <div className="font-mono text-[9px] tracking-widest2 text-accent/60">01 · 基本资料</div>
              <div className="grid md:grid-cols-2 gap-6">
                <div><label className={label}>姓名 / NAME</label><input className={field} value={f.name} onChange={set('name')} maxLength={40} /></div>
                <div><label className={label}>职位 / TITLE</label><input className={field} value={f.title} onChange={set('title')} maxLength={60} placeholder="生成艺术家 / 前端工程师…" /></div>
                <div><label className={label}>公司 / 组织</label><input className={field} value={f.company} onChange={set('company')} maxLength={60} /></div>
                <div>
                  <label className={label}>头像 URL / AVATAR</label>
                  <div className="flex gap-2 items-end">
                    <input className={field} value={f.avatar_url} onChange={set('avatar_url')} placeholder="https://…" />
                    <button onClick={() => setF({ ...f, avatar_url: dicebear(`me-${Math.random().toString(36).slice(2, 8)}`) })}
                      title="随机一个线上头像"
                      className="shrink-0 w-9 h-9 grid place-items-center border border-white/15 hover:border-accent text-white/60 hover:text-accent transition-colors">
                      <Shuffle size={13} />
                    </button>
                  </div>
                </div>
              </div>
              <div><label className={label}>一句话简介 / BIO</label>
                <input className={field} value={f.bio} onChange={set('bio')} maxLength={200} placeholder="让别人记住你的一句话" /></div>
            </section>

            <section className="space-y-6">
              <div className="font-mono text-[9px] tracking-widest2 text-accent/60">02 · 星群分区</div>
              <div className="grid md:grid-cols-2 gap-6 items-start">
                <div>
                  <label className={label}>区域主标签 / FIELD</label>
                  <select value={f.tag_id || ''} onChange={e => { setF({ ...f, tag_id: Number(e.target.value) || null }); setSubIds([]); }}
                    className="w-full bg-transparent border-b border-white/15 focus:border-accent py-2.5 text-sm tracking-wide transition-colors">
                    <option value="">未分区</option>
                    {tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={label}>可见性 / VISIBILITY</label>
                  <div className="flex border border-white/12 w-fit">
                    {[['private', '仅自己', Lock], ['public', '公开到空间', Globe2]].map(([k, t, Icon]) => (
                      <button key={k} onClick={() => setF({ ...f, visibility: k })}
                        className={`flex items-center gap-2 px-4 py-2 text-[11px] tracking-[0.2em] transition-colors ${f.visibility === k ? 'bg-accent text-ink' : 'text-white/50 hover:text-white'}`}>
                        <Icon size={12} /> {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {main && (
                <div className="flex flex-wrap gap-2 rise">
                  {main.subs.map(s => {
                    const on = subIds.includes(s.id);
                    return (
                      <button key={s.id} onClick={() => setSubIds(on ? subIds.filter(x => x !== s.id) : [...subIds, s.id].slice(0, 6))}
                        className={`px-3 py-1.5 text-[11px] tracking-[0.15em] border transition-colors ${on ? 'border-accent text-accent bg-accent/10' : 'border-white/12 text-white/50 hover:border-white/35'}`}>
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="font-mono text-[9px] tracking-widest2 text-accent/60">03 · 社交链接</div>
                <button onClick={() => setLinks([...links, { kind: 'site', label: '', url: '' }].slice(0, 8))}
                  className="flex items-center gap-1 font-mono text-[10px] tracking-[0.2em] text-white/50 hover:text-accent transition-colors">
                  <Plus size={12} /> 添加
                </button>
              </div>
              {links.map((l, i) => (
                <div key={i} className="flex gap-3 items-end rise">
                  <select value={l.kind} onChange={e => setLinks(links.map((x, j) => j === i ? { ...x, kind: e.target.value, label: LINK_KINDS.find(k => k[0] === e.target.value)?.[1] || '' } : x))}
                    className="bg-transparent border-b border-white/15 py-2.5 text-xs tracking-wide w-28 shrink-0">
                    {LINK_KINDS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                  </select>
                  <input className={field} value={l.url} onChange={e => setLinks(links.map((x, j) => j === i ? { ...x, url: e.target.value } : x))}
                    placeholder={l.kind === 'wechat' ? '微信号' : l.kind === 'email' ? 'name@domain.com' : 'https://…'} />
                  <button onClick={() => setLinks(links.filter((_, j) => j !== i))} className="shrink-0 pb-2 text-white/35 hover:text-rose-300 transition-colors"><X size={14} /></button>
                </div>
              ))}
              {links.length === 0 && <div className="text-xs text-white/30">挂上你的 GitHub / 主页 / 微信，让别人找得到你。</div>}
            </section>

            <section className="space-y-4">
              <div className="font-mono text-[9px] tracking-widest2 text-accent/60">04 · 我的关联 · {conns.length}</div>
              <div className="flex flex-wrap gap-2 items-end">
                <select value={pick} onChange={e => setPick(e.target.value)}
                  className="bg-transparent border-b border-white/15 py-2.5 text-xs tracking-wide flex-1 min-w-[200px]">
                  <option value="">选择要关联的人…</option>
                  {candidates.map(p => <option key={p.id} value={p.id}>{p.name} · {p.title}</option>)}
                </select>
                <input value={note} onChange={e => setNote(e.target.value)} maxLength={40} placeholder="关系备注"
                  className="bg-transparent border-b border-white/15 focus:border-accent py-2.5 text-xs tracking-wide w-32 placeholder-white/20" />
                <button onClick={addConn} disabled={busy || !pick}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-accent text-ink text-xs tracking-[0.2em] hover:bg-white transition-colors disabled:opacity-40">
                  <UserPlus size={12} /> 关联
                </button>
              </div>
              <div className="grid md:grid-cols-2 gap-2">
                {conns.map(c => (
                  <div key={c.id} className="flex items-center gap-3 border border-white/[0.06] px-4 py-3 group">
                    <Avatar url={c.user.avatar_url} name={c.user.name} hue={c.user.hue} className="w-8 h-8 rounded-full text-sm" />
                    <button onClick={() => onOpenCard(c.user.id)} className="min-w-0 flex-1 text-left">
                      <div className="text-sm text-white/80 hover:text-accent transition-colors truncate">{c.user.name}</div>
                      <div className="font-mono text-[9px] text-white/30 truncate">{c.note || '关联'}</div>
                    </button>
                    <button onClick={() => delConn(c.id)} className="text-white/25 hover:text-rose-300 opacity-0 group-hover:opacity-100 transition-all"><X size={13} /></button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}