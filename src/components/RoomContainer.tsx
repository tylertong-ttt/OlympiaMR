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
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { calculateMatchEXP, calculateMatchRP } from '../data/progression';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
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
  const [buzzes, setBuzzes] = useState<RoomBuzz[]>([]);
  const [bets, setBets] = useState<RoomBet[]>([]);
  const [questions, setQuestions] = useState<HostQuestion[]>([]);
  const [matchRecord, setMatchRecord] = useState<MatchRecord | null>(null);

  const isHost = Boolean(firebaseUser?.uid && room?.hostUid === firebaseUser.uid);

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
        setRoom(snap.data() as GameRoom);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `rooms/${roomCode}`);
      },
    );
    return unsub;
  }, [authReady, roomCode]);

  // Subscribe to Players, Buzzes, Bets
  useEffect(() => {
    if (!authReady || !roomCode || !room) return;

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
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/players`),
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
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/buzzes`),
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
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/bets`),
    );

    return () => {
      unsubPlayers();
      unsubBuzzes();
      unsubBets();
    };
  }, [authReady, roomCode, Boolean(room)]);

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
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/hostQuestions`),
    );
    return unsub;
  }, [authReady, roomCode, isHost, firebaseUser?.uid]);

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
      <div className="py-20 flex flex-col items-center justify-center text-amber-100 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-amber-300" />
        <p className="text-sm font-medium">Đang kết nối thời gian thực tới phòng #{roomCode}...</p>
      </div>
    );
  }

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
      <HostDashboard
        room={room}
        players={players}
        buzzes={buzzes}
        bets={bets}
        questions={questions}
        onLeaveRoom={onLeaveRoom}
      />
    );
  }

  return (
    <PlayerScreen
      room={room}
      players={players}
      buzzes={buzzes}
      bets={bets}
      onLeaveRoom={onLeaveRoom}
    />
  );
};
