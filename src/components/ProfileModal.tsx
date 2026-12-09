import React, { useMemo, useState } from 'react';
import { Award, BookOpen, Crown, Droplets, LogIn, LogOut, Maximize2, Minimize2, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import type { BgFitMode } from '../App';
import { useAuth } from '../context/AuthContext';
import { AVATAR_PRESETS, RARITY_META, getCoverImageUrl } from '../data/catalog';
import { getRankTierById } from '../data/progression';
import { LIMITS } from '../types/game';
import { compressAvatarFile } from '../utils/imageUpload';
import { playEquipSfx, playUiClickSfx } from '../utils/sound';
import { AvatarView } from './AvatarView';
import { OlympiaCoinIcon, ShieldItemIcon } from './GameIcons';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  onOpenRules?: () => void;
  bgBlur?: number;
  onChangeBgBlur?: (blur: number) => void;
  bgFitMode?: BgFitMode;
  onChangeBgFitMode?: (mode: BgFitMode) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  onClose,
  onOpenRules,
  bgBlur = 4,
  onChangeBgBlur,
  bgFitMode = 'fit',
  onChangeBgFitMode,
}) => {
  const {
    firebaseUser,
    profile,
    isAdmin,
    shopItems,
    currentDisplayName,
    currentAvatarId,
    currentAvatarDataUrl,
    currentFrameId,
    currentCoverId,
    currentTitle,
    currentSeason,
    effectiveSeasonRP,
    currentRankTier,
    levelInfo,
    freeShieldCards,
    accumulatedCoins,
    isItemOwned,
    signInGoogle,
    signOutUser,
    updateProfileSettings,
  } = useAuth();

  const [displayName, setDisplayName] = useState(currentDisplayName);
  const [avatarId, setAvatarId] = useState(currentAvatarId);
  const [avatarDataUrl, setAvatarDataUrl] = useState(currentAvatarDataUrl);
  const [frameId, setFrameId] = useState(currentFrameId);
  const [coverId, setCoverId] = useState(currentCoverId);
  const [activeTitle, setActiveTitle] = useState(currentTitle);
  const [wardrobeTab, setWardrobeTab] = useState<'avatar' | 'frame' | 'cover' | 'title'>('avatar');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const ownedFrames = useMemo(
    () => shopItems.filter((i) => i.category === 'frame' && isItemOwned(i)),
    [shopItems, isItemOwned],
  );
  const ownedAvatars = useMemo(
    () => shopItems.filter((i) => i.category === 'avatar' && isItemOwned(i)),
    [shopItems, isItemOwned],
  );
  const ownedCovers = useMemo(
    () => shopItems.filter((i) => i.category === 'cover' && isItemOwned(i)),
    [shopItems, isItemOwned],
  );

  if (!open) return null;

  const coverUrl = getCoverImageUrl(coverId, shopItems);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setStatusMsg('Đang nén ảnh đại diện...');
      const compressed = await compressAvatarFile(file);
      setAvatarDataUrl(compressed);
      setStatusMsg('Đã tải ảnh lên thành công.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Không thể xử lý ảnh.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      await updateProfileSettings({
        displayName,
        avatarId,
        avatarDataUrl,
        frameId,
        activeCoverId: coverId,
        activeTitle,
      });
      playEquipSfx();
      setStatusMsg('Đã lưu hồ sơ của bạn.');
      setTimeout(() => onClose(), 350);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Lưu hồ sơ thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const betWinRate =
    profile && profile.betTotal > 0
      ? Math.round((profile.betWins / profile.betTotal) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/75 backdrop-blur-sm">
      <div className="fantasy-card w-full max-w-2xl rounded-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Full 3:1 (1500x500) Profile Cover Banner — Unobstructed & Zero Cropping */}
        <div className="relative w-full aspect-[3/1] shrink-0 overflow-hidden bg-indigo-950">
          <img
            src={coverUrl}
            alt="Ảnh bìa hồ sơ"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center block"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b132b]/70 via-transparent to-slate-950/20 pointer-events-none" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="btn-glass absolute top-2.5 right-2.5 p-2 rounded-xl text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated Identity Strip below Cover — prevents Avatar/Frame from covering or clipping Cover Art */}
        <div className="bg-gradient-to-r from-[#0e1738] via-[#192556] to-[#111b40] px-4 sm:px-7 py-3.5 border-b border-amber-400/30 flex items-center gap-4 sm:gap-5 shrink-0">
          <div className="pl-1.5 sm:pl-2 py-1 shrink-0">
            <AvatarView
              avatarId={avatarId}
              avatarDataUrl={avatarDataUrl}
              frameId={frameId}
              displayName={displayName}
              size="md"
              shopItems={shopItems}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-lg sm:text-xl font-bold text-white drop-shadow truncate">
                {displayName || 'Nhà leo núi'}
              </span>
              {activeTitle && (
                <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/50 text-amber-200 text-[10px] font-bold">
                  {activeTitle}
                </span>
              )}
            </div>
            <div className="text-xs text-amber-200/90 flex flex-wrap items-center gap-1.5 mt-0.5">
              {firebaseUser ? (
                <>
                  <span className="truncate">{firebaseUser.email}</span>
                  {isAdmin && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/90 text-slate-950 font-bold text-[10px]">
                      <Crown className="w-3 h-3" /> Admin Tyler
                    </span>
                  )}
                </>
              ) : (
                'Chế độ Chơi nhanh (Guest)'
              )}
            </div>
          </div>
          {firebaseUser && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-amber-300/30 shrink-0">
              <img
                src={currentRankTier.emblemUrl}
                alt={currentRankTier.name}
                className="w-9 h-9 object-contain"
              />
              <div className="text-right">
                <div className="text-xs font-bold text-amber-200 leading-tight">{currentRankTier.name}</div>
                <div className="font-mono tabular-nums text-[11px] font-bold text-white">
                  {effectiveSeasonRP.toLocaleString('vi-VN')} RP
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Account Summary Row + Level & EXP Bar */}
          {firebaseUser && profile ? (
            <div className="space-y-3 pb-4 border-b border-amber-900/10">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <p className="text-xs text-slate-500">Xu tích luỹ</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-amber-700 flex items-center gap-1.5">
                    <OlympiaCoinIcon className="w-5 h-5" />
                    {accumulatedCoins.toLocaleString('vi-VN')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Số trận đã đấu</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900">{profile.totalMatches}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Số lần Top 1</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-indigo-900">{profile.totalWins}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Thắng cá cược</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-emerald-700">{betWinRate}%</p>
                </div>
              </div>

              {/* Permanent Level & EXP Progress Bar */}
              <div className="rounded-xl bg-indigo-950/95 text-amber-50 p-3.5 border border-amber-300/30 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    Cấp độ Lv.{levelInfo.level}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-indigo-100">
                    {levelInfo.currentLevelExp.toLocaleString('vi-VN')} / {levelInfo.nextLevelExp.toLocaleString('vi-VN')} EXP ({levelInfo.progressPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 transition-all duration-500"
                    style={{ width: `${levelInfo.progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-indigo-200/85">
                  <span>Tổng kinh nghiệm: <strong className="font-mono text-white">{levelInfo.totalExp.toLocaleString('vi-VN')} EXP</strong></span>
                  {onOpenRules && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiClickSfx();
                        onOpenRules();
                      }}
                      className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-bold underline underline-offset-2 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Luật chơi &amp; Cơ chế
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-indigo-950 text-amber-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs leading-relaxed text-indigo-100">
                Đăng nhập Google để lưu lịch sử thi đấu, tích luỹ xu sau mỗi ván và mở khoá Khung Viền, Avatar Chibi &amp; Ảnh Bìa độc quyền.
              </p>
              <button
                type="button"
                onClick={() => void signInGoogle()}
                className="gold-action-btn px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Đăng nhập Google
              </button>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-5">
            {/* Nickname + Upload */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tên hiển thị (Nickname)
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={LIMITS.DISPLAY_NAME_MAX}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                placeholder="Nhập tên của bạn..."
              />
              {firebaseUser && (
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-800 hover:text-indigo-950 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Tải ảnh đại diện từ máy
                    <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                  </label>
                  {avatarDataUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarDataUrl('')}
                      className="text-xs text-rose-700 hover:underline cursor-pointer"
                    >
                      Xoá ảnh tải lên
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Background Blur & Display Fit Preference */}
            {onChangeBgBlur && (
              <div className="p-3.5 rounded-xl bg-slate-900/5 border border-amber-900/12 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <Droplets className="w-4 h-4 text-amber-700" />
                    <span>Độ làm mờ nền website:</span>
                    <span className="font-mono tabular-nums font-bold text-amber-800">{bgBlur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={bgBlur}
                    onChange={(e) => onChangeBgBlur(Number(e.target.value))}
                    aria-label="Độ làm mờ nền website"
                    className="olympia-slider w-36 sm:w-44"
                  />
                </div>
                {onChangeBgFitMode && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-900/10">
                    <span className="text-xs font-semibold text-slate-700">Chế độ khung hình nền:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onChangeBgFitMode('fit')}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          bgFitMode === 'fit' ? 'btn-royal' : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        <Minimize2 className="w-3 h-3" /> Thấy đủ hình
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeBgFitMode('cover')}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          bgFitMode === 'cover' ? 'btn-royal' : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        <Maximize2 className="w-3 h-3" /> Lấp đầy màn
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Wardrobe Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-900/8 w-fit">
              <button
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setWardrobeTab('avatar');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  wardrobeTab === 'avatar' ? 'btn-royal' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Avatar ({AVATAR_PRESETS.length + ownedAvatars.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setWardrobeTab('frame');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  wardrobeTab === 'frame' ? 'btn-royal' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Khung Viền ({ownedFrames.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setWardrobeTab('cover');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  wardrobeTab === 'cover' ? 'btn-royal' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ảnh Bìa ({ownedCovers.length})
              </button>
              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    setWardrobeTab('title');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all inline-flex items-center gap-1 ${
                    wardrobeTab === 'title' ? 'btn-royal' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  Danh hiệu &amp; Mùa
                </button>
              )}
            </div>

            {wardrobeTab === 'avatar' && (
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 mb-2">Biểu tượng miễn phí</p>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                    {AVATAR_PRESETS.map((av) => {
                      const selected = avatarId === av.id && !avatarDataUrl;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => {
                            setAvatarId(av.id);
                            setAvatarDataUrl('');
                          }}
                          className={`flex items-center justify-center p-1.5 rounded-xl transition-transform cursor-pointer ${
                            selected ? 'bg-amber-100 ring-2 ring-amber-500 scale-105' : 'hover:bg-slate-100'
                          }`}
                          title={av.name}
                        >
                          <AvatarView avatarId={av.id} frameId="frame_pearl" size="sm" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {ownedAvatars.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 mb-2">
                      Avatar Chibi đã sở hữu {isAdmin ? '(Admin: Mở khoá tất cả)' : ''}
                    </p>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 max-h-52 overflow-y-auto p-1">
                      {ownedAvatars.map((av) => {
                        const selected = avatarId === av.id && !avatarDataUrl;
                        return (
                          <button
                            key={av.id}
                            type="button"
                            onClick={() => {
                              setAvatarId(av.id);
                              setAvatarDataUrl('');
                            }}
                            className={`flex flex-col items-center gap-1 p-1.5 rounded-xl transition-all cursor-pointer border ${
                              selected
                                ? 'bg-amber-100 border-amber-500 ring-2 ring-amber-400'
                                : 'bg-white border-slate-200 hover:border-amber-300'
                            }`}
                            title={av.name}
                          >
                            <AvatarView avatarId={av.id} frameId="frame_pearl" size="md" shopItems={shopItems} />
                            <span className="text-[10px] font-medium text-slate-700 truncate w-full text-center">
                              {av.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {wardrobeTab === 'frame' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto p-1.5">
                {ownedFrames.map((fr) => {
                  const active = frameId === fr.id;
                  const rMeta = RARITY_META[fr.rarity ?? 'Common'];
                  return (
                    <button
                      key={fr.id}
                      type="button"
                      onClick={() => {
                        playUiClickSfx();
                        setFrameId(fr.id);
                      }}
                      className={`pl-4 pr-3 py-3 rounded-xl text-left transition-all border flex items-center gap-4 cursor-pointer ${
                        active
                          ? 'bg-indigo-950 text-amber-100 border-amber-400 shadow-sm'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-amber-400'
                      }`}
                    >
                      <AvatarView
                        avatarId={avatarId}
                        avatarDataUrl={avatarDataUrl}
                        frameId={fr.id}
                        size="sm"
                        shopItems={shopItems}
                        showRarityGlow={false}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{fr.name}</div>
                        <span className={`inline-block mt-0.5 text-[9px] px-1.5 py-0.2 rounded-full border ${rMeta.badgeClass}`}>
                          {fr.rarity ?? 'Common'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {wardrobeTab === 'cover' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto p-1">
                {ownedCovers.map((cv) => {
                  const active = coverId === cv.id;
                  return (
                    <button
                      key={cv.id}
                      type="button"
                      onClick={() => setCoverId(cv.id)}
                      className={`rounded-xl overflow-hidden text-left border-2 transition-all cursor-pointer ${
                        active ? 'border-amber-500 ring-2 ring-amber-300' : 'border-slate-200 hover:border-amber-300'
                      }`}
                    >
                      <div className="aspect-[3/1] w-full overflow-hidden bg-slate-900">
                        <img src={cv.imageUrl} alt={cv.name} className="w-full h-full object-cover object-center" />
                      </div>
                      <div className="px-3 py-2 bg-white flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">{cv.name}</span>
                        {active && <span className="text-[10px] font-bold text-emerald-700">Đang dùng</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {wardrobeTab === 'title' && firebaseUser && (
              <div className="space-y-4">
                {/* Current Season & Free Shield Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-indigo-950 text-amber-50 flex items-center gap-3">
                    <img
                      src={currentRankTier.emblemUrl}
                      alt={currentRankTier.name}
                      className="w-11 h-11 object-contain shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] text-amber-200/80">{currentSeason.label}</div>
                      <div className="text-sm font-bold text-white truncate">
                        {currentRankTier.name}
                      </div>
                      <div className="font-mono text-xs font-bold text-amber-300">
                        {effectiveSeasonRP.toLocaleString('vi-VN')} RP
                      </div>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-indigo-950 flex items-center justify-center shrink-0">
                      <ShieldItemIcon className="w-8 h-8" />
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-sky-800">Thẻ Khiên Bảo Hộ miễn phí</div>
                      <div className="font-mono text-lg font-extrabold text-sky-950">
                        {freeShieldCards} thẻ
                      </div>
                      <div className="text-[10px] text-sky-700">Dùng miễn phí trong trận đấu</div>
                    </div>
                  </div>
                </div>

                {/* Unlocked Titles Selector */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Danh hiệu trang bị cạnh tên</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTitle('')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                        activeTitle === ''
                          ? 'bg-indigo-950 text-amber-200 border-amber-400'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-amber-300'
                      }`}
                    >
                      Không dùng danh hiệu
                    </button>
                    {(profile?.unlockedTitles ?? []).map((title) => (
                      <button
                        key={title}
                        type="button"
                        onClick={() => setActiveTitle(title)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          activeTitle === title
                            ? 'gold-action-btn border-amber-500'
                            : 'bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100'
                        }`}
                      >
                        « {title} »
                      </button>
                    ))}
                  </div>
                  {(profile?.unlockedTitles ?? []).length === 0 && (
                    <p className="text-[11px] text-slate-500">
                      Đạt bậc <strong>Hiền Triết (1.200 RP)</strong> hoặc <strong>Á Thần (2.200 RP)</strong> trong Rank Mùa Giải để mở khoá danh hiệu.
                    </p>
                  )}
                </div>

                {/* Past Season Badges History */}
                {(profile?.seasonHistory ?? []).length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700">Huy hiệu các mùa giải trước</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(profile?.seasonHistory ?? []).map((entry) => {
                        const histTier = getRankTierById(entry.peakTierId);
                        return (
                          <div
                            key={entry.seasonId}
                            className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-amber-900/12"
                          >
                            <img
                              src={histTier.emblemUrl}
                              alt={histTier.name}
                              className="w-8 h-8 object-contain shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {entry.seasonLabel} · {histTier.name}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {entry.finalRP.toLocaleString('vi-VN')} RP
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {statusMsg && <p className="text-xs font-medium text-indigo-800">{statusMsg}</p>}

            <div className="flex items-center justify-between pt-3 border-t border-amber-900/10 gap-3">
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-900 px-3 py-2 rounded-lg hover:bg-rose-50 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              ) : (
                <span className="text-xs text-slate-500">Lưu cục bộ trên trình duyệt này</span>
              )}
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 mr-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Quyền Admin
                  </span>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-pearl px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="gold-action-btn px-5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
