import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellOff,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Flag,
  Gavel,
  Lock,
  Minus,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Swords,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import { AVATAR_PRESETS } from '../data/catalog';
import {
  addManualPlayerSlot,
  awardCoinsToPlayer,
  broadcastQuestion,
  clearPlayerTactical,
  clearQuestionBuzzes,
  finishRoomMatch,
  launchQuickQuestion,
  lockBettingAuction,
  removeRoomPlayer,
  resetBuzzerRound,
  resolveBettingAuction,
  revealCurrentAnswer,
  toggleBuzzer,
  updateRoomTargetQuestions,
} from '../services/roomService';
import type { GameRoom, HostQuestion, RoomBet, RoomBuzz, RoomPlayer } from '../types/game';
import {
  isSoundMuted,
  playAuctionWinSfx,
  playBuzzerSfx,
  playCoinsSfx,
  playHopeStarSfx,
  playShieldSfx,
  playWrongSfx,
  setSoundMuted,
} from '../utils/sound';
import { formatPlayerIdentityText } from '../data/progression';
import { AvatarView } from './AvatarView';
import { HopeStarIcon, OlympiaCoinIcon, ShieldItemIcon } from './GameIcons';
import { PlayerIdentity } from './PlayerIdentity';
import { QuestionBankManager } from './QuestionBankManager';

interface HostDashboardProps {
  room: GameRoom;
  players: RoomPlayer[];
  playersLoaded?: boolean;
  buzzes: RoomBuzz[];
  bets: RoomBet[];
  questions: HostQuestion[];
  onLeaveRoom: () => void;
}

export const HostDashboard: React.FC<HostDashboardProps> = ({
  room,
  players,
  playersLoaded = true,
  buzzes,
  bets,
  questions,
  onLeaveRoom,
}) => {
  const { shopItems, appSettings } = useAuth();
  const [bankOpen, setBankOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [customDeltaByPlayer, setCustomDeltaByPlayer] = useState<Record<string, string>>({});
  const [betDurationSec, setBetDurationSec] = useState<number>(
    room.bettingDurationSec || appSettings.defaultBettingSec || 18,
  );
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [muted, setMuted] = useState(isSoundMuted());
  const [busyAction, setBusyAction] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [hostNotice, setHostNotice] = useState<{
    id: string;
    tone: 'tactical' | 'join' | 'buzz';
    text: string;
  } | null>(null);

  const prevBuzzCountRef = useRef<number>(0);
  const seenFirstBuzzIdRef = useRef<string>('');
  const seenPlayerIdsRef = useRef<Set<string> | null>(null);
  const seenTacticalMapRef = useRef<Record<string, number>>({});
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const pushHostNotice = (id: string, tone: 'tactical' | 'join' | 'buzz', text: string, durationMs = 6000) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setHostNotice({ id, tone, text });
    noticeTimerRef.current = window.setTimeout(() => {
      setHostNotice((cur) => (cur?.id === id ? null : cur));
      noticeTimerRef.current = null;
    }, durationMs);
  };

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}?room=${room.roomCode}`;
  }, [room.roomCode]);

  const currentQuestionFull = useMemo(
    () => questions.find((q) => q.id === room.currentQuestionId),
    [questions, room.currentQuestionId],
  );

  const sortedPlayers = useMemo(
    () =>
      [...players].sort((a, b) => {
        if (b.coins !== a.coins) return b.coins - a.coins;
        return b.correctCount - a.correctCount;
      }),
    [players],
  );

  const activeBuzzes = useMemo(
    () =>
      buzzes
        .filter((b) => b.questionId === room.currentQuestionId)
        .sort((a, b) => a.buzzedAtMs - b.buzzedAtMs),
    [buzzes, room.currentQuestionId],
  );

  const activeBets = useMemo(
    () =>
      bets
        .filter((b) => b.bettingRoundId === room.bettingRoundId)
        .sort((a, b) => {
          if (b.amount !== a.amount) return b.amount - a.amount;
          return a.placedAtMs - b.placedAtMs;
        }),
    [bets, room.bettingRoundId],
  );

  const auctionWinnerPlayer = useMemo(
    () => players.find((p) => p.id === room.auctionWinnerPlayerId) ?? null,
    [players, room.auctionWinnerPlayerId],
  );

  const nextUnusedRegular = useMemo(
    () => questions.find((q) => !q.used && q.type === 'regular'),
    [questions],
  );

  // Play buzzer chime & show floating alert on Host screen when a player buzzes in!
  useEffect(() => {
    if (activeBuzzes.length > prevBuzzCountRef.current) {
      playBuzzerSfx();
      const first = activeBuzzes[0];
      if (first && first.id !== seenFirstBuzzIdRef.current) {
        seenFirstBuzzIdRef.current = first.id;
        pushHostNotice(
          `buzz_${first.id}`,
          'buzz',
          `⚡ ${first.displayName} bấm chuông nhanh nhất (${(first.elapsedMs / 1000).toFixed(2)}s)!`,
          5000,
        );
      }
    }
    if (activeBuzzes.length === 0) {
      seenFirstBuzzIdRef.current = '';
    }
    prevBuzzCountRef.current = activeBuzzes.length;
  }, [activeBuzzes]);

  // Real-time Player Join & Tactical Activation Notifications to Host!
  useEffect(() => {
    if (!playersLoaded) return;
    if (seenPlayerIdsRef.current === null) {
      seenPlayerIdsRef.current = new Set(players.map((p) => p.id));
      for (const p of players) {
        seenTacticalMapRef.current[p.id] = p.lastTacticalAtMs ?? 0;
      }
      return;
    }

    let newestJoin: RoomPlayer | null = null;
    let latestTacticalMsg: string | null = null;
    let latestTacticalId = '';
    let latestType: 'shield' | 'hope_star' | null = null;

    for (const p of players) {
      if (!seenPlayerIdsRef.current.has(p.id)) {
        seenPlayerIdsRef.current.add(p.id);
        newestJoin = p;
      }

      const ts = p.lastTacticalAtMs ?? 0;
      if (ts > 0 && ts !== seenTacticalMapRef.current[p.id]) {
        const hadPrev = p.id in seenTacticalMapRef.current;
        seenTacticalMapRef.current[p.id] = ts;
        if (hadPrev) {
          const identity = formatPlayerIdentityText(p.displayName, p.rankTierId, p.activeTitle);
          latestTacticalId = `tactical_${p.id}_${ts}`;
          if (p.lastTacticalType === 'shield') {
            latestTacticalMsg = `🛡️ ${identity} vừa kích hoạt KHIÊN BẢO HỘ — giảm 50% xu mất nếu sai ở câu Cá cược!`;
            latestType = 'shield';
          } else if (p.lastTacticalType === 'hope_star') {
            latestTacticalMsg = `⭐ ${identity} vừa kích hoạt NGÔI SAO HY VỌNG — nhân đôi thưởng ở câu 20/30 xu!`;
            latestType = 'hope_star';
          }
        }
      } else if (!(p.id in seenTacticalMapRef.current)) {
        seenTacticalMapRef.current[p.id] = ts;
      }
    }

    if (latestTacticalMsg) {
      pushHostNotice(latestTacticalId, 'tactical', latestTacticalMsg, 7000);
      if (latestType === 'shield') playShieldSfx();
      if (latestType === 'hope_star') playHopeStarSfx();
    } else if (newestJoin) {
      pushHostNotice(
        `join_${newestJoin.id}`,
        'join',
        `🎉 ${newestJoin.displayName} vừa vào phòng! (Tổng: ${players.length} thí sinh)`,
        4500,
      );
    }
  }, [players, playersLoaded]);

  // Betting countdown timer
  useEffect(() => {
    if (room.phase !== 'betting' || !room.bettingEndsAtMs) {
      setRemainingSec(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((room.bettingEndsAtMs - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [room.phase, room.bettingEndsAtMs]);

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddManualPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    const randomAvatar = AVATAR_PRESETS[Math.floor(Math.random() * AVATAR_PRESETS.length)].id;
    await addManualPlayerSlot({
      roomCode: room.roomCode,
      displayName: manualName,
      avatarId: randomAvatar,
    });
    setManualName('');
  };

  const handleAward = async (
    player: RoomPlayer,
    delta: number,
    opts?: { wasFastestBuzz?: boolean; questionPoints?: number },
  ) => {
    if (delta === 0) return;
    if (delta > 0) playCoinsSfx();
    await awardCoinsToPlayer({
      roomCode: room.roomCode,
      player,
      delta,
      wasFastestBuzz: opts?.wasFastestBuzz,
      questionPoints: opts?.questionPoints,
    });
  };

  const handleQuickLaunch = async (points: 10 | 20 | 30, type: 'regular' | 'betting') => {
    setBusyAction(true);
    try {
      if (room.currentQuestionId) {
        await clearQuestionBuzzes(room.roomCode, room.currentQuestionId);
      }
      await launchQuickQuestion({
        room,
        points,
        type,
        bettingDurationSec: betDurationSec,
        openBuzzerImmediately: false,
        players,
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSelectQuestion = async (q: HostQuestion) => {
    setBusyAction(true);
    try {
      await clearQuestionBuzzes(room.roomCode, q.id);
      await broadcastQuestion({ room, question: q, bettingDurationSec: betDurationSec, players });
    } finally {
      setBusyAction(false);
    }
  };

  const handleLockAuction = async () => {
    setBusyAction(true);
    try {
      await lockBettingAuction(room, activeBets, players);
      playAuctionWinSfx();
    } finally {
      setBusyAction(false);
    }
  };

  const handleResolveAuction = async (isCorrect: boolean) => {
    if (!auctionWinnerPlayer) return;
    setBusyAction(true);
    try {
      await resolveBettingAuction({
        room,
        winnerPlayer: auctionWinnerPlayer,
        isCorrect,
        answerText: currentQuestionFull?.answer || (isCorrect ? 'Chính xác!' : 'Chưa chính xác'),
        explanationText: currentQuestionFull?.explanation,
      });
      if (isCorrect) playCoinsSfx();
      else playWrongSfx();
    } finally {
      setBusyAction(false);
    }
  };

  const handleFinishMatch = async () => {
    setBusyAction(true);
    try {
      await finishRoomMatch(room, players);
    } finally {
      setBusyAction(false);
      setConfirmFinish(false);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const winnerHasShield = Boolean(auctionWinnerPlayer?.shieldActive);
  const winnerWager = room.auctionWinnerBet ?? 0;
  const shieldedLoss = Math.ceil(winnerWager * 0.5);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Fixed Floating Real-time Notification Overlay to Host */}
      <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,42rem)] px-2 pointer-events-none">
        <AnimatePresence>
          {hostNotice && (
            <motion.div
              key={hostNotice.id}
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto rounded-2xl px-4 sm:px-5 py-3.5 text-sm font-bold shadow-2xl border-2 flex items-center justify-between gap-3 ${
                hostNotice.tone === 'tactical'
                  ? 'bg-gradient-to-r from-indigo-950 via-violet-900 to-indigo-950 border-amber-400 text-amber-100'
                  : hostNotice.tone === 'buzz'
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 border-amber-100 text-slate-950'
                    : 'bg-emerald-950/95 border-emerald-400/80 text-emerald-100'
              }`}
            >
              <span className="leading-snug">{hostNotice.text}</span>
              <button
                type="button"
                onClick={() => setHostNotice(null)}
                aria-label="Đóng thông báo"
                className="p-1 rounded-lg hover:bg-black/15 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Host Top Toolbar */}
      <div className="fantasy-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs text-slate-500">
            Bảng điều khiển Quản trò ·{' '}
            <span className="font-mono tabular-nums font-bold text-indigo-900">
              Câu {room.questionsAsked}/{room.targetQuestions}
            </span>{' '}
            · {players.length} thí sinh
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 truncate">{room.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Room Code & QR */}
          <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-950 text-amber-50">
            <span className="text-xs text-indigo-200">Mã phòng</span>
            <span className="font-mono text-base font-bold tracking-widest text-amber-300">
              {room.roomCode}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              title="Sao chép link mời"
              className="ml-1 p-1 rounded-md hover:bg-white/15 cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setQrOpen((v) => !v)}
              title="Hiện mã QR mời"
              className="p-1 rounded-md hover:bg-white/15 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBankOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white border border-amber-900/20 hover:border-amber-500 text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-amber-700" />
            Ngân hàng ({questions.length})
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label="Bật/tắt âm thanh"
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {!confirmFinish ? (
            <button
              type="button"
              onClick={() => setConfirmFinish(true)}
              className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-4 h-4" />
              Kết thúc vòng chơi
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-300 px-3 py-1.5 rounded-xl">
              <span className="text-xs font-semibold text-rose-900">Chốt vinh danh?</span>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleFinishMatch()}
                className="px-2.5 py-1 rounded-lg bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Xác nhận
              </button>
              <button
                type="button"
                onClick={() => setConfirmFinish(false)}
                className="px-2 py-1 rounded-lg text-xs text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                Huỷ
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onLeaveRoom}
            className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer whitespace-nowrap"
          >
            Rời phòng
          </button>
        </div>
      </div>

      {/* QR Code Invite Drawer */}
      {qrOpen && (
        <div className="fantasy-card rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-5">
            <div className="p-3 bg-white rounded-2xl border border-amber-300 shadow-sm">
              <QRCodeSVG value={inviteUrl} size={116} bgColor="#ffffff" fgColor="#131d3d" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Quét mã QR hoặc nhập mã phòng <span className="font-mono text-indigo-900">{room.roomCode}</span>
              </h3>
              <p className="text-xs text-slate-600 mt-1 break-all max-w-md">{inviteUrl}</p>
              <div className="mt-2.5 flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-700 inline-flex items-center gap-2">
                  Số câu mục tiêu (30–50):
                  <input
                    type="number"
                    min={1}
                    max={100}
                    defaultValue={room.targetQuestions}
                    onBlur={(e) => void updateRoomTargetQuestions(room.roomCode, Number(e.target.value))}
                    className="w-16 px-2 py-1 rounded-lg bg-white border border-slate-300 font-mono text-xs tabular-nums"
                  />
                </label>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQrOpen(false)}
            className="px-4 py-2 rounded-xl bg-slate-200/80 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Ẩn mã mời
          </button>
        </div>
      )}

      {/* Quick External-Reading Round Launcher (1-click Câu tiếp theo: +10 / +20 / +30 / Cá cược) */}
      <div className="fantasy-card rounded-2xl p-4 sm:p-5 space-y-3 border-amber-400/50">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-700" />
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Chọn nhanh Câu #{room.questionsAsked + 1} (Đọc câu hỏi trực tiếp)
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <label className="inline-flex items-center gap-1.5 font-semibold">
              Đếm ngược Cá cược:
              <input
                type="number"
                min={10}
                max={60}
                value={betDurationSec}
                onChange={(e) => setBetDurationSec(Number(e.target.value))}
                className="w-14 px-2 py-1 rounded-lg bg-white border border-slate-300 font-mono text-xs tabular-nums"
              />
              giây
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleQuickLaunch(10, 'regular')}
            className="px-3.5 py-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-950 text-xs font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
          >
            <span>Cấp độ 1</span>
            <span className="font-mono text-sm font-extrabold text-emerald-700">+10 Xu</span>
          </button>
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleQuickLaunch(20, 'regular')}
            className="px-3.5 py-3 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-950 text-xs font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
          >
            <span>Cấp độ 2</span>
            <span className="font-mono text-sm font-extrabold text-sky-700">+20 Xu</span>
          </button>
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleQuickLaunch(30, 'regular')}
            className="px-3.5 py-3 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-300 text-violet-950 text-xs font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
          >
            <span>Cấp độ 3</span>
            <span className="font-mono text-sm font-extrabold text-violet-700">+30 Xu</span>
          </button>
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleQuickLaunch(30, 'betting')}
            className="gold-action-btn px-3.5 py-3 rounded-xl text-xs font-extrabold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
          >
            <span className="inline-flex items-center gap-1">
              <Swords className="w-3.5 h-3.5" /> Câu Cá Cược
            </span>
            <span className="text-[11px] font-semibold opacity-90">Tricky Yes/No ({betDurationSec}s)</span>
          </button>
        </div>
      </div>

      {/* Main 12-col Split: Stage Controls (7 cols) + Player Cards & Quick Coins (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: Active Stage, Buzzer Queue & Betting Auction */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Question Stage */}
          <div className="royal-stage rounded-2xl p-6 text-amber-50 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-200/90">
                {room.currentQuestionText ? (
                  <>
                    Câu {room.questionsAsked}/{room.targetQuestions} · {room.currentQuestionCategory} ·{' '}
                    {room.currentQuestionType === 'betting'
                      ? '⚔️ Cá cược (Tricky Yes/No)'
                      : `Cấp độ ${room.currentQuestionDifficulty ?? 1} · +${room.currentQuestionPoints ?? 10} xu`}
                  </>
                ) : (
                  'Sân khấu sẵn sàng · Chọn Cấp độ ở trên hoặc mở Ngân hàng câu hỏi'
                )}
              </div>

              {nextUnusedRegular && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleSelectQuestion(nextUnusedRegular)}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-amber-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  Chiếu câu từ Ngân hàng (+{nextUnusedRegular.points} xu)
                </button>
              )}
            </div>

            {room.currentQuestionText ? (
              <div className="space-y-4">
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-snug text-white">
                  {room.currentQuestionText}
                </h2>

                {/* Private Host Answer Card (when question came from Bank) */}
                {currentQuestionFull && (
                  <div className="rounded-xl bg-white/10 border border-amber-300/30 p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-amber-300">
                        Đáp án riêng cho Quản trò {room.revealedAnswer ? '(Đã chiếu công khai)' : '(Đang ẩn với thí sinh)'}
                      </span>
                      {!room.revealedAnswer && (
                        <button
                          type="button"
                          onClick={() =>
                            void revealCurrentAnswer(
                              room.roomCode,
                              currentQuestionFull.answer,
                              currentQuestionFull.explanation,
                            )
                          }
                          className="px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Chiếu đáp án
                        </button>
                      )}
                    </div>
                    <p className="text-base font-bold text-emerald-300">{currentQuestionFull.answer}</p>
                    {currentQuestionFull.explanation && (
                      <p className="text-xs text-indigo-100/85">{currentQuestionFull.explanation}</p>
                    )}
                  </div>
                )}

                {/* Regular Question Controls: Mở chuông / Reset chuông / Khóa chuông */}
                {room.currentQuestionType === 'regular' && (
                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => void toggleBuzzer(room.roomCode, true)}
                      disabled={room.buzzerOpen}
                      className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap ${
                        room.buzzerOpen
                          ? 'bg-emerald-500 text-slate-950 cursor-default shadow-md'
                          : 'gold-action-btn cursor-pointer'
                      }`}
                    >
                      <Bell className="w-4 h-4" />
                      {room.buzzerOpen ? 'Chuông đang mở' : 'Mở chuông'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        room.currentQuestionId && void resetBuzzerRound(room.roomCode, room.currentQuestionId)
                      }
                      className="px-4 py-2.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/40 border border-sky-300/40 text-sky-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset chuông (Mở lại)
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleBuzzer(room.roomCode, false)}
                      disabled={!room.buzzerOpen}
                      className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                        room.buzzerOpen
                          ? 'bg-rose-500/85 hover:bg-rose-500 text-white cursor-pointer'
                          : 'bg-white/10 text-indigo-200/60 cursor-not-allowed'
                      }`}
                    >
                      <BellOff className="w-4 h-4" />
                      Khóa chuông
                    </button>
                  </div>
                )}

                {/* Betting / Auction Controls */}
                {room.currentQuestionType === 'betting' && (
                  <div className="rounded-xl bg-amber-500/15 border border-amber-300/45 p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Gavel className="w-5 h-5 text-amber-300" />
                        <div>
                          <div className="text-sm font-bold text-amber-200 flex items-center gap-1.5 flex-wrap">
                            {room.phase === 'betting' ? (
                              `Đang mở sàn cược · Còn ${remainingSec} giây`
                            ) : room.auctionWinnerName ? (
                              <>
                                <span>Thắng đấu giá:</span>
                                <PlayerIdentity
                                  displayName={room.auctionWinnerName}
                                  rankTierId={auctionWinnerPlayer?.rankTierId}
                                  activeTitle={auctionWinnerPlayer?.activeTitle}
                                  theme="dark"
                                  size="xs"
                                />
                                <span>({room.auctionWinnerBet} xu)</span>
                              </>
                            ) : (
                              'Đã chốt cược'
                            )}
                          </div>
                          <div className="text-xs text-indigo-100/80">
                            {activeBets.length} lượt cược hợp lệ · Bằng nhau ưu tiên người gửi sớm hơn
                          </div>
                        </div>
                      </div>

                      {room.phase === 'betting' && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleLockAuction()}
                          className="gold-action-btn px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Chốt cược &amp; Công bố
                        </button>
                      )}
                    </div>

                    {/* Auction Winner Resolution Buttons */}
                    {room.auctionStatus === 'pending' && room.auctionWinnerPlayerId && (
                      <div className="space-y-2.5 pt-2 border-t border-amber-300/25">
                        {winnerHasShield && (
                          <div className="px-3 py-2 rounded-lg bg-sky-500/25 border border-sky-300/50 text-sky-100 text-xs font-semibold flex items-center gap-2">
                            <ShieldItemIcon className="w-6 h-6" />
                            <span>
                              {room.auctionWinnerName} đang bật <strong>Khiên Bảo Hộ</strong>: Nếu trả lời SAI chỉ mất 50% (-{shieldedLoss} xu thay vì -{winnerWager} xu)!
                            </span>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleResolveAuction(true)}
                            className="flex-1 min-w-[180px] px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Trả lời ĐÚNG (+{winnerWager} xu lời · Nhận {winnerWager * 2} xu)
                          </button>
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleResolveAuction(false)}
                            className="flex-1 min-w-[180px] px-4 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            Trả lời SAI (Mất -{winnerHasShield ? shieldedLoss : winnerWager} xu{winnerHasShield ? ' 🛡️' : ''})
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-indigo-100/85">
                  Bấm chọn <strong>Cấp độ 1 / 2 / 3</strong> hoặc <strong>Câu Cá Cược</strong> ở thanh phía trên để bắt đầu ngay!
                </p>
              </div>
            )}
          </div>

          {/* Live Buzzer Queue OR Live Auction Bids */}
          {room.currentQuestionType === 'betting' ? (
            <div className="fantasy-card rounded-2xl p-5">
              <h3 className="font-display text-lg font-bold text-slate-900 mb-3">
                Bảng đấu giá thời gian thực ({activeBets.length})
              </h3>
              {activeBets.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Chưa có thí sinh nào đặt cược cho câu Tricky Yes/No này.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeBets.map((b, idx) => {
                    const bp = players.find((pl) => pl.id === b.playerId);
                    return (
                      <div
                        key={b.id}
                        className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
                          idx === 0
                            ? 'bg-amber-50 border-amber-400 text-slate-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-xs font-bold w-6 text-amber-800">#{idx + 1}</span>
                          <AvatarView
                            avatarId={bp?.avatarId ?? b.avatarId}
                            avatarDataUrl={bp?.avatarDataUrl}
                            frameId={bp?.frameId}
                            size="xs"
                            shopItems={shopItems}
                          />
                          <PlayerIdentity
                            displayName={b.displayName}
                            rankTierId={bp?.rankTierId}
                            activeTitle={bp?.activeTitle}
                            size="sm"
                          />
                          {bp?.shieldActive && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold shrink-0">
                              <ShieldItemIcon className="w-3.5 h-3.5" /> Khiên
                            </span>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono tabular-nums text-sm font-bold text-amber-800 inline-flex items-center gap-1">
                            <OlympiaCoinIcon className="w-4 h-4" />
                            {b.amount}
                          </span>
                          <span className="text-[11px] text-slate-500 ml-2 font-mono">
                            {new Date(b.placedAtMs).toLocaleTimeString('vi-VN', {
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="fantasy-card rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Thứ tự bấm chuông (mili-giây)
                </h3>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {activeBuzzes.length} lượt bấm
                </span>
              </div>
              {activeBuzzes.length === 0 ? (
                <p className="text-xs text-slate-500 py-5 text-center">
                  Chưa có thí sinh nào bấm chuông cho câu hỏi hiện tại.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeBuzzes.map((buzz, idx) => {
                    const p = players.find((pl) => pl.id === buzz.playerId);
                    const pts = room.currentQuestionPoints ?? 10;
                    const doubled = Boolean(p?.hopeStarActive) && (pts === 20 || pts === 30);
                    return (
                      <div
                        key={buzz.id}
                        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
                          idx === 0 ? 'bg-amber-50 border-amber-400' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-xs font-bold text-amber-800 w-5">{idx + 1}.</span>
                          <AvatarView
                            avatarId={p?.avatarId ?? buzz.avatarId}
                            avatarDataUrl={p?.avatarDataUrl}
                            frameId={p?.frameId}
                            size="xs"
                            shopItems={shopItems}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <PlayerIdentity
                                displayName={buzz.displayName}
                                rankTierId={buzz.rankTierId ?? p?.rankTierId}
                                activeTitle={buzz.activeTitle ?? p?.activeTitle}
                                size="sm"
                              />
                              <span className="font-mono tabular-nums text-xs font-bold text-indigo-800">
                                · {(buzz.elapsedMs / 1000).toFixed(2)}s
                              </span>
                              {p?.hopeStarActive && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold">
                                  <HopeStarIcon className="w-3.5 h-3.5" /> x2
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {p && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void handleAward(p, pts, {
                                  wasFastestBuzz: idx === 0,
                                  questionPoints: pts,
                                })
                              }
                              className="gold-action-btn px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              Đúng (+{doubled ? `${pts * 2} ⭐` : pts} xu)
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleAward(p, -10)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                            >
                              -10
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT: Live Player Roster + Tactical Badges + Manual Add + Instant Coin Awards */}
        <div className="lg:col-span-5 space-y-4">
          {/* Manual Add Slot Form */}
          <div className="fantasy-card rounded-2xl p-5">
            <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
              Danh sách Thí sinh ({players.length})
            </h3>
            <p className="text-xs text-slate-600 mb-3">
              Thêm thủ công cho bạn chơi offline chung máy, hoặc đợi thí sinh tự nhập mã phòng{' '}
              <strong className="font-mono text-indigo-900">{room.roomCode}</strong>.
            </p>
            <form onSubmit={handleAddManualPlayer} className="flex items-center gap-2">
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                maxLength={50}
                placeholder="Gõ tên thêm slot thủ công..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-indigo-950 hover:bg-indigo-900 text-amber-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                Thêm slot
              </button>
            </form>
          </div>

          {/* Player Cards */}
          <div className="space-y-3 max-h-[68vh] overflow-y-auto pr-1">
            {sortedPlayers.length === 0 ? (
              <div className="fantasy-card rounded-2xl p-8 text-center text-sm text-slate-500">
                Chưa có thí sinh nào trong phòng. Hãy chia sẻ mã <strong>{room.roomCode}</strong> hoặc thêm thủ công ở trên.
              </div>
            ) : (
              sortedPlayers.map((p, idx) => {
                const customVal = customDeltaByPlayer[p.id] ?? '';
                return (
                  <div key={p.id} className="fantasy-card rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-xs font-bold text-slate-500 w-5">#{idx + 1}</span>
                        <AvatarView
                          avatarId={p.avatarId}
                          avatarDataUrl={p.avatarDataUrl}
                          frameId={p.frameId}
                          displayName={p.displayName}
                          size="sm"
                          shopItems={shopItems}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <PlayerIdentity
                              displayName={p.displayName}
                              rankTierId={p.rankTierId}
                              activeTitle={p.activeTitle}
                              size="sm"
                            />
                            {p.shieldActive && (
                              <button
                                type="button"
                                onClick={() => void clearPlayerTactical(room.roomCode, p, 'shield')}
                                title="Khiên Bảo Hộ đang bật (bấm để tắt thủ công nếu cần)"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-sky-100 border border-sky-300 text-sky-800 text-[10px] font-bold cursor-pointer"
                              >
                                <ShieldItemIcon className="w-3.5 h-3.5" /> Khiên
                              </button>
                            )}
                            {p.hopeStarActive && (
                              <button
                                type="button"
                                onClick={() => void clearPlayerTactical(room.roomCode, p, 'hope_star')}
                                title="Ngôi Sao Hy Vọng đang bật (bấm để tắt nếu trả lời sai)"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-100 border border-amber-400 text-amber-900 text-[10px] font-bold cursor-pointer"
                              >
                                <HopeStarIcon className="w-3.5 h-3.5" /> Sao x2
                              </button>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.isManual
                              ? p.linked
                                ? 'Slot thủ công · Đã liên kết'
                                : 'Slot thủ công · Chờ liên kết'
                              : p.isGuest
                                ? 'Chơi nhanh (Guest)'
                                : 'Tài khoản Google'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="font-mono tabular-nums text-lg font-extrabold text-amber-700 flex items-center gap-1.5">
                          <OlympiaCoinIcon className="w-5 h-5" /> {p.coins}
                        </div>
                        <button
                          type="button"
                          onClick={() => void removeRoomPlayer(room.roomCode, p.id)}
                          title="Xoá khỏi phòng"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Quick +10 / +20 / +30 and Custom +/- Controls */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-amber-900/10">
                      <button
                        type="button"
                        onClick={() =>
                          void handleAward(p, 10, {
                            wasFastestBuzz: activeBuzzes[0]?.playerId === p.id,
                            questionPoints: 10,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-mono text-xs font-bold cursor-pointer"
                      >
                        +10
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleAward(p, 20, {
                            wasFastestBuzz: activeBuzzes[0]?.playerId === p.id,
                            questionPoints: 20,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 font-mono text-xs font-bold cursor-pointer"
                      >
                        +20{p.hopeStarActive ? '★' : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleAward(p, 30, {
                            wasFastestBuzz: activeBuzzes[0]?.playerId === p.id,
                            questionPoints: 30,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-mono text-xs font-bold cursor-pointer"
                      >
                        +30{p.hopeStarActive ? '★' : ''}
                      </button>
                      <div className="flex items-center gap-1 ml-auto">
                        <input
                          type="number"
                          value={customVal}
                          onChange={(e) =>
                            setCustomDeltaByPlayer((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder="Tuỳ chỉnh"
                          className="w-20 px-2 py-1 rounded-lg bg-white border border-slate-300 font-mono text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const v = Math.abs(Number(customVal || 0));
                            if (v > 0) {
                              void handleAward(p, v);
                              setCustomDeltaByPlayer((prev) => ({ ...prev, [p.id]: '' }));
                            }
                          }}
                          title="Cộng tuỳ chỉnh"
                          className="p-1.5 rounded-lg bg-indigo-950 text-amber-100 hover:bg-indigo-900 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const v = Math.abs(Number(customVal || 10));
                            if (v > 0) {
                              void handleAward(p, -v);
                              setCustomDeltaByPlayer((prev) => ({ ...prev, [p.id]: '' }));
                            }
                          }}
                          title="Trừ xu"
                          className="p-1.5 rounded-lg bg-rose-100 text-rose-800 hover:bg-rose-200 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Question Bank Modal */}
      <QuestionBankManager
        open={bankOpen}
        onClose={() => setBankOpen(false)}
        roomCode={room.roomCode}
        hostUid={room.hostUid}
        questions={questions}
        currentQuestionId={room.currentQuestionId}
        onSelectQuestion={(q) => void handleSelectQuestion(q)}
      />
    </div>
  );
};
