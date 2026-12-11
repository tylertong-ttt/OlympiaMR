import React, { useState } from 'react';
import { Check, Copy, ExternalLink, LogIn, ShieldAlert, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { playUiClickSfx } from '../utils/sound';

export const AuthHelpModal: React.FC = () => {
  const { authNotice, clearAuthNotice, signInGoogle } = useAuth();
  const [copied, setCopied] = useState(false);
  const [retrying, setRetrying] = useState(false);

  if (!authNotice) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopyUrl = async () => {
    playUiClickSfx();
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback copy via textarea for strict mobile WebViews
      try {
        const el = document.createElement('textarea');
        el.value = currentUrl;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      } catch {
        // ignore
      }
    }
  };

  const handleForceRetry = async () => {
    playUiClickSfx();
    setRetrying(true);
    try {
      await signInGoogle({ force: true });
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm">
      <div className="fantasy-card w-full max-w-md rounded-2xl overflow-hidden shadow-2xl border-2 border-amber-400/70">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0e1738] via-[#1a285c] to-[#111b40] px-5 py-4 flex items-start justify-between gap-3 border-b border-amber-400/35">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/50 text-amber-300 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white leading-snug">
                {authNotice.title}
              </h2>
              {authNotice.inAppName && (
                <p className="text-[11px] text-amber-200/90 mt-0.5">
                  Đang mở bằng trình duyệt nhúng của {authNotice.inAppName}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={clearAuthNotice}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-amber-100 hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-sm text-slate-700">
          <p className="text-xs sm:text-sm leading-relaxed text-slate-800">{authNotice.message}</p>

          {authNotice.suggestExternalBrowser && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 space-y-2.5 text-xs text-amber-950">
              <div className="font-bold flex items-center gap-1.5 text-amber-900">
                <ExternalLink className="w-4 h-4 shrink-0" />
                Cách mở bằng Safari / Chrome (chỉ mất 3 giây):
              </div>
              <ol className="list-decimal list-inside space-y-1 text-amber-950/90 leading-relaxed">
                <li>
                  Bấm nút <strong>⋯</strong> (hoặc biểu tượng <strong>Chia sẻ</strong>) ở góc màn hình.
                </li>
                <li>
                  Chọn <strong>&ldquo;Mở bằng trình duyệt&rdquo;</strong> / <strong>&ldquo;Mở trong Safari / Chrome&rdquo;</strong>.
                </li>
                <li>
                  Hoặc bấm nút bên dưới để sao chép link rồi dán vào Safari / Chrome:
                </li>
              </ol>

              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="gold-action-btn w-full py-2.5 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Đã sao chép link! Hãy dán vào Safari / Chrome' : 'Sao chép link trang web hiện tại'}
              </button>
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                playUiClickSfx();
                clearAuthNotice();
              }}
              className="btn-royal w-full py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              Tiếp tục Chơi nhanh (Guest) — Không cần đăng nhập
            </button>

            <button
              type="button"
              disabled={retrying}
              onClick={() => void handleForceRetry()}
              className="btn-pearl w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5" />
              {retrying ? 'Đang kết nối Google...' : 'Vẫn thử đăng nhập Google tại đây'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
