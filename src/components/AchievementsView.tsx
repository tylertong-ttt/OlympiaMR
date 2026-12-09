import React, { useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Award,
  Check,
  Flame,
  Lock,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_GROUPS,
  type AchievementGroupId,
} from '../data/progression';
import { playPurchaseSfx, playUiClickSfx } from '../utils/sound';
import { OlympiaCoinIcon } from './GameIcons';

type StatusFilter = 'all' | 'claimable' | 'incomplete' | 'claimed';

export const AchievementsView: React.FC = () => {
  const { firebaseUser, profile, signInGoogle, claimAchievement } = useAuth();
  const [groupFilter, setGroupFilter] = useState<'all' | AchievementGroupId>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const claimedSet = useMemo(
    () => new Set(profile?.claimedAchievementIds ?? []),
    [profile?.claimedAchievementIds],
  );

  const summary = useMemo(() => {
    let completed = 0;
    let claimable = 0;
    let claimableCoins = 0;
    let earnedCoins = 0;
    for (const ach of ACHIEVEMENTS) {
      const val = ach.getCurrentValue(profile);
      const isDone = val >= ach.target;
      const isClaimed = claimedSet.has(ach.id);
      if (isDone) completed++;
      if (isDone && !isClaimed) {
        claimable++;
        claimableCoins += ach.rewardCoins;
      }
      if (isClaimed) earnedCoins += ach.rewardCoins;
    }
    return { completed, claimable, claimableCoins, earnedCoins };
  }, [profile, claimedSet]);

  const filteredAchievements = useMemo(() => {
    return ACHIEVEMENTS.filter((ach) => {
      if (groupFilter !== 'all' && ach.groupId !== groupFilter) return false;
      const val = ach.getCurrentValue(profile);
      const isDone = val >= ach.target;
      const isClaimed = claimedSet.has(ach.id);
      if (statusFilter === 'claimable') return isDone && !isClaimed;
      if (statusFilter === 'incomplete') return !isDone;
      if (statusFilter === 'claimed') return isClaimed;
      return true;
    });
  }, [profile, claimedSet, groupFilter, statusFilter]);

  const handleClaim = async (id: string) => {
    setFeedback(null);
    setClaimingId(id);
    try {
      const res = await claimAchievement(id);
      setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
      if (res.ok) {
        playPurchaseSfx();
        void confetti({
          particleCount: res.rewardCoins >= 300 ? 90 : 50,
          spread: 70,
          origin: { y: 0.62 },
          colors: ['#facc15', '#eab308', '#38bdf8', '#ffffff'],
        });
      }
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header & Career Stats Showcase */}
      <div className="fantasy-card rounded-2xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-amber-800 mb-1">
              Hệ thống Thành Tựu Đa Tầng · 5 Nhóm · 20 Mốc Vinh Danh
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900">
              Thành Tựu &amp; Thống Kê Sự Nghiệp
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 max-w-2xl">
              Mỗi trận đấu hoàn thành sẽ tự động cập nhật tiến độ bấm chuông, chuỗi thắng, câu hỏi khó 30 Xu và các pha cá cược đỉnh cao để nhận thưởng Xu tích luỹ.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-indigo-950 text-amber-50 flex items-center gap-3 shadow-md">
              <Award className="w-8 h-8 text-amber-300 shrink-0" />
              <div>
                <div className="text-[11px] text-indigo-200">Tiến độ hoàn thành</div>
                <div className="text-xl font-extrabold font-mono tabular-nums text-amber-300">
                  {summary.completed} / {ACHIEVEMENTS.length}
                </div>
              </div>
            </div>

            {summary.claimable > 0 && (
              <div className="px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-300 to-yellow-200 text-slate-950 border border-amber-400 flex items-center gap-2.5 shadow-sm">
                <OlympiaCoinIcon className="w-7 h-7" />
                <div>
                  <div className="text-[11px] font-bold text-amber-950/80">
                    {summary.claimable} mốc chờ nhận
                  </div>
                  <div className="text-lg font-extrabold font-mono tabular-nums">
                    +{summary.claimableCoins.toLocaleString('vi-VN')} Xu
                  </div>
                </div>
              </div>
            )}

            {!firebaseUser && (
              <button
                type="button"
                onClick={() => void signInGoogle()}
                className="gold-action-btn px-4 py-3 rounded-2xl text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Đăng nhập để lưu thành tựu
              </button>
            )}
          </div>
        </div>

        {/* Career Analytics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-4 border-t border-amber-900/10">
          <div className="rounded-xl bg-white border border-amber-900/12 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Target className="w-3.5 h-3.5 text-sky-600" /> Tổng trận
            </div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-slate-900 mt-0.5">
              {profile?.totalMatches ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-amber-900/12 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-600" /> Top 1 chung cuộc
            </div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-amber-700 mt-0.5">
              {profile?.totalWins ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-amber-900/12 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-violet-600" /> Bấm nhanh/trận
            </div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-indigo-950 mt-0.5">
              {profile?.bestFastestBuzzesInMatch ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-amber-900/12 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-600" /> Chuỗi đúng dài nhất
            </div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-orange-700 mt-0.5">
              {profile?.bestWinStreakInMatch ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-amber-900/12 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500">Câu 30 Xu tích luỹ</div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-emerald-700 mt-0.5">
              {profile?.totalHard30Correct ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-amber-900/12 px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500">All-in / Ngược dòng</div>
            <div className="font-mono tabular-nums text-xl font-extrabold text-rose-700 mt-0.5">
              {profile?.allInWins ?? 0} / {profile?.comebackWins ?? 0}
            </div>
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

      {/* Filter Bars */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Group Filter */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#0b1430]/78 backdrop-blur-xl border border-amber-300/30 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => {
              playUiClickSfx();
              setGroupFilter('all');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all ${
              groupFilter === 'all' ? 'gold-action-btn' : 'text-amber-50/88 hover:text-white hover:bg-white/12'
            }`}
          >
            Tất cả ({ACHIEVEMENTS.length})
          </button>
          {ACHIEVEMENT_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                playUiClickSfx();
                setGroupFilter(g.id);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                groupFilter === g.id ? 'gold-action-btn' : 'text-amber-50/88 hover:text-white hover:bg-white/12'
              }`}
            >
              {g.title}
            </button>
          ))}
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-[#0b1430]/72 backdrop-blur-xl border border-amber-200/25 overflow-x-auto no-scrollbar shrink-0">
          {(
            [
              { id: 'all', label: 'Mọi trạng thái' },
              { id: 'claimable', label: `Có thể nhận (${summary.claimable})` },
              { id: 'incomplete', label: 'Đang tiến hành' },
              { id: 'claimed', label: 'Đã nhận' },
            ] as { id: StatusFilter; label: string }[]
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playUiClickSfx();
                setStatusFilter(s.id);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                statusFilter === s.id
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-amber-50/85 hover:text-white hover:bg-white/12'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Achievement Cards Grouped */}
      {filteredAchievements.length === 0 ? (
        <div className="fantasy-card rounded-2xl p-10 text-center text-sm text-slate-600">
          Không có thành tựu nào trong bộ lọc này.
        </div>
      ) : (
        <div className="space-y-6">
          {ACHIEVEMENT_GROUPS.filter((g) => groupFilter === 'all' || groupFilter === g.id).map((group) => {
            const items = filteredAchievements.filter((a) => a.groupId === group.id);
            if (items.length === 0) return null;

            return (
              <section key={group.id} className="fantasy-card rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-900/10">
                  <div className="flex items-center gap-3">
                    <span className={`w-2.5 h-8 rounded-full bg-gradient-to-b ${group.accentClass}`} />
                    <div>
                      <h2 className="font-display text-xl font-bold text-slate-900">{group.title}</h2>
                      <p className="text-xs text-slate-500">{group.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-bold text-slate-600">
                    {items.filter((a) => a.getCurrentValue(profile) >= a.target).length}/{items.length} hoàn thành
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {items.map((ach) => {
                    const current = ach.getCurrentValue(profile);
                    const clamped = Math.min(current, ach.target);
                    const pct = Math.round((clamped / ach.target) * 100);
                    const completed = current >= ach.target;
                    const claimed = claimedSet.has(ach.id);

                    return (
                      <div
                        key={ach.id}
                        className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3.5 transition-all ${
                          completed && !claimed
                            ? 'bg-amber-50/95 border-amber-400 shadow-[0_6px_22px_-8px_rgba(245,158,11,0.45)]'
                            : claimed
                              ? 'bg-emerald-50/45 border-emerald-200'
                              : 'bg-white border-amber-900/12'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center font-display font-extrabold text-sm border ${
                                completed
                                  ? `bg-gradient-to-br ${group.accentClass} text-white border-transparent shadow-sm`
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {ach.tierRoman}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-display text-base font-bold text-slate-900 leading-snug">
                                {ach.title}
                              </h3>
                              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                {ach.description}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100/90 border border-amber-300/80 font-mono tabular-nums text-xs font-extrabold text-amber-900">
                            <OlympiaCoinIcon className="w-4 h-4" />
                            +{ach.rewardCoins}
                          </div>
                        </div>

                        {/* Progress Bar + Action */}
                        <div className="space-y-2.5">
                          <div>
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-mono tabular-nums font-bold text-slate-700">
                                {clamped.toLocaleString('vi-VN')} / {ach.target.toLocaleString('vi-VN')} {ach.unitLabel}
                              </span>
                              <span className="font-mono tabular-nums font-bold text-indigo-900">
                                {pct}%
                              </span>
                            </div>
                            <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  claimed
                                    ? 'bg-emerald-500'
                                    : completed
                                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                                      : `bg-gradient-to-r ${group.accentClass}`
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end">
                            {claimed ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold">
                                <Check className="w-3.5 h-3.5" /> Đã nhận thưởng
                              </span>
                            ) : completed && firebaseUser ? (
                              <button
                                type="button"
                                disabled={claimingId === ach.id}
                                onClick={() => void handleClaim(ach.id)}
                                className="gold-action-btn px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                {claimingId === ach.id ? 'Đang nhận...' : `Nhận +${ach.rewardCoins} Xu`}
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                                <Lock className="w-3.5 h-3.5" />
                                {firebaseUser
                                  ? `Còn thiếu ${(ach.target - clamped).toLocaleString('vi-VN')} ${ach.unitLabel}`
                                  : 'Đăng nhập để theo dõi'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
