import React, { useEffect, useMemo, useState } from 'react';
import WaveSpace from '../three/WaveSpace';
import SearchBar from '../components/SearchBar';
import { api } from '../api';
import { useAuth } from '../store';
import { MousePointerClick } from 'lucide-react';

export default function SpacePage({ onPick, onRegion, activeRegion, setActiveRegion, focus }) {
  const { user } = useAuth();
  const [cards, setCards] = useState([]);
  const [regions, setRegions] = useState([]);
  const [edges, setEdges] = useState([]);
  const [stats, setStats] = useState({ cards: 0, connections: 0 });
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const load = () => Promise.all([api.publicCards(), api.tags(), api.stats(), api.graph()])
      .then(([c, t, s, g]) => { setCards(c.cards); setRegions(t.tags); setStats(s); setEdges(g.edges); })
      .catch(() => {});
    load();
    // 后端首启 seed（含 GitHub 拉取）期间重试，避免空空间
    let tries = 0;
    const iv = setInterval(() => {
      if (tries++ > 10) { clearInterval(iv); return; }
      api.publicCards().then(d => {
        if (d.cards.length) { setCards(d.cards); clearInterval(iv); load(); }
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(iv);
  }, []);

  const matchIds = useMemo(() => {
    if (!query) return null;
    const q = query.toLowerCase();
    return new Set(cards.filter(c => (c.title || '').toLowerCase().includes(q)).map(c => c.id));
  }, [cards, query]);

  return (
    <div className="absolute inset-0">
      <SearchBar
        onSearch={setQuery}
        onClear={() => setQuery('')}
        active={!!query}
        count={matchIds ? matchIds.size : 0}
      />
      {regions.length > 0 && (
        <WaveSpace
          cards={cards}
          regions={regions}
          edges={edges}
          activeRegion={activeRegion}
          matchIds={matchIds}
          searchActive={!!query}
          ownId={user?.id ?? null}
          focus={focus}
          onPick={(c, id, meta) => onPick(c, meta, !!(c && matchIds?.has(c.id)))}
          onRegion={onRegion}
          onReady={() => setReady(true)}
        />
      )}

      {/* 加载幕 */}
      <div
        className={`absolute inset-0 z-30 bg-ink grid place-items-center ${ready ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
        style={{ visibility: ready ? 'hidden' : 'visible', transition: `opacity 1s ease, visibility 0s linear ${ready ? '1s' : '0s'}` }}
      >
        <div className="text-center">
          <div className="font-serif text-3xl tracking-[0.5em] text-white/85">潮汐名片</div>
          <div className="mt-4 font-mono text-[9px] tracking-widest2 text-white/35">LOADING THE CONSTELLATION…</div>
          <div className="mt-6 mx-auto w-40 h-px bg-white/10 overflow-hidden">
            <div className="h-full w-1/3 bg-accent/70 animate-[loadbar_1.1s_ease-in-out_infinite]" />
          </div>
        </div>
      </div>

      {/* 底部信息 */}
      <div className="absolute inset-x-0 bottom-0 z-20 pointer-events-none px-6 md:px-10 pb-6 flex items-end justify-between">
        <div className="font-mono text-[9px] leading-5 tracking-[0.25em] text-white/30">
          {stats.cards} CARDS · {stats.connections} LINKS<br />
          DRAG 旋转 · WHEEL 推拉
        </div>
        {!user && ready && (
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-8 text-center rise">
            <MousePointerClick size={15} className="mx-auto mb-2 text-accent/70" />
            <div className="font-serif text-sm tracking-[0.3em] text-white/70">点击任意处 · 进入名片宇宙</div>
          </div>
        )}
        {activeRegion >= 0 && regions[activeRegion] && (
          <button
            onClick={() => setActiveRegion(-1)}
            className="pointer-events-auto font-mono text-[10px] tracking-[0.25em] text-accent/90 border border-accent/30 hover:border-accent px-4 py-2 transition-colors"
          >
            区域 · {regions[activeRegion].name} ✕
          </button>
        )}
      </div>
    </div>
  );
}