import React, { useEffect, useRef, useState } from 'react';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from './store';
import TopBar from './components/TopBar';
import AuthModal from './components/AuthModal';
import CardDrawer from './components/CardDrawer';
import SpacePage from './pages/SpacePage';
import MePage from './pages/MePage';

export default function App() {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [authOpen, setAuthOpen] = useState(false);
  const [card, setCard] = useState(null); // { id, flyFrom, fly }
  const [focusN, setFocusN] = useState(0);
  const openCard = (id, flyFrom, fly = false) => { setCard({ id, flyFrom, fly }); setFocusN(n => n + 1); };
  const [activeRegion, setActiveRegion] = useState(-1);
  const [suck, setSuck] = useState(null); // 'in' | 'out'
  const pendingRef = useRef(null);
  const suckBusy = useRef(false);

  /* ESC：先关 drawer，再取消区域聚焦 */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (card) setCard(null);
      else if (activeRegion >= 0) setActiveRegion(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, activeRegion]);

  /* 黑洞吸入转场 */
  const suckTo = (path) => {
    if (suckBusy.current || loc.pathname === path) return;
    suckBusy.current = true;
    setCard(null);
    setSuck('in');
    setTimeout(() => {
      nav(path);
      setSuck('out');
      setTimeout(() => { setSuck(null); suckBusy.current = false; }, 1000);
    }, 950);
  };

  /* 未登录时任何动作 → 登录弹窗；登录后执行动作 */
  const requireAuth = (fn) => {
    if (user) fn?.();
    else { pendingRef.current = fn; setAuthOpen(true); }
  };

  const onPick = (picked, meta, fly) => requireAuth(() => {
    if (picked) openCard(picked.id, meta || null, !!fly);
  });

  const onRegion = (ri) => requireAuth(() => {
    setActiveRegion(prev => (prev === ri ? -1 : ri));
  });

  return (
    <div className="grain h-full">
      <div className={`suck-wrap ${suck === 'in' ? 'suck-in' : ''}`}>
        <TopBar
          path={loc.pathname}
          onEnterMe={() => suckTo('/me')}
          onBack={() => (loc.pathname === '/me' ? suckTo('/') : setActiveRegion(-1))}
          onLogin={() => requireAuth(null)}
        />
        <Routes>
          <Route path="/" element={
            <SpacePage
              onPick={onPick}
              onRegion={onRegion}
              activeRegion={activeRegion}
              setActiveRegion={setActiveRegion}
              focus={card ? { id: card.id, n: focusN, fly: card.fly } : null}
            />
          } />
          <Route path="/me" element={
            user
              ? <MePage onOpenCard={(id) => openCard(id, null)} />
              : <Navigate to="/" replace />
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      {/* 黑洞涡旋 */}
      {suck && (
        <div className="vortex" style={{ opacity: suck === 'out' ? 0 : 1, transition: 'opacity .7s ease .15s' }}>
          <div className="vortex-rings" />
          <div className="vortex-core" />
        </div>
      )}

      <AuthModal
        open={authOpen}
        onClose={() => { setAuthOpen(false); pendingRef.current = null; }}
        onSuccess={() => {
          setAuthOpen(false);
          const fn = pendingRef.current;
          pendingRef.current = null;
          fn?.();
        }}
      />

      {card && (
        <CardDrawer
          id={card.id}
          flyFrom={card.flyFrom}
          onClose={() => setCard(null)}
          onNavigate={(id) => openCard(id, null, true)}
          onEditMe={() => { setCard(null); suckTo('/me'); }}
        />
      )}
    </div>
  );
}