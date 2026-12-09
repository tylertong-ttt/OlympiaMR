import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  Brain,
  Check,
  Copy,
  Crown,
  Dices,
  Download,
  Flame,
  Home,
  Loader2,
  Palette,
  RefreshCw,
  Shield,
  Sparkles,
  Timer,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { COIN_ICON_URL, getCoverImageUrl, TOURNAMENT_EMBLEM_URL } from '../data/catalog';
import { calculateMatchEXP, calculateMatchRP, getRankTierById } from '../data/progression';
import type { MatchRecord, MatchResultPlayer } from '../types/game';
import { exportPosterToPng, formatMatchChatSummary } from '../utils/exportResults';
import { playAuctionWinSfx } from '../utils/sound';
import { AvatarView } from './AvatarView';
import { OlympiaCoinIcon } from './GameIcons';
import { PlayerIdentity } from './PlayerIdentity';

interface PodiumViewProps {
  match: MatchRecord;
  isMatchPersisted?: boolean;
  onGoHome: () => void;
  onGoShop: () => void;
}

interface ClaimStatusState {
  claimed: boolean;
  alreadyClaimed?: boolean;
  coinsEarned: number;
  levelUpBonusCoins: number;
  earnedRP: number;
  earnedEXP: number;
  leveledUpTo: number | null;
  error?: string;
}

export function computeMatchMvps(results: MatchResultPlayer[]) {
  const awards: Array<{
    id: string;
    emoji: string;
    title: string;
    player: MatchResultPlayer;
    stat: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: string;
  }> = [];

  // 1. ⚡ Vua Tốc Độ — fastest average buzz time (seconds)
  const withAvgBuzz = results.filter((r) => (r.avgBuzzMs ?? 0) > 0);
  if (withAvgBuzz.length > 0) {
    const speedKing = [...withAvgBuzz].sort(
      (a, b) => (a.avgBuzzMs ?? Infinity) - (b.avgBuzzMs ?? Infinity),
    )[0];
    const avgSec = ((speedKing.avgBuzzMs ?? 0) / 1000).toFixed(2);
    const fastSec =
      (speedKing.fastestBuzzMs ?? 0) > 0
        ? ` · Nhanh nhất ${((speedKing.fastestBuzzMs ?? 0) / 1000).toFixed(2)}s`
        : '';
    awards.push({
      id: 'speed_king',
      emoji: '⚡',
      title: 'Vua Tốc Độ',
      player: speedKing,
      stat: `Phản xạ TB ${avgSec}s${fastSec}`,
      icon: Zap,
      tone: 'bg-sky-50 border-sky-300 text-sky-950',
    });
  } else {
    const fastestLegacy = [...results]
      .filter((r) => (r.fastestBuzzCount ?? 0) > 0)
      .sort((a, b) => (b.fastestBuzzCount ?? 0) - (a.fastestBuzzCount ?? 0))[0];
    if (fastestLegacy) {
      awards.push({
        id: 'speed_king',
        emoji: '⚡',
        title: 'Vua Tốc Độ',
        player: fastestLegacy,
        stat: `${fastestLegacy.fastestBuzzCount} lần bấm nhanh nhất #1`,
        icon: Zap,
        tone: 'bg-sky-50 border-sky-300 text-sky-950',
      });
    }
  }

  // 2. 🎲 Thần Bài Đấu Giá — most coins earned from Betting rounds
  const betKing = [...results]
    .filter((r) => (r.betCoinsWon ?? 0) > 0 || (r.betWinMaxWager ?? 0) > 0 || r.betWins > 0)
    .sort(
      (a, b) =>
        (b.betCoinsWon ?? 0) - (a.betCoinsWon ?? 0) ||
        (b.betWinMaxWager ?? 0) - (a.betWinMaxWager ?? 0) ||
        b.betWins - a.betWins,
    )[0];
  if (betKing) {
    const wonCoins = betKing.betCoinsWon ?? betKing.betWinMaxWager ?? 0;
    awards.push({
      id: 'auction_god',
      emoji: '🎲',
      title: 'Thần Bài Đấu Giá',
      player: betKing,
      stat:
        wonCoins > 0
          ? `+${wonCoins.toLocaleString('vi-VN')} Xu từ Cá cược (${betKing.betWins}/${betKing.betTotal} kèo)`
          : `Thắng ${betKing.betWins}/${betKing.betTotal} kèo Cá cược`,
      icon: Dices,
      tone: 'bg-amber-50 border-amber-300 text-amber-950',
    });
  }

  // 3. 🧠 Chuyên Gia Câu Khó — most 30-Xu questions answered correctly
  const hardKing = [...results]
    .filter((r) => (r.correct30 ?? r.hard30Correct ?? 0) > 0)
    .sort(
      (a, b) =>
        (b.correct30 ?? b.hard30Correct ?? 0) - (a.correct30 ?? a.hard30Correct ?? 0),
    )[0];
  if (hardKing) {
    const count30 = hardKing.correct30 ?? hardKing.hard30Correct ?? 0;
    awards.push({
      id: 'hard_expert',
      emoji: '🧠',
      title: 'Chuyên Gia Câu Khó',
      player: hardKing,
      stat: `Đúng ${count30} câu mức 30 Xu`,
      icon: Brain,
      tone: 'bg-violet-50 border-violet-300 text-violet-950',
    });
  }

  // Bonus highlights when relevant
  const streakKing = [...results]
    .filter((r) => (r.maxStreak ?? 0) >= 3)
    .sort((a, b) => (b.maxStreak ?? 0) - (a.maxStreak ?? 0))[0];
  if (streakKing) {
    awards.push({
      id: 'streak',
      emoji: '🔥',
      title: 'Chuỗi Bất Bại',
      player: streakKing,
      stat: `Đúng ${streakKing.maxStreak} câu liên tiếp`,
      icon: Flame,
      tone: 'bg-orange-50 border-orange-200 text-orange-950',
    });
  }

  const comeback = results.find((r) => r.comebackWin);
  if (comeback) {
    awards.push({
      id: 'comeback',
      emoji: '📈',
      title: 'Cú Lội Ngược Dòng',
      player: comeback,
      stat: 'Từ ngoài Top 3 vươn lên Hạng 1',
      icon: TrendingUp,
      tone: 'bg-emerald-50 border-emerald-300 text-emerald-950',
    });
  }

  return awards;
}

export const PodiumView: React.FC<PodiumViewProps> = ({
  match,
  isMatchPersisted = true,
  onGoHome,
  onGoShop,
}) => {
  const { firebaseUser, profile, guest, shopItems, claimMatchRewards, signInGoogle } = useAuth();
  const posterRef = useRef<HTMLDivElement | null>(null);
  const [exporting, setExporting] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimStatus, setClaimStatus] = useState<ClaimStatusState | null>(null);
  const attemptedMatchIdRef = useRef<string | null>(null);

  const matchDate = match.finishedAt ? match.finishedAt.toDate() : new Date();
  const top1 = match.results[0];
  const top2 = match.results[1];
  const top3 = match.results[2];
  const championCoverUrl = top1 ? getCoverImageUrl(top1.activeCoverId, shopItems) : '';

  const myResult = useMemo(() => {
    if (firebaseUser?.uid) {
      const byUid = match.results.find((r) => r.uid === firebaseUser.uid);
      if (byUid) return byUid;
    }
    return match.results.find((r) => r.playerId === guest.guestId) ?? null;
  }, [match.results, firebaseUser?.uid, guest.guestId]);

  const mvpAwards = useMemo(() => computeMatchMvps(match.results), [match.results]);

  // Celebrate podium arrival
  useEffect(() => {
    playAuctionWinSfx();
    void confetti({
      particleCount: 95,
      spread: 85,
      origin: { y: 0.55 },
      colors: ['#facc15', '#eab308', '#38bdf8', '#ffffff'],
    });
  }, [match.id]);

  const runClaim = useCallback(async () => {
    if (!firebaseUser || !isMatchPersisted || !match.id || match.id === 'local') return;
    setClaiming(true);
    try {
      const res = await claimMatchRewards(match);
      setClaimStatus(res);
    } finally {
      setClaiming(false);
    }
  }, [firebaseUser, isMatchPersisted, match, claimMatchRewards]);

  // Automatically transfer earned match coins, RP & EXP once match doc is persisted
  useEffect(() => {
    if (!firebaseUser || !profile || !isMatchPersisted || !myResult) return;
    if (!match.id || match.id === 'local') return;
    if (attemptedMatchIdRef.current === match.id) return;
    attemptedMatchIdRef.current = match.id;
    void runClaim();
  }, [firebaseUser, profile, isMatchPersisted, myResult, match.id, runClaim]);

  const handleExportPng = async () => {
    if (!posterRef.current) return;
    setExporting(true);
    try {
      await exportPosterToPng(posterRef.current, `olympia-${match.roomCode}-${Date.now()}.png`);
    } finally {
      setExporting(false);
    }
  };

  const handleCopyText = async () => {
    const summary = formatMatchChatSummary(
      match.title,
      match.roomCode,
      matchDate,
      match.questionCount,
      match.results,
    );
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2600);
    } catch {
      // ignore clipboard errors
    }
  };

  const formatSec = (ms?: number) => {
    if (!ms || ms <= 0) return '—';
    return `${(ms / 1000).toFixed(2)}s`;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      {/* Coin, RP & EXP Conversion Banner */}
      {claimStatus?.claimed && (
        <div className="rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-start sm:items-center gap-3 text-sm font-bold">
            <Sparkles className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0" />
            <div className="space-y-0.5">
              <div>
                Đã cộng <strong>+{claimStatus.coinsEarned.toLocaleString('vi-VN')} xu</strong> tích luỹ,{' '}
                <strong>+{claimStatus.earnedRP.toLocaleString('vi-VN')} RP</strong> &amp;{' '}
                <strong>+{claimStatus.earnedEXP.toLocaleString('vi-VN')} EXP</strong> vào hồ sơ của bạn!
              </div>
              {claimStatus.leveledUpTo && (
                <div className="text-xs font-extrabold text-indigo-950">
                  🎉 Chúc mừng lên Cấp {claimStatus.leveledUpTo}! Nhận thêm{' '}
                  +{claimStatus.levelUpBonusCoins.toLocaleString('vi-VN')} xu thưởng lên cấp!
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onGoShop}
            className="px-4 py-2 rounded-xl bg-indigo-950 text-amber-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Palette className="w-4 h-4" />
            Mở Cửa hàng
          </button>
        </div>
      )}

      {/* Already Claimed Info */}
      {claimStatus?.alreadyClaimed && !claimStatus.claimed && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 px-5 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold">
          <span className="inline-flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-700 shrink-0" />
            Xu trận đấu, RP và EXP của ván này đã được cộng vào hồ sơ của bạn.
          </span>
          <button
            type="button"
            onClick={onGoShop}
            className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Mở Cửa hàng
          </button>
        </div>
      )}

      {/* Manual Retry / Claim Button if Auto-Claim Failed or Waiting */}
      {firebaseUser && myResult && !claimStatus?.claimed && !claimStatus?.alreadyClaimed && (
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-400 px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
            {claiming ? (
              <Loader2 className="w-5 h-5 animate-spin text-amber-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-bold">
                {claiming
                  ? 'Đang đồng bộ Xu, RP & EXP vào tài khoản của bạn...'
                  : !isMatchPersisted
                    ? 'Đang chờ lưu kết quả trận đấu lên máy chủ...'
                    : claimStatus?.error
                      ? `Chưa thể cộng thưởng tự động: ${claimStatus.error}`
                      : 'Nhấn nút bên cạnh để nhận Xu tích luỹ, RP & EXP từ trận đấu này.'}
              </div>
              <div className="text-[11px] text-amber-800 mt-0.5">
                Thưởng dự kiến: +{myResult.coins.toLocaleString('vi-VN')} Xu · +
                {(myResult.earnedRP ?? calculateMatchRP(myResult.coins, myResult.rank)).toLocaleString('vi-VN')} RP · +
                {(myResult.earnedEXP ?? calculateMatchEXP(myResult.correctCount, myResult.rank)).toLocaleString('vi-VN')} EXP
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={claiming || !isMatchPersisted}
            onClick={() => void runClaim()}
            className="gold-action-btn px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${claiming ? 'animate-spin' : ''}`} />
            {claiming ? 'Đang nhận...' : 'Nhận Xu, RP & EXP ngay'}
          </button>
        </div>
      )}

      {!firebaseUser && (
        <div className="fantasy-card rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-700">
            Bạn đang chơi ở chế độ Khách. Đăng nhập Google ở các ván sau để tự động cộng dồn xu tích luỹ, điểm Rank &amp; EXP mua Khung Viền, Avatar, Ảnh Bìa &amp; Nền Website!
          </p>
          <button
            type="button"
            onClick={() => void signInGoogle()}
            className="gold-action-btn px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Đăng nhập Google
          </button>
        </div>
      )}

      {/* Action Bar */}
      <div className="fantasy-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">
            Tổng kết giải đấu · Phòng #{match.roomCode} · {match.questionCount} câu hỏi
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Bục Vinh Danh Olympia
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportPng()}
            className="gold-action-btn px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'Đang xuất ảnh...' : 'Tải ảnh Bảng xếp hạng (PNG)'}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="btn-royal px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {copiedText ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
            {copiedText ? 'Đã copy gửi Zalo/Messenger!' : 'Copy kết quả gửi Zalo/Messenger'}
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="btn-pearl px-3.5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            Về sảnh đấu
          </button>
        </div>
      </div>

      {/* Interactive Light Fantasy Podium with Uncropped 3:1 Champion Cover Header */}
      <div className="relative overflow-hidden royal-stage rounded-3xl text-amber-50">
        {championCoverUrl && (
          <div className="relative w-full aspect-[3/1] overflow-hidden bg-indigo-950 border-b border-amber-300/30">
            <img
              src={championCoverUrl}
              alt="Ảnh bìa Quán quân"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center block"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d1533]/70 via-transparent to-transparent pointer-events-none" />
          </div>
        )}
        <div className="relative z-10 p-5 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-3xl mx-auto pt-6">
          {/* Top 2 */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="order-2 md:order-1 flex flex-col items-center text-center"
          >
            {top2 ? (
              <>
                <div className="py-3">
                  <AvatarView
                    avatarId={top2.avatarId}
                    frameId={top2.frameId}
                    displayName={top2.displayName}
                    shopItems={shopItems}
                    size="lg"
                  />
                </div>
                <div className="mt-3 max-w-full flex justify-center">
                  <PlayerIdentity
                    displayName={top2.displayName}
                    rankTierId={top2.rankTierId}
                    activeTitle={top2.activeTitle}
                    theme="dark"
                    size="sm"
                    className="justify-center"
                  />
                </div>
                <div className="font-mono tabular-nums text-sm font-bold text-slate-200 mt-1">
                  {top2.coins.toLocaleString('vi-VN')} xu
                </div>
                <div className="mt-3 w-full h-24 rounded-t-2xl bg-gradient-to-b from-slate-300/30 to-slate-400/10 border border-slate-300/40 flex flex-col items-center justify-center">
                  <span className="font-display text-2xl font-bold text-slate-100">Hạng 2</span>
                  <span className="text-[11px] text-slate-300">Á quân</span>
                </div>
              </>
            ) : (
              <div className="h-24" />
            )}
          </motion.div>

          {/* Top 1 */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="order-1 md:order-2 flex flex-col items-center text-center"
          >
            {top1 && (
              <>
                <Crown className="w-8 h-8 text-amber-300 mb-4" />
                <div className="py-3">
                  <AvatarView
                    avatarId={top1.avatarId}
                    frameId={top1.frameId}
                    displayName={top1.displayName}
                    shopItems={shopItems}
                    size="xl"
                  />
                </div>
                <div className="mt-4 max-w-full flex justify-center">
                  <PlayerIdentity
                    displayName={top1.displayName}
                    rankTierId={top1.rankTierId}
                    activeTitle={top1.activeTitle}
                    theme="dark"
                    size="md"
                    className="justify-center"
                  />
                </div>
                <div className="font-mono tabular-nums text-lg font-extrabold text-amber-300 mt-1">
                  {top1.coins.toLocaleString('vi-VN')} xu
                </div>
                <div className="mt-3 w-full h-36 rounded-t-2xl bg-gradient-to-b from-amber-400/40 to-amber-500/10 border border-amber-300/70 flex flex-col items-center justify-center">
                  <Trophy className="w-7 h-7 text-amber-300 mb-1" />
                  <span className="font-display text-2xl font-bold text-amber-200">Quán quân</span>
                  <span className="text-xs text-amber-100/80">Vòng Nguyệt Quế</span>
                </div>
              </>
            )}
          </motion.div>

          {/* Top 3 */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="order-3 flex flex-col items-center text-center"
          >
            {top3 ? (
              <>
                <div className="py-3">
                  <AvatarView
                    avatarId={top3.avatarId}
                    frameId={top3.frameId}
                    displayName={top3.displayName}
                    shopItems={shopItems}
                    size="lg"
                  />
                </div>
                <div className="mt-3 max-w-full flex justify-center">
                  <PlayerIdentity
                    displayName={top3.displayName}
                    rankTierId={top3.rankTierId}
                    activeTitle={top3.activeTitle}
                    theme="dark"
                    size="sm"
                    className="justify-center"
                  />
                </div>
                <div className="font-mono tabular-nums text-sm font-bold text-amber-200 mt-1">
                  {top3.coins.toLocaleString('vi-VN')} xu
                </div>
                <div className="mt-3 w-full h-20 rounded-t-2xl bg-gradient-to-b from-amber-700/35 to-amber-900/15 border border-amber-600/45 flex flex-col items-center justify-center">
                  <span className="font-display text-xl font-bold text-amber-200">Hạng 3</span>
                  <span className="text-[11px] text-amber-200/80">Quý quân</span>
                </div>
              </>
            ) : (
              <div className="h-20" />
            )}
          </motion.div>
        </div>
      </div>

      {/* Auto MVP Awards Section */}
      {mvpAwards.length > 0 && (
        <div className="fantasy-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <p className="text-xs font-semibold text-amber-800">Tự động vinh danh sau trận</p>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Danh Hiệu MVP Của Ván Đấu
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {mvpAwards.map((aw) => {
              const Icon = aw.icon;
              return (
                <div
                  key={aw.id}
                  className={`rounded-xl border p-3.5 flex items-start gap-3 ${aw.tone}`}
                >
                  <div className="w-10 h-10 rounded-xl bg-white/90 flex items-center justify-center shrink-0 shadow-sm">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide opacity-85">
                      {aw.emoji} {aw.title}
                    </div>
                    <PlayerIdentity
                      displayName={aw.player.displayName}
                      rankTierId={aw.player.rankTierId}
                      activeTitle={aw.player.activeTitle}
                      size="xs"
                    />
                    <div className="text-xs opacity-90 font-medium">{aw.stat}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Personal Match Statistics Card */}
      {myResult && (
        <div className="fantasy-card rounded-2xl p-5 sm:p-6 space-y-4 border-indigo-400/45">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-indigo-800">Thống kê cá nhân của bạn trong ván này</p>
              <div className="mt-1">
                <PlayerIdentity
                  displayName={myResult.displayName}
                  rankTierId={myResult.rankTierId}
                  activeTitle={myResult.activeTitle}
                  size="md"
                />
              </div>
            </div>
            <div className="flex items-center gap-2 font-mono tabular-nums text-xs font-extrabold">
              <span className="px-3 py-1.5 rounded-xl bg-indigo-100 text-indigo-900 border border-indigo-200">
                +{(myResult.earnedRP ?? calculateMatchRP(myResult.coins, myResult.rank)).toLocaleString('vi-VN')} RP
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-200">
                +{(myResult.earnedEXP ?? calculateMatchEXP(myResult.correctCount, myResult.rank)).toLocaleString('vi-VN')} EXP
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* 1. Breakdown of correct answers */}
            <div className="rounded-xl bg-white border border-amber-900/12 p-3.5 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                Câu trả lời đúng ({myResult.correctCount})
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs font-mono tabular-nums">
                <div className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-900 font-bold">
                  10 Xu: {myResult.correct10 ?? 0}
                </div>
                <div className="px-2 py-1 rounded-lg bg-sky-50 text-sky-900 font-bold">
                  20 Xu: {myResult.correct20 ?? 0}
                </div>
                <div className="px-2 py-1 rounded-lg bg-violet-50 text-violet-900 font-bold">
                  30 Xu: {myResult.correct30 ?? myResult.hard30Correct ?? 0}
                </div>
                <div className="px-2 py-1 rounded-lg bg-amber-50 text-amber-900 font-bold">
                  Cược: {myResult.betWins}
                </div>
              </div>
            </div>

            {/* 2. Buzzer reaction speed */}
            <div className="rounded-xl bg-white border border-amber-900/12 p-3.5 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide inline-flex items-center gap-1">
                <Timer className="w-3.5 h-3.5 text-sky-600" /> Tốc độ bấm chuông
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Nhanh nhất:</span>
                  <span className="font-mono tabular-nums font-extrabold text-sky-800">
                    {formatSec(myResult.fastestBuzzMs)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Trung bình:</span>
                  <span className="font-mono tabular-nums font-extrabold text-indigo-900">
                    {formatSec(myResult.avgBuzzMs)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Số lượt bấm: <strong className="font-mono">{myResult.buzzCount ?? 0}</strong> · Bấm #1:{' '}
                  <strong className="font-mono">{myResult.fastestBuzzCount ?? 0}</strong>
                </div>
              </div>
            </div>

            {/* 3. Betting & Tactical cards */}
            <div className="rounded-xl bg-white border border-amber-900/12 p-3.5 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide inline-flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-amber-600" /> Cá cược &amp; Chiến thuật
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Thắng cược:</span>
                  <span className="font-mono tabular-nums font-extrabold text-emerald-700">
                    +{(myResult.betCoinsWon ?? 0).toLocaleString('vi-VN')} xu
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Thua cược:</span>
                  <span className="font-mono tabular-nums font-extrabold text-rose-700">
                    -{(myResult.betCoinsLost ?? 0).toLocaleString('vi-VN')} xu
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>Thẻ chiến thuật đã dùng:</span>
                  <strong className="font-mono text-indigo-900">{myResult.tacticalUsedCount ?? 0} thẻ</strong>
                </div>
              </div>
            </div>

            {/* 4. Final Score & Rank */}
            <div className="rounded-xl bg-gradient-to-br from-indigo-950 to-slate-900 text-amber-50 p-3.5 space-y-1.5">
              <div className="text-[11px] font-bold text-amber-300/85 uppercase tracking-wide">
                Kết quả chung cuộc
              </div>
              <div className="font-display text-2xl font-extrabold text-white">
                Hạng #{myResult.rank}
              </div>
              <div className="font-mono tabular-nums text-base font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                <OlympiaCoinIcon className="w-4 h-4" />
                {myResult.coins.toLocaleString('vi-VN')} xu
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Leaderboard Table with Complete Per-Player Match Stats */}
      <div className="fantasy-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-slate-900 mb-4">
          Bảng xếp hạng &amp; Thống kê chi tiết ({match.results.length} thí sinh)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-amber-900/15 text-xs text-slate-500">
                <th className="py-2.5 pr-3">Hạng</th>
                <th className="py-2.5 pr-3">Nhà leo núi</th>
                <th className="py-2.5 pr-3 text-right">Đúng (10/20/30/Cược)</th>
                <th className="py-2.5 pr-3 text-right">Chuông (Min / TB)</th>
                <th className="py-2.5 pr-3 text-right">Cược (+/-) · Thẻ</th>
                <th className="py-2.5 pr-3 text-right">+RP / +EXP</th>
                <th className="py-2.5 text-right">Tổng xu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-900/10 text-sm">
              {match.results.map((p) => {
                const earnedRP = p.earnedRP ?? calculateMatchRP(p.coins, p.rank);
                const earnedEXP = p.earnedEXP ?? calculateMatchEXP(p.correctCount, p.rank);
                const c10 = p.correct10 ?? 0;
                const c20 = p.correct20 ?? 0;
                const c30 = p.correct30 ?? p.hard30Correct ?? 0;
                const isMe = myResult?.playerId === p.playerId;
                return (
                  <tr key={p.playerId} className={isMe ? 'bg-amber-50/75' : ''}>
                    <td className="py-3 pr-3 font-mono font-bold text-slate-700">#{p.rank}</td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <AvatarView
                          avatarId={p.avatarId}
                          frameId={p.frameId}
                          displayName={p.displayName}
                          shopItems={shopItems}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <PlayerIdentity
                            displayName={p.displayName}
                            rankTierId={p.rankTierId}
                            activeTitle={p.activeTitle}
                            size="sm"
                          />
                          {p.comebackWin && (
                            <span className="block text-[10px] font-bold text-emerald-700">
                              Lội ngược dòng
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      <div className="font-bold text-slate-900">{p.correctCount} câu</div>
                      <div className="text-[11px] text-slate-500">
                        {c10}/{c20}/{c30}/{p.betWins}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {formatSec(p.fastestBuzzMs)} / {formatSec(p.avgBuzzMs)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                      <div>
                        <span className="text-emerald-700 font-bold">+{p.betCoinsWon ?? 0}</span>
                        {' / '}
                        <span className="text-rose-700 font-bold">-{p.betCoinsLost ?? 0}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {p.tacticalUsedCount ?? 0} thẻ
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                      <div className="font-bold text-indigo-700">+{earnedRP.toLocaleString('vi-VN')} RP</div>
                      <div className="font-semibold text-emerald-700">+{earnedEXP.toLocaleString('vi-VN')} EXP</div>
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums font-extrabold text-amber-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <OlympiaCoinIcon className="w-4 h-4" /> {p.coins.toLocaleString('vi-VN')} xu
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dedicated Off-Flow Crisp Poster DOM for High-Res PNG Export (No Clipping, Fixed 880px Width) */}
      <div className="overflow-hidden h-0 w-0 pointer-events-none" aria-hidden="true">
        <div
          ref={posterRef}
          style={{
            width: '880px',
            padding: '44px',
            background: 'linear-gradient(150deg, #0f193b 0%, #1d295e 48%, #281e54 100%)',
            color: '#fdf9ef',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
          }}
        >
          <div
            style={{
              border: '2px solid rgba(234, 179, 8, 0.55)',
              borderRadius: '24px',
              padding: '36px',
              background: 'rgba(12, 18, 44, 0.72)',
            }}
          >
            {/* Poster Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
                <img
                  src={TOURNAMENT_EMBLEM_URL}
                  alt="Logo Olympia"
                  style={{
                    width: '84px',
                    height: '84px',
                    objectFit: 'contain',
                    filter: 'drop-shadow(0 4px 14px rgba(250, 204, 21, 0.45))',
                  }}
                />
                <div>
                  <div style={{ fontSize: '13px', color: '#fde68a', fontWeight: 600 }}>
                    BẢNG VINH DANH CHÍNH THỨC · PHÒNG #{match.roomCode}
                  </div>
                  <div
                    style={{
                      fontFamily: '"Playfair Display", Georgia, serif',
                      fontSize: '30px',
                      fontWeight: 800,
                      color: '#ffffff',
                      lineHeight: 1.2,
                      marginTop: '4px',
                    }}
                  >
                    {match.title}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '13px', color: '#cbd5e1' }}>
                <div>
                  Ngày {matchDate.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                </div>
                <div style={{ marginTop: '4px' }}>Quản trò: {match.hostName}</div>
                <div style={{ marginTop: '4px', color: '#fcd34d', fontWeight: 700 }}>
                  {match.questionCount} câu hỏi · {match.results.length} thí sinh
                </div>
              </div>
            </div>

            {/* Poster MVP Strip */}
            {mvpAwards.slice(0, 3).length > 0 && (
              <div
                style={{
                  display: 'flex',
                  gap: '10px',
                  marginBottom: '20px',
                }}
              >
                {mvpAwards.slice(0, 3).map((aw) => (
                  <div
                    key={aw.id}
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      borderRadius: '12px',
                      background: 'rgba(250, 204, 21, 0.1)',
                      border: '1px solid rgba(250, 204, 21, 0.35)',
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#fde68a' }}>
                      {aw.emoji} {aw.title}
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#ffffff', marginTop: '2px' }}>
                      {aw.player.displayName}
                    </div>
                    <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '2px' }}>{aw.stat}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Poster Standings List with Rank Emblems & Titles */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {match.results.map((p) => {
                const isTop = p.rank <= 3;
                const medalLabel = p.rank === 1 ? '🥇 TOP 1' : p.rank === 2 ? '🥈 TOP 2' : p.rank === 3 ? '🥉 TOP 3' : `#${p.rank}`;
                const tier = getRankTierById(p.rankTierId);
                const earnedRP = p.earnedRP ?? calculateMatchRP(p.coins, p.rank);
                const earnedEXP = p.earnedEXP ?? calculateMatchEXP(p.correctCount, p.rank);
                return (
                  <div
                    key={p.playerId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '14px 20px',
                      borderRadius: '14px',
                      background: isTop ? 'rgba(250, 204, 21, 0.14)' : 'rgba(255, 255, 255, 0.06)',
                      border: isTop ? '1px solid rgba(250, 204, 21, 0.5)' : '1px solid rgba(255, 255, 255, 0.1)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div
                        style={{
                          width: '82px',
                          fontFamily: '"JetBrains Mono", monospace',
                          fontWeight: 700,
                          fontSize: '15px',
                          color: p.rank === 1 ? '#fde047' : '#e2e8f0',
                        }}
                      >
                        {medalLabel}
                      </div>
                      <AvatarView
                        avatarId={p.avatarId}
                        frameId={p.frameId}
                        displayName={p.displayName}
                        shopItems={shopItems}
                        size="sm"
                      />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <img
                            src={tier.emblemUrl}
                            alt={tier.name}
                            style={{ width: '22px', height: '22px', objectFit: 'contain' }}
                          />
                          <span style={{ fontSize: '17px', fontWeight: 700, color: '#ffffff' }}>
                            {p.displayName}
                          </span>
                          {p.activeTitle && (
                            <span style={{ fontSize: '13px', fontWeight: 600, color: '#fde68a' }}>
                              — {p.activeTitle}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '2px' }}>
                          Đúng {p.correctCount} câu · +{earnedRP} RP · +{earnedEXP} EXP
                          {p.betTotal > 0 ? ` · Cược thắng ${p.betWins}/${p.betTotal}` : ''}
                        </div>
                      </div>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontFamily: '"JetBrains Mono", monospace',
                        fontSize: '20px',
                        fontWeight: 800,
                        color: '#fde047',
                      }}
                    >
                      <img
                        src={COIN_ICON_URL}
                        alt=""
                        style={{ width: '24px', height: '24px', objectFit: 'contain' }}
                      />
                      <span>{p.coins.toLocaleString('vi-VN')} xu</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: '24px',
                paddingTop: '16px',
                borderTop: '1px solid rgba(255,255,255,0.12)',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '12px',
                color: '#cbd5e1',
              }}
            >
              <span>Đường lên đỉnh Olympia Mở rộng</span>
              <span>Xu trận đấu tự động quy đổi sang Xu tích luỹ, điểm Rank &amp; EXP</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
