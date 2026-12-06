import React, { useEffect, useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { useAuth } from '../store';

export default function AuthModal({ open, onClose, onSuccess }) {
  const { login, register } = useAuth();
  const [tab, setTab] = useState('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      if (tab === 'login') await login({ phone, password });
      else await register({ phone, password, nickname });
      onSuccess?.();
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full bg-transparent border-b border-white/15 focus:border-accent py-2.5 text-[15px] tracking-wide placeholder-white/20 transition-colors';
  const label = 'block font-mono text-[9px] tracking-widest2 text-white/40 mb-1';

  return (
    <>
      <div className="fixed inset-0 z-[79] bg-black/60 backdrop-blur-sm fadein" onClick={onClose} />
      <div className="fixed inset-[5%] z-[80] glass border border-white/10 rounded-sm overflow-hidden flex rise shadow-[0_40px_120px_rgba(0,0,0,0.8)]">
        {/* 左：艺术面 */}
        <div className="hidden lg:flex relative w-[46%] border-r border-white/[0.07] items-center justify-center overflow-hidden">
          <div className="absolute w-[520px] h-[520px] rounded-full border border-white/[0.06]" />
          <div className="absolute w-[340px] h-[340px] rounded-full border border-accent/10" />
          <div className="absolute w-[700px] h-[700px] rounded-full border border-white/[0.03]" />
          <div className="vert font-serif text-4xl xl:text-5xl tracking-[0.5em] text-white/85 select-none">
            人脉即星群
          </div>
          <div className="absolute left-8 bottom-8 font-mono text-[9px] leading-5 tracking-[0.25em] text-white/30">
            TIDECARD — A CONSTELLATION OF PEOPLE<br />
            PROFESSIONAL CARDS / SOCIAL LINKS<br />
            31.2°N 121.5°E · BLACK SPACE
          </div>
          <div className="absolute right-8 top-8 font-mono text-[9px] tracking-widest2 text-accent/50">
            EST. 2026
          </div>
        </div>

        {/* 右：表单 */}
        <div className="flex-1 relative grid place-items-center p-8 md:p-12 overflow-y-auto">
          <button onClick={onClose} className="absolute top-5 right-5 text-white/40 hover:text-white transition-colors">
            <X size={18} />
          </button>
          <form onSubmit={submit} className="w-full max-w-sm">
            <div className="flex gap-8 mb-10">
              {[['login', '登录'], ['register', '注册']].map(([k, t]) => (
                <button
                  key={k} type="button" onClick={() => { setTab(k); setErr(''); }}
                  className={`font-serif text-2xl tracking-[0.2em] pb-2 border-b transition-colors ${
                    tab === k ? 'text-white border-accent' : 'text-white/30 border-transparent hover:text-white/60'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="space-y-7">
              <div>
                <label className={label}>手机号 / PHONE</label>
                <input
                  className={field} value={phone} inputMode="numeric" maxLength={11}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="11 位手机号" autoFocus
                />
              </div>
              <div>
                <label className={label}>密码 / PASSWORD</label>
                <input
                  className={field} type="password" value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={tab === 'register' ? '至少 6 位' : '密码'}
                />
              </div>
              {tab === 'register' && (
                <div className="rise">
                  <label className={label}>昵称 / NAME（可选）</label>
                  <input
                    className={field} value={nickname} maxLength={20}
                    onChange={e => setNickname(e.target.value)}
                    placeholder="别人怎么称呼你"
                  />
                </div>
              )}
            </div>

            {err && <div className="mt-5 text-xs text-rose-300/90 tracking-wide">{err}</div>}

            <button
              disabled={busy}
              className="mt-9 w-full bg-accent text-ink py-3.5 text-sm tracking-[0.35em] hover:bg-white transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {busy ? '进入中…' : tab === 'login' ? '进入空间' : '创建账号'}
              {!busy && <ArrowRight size={14} />}
            </button>

            <button
              type="button"
              onClick={() => { setTab('login'); setPhone('13800000000'); setPassword('demo123456'); setErr(''); }}
              className="mt-6 font-mono text-[10px] tracking-[0.2em] text-white/30 hover:text-accent transition-colors"
            >
              演示账号 13800000000 / demo123456 →
            </button>
          </form>
        </div>
      </div>
    </>
  );
}