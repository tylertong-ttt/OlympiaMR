import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { calculateMatchEXP, calculateMatchRP } from '../data/progression';
import { db } from '../firebase/config';
import type { GameRoom, HostQuestion, MatchRecord, RoomBet, RoomBuzz, RoomPlayer } from '../types/game';
import { HostDashboard } from './HostDashboard';
import { PlayerScreen } from './PlayerScreen';
import { PodiumView } from './PodiumView';

interface RoomContainerProps {
  roomCode: string;
  onLeaveRoom: () => void;
  onGoShop: () => void;
}

export const RoomContainer: React.FC<RoomContainerProps> = ({ roomCode, onLeaveRoom, onGoShop }) => {
  const { authReady, firebaseUser } = useAuth();
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [playersLoaded, setPlayersLoaded] = useState(false);
  const [buzzes, setBuzzes] = useState<RoomBuzz[]>([]);
  const [bets, setBets] = useState<RoomBet[]>([]);
  const [questions, setQuestions] = useState<HostQuestion[]>([]);
  const [matchRecord, setMatchRecord] = useState<MatchRecord | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [listenerNonce, setListenerNonce] = useState(0);

  const isHost = Boolean(firebaseUser?.uid && room?.hostUid === firebaseUser.uid);
  const roomLoaded = Boolean(room);

  // Reset per-room state when switching rooms
  useEffect(() => {
    setRoom(null);
    setNotFound(false);
    setPlayers([]);
    setPlayersLoaded(false);
    setBuzzes([]);
    setBets([]);
    setQuestions([]);
    setMatchRecord(null);
    setSyncError(null);
  }, [roomCode]);

  // Subscribe to Room document
  useEffect(() => {
    if (!authReady || !roomCode) return;
    const unsub = onSnapshot(
      doc(db, 'rooms', roomCode),
      (snap) => {
        if (!snap.exists()) {
          setNotFound(true);
          setRoom(null);
          return;
        }
        setNotFound(false);
        setSyncError(null);
        setRoom(snap.data() as GameRoom);
      },
      (err) => {
        console.error(`Firestore Room GET error (rooms/${roomCode}):`, err);
        setSyncError(`Không thể đồng bộ phòng #${roomCode}: ${err.message}`);
      },
    );
    return unsub;
  }, [authReady, roomCode, listenerNonce]);

  // Subscribe to Players, Buzzes, Bets
  useEffect(() => {
    if (!authReady || !roomCode || !roomLoaded) return;

    const playersQ = query(
      collection(db, 'rooms', roomCode, 'players'),
      where('roomId', '==', roomCode),
      limit(60),
    );
    const unsubPlayers = onSnapshot(
      playersQ,
      (snap) => {
        const list: RoomPlayer[] = [];
        snap.forEach((d) => list.push(d.data() as RoomPlayer));
        setPlayers(list);
        setPlayersLoaded(true);
        setSyncError((prev) => (prev?.includes('danh sách thí sinh') ? null : prev));
      },
      (err) => {
        console.error(`Firestore Players LIST error (rooms/${roomCode}/players):`, err);
        setPlayersLoaded(true);
        setSyncError(`Lỗi tải danh sách thí sinh: ${err.message}`);
      },
    );

    const buzzesQ = query(
      collection(db, 'rooms', roomCode, 'buzzes'),
      where('roomId', '==', roomCode),
      limit(80),
    );
    const unsubBuzzes = onSnapshot(
      buzzesQ,
      (snap) => {
        const list: RoomBuzz[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<RoomBuzz, 'id'>) }));
        setBuzzes(list);
      },
      (err) => {
        console.error(`Firestore Buzzes LIST error (rooms/${roomCode}/buzzes):`, err);
      },
    );

    const betsQ = query(
      collection(db, 'rooms', roomCode, 'bets'),
      where('roomId', '==', roomCode),
      limit(80),
    );
    const unsubBets = onSnapshot(
      betsQ,
      (snap) => {
        const list: RoomBet[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<RoomBet, 'id'>) }));
        setBets(list);
      },
      (err) => {
        console.error(`Firestore Bets LIST error (rooms/${roomCode}/bets):`, err);
      },
    );

    return () => {
      unsubPlayers();
      unsubBuzzes();
      unsubBets();
    };
  }, [authReady, roomCode, roomLoaded, listenerNonce]);

  // Subscribe to Private Host Questions ONLY when current user is the Host
  useEffect(() => {
    if (!authReady || !roomCode || !isHost || !firebaseUser?.uid) return;
    const q = query(
      collection(db, 'rooms', roomCode, 'hostQuestions'),
      where('hostUid', '==', firebaseUser.uid),
      limit(150),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: HostQuestion[] = [];
        snap.forEach((d) => list.push(d.data() as HostQuestion));
        list.sort((a, b) => a.orderIndex - b.orderIndex);
        setQuestions(list);
      },
      (err) => {
        console.error(`Firestore HostQuestions LIST error (rooms/${roomCode}/hostQuestions):`, err);
      },
    );
    return unsub;
  }, [authReady, roomCode, isHost, firebaseUser?.uid, listenerNonce]);

  // Subscribe to final MatchRecord once room finishes so auto-claim fires immediately when persisted
  useEffect(() => {
    const matchId = room?.matchId;
    if (!room || room.status !== 'finished' || !matchId) {
      setMatchRecord(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'matches', matchId),
      (snap) => {
        if (snap.exists()) {
          setMatchRecord(snap.data() as MatchRecord);
        }
      },
      () => {
        // Fallback single fetch if listener fails
        void getDoc(doc(db, 'matches', matchId)).then((s) => {
          if (s.exists()) setMatchRecord(s.data() as MatchRecord);
        });
      },
    );
    return unsub;
  }, [room?.status, room?.matchId]);

  if (notFound) {
    return (
      <div className="max-w-lg mx-auto fantasy-card rounded-2xl p-8 text-center space-y-4">
        <h2 className="font-display text-2xl font-bold text-slate-900">
          Không tìm thấy phòng #{roomCode}
        </h2>
        <p className="text-sm text-slate-600">
          Mã phòng không tồn tại hoặc đã bị Quản trò đóng. Hãy kiểm tra lại 6 ký tự mã phòng.
        </p>
        <button
          type="button"
          onClick={onLeaveRoom}
          className="gold-action-btn px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
        >
          Quay về sảnh đấu
        </button>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-amber-100 gap-3 text-center px-4">
        {syncError ? (
          <div className="max-w-md fantasy-card rounded-2xl p-6 text-slate-900 space-y-3">
            <AlertTriangle className="w-7 h-7 text-amber-600 mx-auto" />
            <p className="text-sm font-bold">{syncError}</p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSyncError(null);
                  setListenerNonce((n) => n + 1);
                }}
                className="gold-action-btn px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Kết nối lại
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                className="btn-pearl px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Về sảnh đấu
              </button>
            </div>
          </div>
        ) : (
          <>
            <Loader2 className="w-8 h-8 animate-spin text-amber-300" />
            <p className="text-sm font-medium">Đang kết nối thời gian thực tới phòng #{roomCode}...</p>
          </>
        )}
      </div>
    );
  }

  const syncErrorBanner = syncError ? (
    <div className="max-w-5xl mx-auto mb-4 rounded-2xl bg-rose-50 border-2 border-rose-300 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-rose-900 shadow-sm">
      <span className="inline-flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
        {syncError}
      </span>
      <button
        type="button"
        onClick={() => {
          setSyncError(null);
          setListenerNonce((n) => n + 1);
        }}
        className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Kết nối lại phòng
      </button>
    </div>
  ) : null;

  if (room.status === 'finished') {
    const fallbackMatch: MatchRecord = matchRecord ?? {
      id: room.matchId || `match_${room.roomCode}`,
      roomCode: room.roomCode,
      title: room.title,
      hostUid: room.hostUid,
      hostName: room.hostName,
      questionCount: room.questionsAsked,
      participantUids: players.map((p) => p.uid).filter(Boolean),
      results: [...players]
        .sort((a, b) => b.coins - a.coins)
        .map((p, idx) => {
          const finalCoins = Math.max(0, p.coins);
          const rank = idx + 1;
          const buzzCount = p.buzzCount ?? 0;
          const avgBuzzMs =
            buzzCount > 0 && (p.buzzTotalElapsedMs ?? 0) > 0
              ? Math.round((p.buzzTotalElapsedMs ?? 0) / buzzCount)
              : 0;
          return {
            playerId: p.id,
            uid: p.uid,
            displayName: p.displayName,
            avatarId: p.avatarId,
            frameId: p.frameId,
            activeCoverId: p.activeCoverId,
            activeTitle: p.activeTitle ?? '',
            rankTierId: p.rankTierId ?? 'bronze',
            coins: finalCoins,
            rank,
            correctCount: p.correctCount,
            correct10: p.correct10 ?? 0,
            correct20: p.correct20 ?? 0,
            correct30: p.correct30 ?? p.hard30Correct ?? 0,
            betWins: p.betWins,
            betTotal: p.betTotal,
            betCoinsWon: p.betCoinsWon ?? 0,
            betCoinsLost: p.betCoinsLost ?? 0,
            earnedRP: calculateMatchRP(finalCoins, rank),
            earnedEXP: calculateMatchEXP(p.correctCount, rank),
            fastestBuzzCount: p.fastestBuzzCount ?? 0,
            buzzCount,
            avgBuzzMs,
            fastestBuzzMs: p.fastestBuzzMs ?? 0,
            tacticalUsedCount: p.tacticalUsedCount ?? 0,
            maxStreak: p.maxStreak ?? 0,
            hard30Correct: p.hard30Correct ?? p.correct30 ?? 0,
            betWinMaxWager: p.betWinMaxWager ?? 0,
            allInWins: p.allInWins ?? 0,
            comebackWin: rank === 1 && (p.midMatchRank ?? 0) >= 4,
          };
        }),
      isPublic: true,
    };

    return (
      <PodiumView
        match={fallbackMatch}
        isMatchPersisted={Boolean(matchRecord)}
        onGoHome={onLeaveRoom}
        onGoShop={onGoShop}
      />
    );
  }

  if (isHost) {
    return (
      <>
        {syncErrorBanner}
        <HostDashboard
          room={room}
          players={players}
          playersLoaded={playersLoaded}
          buzzes={buzzes}
          bets={bets}
          questions={questions}
          onLeaveRoom={onLeaveRoom}
        />
      </>
    );
  }

  return (
    <>
      {syncErrorBanner}
      <PlayerScreen
        room={room}
        players={players}
        playersLoaded={playersLoaded}
        buzzes={buzzes}
        bets={bets}
        onLeaveRoom={onLeaveRoom}
      />
    </>
  );
};
