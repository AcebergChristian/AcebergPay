import React from 'react';
import { UserRound, ArrowLeft, LogOut } from 'lucide-react';
import { useAuth } from '../store';

export default function TopBar({ path, onEnterMe, onBack, onLogin }) {
  const { user, logout } = useAuth();
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between px-6 md:px-10 py-5 pointer-events-none">
      <button
        className="pointer-events-auto flex items-baseline gap-3 group"
        onClick={onBack}
        title="回到影像潮"
      >
        <span className="font-serif text-lg tracking-[0.3em] text-white/90 group-hover:text-accent transition-colors">
          潮汐名片
        </span>
        <span className="font-mono text-[9px] tracking-widest2 text-white/35">TIDECARD</span>
      </button>

      <div className="pointer-events-auto flex items-center gap-5">
        {user ? (
          <>
            <span className="hidden md:block font-mono text-[10px] tracking-[0.25em] text-white/45">
              {user.nickname}
            </span>
            {path === '/me' ? (
              <>
                <button
                  onClick={onBack}
                  className="flex items-center gap-2 font-mono text-[10px] tracking-[0.25em] text-white/60 hover:text-accent transition-colors"
                >
                  <ArrowLeft size={14} /> 返回空间
                </button>
                <button
                  onClick={logout}
                  title="退出登录"
                  className="text-white/40 hover:text-rose-300 transition-colors"
                >
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <button
                onClick={onEnterMe}
                title="进入我的空间"
                className="relative grid place-items-center w-10 h-10 rounded-full border border-white/15 hover:border-accent/70 transition-colors group"
                style={{ background: `conic-gradient(from 210deg, hsl(${user.hue} 45% 22%), hsl(${(user.hue + 60) % 360} 40% 12%), hsl(${user.hue} 45% 22%))` }}
              >
                <UserRound size={16} className="text-white/80 group-hover:text-accent transition-colors" />
                <span className="absolute inset-0 rounded-full border border-accent/0 group-hover:border-accent/40 group-hover:scale-125 transition-all duration-500" />
              </button>
            )}
          </>
        ) : (
          <button
            onClick={onLogin}
            className="font-mono text-[10px] tracking-widest2 text-white/60 hover:text-accent border-b border-white/20 hover:border-accent pb-1 transition-colors"
          >
            登录 / 注册
          </button>
        )}
      </div>
    </header>
  );
}