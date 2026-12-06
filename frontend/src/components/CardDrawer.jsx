import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, Globe2, Github, Linkedin, MessageCircle, Mail, BookOpen, Link2, Twitter, UserPlus, Pencil, Check } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../store';

const KIND_ICON = {
  site: Globe2, github: Github, linkedin: Linkedin, wechat: MessageCircle,
  email: Mail, xhs: BookOpen, x: Twitter,
};

/* 无图头像 → 首字色块 */
function Avatar({ url, name, hue, className }) {
  if (url) return <img src={url} alt={name} className={`${className} object-cover bg-panel`} />;
  return (
    <div className={`${className} grid place-items-center font-serif shrink-0`}
      style={{ background: `hsl(${hue ?? 200} 30% 24%)`, color: `hsl(${hue ?? 200} 45% 80%)` }}>
      {(name || '?')[0]}
    </div>
  );
}

/* 右侧半透明 drawer：名片从波浪瓦片处飞入 */
export default function CardDrawer({ id, flyFrom, onClose, onNavigate, onEditMe }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [inStep, setInStep] = useState(false);
  const ghostRef = useRef(null);

  const load = () => api.card(id).then(setData).catch(e => setErr(e.message));
  useEffect(() => {
    setData(null); setAdding(false); setNote(''); setErr('');
    load();
    const r = requestAnimationFrame(() => setInStep(true));
    return () => cancelAnimationFrame(r);
  }, [id]);

  /* 飞出魔术：从点击的瓦片位置飞到 drawer */
  useLayoutEffect(() => {
    const el = ghostRef.current;
    if (!el || !flyFrom) return;
    const anim = el.animate([
      { transform: `translate(${flyFrom.x - 40}px, ${flyFrom.y - 26}px) scale(0.12) rotate(-10deg)`, opacity: 0.95 },
      { transform: `translate(${window.innerWidth - 300}px, 140px) scale(1.15) rotate(0deg)`, opacity: 0 },
    ], { duration: 640, easing: 'cubic-bezier(.3,.7,.2,1)' });
    anim.onfinish = () => { el.style.display = 'none'; };
    return () => anim.cancel();
  }, [id, flyFrom]);

  const connect = async () => {
    if (!data) return;
    setBusy(true);
    try { await api.connect(data.card.id, note || '认识'); setAdding(false); setNote(''); load(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const card = data?.card;
  const own = user?.id === card?.id;
  const connected = data?.connections.some(c => c.user.id === user?.id);

  return (
    <>
      {flyFrom && (
        <div
          ref={ghostRef}
          className="fixed left-0 top-0 z-[86] pointer-events-none w-40 h-24 glass border border-accent/60 rounded-sm shadow-[0_0_40px_rgba(216,201,163,0.35)]"
        />
      )}
      <aside
        className={`fixed top-0 right-0 bottom-0 z-[85] w-full sm:w-[440px] glass border-l border-white/10 shadow-[-40px_0_120px_rgba(0,0,0,0.6)] overflow-y-auto transition-transform duration-500 ${inStep ? 'translate-x-0' : 'translate-x-full'}`}
        style={{ transitionTimingFunction: 'cubic-bezier(.2,.7,.2,1)' }}
      >
        <div className="sticky top-0 z-10 glass flex items-center justify-between px-7 py-4 border-b border-white/[0.07]">
          <div className="font-mono text-[9px] tracking-widest2 text-accent/60">
            PROFESSIONAL CARD · No.{String(id).padStart(4, '0')}
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white transition-colors"><X size={17} /></button>
        </div>

        {err && <div className="px-7 py-6 text-xs text-rose-300/90">{err}</div>}
        {!card && !err && <div className="px-7 py-10 font-mono text-[10px] tracking-widest2 text-white/40">LOADING CARD…</div>}

        {card && (
          <div className="px-7 py-7 space-y-8">
            {/* 身份 */}
            <div className="flex items-start gap-5">
              <Avatar url={card.avatar_url} name={card.name} hue={card.hue}
                className="w-20 h-20 rounded-full shrink-0 border border-accent/30 text-3xl" />
              <div className="min-w-0 pt-1">
                <h2 className="font-serif text-3xl tracking-[0.1em] text-white/95 truncate">{card.name}</h2>
                <div className="mt-1.5 text-sm tracking-[0.08em] text-accent/90 truncate">{card.title || '自由创作者'}</div>
                <div className="mt-1 font-mono text-[10px] tracking-[0.2em] text-white/40 truncate">{card.company}</div>
              </div>
            </div>

            {card.bio && (
              <p className="font-serif text-[15px] leading-7 tracking-wide text-white/65">「{card.bio}」</p>
            )}

            <div>
              <div className="font-mono text-[9px] tracking-widest2 text-white/35 mb-2.5">区域 / FIELD</div>
              <div className="font-serif text-lg tracking-[0.15em] text-white/85">{card.tag_name || '未分区'}</div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {card.sub_tags.map(s => (
                  <span key={s.id} className="px-2.5 py-1 border border-white/10 text-[10px] tracking-[0.15em] text-white/55">{s.name}</span>
                ))}
              </div>
            </div>

            {/* 社交链接 */}
            <div>
              <div className="font-mono text-[9px] tracking-widest2 text-white/35 mb-3">社交链接 / LINKS</div>
              {data.links.length === 0 && <div className="text-xs text-white/30">还没有挂链接</div>}
              <div className="space-y-2">
                {data.links.map(l => {
                  const Icon = KIND_ICON[l.kind] || Link2;
                  const isCopy = l.kind === 'wechat';
                  return (
                    <a
                      key={l.id}
                      href={isCopy ? undefined : (l.url.startsWith('mailto:') || l.url.startsWith('http') ? l.url : `https://${l.url}`)}
                      target="_blank" rel="noreferrer"
                      onClick={isCopy ? (e) => { e.preventDefault(); navigator.clipboard?.writeText(l.url); } : undefined}
                      className="flex items-center gap-3 group border border-white/[0.07] hover:border-accent/40 px-4 py-2.5 transition-colors cursor-pointer"
                      title={isCopy ? '点击复制微信号' : l.url}
                    >
                      <Icon size={14} className="text-white/45 group-hover:text-accent transition-colors shrink-0" />
                      <span className="text-xs tracking-[0.1em] text-white/70 w-16 shrink-0">{l.label || l.kind}</span>
                      <span className="font-mono text-[10px] text-white/35 truncate group-hover:text-white/60 transition-colors">{l.url}</span>
                    </a>
                  );
                })}
              </div>
            </div>

            {/* 关联星群 */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="font-mono text-[9px] tracking-widest2 text-white/35">
                  关联星群 / CONSTELLATION · {data.connections.length}
                </div>
                {user && !own && !connected && !adding && (
                  <button onClick={() => setAdding(true)}
                    className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] text-accent/80 hover:text-accent transition-colors">
                    <UserPlus size={12} /> 建立关联
                  </button>
                )}
                {connected && <span className="flex items-center gap-1 font-mono text-[10px] text-accent/70"><Check size={11} /> 已关联</span>}
              </div>
              {adding && (
                <div className="mb-3 flex gap-2 rise">
                  <input value={note} onChange={e => setNote(e.target.value)} maxLength={40}
                    placeholder="关系备注：合作过 / 校友 / mentor…"
                    className="flex-1 bg-transparent border-b border-white/15 focus:border-accent py-2 text-xs tracking-wide placeholder-white/20 transition-colors" />
                  <button onClick={connect} disabled={busy}
                    className="px-4 bg-accent text-ink text-xs tracking-[0.2em] hover:bg-white transition-colors disabled:opacity-40">
                    {busy ? '…' : '确认'}
                  </button>
                </div>
              )}
              <div className="space-y-2">
                {data.connections.map(c => (
                  <button key={c.id} onClick={() => onNavigate(c.user.id)}
                    className="w-full flex items-center gap-3 group border border-white/[0.05] hover:border-accent/40 px-4 py-3 transition-colors text-left">
                    <Avatar url={c.user.avatar_url} name={c.user.name} hue={c.user.hue} className="w-9 h-9 rounded-full text-sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-white/85 group-hover:text-accent transition-colors truncate">{c.user.name}</div>
                      <div className="font-mono text-[9px] tracking-[0.15em] text-white/35 truncate">{c.user.title}</div>
                    </div>
                    <span className="font-mono text-[9px] tracking-[0.15em] text-accent/60 border border-accent/20 px-2 py-0.5 shrink-0">{c.note || '关联'}</span>
                  </button>
                ))}
                {data.connections.length === 0 && (
                  <div className="text-xs text-white/30 leading-6">还是一颗孤星。<br />建立第一条关联，进入星群。</div>
                )}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between font-mono text-[9px] tracking-[0.25em] text-white/30">
              <span>{card.visibility === 'public' ? 'PUBLIC · 公开名片' : 'PRIVATE · 仅自己'}</span>
              <span>{{ github: 'VIA GITHUB', hackernews: 'VIA HACKER NEWS' }[card.source] || 'TIDECARD'}</span>
            </div>

            {own && (
              <button onClick={onEditMe}
                className="w-full flex items-center justify-center gap-2 border border-accent/40 text-accent hover:bg-accent hover:text-ink py-2.5 text-xs tracking-[0.3em] transition-colors">
                <Pencil size={13} /> 编辑我的名片
              </button>
            )}
          </div>
        )}
      </aside>
    </>
  );
}