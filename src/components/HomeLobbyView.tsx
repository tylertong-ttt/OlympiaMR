import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Crown,
  HelpCircle,
  LogIn,
  Palette,
  Play,
  Swords,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SITE_HEADER_BANNER_URL, SITE_LOGO_URL } from '../data/catalog';
import { createRoom } from '../services/roomService';
import { LIMITS } from '../types/game';
import { playUiClickSfx } from '../utils/sound';
import { AvatarView } from './AvatarView';
import { HopeStarIcon, OlympiaCoinIcon, ShieldItemIcon } from './GameIcons';

interface HomeLobbyViewProps {
  onEnterRoom: (roomCode: string) => void;
  onOpenShop: () => void;
  onOpenProfile: () => void;
  onOpenRules?: () => void;
  onOpenOnboarding?: () => void;
}

export const HomeLobbyView: React.FC<HomeLobbyViewProps> = ({
  onEnterRoom,
  onOpenShop,
  onOpenProfile,
  onOpenRules,
  onOpenOnboarding,
}) => {
  const {
    firebaseUser,
    shopItems,
    currentDisplayName,
    activeBackground,
    accumulatedCoins,
    signInGoogle,
    updateProfileSettings,
    currentAvatarId,
    currentAvatarDataUrl,
    currentFrameId,
  } = useAuth();

  const [gatewayTab, setGatewayTab] = useState<'join' | 'host'>('join');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [guestNameInput, setGuestNameInput] = useState(currentDisplayName);
  const [roomTitle, setRoomTitle] = useState('Đường lên đỉnh Olympia Mở rộng');
  const [targetQuestions, setTargetQuestions] = useState(35);
  const [seedSamples, setSeedSamples] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const code = roomCodeInput.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      setErrorMsg('Mã phòng phải gồm đúng 6 ký tự chữ in hoa hoặc số (VD: OLY842).');
      return;
    }
    playUiClickSfx();
    if (!firebaseUser && guestNameInput.trim() && guestNameInput.trim() !== currentDisplayName) {
      await updateProfileSettings({
        displayName: guestNameInput.trim(),
        avatarId: currentAvatarId,
        frameId: currentFrameId,
      });
    }
    onEnterRoom(code);
  };

  const handleCreateHostRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!firebaseUser) {
      setErrorMsg('Vui lòng đăng nhập Google để làm Quản trò (Host) và lưu lịch sử thi đấu.');
      return;
    }
    playUiClickSfx();
    setBusy(true);
    try {
      const code = await createRoom({
        hostUid: firebaseUser.uid,
        hostName: currentDisplayName,
        title: roomTitle,
        targetQuestions,
        allowGuests: true,
        seedSampleQuestions: seedSamples,
      });
      onEnterRoom(code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo phòng lúc này.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Official Wide Site Header Banner — Pure 3:1 (1500x500) with zero edge cropping on mobile & desktop */}
      <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-amber-300/55 shadow-[0_22px_54px_-14px_rgba(6,10,28,0.72)] bg-[#0c142c]">
        <div className="w-full aspect-[3/1] overflow-hidden">
          <img
            src={SITE_HEADER_BANNER_URL}
            alt="Đường lên đỉnh Olympia Mở rộng — Giải đấu tri thức Light Fantasy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center block"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#090f24]/35 via-transparent to-transparent pointer-events-none" />
      </div>

      {/* Main Hero 2-Column Balanced Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        {/* Left: Tournament Identity with New Luminous Transparent Olympia Logo & Core Pillars */}
        <div className="lg:col-span-7 royal-stage rounded-2xl sm:rounded-3xl p-5 sm:p-9 text-amber-50 flex flex-col justify-between gap-5 sm:gap-6">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
              <div className="relative shrink-0 self-center sm:self-center">
                <div className="absolute inset-0 rounded-full bg-amber-400/20 blur-2xl pointer-events-none" />
                <img
                  src={SITE_LOGO_URL}
                  alt="Logo Đường lên đỉnh Olympia Mở rộng"
                  referrerPolicy="no-referrer"
                  className="relative logo-float w-24 h-24 sm:w-36 sm:h-36 object-contain drop-shadow-[0_10px_24px_rgba(245,184,46,0.42)]"
                />
              </div>
              <div className="space-y-2 text-center sm:text-left">
                <p className="text-xs font-semibold text-amber-300 tracking-wide">
                  Giải đấu tri thức thời gian thực · Light Fantasy Arena
                </p>
                <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white leading-tight">
                  Đấu Trường Tri Thức Olympia
                </h1>
                <p className="text-sm text-indigo-100/90 leading-relaxed">
                  Bấm chuông tính từng mili-giây qua 30–50 câu hỏi, đấu giá Cá cược Tricky Yes/No kịch tính cùng Thẻ Chiến Thuật và tích luỹ xu sưu tầm Khung Viền, Avatar, Ảnh Bìa &amp; Nền Website Light Fantasy.
                </p>
              </div>
            </div>
          </div>

          {/* 4 Clean Feature Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-amber-300/22">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-amber-300 text-xs font-bold">
                <Bell className="w-4 h-4 shrink-0" /> Bấm chuông ms &amp; Đọc câu trực tiếp
              </div>
              <p className="text-xs text-indigo-100/82 leading-relaxed">
                Quản trò bấm 1 chạm mở câu +10/+20/+30 xu, ghi nhận thứ tự bấm chuông tới từng mili-giây.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-amber-300 text-xs font-bold">
                <Swords className="w-4 h-4 shrink-0" /> Đấu giá Cá cược Tricky Yes/No
              </div>
              <p className="text-xs text-indigo-100/82 leading-relaxed">
                Đặt cược All-in giành quyền trả lời nhân đôi xu cược hoặc lật ngược thế cờ đầy bất ngờ.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-amber-300 text-xs font-bold">
                <ShieldItemIcon className="w-5 h-5" />
                <HopeStarIcon className="w-5 h-5 -ml-1" />
                <span>Thẻ Chiến Thuật trong trận</span>
              </div>
              <p className="text-xs text-indigo-100/82 leading-relaxed">
                Kích hoạt Khiên Bảo Hộ (-50% xu mất khi cược sai) &amp; Ngôi Sao Hy Vọng (×2 thưởng câu 20/30 xu).
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-amber-300 text-xs font-bold">
                <Palette className="w-4 h-4 shrink-0" /> Kho Báu Light Fantasy 4 Hạng Hiếm
              </div>
              <p className="text-xs text-indigo-100/82 leading-relaxed">
                Hơn 90 Khung Viền, Avatar Chibi, Ảnh Bìa Hồ Sơ 3:1 &amp; Nền Website tại Cửa hàng của Tyler.
              </p>
            </div>
          </div>

          {/* Quick Rules & Onboarding Action Row */}
          {(onOpenRules || onOpenOnboarding) && (
            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-amber-300/18">
              {onOpenRules && (
                <button
                  type="button"
                  onClick={onOpenRules}
                  className="btn-glass px-4 py-2.5 rounded-xl text-xs font-bold text-amber-200 hover:text-white inline-flex items-center gap-2 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-amber-300" />
                  Luật chơi &amp; Cơ chế
                </button>
              )}
              {onOpenOnboarding && (
                <button
                  type="button"
                  onClick={onOpenOnboarding}
                  className="btn-glass px-4 py-2.5 rounded-xl text-xs font-semibold text-indigo-100 hover:text-white inline-flex items-center gap-2 cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-sky-300" />
                  Hướng dẫn nhanh 4 bước
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Arena Entry Gateway Card */}
        <div className="lg:col-span-5 fantasy-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Segmented Control */}
            <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-slate-900/10 border border-amber-900/12 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setGatewayTab('join');
                  setErrorMsg('');
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
                  gatewayTab === 'join' ? 'btn-royal' : 'text-slate-700 hover:text-slate-950 hover:bg-white/65'
                }`}
              >
                <Users className="w-4 h-4" />
                Tham gia phòng
              </button>
              <button
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setGatewayTab('host');
                  setErrorMsg('');
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
                  gatewayTab === 'host' ? 'btn-royal' : 'text-slate-700 hover:text-slate-950 hover:bg-white/65'
                }`}
              >
                <Crown className="w-4 h-4" />
                Tạo phòng Quản trò
              </button>
            </div>

            {gatewayTab === 'join' ? (
              <form onSubmit={handleJoinRoom} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Mã phòng (6 ký tự)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.ROOM_CODE_LEN}
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                    placeholder="VD: OLY842"
                    className="w-full px-4 py-3.5 rounded-xl bg-white/95 border border-amber-900/20 font-mono text-xl font-bold tracking-[0.25em] text-center uppercase text-indigo-950 shadow-inner focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                {!firebaseUser && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Tên hiển thị Chơi nhanh (Guest)
                    </label>
                    <input
                      type="text"
                      maxLength={LIMITS.DISPLAY_NAME_MAX}
                      value={guestNameInput}
                      onChange={(e) => setGuestNameInput(e.target.value)}
                      placeholder="Nhập tên của bạn..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/95 border border-amber-900/20 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  className="gold-action-btn w-full py-3.5 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  Vào đấu trường ngay
                </button>
              </form>
            ) : (
              <form onSubmit={handleCreateHostRoom} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Tên giải đấu / Phòng chơi
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.ROOM_TITLE_MAX}
                    value={roomTitle}
                    onChange={(e) => setRoomTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/95 border border-amber-900/20 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Số câu dự kiến (30–50)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={targetQuestions}
                      onChange={(e) => setTargetQuestions(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/95 border border-amber-900/20 font-mono text-sm font-bold tabular-nums"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pb-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={seedSamples}
                        onChange={(e) => setSeedSamples(e.target.checked)}
                      />
                      Nạp sẵn 20 câu mẫu
                    </label>
                  </div>
                </div>

                {!firebaseUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      playUiClickSfx();
                      void signInGoogle();
                    }}
                    className="btn-royal w-full py-3.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    Đăng nhập Google để tạo phòng Quản trò
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={busy}
                    className="gold-action-btn w-full py-3.5 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Crown className="w-4 h-4" />
                    {busy ? 'Đang khởi tạo phòng...' : 'Tạo phòng mới & lấy mã QR'}
                  </button>
                )}
              </form>
            )}

            {errorMsg && <p className="text-xs font-bold text-rose-700">{errorMsg}</p>}
          </div>

          {/* Account / Theme Footer Bar inside Gateway */}
          <div className="pt-4 border-t border-amber-900/12 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex items-center gap-3 text-slate-700 hover:text-indigo-950 font-semibold min-w-0 cursor-pointer pl-1"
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
              <span className="truncate">
                {firebaseUser ? `${currentDisplayName} · ${accumulatedCoins.toLocaleString('vi-VN')} xu` : `Khách: ${currentDisplayName}`}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="btn-pearl px-3 py-1.5 rounded-xl text-amber-900 font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
            >
              Cửa hàng
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom 4-Column Quick Info Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="fantasy-card fantasy-card-interactive rounded-2xl p-5">
          <div className="text-xs text-slate-500">Nền đang trang bị</div>
          <div className="font-display text-lg font-bold text-slate-900 mt-1 truncate">
            {activeBackground.name}
          </div>
          <button
            type="button"
            onClick={onOpenShop}
            className="text-xs font-bold text-amber-800 hover:text-amber-950 hover:underline mt-2 cursor-pointer"
          >
            Khám phá Cửa hàng →
          </button>
        </div>

        <div className="fantasy-card fantasy-card-interactive rounded-2xl p-5">
          <div className="text-xs text-slate-500">Xu tích luỹ hiện có</div>
          <div className="font-mono tabular-nums text-2xl font-extrabold text-amber-700 mt-1 flex items-center gap-2">
            <OlympiaCoinIcon className="w-7 h-7" />
            {accumulatedCoins.toLocaleString('vi-VN')}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {firebaseUser ? 'Cộng dồn tự động sau mỗi ván đấu' : 'Đăng nhập Google để tích luỹ'}
          </div>
        </div>

        <div className="fantasy-card fantasy-card-interactive rounded-2xl p-5">
          <div className="text-xs text-slate-500">Hỗ trợ chơi nhóm Offline</div>
          <div className="font-display text-lg font-bold text-slate-900 mt-1">
            Thêm slot &amp; Liên kết
          </div>
          <div className="text-xs text-slate-600 mt-1">
            Quản trò tạo slot thủ công, bạn bè vào sau bấm nhận vị trí ngay.
          </div>
        </div>

        <div className="fantasy-card fantasy-card-interactive rounded-2xl p-5">
          <div className="text-xs text-slate-500">Xuất vinh danh giải đấu</div>
          <div className="font-display text-lg font-bold text-slate-900 mt-1">
            Poster PNG &amp; Zalo
          </div>
          <div className="text-xs text-slate-600 mt-1">
            Tải poster bảng xếp hạng sắc nét hoặc copy gửi nhóm chat 1 chạm.
          </div>
        </div>
      </div>
    </div>
  );
};
