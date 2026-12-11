import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  Bell,
  Gavel,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatPlayerIdentityText } from '../data/progression';
import {
  activateTacticalItem,
  joinRoomAsPlayer,
  linkManualPlayerSlot,
  placeAuctionBet,
  pressBuzzer,
  syncRoomPlayerProfile,
} from '../services/roomService';
import { LIMITS, type GameRoom, type RoomBet, type RoomBuzz, type RoomPlayer } from '../types/game';
import {
  isSoundMuted,
  playAuctionWinSfx,
  playBuzzerSfx,
  playCoinsSfx,
  playHopeStarSfx,
  playShieldSfx,
  playTickSfx,
  playWrongSfx,
  setSoundMuted,
} from '../utils/sound';
import { AvatarView } from './AvatarView';
import { HopeStarIcon, OlympiaCoinIcon, ShieldItemIcon } from './GameIcons';
import { PlayerIdentity } from './PlayerIdentity';

interface PlayerScreenProps {
  room: GameRoom;
  players: RoomPlayer[];
  playersLoaded?: boolean;
  buzzes: RoomBuzz[];
  bets: RoomBet[];
  onLeaveRoom: () => void;
}

export const PlayerScreen: React.FC<PlayerScreenProps> = ({
  room,
  players,
  playersLoaded = true,
  buzzes,
  bets,
  onLeaveRoom,
}) => {
  const {
    firebaseUser,
    profile,
    guest,
    shopItems,
    currentDisplayName,
    currentAvatarId,
    currentAvatarDataUrl,
    currentFrameId,
    currentCoverId,
    currentTitle,
    currentRankTier,
    freeShieldCards,
    consumeFreeShieldCard,
  } = useAuth();

  const myIdentityId = firebaseUser?.uid ?? guest.guestId;
  const [linkedSlotId, setLinkedSlotId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`olympia_slot_${room.roomCode}`);
    } catch {
      return null;
    }
  });
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [betAmount, setBetAmount] = useState<number>(10);
  const [betError, setBetError] = useState('');
  const [betSaved, setBetSaved] = useState(false);
  const [tacticalMsg, setTacticalMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyTactical, setBusyTactical] = useState<'shield' | 'hope_star' | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);
  const [muted, setMuted] = useState(isSoundMuted());
  const [toastBanner, setToastBanner] = useState<{ id: string; type: string; text: string } | null>(null);
  const mountedRef = useRef<boolean>(true);
  const lastSeenEventIdRef = useRef<string>('');
  const lastTickRef = useRef<number>(-1);
  const joinAttemptKeyRef = useRef<string>('');
  const toastTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const syncedProfileKeyRef = useRef<string>('');
  const seenPlayerIdsRef = useRef<Set<string> | null>(null);
  const seenTacticalMapRef = useRef<Record<string, number>>({});

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current);
    };
  }, []);

  const pushToast = (id: string, type: string, text: string, durationMs = 5500) => {
    if (!mountedRef.current) return;
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastBanner({ id, type, text });
    toastTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setToastBanner((cur) => (cur?.id === id ? null : cur));
      toastTimerRef.current = null;
    }, durationMs);
  };

  // Determine current player's record in room (either self-joined or linked manual slot)
  const myPlayer = useMemo(() => {
    if (linkedSlotId) {
      const bySlot = players.find((p) => p.id === linkedSlotId);
      if (bySlot) return bySlot;
    }
    return players.find((p) => p.id === myIdentityId || (firebaseUser?.uid && p.uid === firebaseUser.uid)) ?? null;
  }, [players, linkedSlotId, myIdentityId, firebaseUser?.uid]);

  const unlinkedManualSlots = useMemo(
    () => players.filter((p) => p.isManual && !p.linked),
    [players],
  );

  const sortedStandings = useMemo(
    () =>
      [...players].sort((a, b) => {
        if (b.coins !== a.coins) return b.coins - a.coins;
        return b.correctCount - a.correctCount;
      }),
    [players],
  );

  const myRank = myPlayer ? sortedStandings.findIndex((p) => p.id === myPlayer.id) + 1 : 0;

  const activeBuzzes = useMemo(
    () =>
      buzzes
        .filter((b) => b.questionId === room.currentQuestionId)
        .sort((a, b) => a.buzzedAtMs - b.buzzedAtMs),
    [buzzes, room.currentQuestionId],
  );

  const myBuzz = myPlayer ? activeBuzzes.find((b) => b.playerId === myPlayer.id) : null;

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

  const myBet = myPlayer ? activeBets.find((b) => b.playerId === myPlayer.id) : null;

  // Always keep latest identity snapshot in a ref so auto-join doesn't cancel mid-flight when profile resolves
  const joinPayloadRef = useRef({
    uid: firebaseUser?.uid ?? '',
    displayName:
      profile?.displayName ||
      firebaseUser?.displayName ||
      currentDisplayName ||
      'Nhà leo núi',
    avatarId: currentAvatarId,
    avatarDataUrl: currentAvatarDataUrl,
    frameId: currentFrameId,
    activeCoverId: currentCoverId,
    activeTitle: currentTitle,
    rankTierId: currentRankTier.id,
    isGuest: !firebaseUser,
  });
  joinPayloadRef.current = {
    uid: firebaseUser?.uid ?? '',
    displayName:
      profile?.displayName ||
      firebaseUser?.displayName ||
      currentDisplayName ||
      'Nhà leo núi',
    avatarId: currentAvatarId,
    avatarDataUrl: currentAvatarDataUrl,
    frameId: currentFrameId,
    activeCoverId: currentCoverId,
    activeTitle: currentTitle,
    rankTierId: currentRankTier.id,
    isGuest: !firebaseUser,
  };

  const parseJoinError = (err: unknown): string => {
    if (err instanceof Error) {
      try {
        const parsed = JSON.parse(err.message) as { error?: string };
        if (parsed.error) return `Lỗi kết nối phòng: ${parsed.error}`;
      } catch {
        // plain error message
      }
      return err.message;
    }
    return 'Không thể ghi danh vào phòng. Vui lòng kiểm tra kết nối mạng và thử lại.';
  };

  const hasMyPlayer = Boolean(myPlayer);

  // Auto-join ONCE after initial players snapshot loads (with 1 automatic retry on transient error)
  useEffect(() => {
    if (!playersLoaded || hasMyPlayer || unlinkedManualSlots.length > 0) return;
    const attemptKey = `${room.roomCode}_${myIdentityId}`;
    if (joinAttemptKeyRef.current === attemptKey) return;
    joinAttemptKeyRef.current = attemptKey;

    const executeJoin = (attemptNumber: number) => {
      if (!mountedRef.current) return;
      const snap = joinPayloadRef.current;
      setJoining(true);
      setJoinError(null);

      void joinRoomAsPlayer({
        roomCode: room.roomCode,
        playerId: myIdentityId,
        uid: snap.uid,
        displayName: snap.displayName,
        avatarId: snap.avatarId,
        avatarDataUrl: snap.avatarDataUrl,
        frameId: snap.frameId,
        activeCoverId: snap.activeCoverId,
        activeTitle: snap.activeTitle,
        rankTierId: snap.rankTierId,
        isGuest: snap.isGuest,
      })
        .then(() => {
          if (!mountedRef.current) return;
          setJoining(false);
        })
        .catch((err) => {
          if (!mountedRef.current) return;
          if (attemptNumber === 1) {
            retryTimerRef.current = window.setTimeout(() => {
              retryTimerRef.current = null;
              executeJoin(2);
            }, 1200);
            return;
          }
          joinAttemptKeyRef.current = '';
          setJoinError(parseJoinError(err));
          setJoining(false);
        });
    };

    executeJoin(1);
  }, [playersLoaded, hasMyPlayer, unlinkedManualSlots.length, room.roomCode, myIdentityId]);

  // Best-effort cosmetic/profile sync if Google profile finished loading right after joining
  useEffect(() => {
    if (!firebaseUser || !profile || !myPlayer || myPlayer.isGuest) return;
    if (myPlayer.uid !== firebaseUser.uid) return;

    const desiredName = (profile.displayName || firebaseUser.displayName || currentDisplayName || 'Nhà leo núi').trim();
    const desiredAvatarId = currentAvatarId || 'av_laurel';
    const desiredAvatarUrl = currentAvatarDataUrl || '';
    const desiredFrameId = currentFrameId || 'frame_pearl';
    const desiredCoverId = currentCoverId || 'cover_olympia_sunset';
    const desiredTitle = currentTitle || '';
    const desiredRankTier = currentRankTier.id;

    const differs =
      myPlayer.displayName !== desiredName ||
      myPlayer.avatarId !== desiredAvatarId ||
      (myPlayer.avatarDataUrl || '') !== desiredAvatarUrl ||
      myPlayer.frameId !== desiredFrameId ||
      (myPlayer.activeCoverId || '') !== desiredCoverId ||
      (myPlayer.activeTitle || '') !== desiredTitle ||
      myPlayer.rankTierId !== desiredRankTier;

    if (!differs) return;

    const fingerprint = `${myPlayer.id}|${desiredName}|${desiredAvatarId}|${desiredAvatarUrl.length}|${desiredFrameId}|${desiredCoverId}|${desiredTitle}|${desiredRankTier}`;
    if (syncedProfileKeyRef.current === fingerprint) return;
    syncedProfileKeyRef.current = fingerprint;

    void syncRoomPlayerProfile({
      roomCode: room.roomCode,
      playerId: myPlayer.id,
      displayName: desiredName,
      avatarId: desiredAvatarId,
      avatarDataUrl: desiredAvatarUrl,
      frameId: desiredFrameId,
      activeCoverId: desiredCoverId,
      activeTitle: desiredTitle,
      rankTierId: desiredRankTier,
    });
  }, [
    firebaseUser,
    profile,
    myPlayer,
    room.roomCode,
    currentDisplayName,
    currentAvatarId,
    currentAvatarDataUrl,
    currentFrameId,
    currentCoverId,
    currentTitle,
    currentRankTier.id,
  ]);

  // Reset bet slider when a new betting round starts
  useEffect(() => {
    if (room.phase === 'betting' && myPlayer) {
      setBetAmount(Math.min(Math.max(LIMITS.MIN_BET, 10), Math.max(LIMITS.MIN_BET, myPlayer.coins)));
      setBetSaved(false);
      setBetError('');
    }
  }, [room.bettingRoundId, room.phase, myPlayer?.coins]);

  // Betting countdown ticker
  useEffect(() => {
    if (room.phase !== 'betting' || !room.bettingEndsAtMs) {
      setRemainingSec(0);
      lastTickRef.current = -1;
      return;
    }
    const tick = () => {
      const sec = Math.max(0, Math.ceil((room.bettingEndsAtMs - Date.now()) / 1000));
      setRemainingSec(sec);
      if (sec > 0 && sec <= 5 && sec !== lastTickRef.current) {
        lastTickRef.current = sec;
        playTickSfx();
      }
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [room.phase, room.bettingEndsAtMs]);

  // Real-time event toast & celebration FX
  useEffect(() => {
    if (!room.lastEventId || room.lastEventId === lastSeenEventIdRef.current) return;
    lastSeenEventIdRef.current = room.lastEventId;
    if (!room.lastEventMessage) return;

    pushToast(room.lastEventId, room.lastEventType, room.lastEventMessage, 5500);

    if ((room.lastEventType === 'coins' || room.lastEventType === 'tactical') && (room.lastEventDelta ?? 0) > 0) {
      playCoinsSfx();
      void confetti({ particleCount: 48, spread: 68, origin: { y: 0.7 }, colors: ['#facc15', '#38bdf8', '#ffffff'] });
    } else if (room.lastEventType === 'auction_win') {
      playAuctionWinSfx();
    } else if (room.lastEventType === 'bet_won') {
      playAuctionWinSfx();
      void confetti({ particleCount: 75, spread: 85, origin: { y: 0.6 }, colors: ['#fbbf24', '#f59e0b', '#34d399'] });
    } else if (room.lastEventType === 'bet_lost') {
      playWrongSfx();
    }
  }, [room.lastEventId, room.lastEventType, room.lastEventMessage, room.lastEventDelta]);

  // Real-time player join & tactical item activation toasts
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
    let tacticalNotice: { id: string; text: string; type: 'shield' | 'hope_star'; isSelf: boolean } | null = null;

    for (const p of players) {
      const isSelf = p.id === myIdentityId || p.id === myPlayer?.id;
      if (!seenPlayerIdsRef.current.has(p.id)) {
        seenPlayerIdsRef.current.add(p.id);
        if (!isSelf) {
          newestJoin = p;
        }
      }

      const ts = p.lastTacticalAtMs ?? 0;
      const prevTs = seenTacticalMapRef.current[p.id];
      if (ts > 0 && prevTs !== undefined && ts !== prevTs) {
        seenTacticalMapRef.current[p.id] = ts;
        const identity = formatPlayerIdentityText(p.displayName, p.rankTierId, p.activeTitle);
        if (p.lastTacticalType === 'shield') {
          tacticalNotice = {
            id: `tactical_${p.id}_${ts}`,
            type: 'shield',
            text: `🛡️ ${identity} vừa kích hoạt Khiên Bảo Hộ!`,
            isSelf,
          };
        } else if (p.lastTacticalType === 'hope_star') {
          tacticalNotice = {
            id: `tactical_${p.id}_${ts}`,
            type: 'hope_star',
            text: `⭐ ${identity} vừa kích hoạt Ngôi Sao Hy Vọng!`,
            isSelf,
          };
        }
      } else if (prevTs === undefined) {
        seenTacticalMapRef.current[p.id] = ts;
      }
    }

    if (tacticalNotice) {
      pushToast(tacticalNotice.id, 'tactical', tacticalNotice.text, 5500);
      if (!tacticalNotice.isSelf) {
        if (tacticalNotice.type === 'shield') playShieldSfx();
        if (tacticalNotice.type === 'hope_star') playHopeStarSfx();
      }
    } else if (newestJoin) {
      pushToast(`join_${newestJoin.id}`, 'info', `🎉 ${newestJoin.displayName} vừa vào phòng đấu!`, 4200);
    }
  }, [players, playersLoaded, myIdentityId, myPlayer?.id]);

  const handleJoinFresh = async () => {
    setJoining(true);
    setJoinError(null);
    const resolvedName =
      profile?.displayName ||
      firebaseUser?.displayName ||
      currentDisplayName ||
      'Nhà leo núi';
    try {
      await joinRoomAsPlayer({
        roomCode: room.roomCode,
        playerId: myIdentityId,
        uid: firebaseUser?.uid ?? '',
        displayName: resolvedName,
        avatarId: currentAvatarId,
        avatarDataUrl: currentAvatarDataUrl,
        frameId: currentFrameId,
        activeCoverId: currentCoverId,
        activeTitle: currentTitle,
        rankTierId: currentRankTier.id,
        isGuest: !firebaseUser,
      });
    } catch (err) {
      let readable = 'Không thể vào phòng. Vui lòng kiểm tra kết nối mạng và thử lại.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          readable = parsed.error ? `Lỗi vào phòng: ${parsed.error}` : err.message;
        } catch {
          readable = err.message;
        }
      }
      setJoinError(readable);
    } finally {
      setJoining(false);
    }
  };

  const handleClaimSlot = async (slotId: string) => {
    setJoining(true);
    setJoinError(null);
    try {
      await linkManualPlayerSlot({
        roomCode: room.roomCode,
        slotId,
        uid: firebaseUser?.uid ?? '',
        avatarId: currentAvatarId,
        avatarDataUrl: currentAvatarDataUrl,
        frameId: currentFrameId,
        activeCoverId: currentCoverId,
        activeTitle: currentTitle,
        rankTierId: currentRankTier.id,
        isGuest: !firebaseUser,
      });
      setLinkedSlotId(slotId);
      try {
        localStorage.setItem(`olympia_slot_${room.roomCode}`, slotId);
      } catch {
        // ignore
      }
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Không thể liên kết vị trí.');
    } finally {
      setJoining(false);
    }
  };

  const handlePressBuzzer = async () => {
    if (!myPlayer || !room.buzzerOpen || myBuzz) return;
    playBuzzerSfx();
    await pressBuzzer({ room, player: myPlayer });
  };

  const handleSubmitBet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myPlayer) return;
    setBetError('');
    try {
      await placeAuctionBet({ room, player: myPlayer, amount: betAmount });
      setBetSaved(true);
      playCoinsSfx();
    } catch (err) {
      setBetError(err instanceof Error ? err.message : 'Đặt cược không thành công.');
    }
  };

  const handleActivateTactical = async (item: 'shield' | 'hope_star') => {
    if (!myPlayer) return;
    setTacticalMsg(null);
    setBusyTactical(item);
    try {
      const useFreeCard = item === 'shield' && freeShieldCards > 0;
      await activateTacticalItem({
        room,
        player: myPlayer,
        item,
        useFreeShieldCard: useFreeCard,
      });
      if (useFreeCard) {
        await consumeFreeShieldCard();
      }
      if (item === 'shield') {
        playShieldSfx();
        setTacticalMsg({
          ok: true,
          text: useFreeCard
            ? '🛡️ Đã dùng Thẻ Khiên Bảo Hộ miễn phí (quà Rank)! Giảm 50% xu mất nếu sai ở câu Cá cược.'
            : '🛡️ Đã kích hoạt Khiên Bảo Hộ! Giảm 50% xu mất nếu sai ở câu Cá cược.',
        });
      } else {
        playHopeStarSfx();
        setTacticalMsg({ ok: true, text: '⭐ Đã kích hoạt Ngôi Sao Hy Vọng! Nhân đôi xu nếu trả lời đúng câu 20 hoặc 30 xu.' });
      }
    } catch (err) {
      setTacticalMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Không thể kích hoạt thẻ chiến thuật.',
      });
    } finally {
      setBusyTactical(null);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  // Wait for initial players list before deciding manual slot gate vs auto-join
  if (!playersLoaded) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-amber-100 gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-amber-300" />
        <p className="text-sm font-medium">Đang đồng bộ danh sách thí sinh phòng #{room.roomCode}...</p>
      </div>
    );
  }

  // Manual slot choice gate when unlinked manual slots exist
  if (!myPlayer && unlinkedManualSlots.length > 0) {
    return (
      <div className="max-w-lg mx-auto fantasy-card rounded-2xl p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Chọn vị trí tham gia phòng #{room.roomCode}</h2>
          <p className="text-xs text-slate-600 mt-1">
            Quản trò đã tạo sẵn các vị trí thủ công bên dưới. Nếu có tên bạn, hãy bấm để liên kết thiết bị này, hoặc vào phòng với tư cách thí sinh mới.
          </p>
        </div>

        <div className="space-y-2.5">
          {unlinkedManualSlots.map((slot) => (
            <button
              key={slot.id}
              type="button"
              disabled={joining}
              onClick={() => void handleClaimSlot(slot.id)}
              className="w-full p-3.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 flex items-center justify-between gap-3 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3">
                <AvatarView avatarId={slot.avatarId} size="sm" shopItems={shopItems} />
                <div className="text-left">
                  <div className="text-sm font-bold text-slate-900">{slot.displayName}</div>
                  <div className="text-xs text-slate-500 font-mono">{slot.coins} xu hiện có</div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-900">
                <Link2 className="w-3.5 h-3.5" /> Nhận slot này
              </span>
            </button>
          ))}
        </div>

        {joinError && (
          <div className="rounded-xl bg-rose-50 border border-rose-300 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            {joinError}
          </div>
        )}

        <button
          type="button"
          disabled={joining}
          onClick={() => void handleJoinFresh()}
          className="gold-action-btn w-full py-3 rounded-xl text-sm font-bold cursor-pointer"
        >
          Tham gia với tên &ldquo;{currentDisplayName}&rdquo; (Tạo mới)
        </button>
      </div>
    );
  }

  // Dedicated Registration Gate whenever player is not yet registered in room (never pretend joined!)
  if (!myPlayer) {
    return (
      <div className="max-w-lg mx-auto fantasy-card rounded-2xl p-6 sm:p-8 space-y-5 text-center">
        {joining ? (
          <div className="py-6 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
            <h2 className="font-display text-xl font-bold text-slate-900">
              Đang ghi danh vào phòng #{room.roomCode}...
            </h2>
            <p className="text-xs text-slate-600">
              Hệ thống đang đồng bộ tên &ldquo;{joinPayloadRef.current.displayName}&rdquo; lên sân khấu Quản trò.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Xác nhận vào phòng #{room.roomCode}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {joinError
                  ? 'Thiết bị chưa thể tự động ghi danh lên danh sách phòng đấu. Hãy bấm nút bên dưới để vào lại ngay.'
                  : `Bấm xác nhận để ghi danh với tên "${joinPayloadRef.current.displayName}" vào phòng "${room.title}".`}
              </p>
            </div>

            {joinError && (
              <div className="rounded-xl bg-rose-50 border border-rose-300 px-3.5 py-2.5 text-xs font-semibold text-rose-800 text-left break-words">
                {joinError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={joining}
                onClick={() => void handleJoinFresh()}
                className="gold-action-btn flex-1 py-3 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${joining ? 'animate-spin' : ''}`} />
                {joinError ? 'Thử vào phòng lại' : 'Vào phòng ngay'}
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                className="px-4 py-3 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm font-bold cursor-pointer"
              >
                Rời phòng
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-8">
      {/* Real-time Fixed Floating Celebration / Auction / Event Notification */}
      <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,42rem)] px-2 pointer-events-none">
        <AnimatePresence>
          {toastBanner && (
            <motion.div
              key={toastBanner.id}
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto rounded-2xl px-4 sm:px-5 py-3.5 text-sm font-bold shadow-2xl border-2 flex items-center justify-between gap-3 ${
                toastBanner.type === 'auction_win' || toastBanner.type === 'bet_won' || toastBanner.type === 'tactical'
                  ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 border-amber-100'
                  : toastBanner.type === 'bet_lost'
                    ? 'bg-rose-950/95 text-rose-100 border-rose-400/70'
                    : 'bg-indigo-950/95 text-amber-100 border-amber-400/70'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-5 h-5 shrink-0" />
                <span className="leading-snug">{toastBanner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setToastBanner(null)}
                aria-label="Đóng thông báo"
                className="p-1 rounded-lg hover:bg-black/15 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Personal HUD Strip — Mobile-Safe Wrapping */}
      <div className="fantasy-card rounded-2xl p-3.5 sm:p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0 flex-1 pl-1">
          <AvatarView
            avatarId={myPlayer?.avatarId ?? currentAvatarId}
            avatarDataUrl={myPlayer?.avatarDataUrl ?? currentAvatarDataUrl}
            frameId={myPlayer?.frameId ?? currentFrameId}
            displayName={myPlayer?.displayName ?? currentDisplayName}
            size="md"
            shopItems={shopItems}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <PlayerIdentity
                displayName={myPlayer?.displayName ?? currentDisplayName}
                rankTierId={myPlayer?.rankTierId ?? currentRankTier.id}
                activeTitle={myPlayer?.activeTitle || currentTitle}
                size="sm"
              />
              {myPlayer?.shieldActive && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-sky-100 border border-sky-300 text-sky-800 text-[10px] font-bold">
                  <ShieldItemIcon className="w-3.5 h-3.5" /> Khiên
                </span>
              )}
              {myPlayer?.hopeStarActive && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-100 border border-amber-400 text-amber-900 text-[10px] font-bold">
                  <HopeStarIcon className="w-3.5 h-3.5" /> x2
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500">
              Phòng <span className="font-mono font-bold text-indigo-900">{room.roomCode}</span>
              {myRank > 0 && ` · Hạng #${myRank}/${players.length}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <div className="px-3 py-2 rounded-xl bg-indigo-950 text-amber-300 font-mono tabular-nums text-base font-extrabold flex items-center gap-1.5 min-h-[42px]">
            <OlympiaCoinIcon className="w-5 h-5" />
            {myPlayer?.coins ?? 0}
          </div>
          <button
            type="button"
            onClick={toggleMute}
            aria-label="Âm thanh"
            className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 cursor-pointer min-h-[42px] min-w-[42px] flex items-center justify-center"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            aria-label="Rời phòng"
            className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-rose-700 cursor-pointer min-h-[42px] min-w-[42px] flex items-center justify-center"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Central Animated Question Status Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={room.currentQuestionId || 'lobby_wait'}
          initial={{ opacity: 0, rotateX: -12, y: 12 }}
          animate={{ opacity: 1, rotateX: 0, y: 0 }}
          exit={{ opacity: 0, rotateX: 10, y: -10 }}
          transition={{ duration: 0.25 }}
          className="royal-stage rounded-2xl p-6 sm:p-8 text-amber-50 space-y-4"
        >
          {room.currentQuestionText ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
                <span className="font-semibold">
                  Câu {room.questionsAsked}/{room.targetQuestions} · {room.currentQuestionCategory}
                </span>
                <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/50 font-mono tabular-nums font-bold text-amber-300">
                  {room.currentQuestionType === 'betting'
                    ? '⚔️ Cá cược Tricky Yes/No'
                    : `Cấp độ ${room.currentQuestionDifficulty ?? 1}: +${room.currentQuestionPoints ?? 10} Xu`}
                </span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-bold leading-snug text-white">
                {room.currentQuestionText}
              </h2>

              {room.revealedAnswer && (
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-4 space-y-1">
                  <div className="text-xs font-semibold text-emerald-300">Đáp án chính thức</div>
                  <div className="text-lg font-bold text-white">{room.revealedAnswer}</div>
                  {room.revealedExplanation && (
                    <p className="text-xs text-emerald-100/90 leading-relaxed">{room.revealedExplanation}</p>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="py-10 text-center space-y-2">
              <h2 className="font-display text-2xl font-bold text-amber-200">{room.title}</h2>
              <p className="text-sm text-indigo-100/85">
                Đã vào phòng thành công! Chờ Quản trò <strong>{room.hostName}</strong> bắt đầu câu hỏi đầu tiên...
              </p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Interactive Control Area: Betting Auction UI OR Giant Central Buzzer */}
      {room.currentQuestionType === 'betting' && room.phase === 'betting' && myPlayer && (
        <div className="fantasy-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Swords className="w-5 h-5 text-amber-700" />
              <h3 className="font-display text-xl font-bold text-slate-900">Đấu giá quyền trả lời</h3>
            </div>
            <div className="font-mono tabular-nums text-lg font-extrabold text-rose-700">
              {remainingSec}s
            </div>
          </div>

          {myPlayer.coins < LIMITS.MIN_BET ? (
            <p className="text-sm text-slate-600 bg-slate-100 rounded-xl p-4">
              Bạn cần tối thiểu <strong>{LIMITS.MIN_BET} xu</strong> để tham gia đặt cược vòng này (hiện có {myPlayer.coins} xu).
            </p>
          ) : (
            <form onSubmit={handleSubmitBet} className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
                  <span>Số xu đặt cược (tối thiểu 10 · tối đa All-in {myPlayer.coins} xu)</span>
                  <span className="font-mono tabular-nums text-base font-extrabold text-amber-800">
                    {betAmount} xu
                  </span>
                </div>
                <input
                  type="range"
                  min={LIMITS.MIN_BET}
                  max={myPlayer.coins}
                  step={5}
                  value={betAmount}
                  onChange={(e) => {
                    setBetAmount(Number(e.target.value));
                    setBetSaved(false);
                  }}
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <div className="grid grid-cols-4 gap-2 mt-3">
                  {[
                    { label: '10 xu', val: LIMITS.MIN_BET },
                    { label: '25%', val: Math.max(LIMITS.MIN_BET, Math.floor(myPlayer.coins * 0.25)) },
                    { label: '50%', val: Math.max(LIMITS.MIN_BET, Math.floor(myPlayer.coins * 0.5)) },
                    { label: 'All-in', val: myPlayer.coins },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setBetAmount(preset.val);
                        setBetSaved(false);
                      }}
                      className="py-2 rounded-xl bg-white border border-amber-300 hover:bg-amber-50 text-xs font-bold text-slate-900 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={LIMITS.MIN_BET}
                  max={myPlayer.coins}
                  value={betAmount}
                  onChange={(e) => {
                    setBetAmount(Number(e.target.value));
                    setBetSaved(false);
                  }}
                  className="w-28 px-3.5 py-3 rounded-xl bg-white border border-slate-300 font-mono text-sm font-bold tabular-nums"
                />
                <button
                  type="submit"
                  className="gold-action-btn flex-1 py-3 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Gavel className="w-4 h-4" />
                  {myBet ? `Cập nhật cược (${betAmount} xu)` : `Chốt cược ${betAmount} xu`}
                </button>
              </div>

              <p className="text-xs text-slate-600">
                Đúng: nhận gấp đôi (<strong className="text-emerald-700">+{betAmount} xu lời</strong>) · Sai: mất{' '}
                <strong className="text-rose-700">
                  -{myPlayer.shieldActive ? `${Math.ceil(betAmount * 0.5)} xu (Khiên 🛡️ -50%)` : `${betAmount} xu`}
                </strong>
                .
              </p>

              {betSaved && (
                <p className="text-xs font-bold text-emerald-700">
                  Đã ghi nhận mức cược {myBet?.amount ?? betAmount} xu của bạn!
                </p>
              )}
              {betError && <p className="text-xs font-bold text-rose-700">{betError}</p>}
            </form>
          )}
        </div>
      )}

      {/* Auction Winner Announcement Card */}
      {room.currentQuestionType === 'betting' && room.auctionWinnerName && (() => {
        const winnerObj = players.find((pl) => pl.id === room.auctionWinnerPlayerId);
        return (
          <div className="fantasy-card rounded-2xl p-5 border-amber-400 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Swords className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Người giành quyền trả lời cá cược</div>
                <div className="flex items-center gap-2 flex-wrap mt-0.5">
                  <PlayerIdentity
                    displayName={room.auctionWinnerName}
                    rankTierId={winnerObj?.rankTierId}
                    activeTitle={winnerObj?.activeTitle}
                    size="sm"
                  />
                  <span className="font-mono text-sm font-extrabold text-amber-700">
                    · {room.auctionWinnerBet} xu
                  </span>
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-indigo-900 shrink-0">
              {room.auctionStatus === 'pending'
                ? 'Đang trả lời...'
                : room.auctionStatus === 'won'
                  ? 'Thắng cược!'
                  : 'Thất bại'}
            </span>
          </div>
        );
      })()}

      {/* Giant Tactile Buzzer for Regular Questions */}
      {room.currentQuestionType === 'regular' && room.currentQuestionText && (
        <div className="space-y-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={!room.buzzerOpen || Boolean(myBuzz) || !myPlayer}
            onClick={() => void handlePressBuzzer()}
            className={`w-full py-7 sm:py-8 rounded-2xl font-display text-xl sm:text-2xl font-extrabold flex items-center justify-center gap-3 transition-all ${
              myBuzz
                ? 'bg-emerald-700 text-white border-2 border-emerald-400 cursor-default shadow-lg'
                : room.buzzerOpen
                  ? 'gold-action-btn cursor-pointer shadow-2xl ring-4 ring-amber-300/40'
                  : 'bg-slate-900/80 text-slate-400 border border-slate-700 cursor-not-allowed'
            }`}
          >
            <Bell className="w-7 h-7" />
            {myBuzz
              ? `Đã bấm chuông! Hạng #${activeBuzzes.findIndex((b) => b.id === myBuzz.id) + 1} (${(myBuzz.elapsedMs / 1000).toFixed(2)}s)`
              : room.buzzerOpen
                ? 'BẤM CHUÔNG GIÀNH QUYỀN TRẢ LỜI'
                : 'Chờ Quản trò mở chuông...'}
          </motion.button>

          {activeBuzzes.length > 0 && (
            <div className="fantasy-card rounded-2xl p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-600">Thứ tự bấm chuông</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeBuzzes.slice(0, 6).map((b, i) => {
                  const bp = players.find((pl) => pl.id === b.playerId);
                  return (
                    <div
                      key={b.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs ${
                        i === 0 ? 'bg-amber-100 text-amber-950 font-bold border border-amber-300' : 'bg-white text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-bold shrink-0">{i + 1}.</span>
                        <PlayerIdentity
                          displayName={b.displayName}
                          rankTierId={b.rankTierId ?? bp?.rankTierId}
                          activeTitle={b.activeTitle ?? bp?.activeTitle}
                          size="xs"
                        />
                      </div>
                      <span className="font-mono tabular-nums shrink-0">{(b.elapsedMs / 1000).toFixed(2)}s</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* IN-MATCH TACTICAL ITEMS (Strictly usable ONLY during an active match using match coins) */}
      {room.status === 'playing' && myPlayer && (
        <div className="fantasy-card rounded-2xl p-4 sm:p-5 space-y-3 border-indigo-400/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600" />
                Thẻ Chiến Thuật trong trận
              </h3>
              <p className="text-[11px] text-slate-600">
                Dùng xu đang có trong trận để kích hoạt nhanh · Thông báo gửi thẳng tới màn hình Quản trò
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Khiên Bảo Hộ (-20 xu hoặc miễn phí nếu có Thẻ quà Rank) */}
            <button
              type="button"
              disabled={
                busyTactical !== null ||
                Boolean(myPlayer.shieldActive) ||
                (freeShieldCards <= 0 && myPlayer.coins < LIMITS.TACTICAL_SHIELD_COST)
              }
              onClick={() => void handleActivateTactical('shield')}
              className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-center gap-3.5 min-h-[76px] ${
                myPlayer.shieldActive
                  ? 'bg-sky-50 border-sky-400 text-sky-950 shadow-md cursor-default'
                  : freeShieldCards > 0 || myPlayer.coins >= LIMITS.TACTICAL_SHIELD_COST
                    ? 'bg-white hover:bg-sky-50/70 border-sky-200 hover:border-sky-400 text-slate-900 cursor-pointer active:scale-[0.98]'
                    : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#0f1c47] to-[#1e3a7a] border border-sky-300/40 flex items-center justify-center shrink-0 p-1 shadow-inner">
                <ShieldItemIcon className="w-12 h-12" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">Khiên Bảo Hộ</span>
                  <span className="font-mono text-xs font-extrabold text-sky-700 inline-flex items-center gap-1 shrink-0">
                    {myPlayer.shieldActive ? (
                      'ĐANG BẬT'
                    ) : freeShieldCards > 0 ? (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px]">
                        MIỄN PHÍ (còn {freeShieldCards})
                      </span>
                    ) : (
                      <>
                        -{LIMITS.TACTICAL_SHIELD_COST}
                        <OlympiaCoinIcon className="w-3.5 h-3.5" />
                      </>
                    )}
                  </span>
                </div>
                <p className="text-[11px] opacity-85 mt-0.5 leading-snug">
                  Giảm 50% lượng xu bị mất nếu trả lời sai ở câu Cá cược.
                </p>
              </div>
            </button>

            {/* Ngôi Sao Hy Vọng (-15 xu) */}
            <button
              type="button"
              disabled={
                busyTactical !== null ||
                Boolean(myPlayer.hopeStarActive) ||
                myPlayer.coins < LIMITS.TACTICAL_HOPE_STAR_COST
              }
              onClick={() => void handleActivateTactical('hope_star')}
              className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-center gap-3.5 min-h-[76px] ${
                myPlayer.hopeStarActive
                  ? 'bg-amber-50 border-amber-400 text-amber-950 shadow-md cursor-default'
                  : myPlayer.coins >= LIMITS.TACTICAL_HOPE_STAR_COST
                    ? 'bg-white hover:bg-amber-50/70 border-amber-200 hover:border-amber-400 text-slate-900 cursor-pointer active:scale-[0.98]'
                    : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#2a1a05] to-[#5e3b09] border border-amber-300/45 flex items-center justify-center shrink-0 p-1 shadow-inner">
                <HopeStarIcon className="w-12 h-12" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">Ngôi Sao Hy Vọng</span>
                  <span className="font-mono text-xs font-extrabold text-amber-700 inline-flex items-center gap-1 shrink-0">
                    {myPlayer.hopeStarActive ? (
                      'ĐANG BẬT'
                    ) : (
                      <>
                        -{LIMITS.TACTICAL_HOPE_STAR_COST}
                        <OlympiaCoinIcon className="w-3.5 h-3.5" />
                      </>
                    )}
                  </span>
                </div>
                <p className="text-[11px] opacity-85 mt-0.5 leading-snug">
                  Nhân đôi xu nhận được nếu trả lời đúng ở câu 20 hoặc 30 xu.
                </p>
              </div>
            </button>
          </div>

          {tacticalMsg && (
            <p className={`text-xs font-semibold ${tacticalMsg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>
              {tacticalMsg.text}
            </p>
          )}
        </div>
      )}

      {/* Compact Live Room Standings */}
      <div className="fantasy-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-700" />
            Bảng điểm phòng đấu ({players.length})
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {sortedStandings.map((p, idx) => {
            const isMe = myPlayer?.id === p.id;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                  isMe
                    ? 'bg-indigo-950 text-amber-50 border-amber-400'
                    : 'bg-white text-slate-900 border-amber-900/10'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-xs font-bold w-5 opacity-75 shrink-0">#{idx + 1}</span>
                  <AvatarView
                    avatarId={p.avatarId}
                    avatarDataUrl={p.avatarDataUrl}
                    frameId={p.frameId}
                    size="xs"
                    shopItems={shopItems}
                  />
                  <PlayerIdentity
                    displayName={p.displayName}
                    rankTierId={p.rankTierId}
                    activeTitle={p.activeTitle}
                    theme={isMe ? 'dark' : 'light'}
                    size="xs"
                  />
                  {p.shieldActive && <ShieldItemIcon className="w-4 h-4 shrink-0" />}
                  {p.hopeStarActive && <HopeStarIcon className="w-4 h-4 shrink-0" />}
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-amber-500 shrink-0 inline-flex items-center gap-1">
                  <OlympiaCoinIcon className="w-4 h-4" />
                  {p.coins}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
