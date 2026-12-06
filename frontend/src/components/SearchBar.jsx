import React, { useState } from 'react';
import { Search, X } from 'lucide-react';

/* 顶部正中央：title 模糊搜索；命中者在空间里星闪高亮 */
export default function SearchBar({ onSearch, onClear, active, count }) {
  const [v, setV] = useState('');
  const submit = () => onSearch(v.trim());
  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-40 flex items-stretch glass border border-white/10 rounded-sm overflow-hidden rise">
      <input
        value={v}
        onChange={e => setV(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && submit()}
        placeholder="模糊搜索职位 / TITLE…"
        className="w-44 md:w-64 bg-transparent px-4 py-2.5 text-xs tracking-[0.15em] placeholder-white/25"
      />
      {active && (
        <>
          <div className="grid place-items-center px-3 border-l border-white/10 font-mono text-[9px] tracking-[0.2em] text-accent/90 whitespace-nowrap">
            {count} 位匹配
          </div>
          <button
            onClick={() => { setV(''); onClear(); }}
            title="清除搜索"
            className="px-2.5 border-l border-white/10 text-white/40 hover:text-rose-300 transition-colors"
          >
            <X size={13} />
          </button>
        </>
      )}
      <button
        onClick={submit}
        title="搜索"
        className="px-3.5 border-l border-white/10 text-white/60 hover:text-accent hover:bg-accent/10 transition-colors"
      >
        <Search size={14} />
      </button>
    </div>
  );
}