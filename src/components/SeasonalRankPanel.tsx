import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Award,
  CalendarClock,
  Check,
  Crown,
  Lock,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  RANK_TIERS,
  SEASON_OLYMPIA_FRAME_ID,
  getNextRankTier,
  getRankTierById,
} from '../data/progression';
import type { RankTierId } from '../types/game';
import { playPurchaseSfx } from '../utils/sound';
import { AvatarView } from './AvatarView';
import { OlympiaCoinIcon, ShieldItemIcon } from './GameIcons';

const MULTIPLIER_ROWS = [
  { rank: 'Hạng 1', mult: '×2.0', note: 'Quán quân', highlight: true },
  { rank: 'Hạng 2', mult: '×1.5', note: 'Á quân', highlight: false },
  { rank: 'Hạng 3', mult: '×1.0', note: 'Quý quân', highlight: false },
  { rank: 'Hạng 4', mult: '×0.8', note: 'Giảm 0.2/bậc', highlight: false },
  { rank: 'Hạng 5', mult: '×0.6', note: 'Giảm 0.2/bậc', highlight: false },
  { rank: 'Hạng 6', mult: '×0.4', note: 'Giảm 0.2/bậc', highlight: false },
  { rank: 'Hạng 7', mult: '×0.2', note: 'Giảm 0.2/bậc', highlight: false },
  { rank: 'Hạng 8+', mult: '×0.0', note: 'Không nhận RP', highlight: false },
];

export const SeasonalRankPanel: React.FC = () => {
  const {
    firebaseUser,
    profile,
    shopItems,
    currentAvatarId,
    currentAvatarDataUrl,
    currentDisplayName,
    currentSeason,
    effectiveSeasonRP,
    currentRankTier,
    freeShieldCards,
    signInGoogle,
    claimRankReward,
  } = useAuth();

  const [claimingTier, setClaimingTier] = useState<RankTierId | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const nextTier = getNextRankTier(effectiveSeasonRP);
  const claimedSet = new Set(profile?.claimedRankRewards ?? []);
  const seasonHistory = profile?.seasonHistory ?? [];

  // Progress % inside current tier toward next tier
  const tierSpanStart = currentRankTier.minRP;
  const tierSpanEnd = nextTier ? nextTier.minRP : 3500;
  const progressPct = nextTier
    ? Math.max(0, Math.min(100, Math.round(((effectiveSeasonRP - tierSpanStart) / Math.max(1, tierSpanEnd - tierSpanStart)) * 100)))
    : 100;

  const handleClaim = async (tierId: RankTierId) => {
    setFeedback(null);
    setClaimingTier(tierId);
    try {
      const res = await claimRankReward(tierId);
      setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
      if (res.ok) {
        playPurchaseSfx();
        void confetti({
          particleCount: tierId === 'olympia' ? 110 : 60,
          spread: 75,
          origin: { y: 0.6 },
          colors: ['#facc15', '#f59e0b', '#38bdf8', '#ffffff'],
        });
      }
    } finally {
      setClaimingTier(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Season Status Hero Stage */}
      <div className="royal-stage rounded-3xl p-5 sm:p-8 text-amber-50 border border-amber-400/35 relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Active Emblem & Tier */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            <div className="relative shrink-0">
              <div
                className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-slate-950/55 border border-amber-300/40 flex items-center justify-center p-2 shadow-[0_0_32px_rgba(250,204,21,0.22)]"
              >
                <img
                  src={currentRankTier.emblemUrl}
                  alt={currentRankTier.fullName}
                  className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)]"
                />
              </div>
            </div>

            <div className="space-y-2 max-w-xl">
              <div className="inline-flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs font-semibold text-amber-200/95">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200">
                  <CalendarClock className="w-3.5 h-3.5" />
                  {currentSeason.label} ({currentSeason.dateRangeLabel})
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-indigo-100">
                  Còn {currentSeason.daysRemaining} ngày trước khi tổng kết mùa
                </span>
              </div>

              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
                {currentRankTier.fullName}
              </h2>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-indigo-200/80">Điểm Rank hiện tại</div>
                  <div className="font-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-amber-300">
                    {effectiveSeasonRP.toLocaleString('vi-VN')} <span className="text-base font-bold">RP</span>
                  </div>
                </div>

                {firebaseUser && (
                  <div className="h-10 w-px bg-white/15 hidden sm:block" />
                )}

                {firebaseUser && (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2">
                      <ShieldItemIcon className="w-5 h-5" />
                      <div>
                        <div className="text-[10px] text-indigo-200">Thẻ Khiên miễn phí</div>
                        <div className="font-mono tabular-nums font-bold text-white">{freeShieldCards} thẻ</div>
                      </div>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-300 shrink-0" />
                      <div>
                        <div className="text-[10px] text-indigo-200">Danh hiệu mùa</div>
                        <div className="font-bold text-amber-200">
                          {profile?.activeTitle || `${(profile?.unlockedTitles ?? []).length} đã mở`}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Progress toward next tier */}
          <div className="w-full lg:w-80 bg-slate-950/50 border border-amber-300/25 rounded-2xl p-4 sm:p-5 space-y-3 shrink-0">
            {nextTier ? (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-indigo-200 font-semibold">Tiến độ thăng bậc</span>
                  <span className="font-mono tabular-nums font-bold text-amber-300">{progressPct}%</span>
                </div>
                <div className="h-3 rounded-full bg-white/10 overflow-hidden border border-white/10">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${nextTier.gradientClass} transition-all duration-500`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-indigo-100">
                  <span className="font-mono tabular-nums">
                    {effectiveSeasonRP.toLocaleString('vi-VN')} / {nextTier.minRP.toLocaleString('vi-VN')} RP
                  </span>
                  <span className="text-amber-200 font-semibold truncate">
                    → {nextTier.name}
                  </span>
                </div>
                <p className="text-[11px] text-indigo-200/85 leading-relaxed">
                  Cần thêm{' '}
                  <strong className="text-amber-300 font-mono tabular-nums">
                    {(nextTier.minRP - effectiveSeasonRP).toLocaleString('vi-VN')} RP
                  </strong>{' '}
                  để mở khoá quà bậc <strong>{nextTier.fullName}</strong>.
                </p>
              </>
            ) : (
              <div className="text-center space-y-1.5 py-2">
                <Crown className="w-7 h-7 text-amber-300 mx-auto" />
                <div className="font-display text-lg font-bold text-amber-200">
                  Đã chạm Đỉnh Olympia!
                </div>
                <p className="text-xs text-indigo-100/90">
                  Bạn đã đạt bậc Rank cao nhất mùa giải ({effectiveSeasonRP.toLocaleString('vi-VN')} RP) và mở khoá Khung Avatar Nguyệt Quế Mùa độc quyền.
                </p>
              </div>
            )}

            {!firebaseUser && (
              <button
                type="button"
                onClick={() => void signInGoogle()}
                className="gold-action-btn w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                Đăng nhập Google để tích điểm Rank
              </button>
            )}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-semibold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 5 Seasonal Rank Tiers & Exclusive Rewards */}
      <div className="fantasy-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-amber-800">Chu kỳ 6 tháng · Reset tự động vào 01/01 &amp; 01/07</p>
            <h3 className="font-display text-2xl font-bold text-slate-900">
              5 Bậc Rank &amp; Phần Thưởng Mùa Giải
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Hết mùa: lưu huy hiệu bậc cao nhất vào hồ sơ &amp; đặt lại RP về 0
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5">
          {RANK_TIERS.map((tier) => {
            const reached = effectiveSeasonRP >= tier.minRP;
            const claimed = claimedSet.has(tier.id);
            const isCurrent = currentRankTier.id === tier.id;
            const isOlympia = tier.id === 'olympia';
            const rpRange =
              tier.maxRP !== null
                ? `${tier.minRP.toLocaleString('vi-VN')} – ${tier.maxRP.toLocaleString('vi-VN')} RP`
                : `${tier.minRP.toLocaleString('vi-VN')}+ RP`;

            return (
              <div
                key={tier.id}
                className={`rounded-2xl p-4 sm:p-5 border-2 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isOlympia
                    ? 'bg-gradient-to-r from-[#10193d] via-[#1c2658] to-[#241b48] text-amber-50 border-amber-400/80 shadow-[0_8px_30px_-8px_rgba(245,158,11,0.35)]'
                    : isCurrent
                      ? 'bg-amber-50/90 border-amber-400 shadow-sm'
                      : 'bg-white border-amber-900/12'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shrink-0 flex items-center justify-center p-1.5 ${
                      isOlympia
                        ? 'bg-slate-950/60 border border-amber-300/50'
                        : 'bg-slate-900/6 border border-amber-900/10'
                    }`}
                  >
                    <img
                      src={tier.emblemUrl}
                      alt={tier.fullName}
                      className={`w-full h-full object-contain ${!reached && !isOlympia ? 'opacity-75 grayscale-[25%]' : ''}`}
                    />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4
                        className={`font-display text-lg sm:text-xl font-bold ${
                          isOlympia ? 'text-amber-200' : 'text-slate-900'
                        }`}
                      >
                        {tier.fullName}
                      </h4>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-bold border ${
                          isOlympia
                            ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                            : tier.badgeClass
                        }`}
                      >
                        {rpRange}
                      </span>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-md bg-indigo-950 text-amber-300 text-[10px] font-bold">
                          Bậc hiện tại
                        </span>
                      )}
                    </div>

                    {/* Structured Reward Badges */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold font-mono tabular-nums ${
                          isOlympia
                            ? 'bg-amber-400/20 text-amber-200 border border-amber-300/35'
                            : 'bg-amber-100/90 text-amber-900 border border-amber-300/70'
                        }`}
                      >
                        <OlympiaCoinIcon className="w-4 h-4" /> +{tier.rewardCoins} Xu
                      </span>

                      {tier.rewardShieldCards > 0 && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 border border-sky-300 font-semibold">
                          <ShieldItemIcon className="w-4 h-4" /> +{tier.rewardShieldCards} Thẻ Khiên Bảo Hộ
                        </span>
                      )}

                      {tier.rewardTitle && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-100 text-violet-900 border border-violet-300 font-semibold">
                          <Award className="w-3.5 h-3.5" /> Danh hiệu &ldquo;{tier.rewardTitle}&rdquo;
                        </span>
                      )}

                      {tier.rewardFrameId && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-300 to-yellow-200 text-slate-950 font-extrabold border border-amber-400">
                          <Crown className="w-3.5 h-3.5" /> Khung Avatar Nguyệt Quế Mùa (Độc quyền · Không bán bằng xu)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right side: Exclusive Frame Live Preview (on Olympia tier) + Claim Action */}
                <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-white/10">
                  {isOlympia && (
                    <div className="flex items-center gap-3 px-3 py-1.5 rounded-2xl bg-slate-950/55 border border-amber-300/35">
                      <AvatarView
                        avatarId={currentAvatarId}
                        avatarDataUrl={currentAvatarDataUrl}
                        frameId={SEASON_OLYMPIA_FRAME_ID}
                        displayName={currentDisplayName}
                        shopItems={shopItems}
                        size="sm"
                      />
                      <div className="text-[11px] leading-tight hidden sm:block">
                        <div className="font-bold text-amber-200">Khung Nguyệt Quế Mùa</div>
                        <div className="text-indigo-200/80">Chỉ mở ở 3.500+ RP</div>
                      </div>
                    </div>
                  )}

                  {claimed ? (
                    <span
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                        isOlympia
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      }`}
                    >
                      <Check className="w-4 h-4" /> Đã nhận quà
                    </span>
                  ) : reached && firebaseUser ? (
                    <button
                      type="button"
                      disabled={claimingTier === tier.id}
                      onClick={() => void handleClaim(tier.id)}
                      className="gold-action-btn px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      <Sparkles className="w-4 h-4" />
                      {claimingTier === tier.id ? 'Đang nhận...' : 'Nhận Quà Bậc Rank'}
                    </button>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap ${
                        isOlympia
                          ? 'bg-white/10 text-amber-100/85 border border-white/15'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      {firebaseUser
                        ? `Thiếu ${(tier.minRP - effectiveSeasonRP).toLocaleString('vi-VN')} RP`
                        : 'Cần đăng nhập'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Formula & Previous Seasons Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* RP Formula Card */}
        <div className="fantasy-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-950 text-amber-300 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Công Thức Tính Điểm Rank (RP) Cuối Trận
              </h3>
              <p className="text-xs text-slate-600">
                <span className="font-mono font-bold text-indigo-900">RP = Math.round(Math.max(0, Xu cuối trận) × Hệ số hạng)</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MULTIPLIER_ROWS.map((row) => (
              <div
                key={row.rank}
                className={`rounded-xl p-3 border text-center ${
                  row.highlight
                    ? 'bg-amber-100/90 border-amber-400'
                    : 'bg-white border-amber-900/12'
                }`}
              >
                <div className="text-xs font-bold text-slate-700">{row.rank}</div>
                <div className="font-mono tabular-nums text-lg font-extrabold text-indigo-950 mt-0.5">
                  {row.mult}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">{row.note}</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Ví dụ: Về đích <strong>Hạng 1</strong> với <strong>220 Xu</strong> → nhận{' '}
            <strong className="text-indigo-900 font-mono">220 × 2.0 = +440 RP</strong>. Nếu đứng{' '}
            <strong>Hạng 4</strong> với 200 Xu → nhận{' '}
            <strong className="text-indigo-900 font-mono">200 × 0.8 = +160 RP</strong>.
          </p>
        </div>

        {/* Season History Badges */}
        <div className="fantasy-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Huy Hiệu Các Mùa Giải Trước
              </h3>
              <p className="text-xs text-slate-600">
                Bậc Rank cao nhất mỗi chu kỳ 6 tháng được lưu vĩnh viễn trong hồ sơ của bạn
              </p>
            </div>
          </div>

          {seasonHistory.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 leading-relaxed">
              Chưa có mùa giải cũ nào kết thúc. Khi <strong>{currentSeason.label}</strong> khép lại vào cuối chu kỳ 6 tháng, huy hiệu bậc cao nhất bạn đạt được sẽ tự động lưu tại đây!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {seasonHistory.map((entry) => {
                const tier = getRankTierById(entry.peakTierId);
                return (
                  <div
                    key={entry.seasonId}
                    className="rounded-xl bg-white border border-amber-900/15 p-3 flex items-center gap-3"
                  >
                    <img
                      src={tier.emblemUrl}
                      alt={tier.fullName}
                      className="w-12 h-12 object-contain shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{entry.seasonLabel}</div>
                      <div className="text-xs font-semibold text-amber-800 truncate">{tier.fullName}</div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500">
                        Đỉnh: {entry.peakRP.toLocaleString('vi-VN')} RP
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
