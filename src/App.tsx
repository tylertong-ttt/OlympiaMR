import React, { useEffect, useState } from 'react';
import { Crown, Droplets, Eye, HelpCircle, LogIn, Maximize2, Megaphone, Minimize2, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AchievementsView } from './components/AchievementsView';
import { AuthHelpModal } from './components/AuthHelpModal';
import { AvatarView } from './components/AvatarView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OlympiaCoinIcon } from './components/GameIcons';
import { GuideView } from './components/GuideView';
import { HomeLobbyView } from './components/HomeLobbyView';
import { ONBOARDING_SEEN_KEY, OnboardingModal } from './components/OnboardingModal';
import { ProfileModal } from './components/ProfileModal';
import { RankingsAndHistoryView } from './components/RankingsAndHistoryView';
import { RoomContainer } from './components/RoomContainer';
import { RulesModal } from './components/RulesModal';
import { ShopView } from './components/ShopView';
import { TOURNAMENT_EMBLEM_URL } from './data/catalog';
import type { AppView, ShopItem } from './types/game';
import { playUiClickSfx } from './utils/sound';

const BG_BLUR_STORAGE_KEY = 'olympia_bg_blur_px_v1';
const BG_FIT_STORAGE_KEY = 'olympia_bg_fit_mode_v1';

export type BgFitMode = 'fit' | 'cover';

const BLUR_PRESETS: Array<{ label: string; value: number }> = [
  { label: 'Sắc nét', value: 0 },
  { label: 'Nhẹ', value: 4 },
  { label: 'Vừa', value: 10 },
  { label: 'Mơ màng', value: 18 },
];

function loadInitialBlur(): number {
  try {
    const raw = localStorage.getItem(BG_BLUR_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 24) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return 4;
}

function loadInitialBgFit(): BgFitMode {
  try {
    const raw = localStorage.getItem(BG_FIT_STORAGE_KEY);
    if (raw === 'fit' || raw === 'cover') return raw;
  } catch {
    // ignore storage errors
  }
  return 'fit';
}

function OlympiaShell() {
  const {
    firebaseUser,
    isAdmin,
    shopItems,
    appSettings,
    activeBackground,
    currentDisplayName,
    currentAvatarId,
    currentAvatarDataUrl,
    currentFrameId,
    accumulatedCoins,
    currentRankTier,
    claimableRankCount,
    claimableAchievementCount,
    signInGoogle,
  } = useAuth();

  const [view, setView] = useState<AppView>('home');
  const [activeRoomCode, setActiveRoomCode] = useState<string>('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [previewBg, setPreviewBg] = useState<ShopItem | null>(null);
  const [bgBlur, setBgBlur] = useState<number>(loadInitialBlur);
  const [bgFitMode, setBgFitMode] = useState<BgFitMode>(loadInitialBgFit);
  const [blurPanelOpen, setBlurPanelOpen] = useState(false);

  const handleChangeBgBlur = (nextBlur: number) => {
    const clamped = Math.max(0, Math.min(24, Math.round(nextBlur)));
    setBgBlur(clamped);
    try {
      localStorage.setItem(BG_BLUR_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const handleChangeBgFit = (mode: BgFitMode) => {
    setBgFitMode(mode);
    try {
      localStorage.setItem(BG_FIT_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  // Support deep link / QR code (?room=XXXXXX) & auto-show 4-step Onboarding on first visit
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room')?.trim().toUpperCase();
    if (roomParam && /^[A-Z0-9]{6}$/.test(roomParam)) {
      setActiveRoomCode(roomParam);
      setView('room');
      return;
    }
    try {
      if (!localStorage.getItem(ONBOARDING_SEEN_KEY)) {
        setOnboardingOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const displayedBg = previewBg ?? activeBackground;

  const enterRoom = (code: string) => {
    setActiveRoomCode(code);
    setView('room');
    setPreviewBg(null);
    setBlurPanelOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
  };

  const leaveRoom = () => {
    setActiveRoomCode('');
    setView('home');
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  };

  const navItems: { id: AppView; label: string; badge?: number }[] = [
    { id: 'home', label: 'Sảnh đấu' },
    { id: 'leaderboard', label: 'Xếp hạng', badge: claimableRankCount },
    { id: 'achievements', label: 'Thành tựu', badge: claimableAchievementCount },
    { id: 'shop', label: 'Cửa hàng' },
    { id: 'guide', label: 'Hướng dẫn' },
  ];

  // Slightly scale background in cover mode when blurred so dark edge bleed never appears
  const bgScale = bgFitMode === 'cover' && bgBlur > 0 ? 1 + bgBlur * 0.0045 : 1;

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-clip">
      {/* Dynamic Equipped / Live-Previewed Website Background Layer with Full-Artwork Ambient Fit + Blur */}
      <div
        className="fixed inset-0 z-0 overflow-hidden transition-all duration-700 pointer-events-none"
        style={{ background: displayedBg.previewGradient }}
      >
        {displayedBg.imageUrl && bgFitMode === 'fit' && (
          <>
            {/* Soft color-matched ambient blur fill so edges blend seamlessly with zero black bars */}
            <img
              key={`${displayedBg.id}_ambient`}
              src={displayedBg.imageUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center scale-110 opacity-75"
              style={{
                filter: `blur(${Math.max(22, bgBlur + 16)}px) saturate(1.15) brightness(0.72)`,
              }}
            />
            {/* Full uncropped artwork layer — preserves 100% of 1500x500 / 16:9 paintings on desktop & mobile */}
            <img
              key={displayedBg.id}
              src={displayedBg.imageUrl}
              alt={displayedBg.name}
              referrerPolicy="no-referrer"
              className="relative w-full h-full object-contain object-center opacity-100 transition-[filter,opacity] duration-300 ease-out"
              style={{
                filter: bgBlur > 0 ? `blur(${bgBlur}px)` : 'none',
                willChange: 'filter',
              }}
            />
          </>
        )}
        {displayedBg.imageUrl && bgFitMode === 'cover' && (
          <img
            key={displayedBg.id}
            src={displayedBg.imageUrl}
            alt={displayedBg.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-100 transition-[filter,transform,opacity] duration-300 ease-out"
            style={{
              filter: bgBlur > 0 ? `blur(${bgBlur}px)` : 'none',
              transform: `scale(${bgScale.toFixed(4)})`,
              willChange: 'filter, transform',
            }}
          />
        )}
      </div>
      {/* Calibrated Contrast Scrim for WCAG Legibility while letting Light Fantasy art shine vividly */}
      <div className="fixed inset-0 z-0 bg-gradient-to-b from-[#080f24]/52 via-[#0d1736]/30 to-[#070c1e]/62 pointer-events-none" />

      {/* Foreground Content Shell */}
      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Strict 3-Zone Top Navigation Bar Contract — Zero Mobile Overflow */}
        <header className="sticky top-0 z-40 bg-[#0b1430]/82 backdrop-blur-xl border-b border-amber-300/25 shadow-[0_6px_28px_-10px_rgba(4,8,24,0.65)]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
            {/* Zone 1: Single-line Brand Lockup with New Olympia Crest Logo */}
            <button
              type="button"
              onClick={() => {
                playUiClickSfx();
                if (view === 'room') leaveRoom();
                else setView('home');
              }}
              className="inline-flex items-center gap-2 sm:gap-2.5 font-display text-sm sm:text-xl font-bold text-amber-100 hover:text-amber-300 transition-colors min-w-0 cursor-pointer group"
            >
              <img
                src={TOURNAMENT_EMBLEM_URL}
                alt="Logo Đường lên đỉnh Olympia Mở rộng"
                referrerPolicy="no-referrer"
                className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 object-contain drop-shadow-[0_2px_10px_rgba(250,204,21,0.45)] transition-transform duration-200 group-hover:scale-105"
              />
              <span className="truncate whitespace-nowrap">
                <span className="sm:hidden">Olympia</span>
                <span className="hidden sm:inline">Đường lên đỉnh Olympia</span>
              </span>
            </button>

            {/* Zone 2: Clean Single-Line Text Navigation Links */}
            <nav className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium text-amber-50/85">
              {navItems.map((item) => {
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playUiClickSfx();
                      if (view === 'room') leaveRoom();
                      setView(item.id);
                    }}
                    className={`py-1.5 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer border-b-2 inline-flex items-center gap-1.5 ${
                      active
                        ? 'text-amber-300 border-amber-300 font-semibold drop-shadow-[0_0_8px_rgba(251,191,36,0.35)]'
                        : 'border-transparent hover:text-white hover:border-amber-200/45'
                    }`}
                  >
                    <span>{item.label}</span>
                    {Boolean(item.badge && item.badge > 0) && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 font-mono text-[10px] font-extrabold inline-flex items-center justify-center shadow-sm">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Quick Help Button + Primary Account Control */}
            <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setOnboardingOpen(true);
                }}
                title="Mở hướng dẫn nhanh 4 bước"
                className="btn-glass px-2.5 sm:px-3 py-1.5 rounded-xl text-amber-100 hover:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px]"
              >
                <HelpCircle className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="hidden lg:inline">Hướng dẫn nhanh</span>
              </button>

              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    setProfileOpen(true);
                  }}
                  className="btn-glass inline-flex items-center gap-2 sm:gap-2.5 pl-2 pr-2.5 sm:pl-2.5 sm:pr-3.5 py-1.5 rounded-xl text-amber-50 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <AvatarView
                    avatarId={currentAvatarId}
                    avatarDataUrl={currentAvatarDataUrl}
                    frameId={currentFrameId}
                    displayName={currentDisplayName}
                    shopItems={shopItems}
                    size="xs"
                    showRarityGlow={false}
                  />
                  <span className="max-w-[110px] truncate hidden sm:inline-flex items-center gap-1">
                    {isAdmin && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                    {currentDisplayName}
                  </span>
                  <img
                    src={currentRankTier.emblemUrl}
                    alt={currentRankTier.name}
                    title={`Rank mùa: ${currentRankTier.name}`}
                    className="hidden sm:block w-5 h-5 object-contain shrink-0 drop-shadow"
                  />
                  <span className="font-mono tabular-nums text-amber-300 font-bold inline-flex items-center gap-1">
                    <OlympiaCoinIcon className="w-4 h-4" />
                    {accumulatedCoins.toLocaleString('vi-VN')}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    void signInGoogle();
                  }}
                  className="gold-action-btn px-3 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="sm:hidden">Đăng nhập</span>
                  <span className="hidden sm:inline">Đăng nhập Google</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Nav Row — Ergonomic 5-Column Touch Targets */}
          <div className="md:hidden grid grid-cols-5 border-t border-amber-200/12 px-1 py-1 text-[11px] gap-0.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  if (view === 'room') leaveRoom();
                  setView(item.id);
                }}
                className={`relative py-2 px-0.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors text-center ${
                  view === item.id ? 'text-amber-300 bg-white/14' : 'text-amber-50/80 hover:text-white'
                }`}
              >
                {item.label}
                {Boolean(item.badge && item.badge > 0) && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400 shadow" />
                )}
              </button>
            ))}
          </div>
        </header>

        {/* Global Announcement Strip configured by Admin Tyler */}
        {appSettings.announcement?.trim() && (
          <div className="bg-gradient-to-r from-amber-500/92 via-yellow-400/92 to-amber-500/92 text-slate-950 px-3 sm:px-4 py-2 text-xs font-bold border-b border-amber-200/60 shadow-sm">
            <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center">
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span>{appSettings.announcement}</span>
            </div>
          </div>
        )}

        {/* Main Content Canvas */}
        <main className="flex-1 px-3 sm:px-6 py-4 sm:py-8">
          {view === 'home' && (
            <HomeLobbyView
              onEnterRoom={enterRoom}
              onOpenShop={() => {
                playUiClickSfx();
                setView('shop');
              }}
              onOpenProfile={() => {
                playUiClickSfx();
                setProfileOpen(true);
              }}
              onOpenRules={() => {
                playUiClickSfx();
                setRulesOpen(true);
              }}
              onOpenOnboarding={() => {
                playUiClickSfx();
                setOnboardingOpen(true);
              }}
            />
          )}

          {view === 'shop' && (
            <ShopView
              onPreviewBackground={setPreviewBg}
              previewingBackground={previewBg}
              bgBlur={bgBlur}
              onChangeBgBlur={handleChangeBgBlur}
              bgFitMode={bgFitMode}
              onChangeBgFitMode={handleChangeBgFit}
            />
          )}

          {view === 'leaderboard' && <RankingsAndHistoryView />}

          {view === 'achievements' && <AchievementsView />}

          {view === 'guide' && (
            <GuideView
              onGoHome={() => {
                playUiClickSfx();
                setView('home');
              }}
            />
          )}

          {view === 'room' && activeRoomCode && (
            <RoomContainer
              roomCode={activeRoomCode}
              onLeaveRoom={leaveRoom}
              onGoShop={() => {
                leaveRoom();
                setView('shop');
              }}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="py-4 px-4 sm:px-6 text-center text-xs text-amber-100/75 pb-16 sm:pb-5">
          Đường lên đỉnh Olympia Mở rộng · Đấu trường tri thức Light Fantasy
        </footer>
      </div>

      {/* Floating Quick Background Blur & Fit Control (hidden during active room gameplay) */}
      {view !== 'room' && (
        <div className="fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-40 max-w-[calc(100vw-1.5rem)]">
          {blurPanelOpen ? (
            <div className="royal-stage rounded-2xl p-4 w-[min(19rem,calc(100vw-1.5rem))] text-amber-50 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                  <Droplets className="w-4 h-4 text-amber-300" />
                  Hiển thị &amp; Làm mờ nền
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-xs font-bold text-amber-300">
                    {bgBlur}px
                  </span>
                  <button
                    type="button"
                    onClick={() => setBlurPanelOpen(false)}
                    aria-label="Đóng bảng tuỳ chỉnh nền"
                    className="p-1.5 rounded-lg hover:bg-white/15 text-amber-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Fit vs Cover toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/10 border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    handleChangeBgFit('fit');
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    bgFitMode === 'fit' ? 'gold-action-btn' : 'text-amber-100/85 hover:bg-white/10'
                  }`}
                >
                  <Minimize2 className="w-3 h-3" />
                  Thấy đủ hình
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    handleChangeBgFit('cover');
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    bgFitMode === 'cover' ? 'gold-action-btn' : 'text-amber-100/85 hover:bg-white/10'
                  }`}
                >
                  <Maximize2 className="w-3 h-3" />
                  Lấp đầy màn
                </button>
              </div>

              <input
                type="range"
                min={0}
                max={20}
                step={1}
                value={bgBlur}
                onChange={(e) => handleChangeBgBlur(Number(e.target.value))}
                aria-label="Độ mờ nền website"
                className="olympia-slider w-full"
              />

              <div className="grid grid-cols-4 gap-1.5">
                {BLUR_PRESETS.map((preset) => {
                  const active = bgBlur === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        playUiClickSfx();
                        handleChangeBgBlur(preset.value);
                      }}
                      className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'gold-action-btn'
                          : 'bg-white/10 hover:bg-white/20 text-amber-100 border border-white/10'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                playUiClickSfx();
                setBlurPanelOpen(true);
              }}
              className="btn-glass px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px]"
              title="Tùy chỉnh hiển thị & độ mờ nền website"
            >
              <Droplets className="w-3.5 h-3.5 text-amber-300" />
              <span>Nền</span>
              <span className="font-mono tabular-nums text-amber-300 font-bold">{bgBlur}px</span>
            </button>
          )}
        </div>
      )}

      {/* Floating Website Background Preview Bar when browsing outside Shop */}
      {previewBg && view !== 'shop' && (
        <div className="fixed bottom-16 sm:bottom-4 left-3 right-3 sm:left-auto sm:right-4 z-50 royal-stage rounded-2xl text-amber-50 px-3.5 py-2.5 flex items-center gap-2.5 sm:max-w-sm">
          <Eye className="w-4 h-4 text-amber-300 shrink-0" />
          <div className="min-w-0 flex-1 text-xs">
            <div className="text-amber-300 font-bold">Đang xem thử nền</div>
            <div className="truncate font-semibold">{previewBg.name}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              playUiClickSfx();
              setView('shop');
            }}
            className="gold-action-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            Cửa hàng
          </button>
          <button
            type="button"
            onClick={() => setPreviewBg(null)}
            aria-label="Tắt xem thử nền"
            className="p-1.5 rounded-lg hover:bg-white/15 text-amber-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        onOpenRules={() => {
          setProfileOpen(false);
          setRulesOpen(true);
        }}
        bgBlur={bgBlur}
        onChangeBgBlur={handleChangeBgBlur}
        bgFitMode={bgFitMode}
        onChangeBgFitMode={handleChangeBgFit}
      />

      <OnboardingModal
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        onOpenRules={() => setRulesOpen(true)}
      />

      <RulesModal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
      />

      <AuthHelpModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <OlympiaShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
