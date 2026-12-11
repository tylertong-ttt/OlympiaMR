import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { SEED_QUESTIONS, type SeedQuestion } from '../data/seedQuestions';
import { calculateMatchEXP, calculateMatchRP, formatPlayerIdentityText } from '../data/progression';
import {
  LIMITS,
  type GameRoom,
  type HostQuestion,
  type MatchResultPlayer,
  type QuestionDifficulty,
  type QuestionType,
  type RankTierId,
  type RoomBet,
  type RoomPlayer,
} from '../types/game';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < LIMITS.ROOM_CODE_LEN; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

export async function createRoom(params: {
  hostUid: string;
  hostName: string;
  title: string;
  targetQuestions: number;
  allowGuests: boolean;
  seedSampleQuestions: boolean;
}): Promise<string> {
  let roomCode = generateRoomCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await getDoc(doc(db, 'rooms', roomCode));
    if (!existing.exists()) break;
    roomCode = generateRoomCode();
  }

  const cleanTitle = params.title.trim().slice(0, LIMITS.ROOM_TITLE_MAX) || 'Đường lên đỉnh Olympia Mở rộng';
  const cleanHost = params.hostName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Quản trò';
  const targetQuestions = Math.max(1, Math.min(100, Math.round(params.targetQuestions || 35)));

  const roomRef = doc(db, 'rooms', roomCode);
  try {
    await setDoc(roomRef, {
      roomCode,
      title: cleanTitle,
      hostUid: params.hostUid,
      hostName: cleanHost,
      status: 'lobby',
      allowGuests: params.allowGuests,
      targetQuestions,
      questionsAsked: 0,
      phase: 'idle',
      currentQuestionId: '',
      currentQuestionText: '',
      currentQuestionCategory: '',
      currentQuestionDifficulty: 1,
      currentQuestionPoints: 10,
      currentQuestionType: 'regular',
      revealedAnswer: '',
      revealedExplanation: '',
      buzzerOpen: false,
      buzzerOpenedAtMs: 0,
      bettingRoundId: '',
      bettingEndsAtMs: 0,
      bettingDurationSec: 18,
      auctionWinnerPlayerId: '',
      auctionWinnerName: '',
      auctionWinnerBet: 0,
      auctionStatus: 'none',
      lastEventId: '',
      lastEventType: 'none',
      lastEventMessage: '',
      lastEventDelta: 0,
      matchId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (params.seedSampleQuestions) {
      await addQuestionsToBank(roomCode, params.hostUid, SEED_QUESTIONS, 0);
    }

    return roomCode;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${roomCode}`);
  }
}

export async function addQuestionsToBank(
  roomCode: string,
  hostUid: string,
  questions: SeedQuestion[],
  startOrderIndex: number,
): Promise<void> {
  if (questions.length === 0) return;
  const batch = writeBatch(db);
  const stamp = Date.now().toString(36);
  questions.slice(0, 100).forEach((q, idx) => {
    const qId = `q_${stamp}_${idx}`;
    batch.set(doc(db, 'rooms', roomCode, 'hostQuestions', qId), {
      id: qId,
      roomId: roomCode,
      hostUid,
      text: q.text.trim().slice(0, LIMITS.QUESTION_TEXT_MAX),
      answer: q.answer.trim().slice(0, LIMITS.ANSWER_MAX),
      explanation: (q.explanation || '').trim().slice(0, LIMITS.EXPLANATION_MAX),
      category: (q.category || 'Khoa học').trim().slice(0, LIMITS.CATEGORY_MAX),
      difficulty: q.difficulty,
      points: q.points,
      type: q.type,
      used: false,
      orderIndex: startOrderIndex + idx,
      createdAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rooms/${roomCode}/hostQuestions`);
  }
}

export async function deleteQuestionFromBank(roomCode: string, questionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rooms', roomCode, 'hostQuestions', questionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `rooms/${roomCode}/hostQuestions/${questionId}`);
  }
}

export async function joinRoomAsPlayer(params: {
  roomCode: string;
  playerId: string;
  uid: string;
  displayName: string;
  avatarId: string;
  avatarDataUrl?: string;
  frameId: string;
  activeCoverId?: string;
  activeTitle?: string;
  rankTierId?: RankTierId;
  isGuest: boolean;
}): Promise<void> {
  const playerRef = doc(db, 'rooms', params.roomCode, 'players', params.playerId);
  try {
    try {
      const existing = await getDoc(playerRef);
      if (existing.exists()) return;
    } catch {
      // Proceed to create if pre-check encountered transient cache/network issue
    }

    await setDoc(playerRef, {
      id: params.playerId,
      roomId: params.roomCode,
      uid: params.isGuest ? '' : params.uid,
      displayName: params.displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Người chơi',
      avatarId: params.avatarId || 'av_laurel',
      avatarDataUrl: (params.avatarDataUrl || '').slice(0, LIMITS.AVATAR_DATA_URL_MAX),
      frameId: params.frameId || 'frame_pearl',
      activeCoverId: params.activeCoverId || 'cover_olympia_sunset',
      activeTitle: (params.activeTitle || '').slice(0, 60),
      rankTierId: params.rankTierId || 'bronze',
      isManual: false,
      isGuest: params.isGuest,
      linked: true,
      coins: 0,
      correctCount: 0,
      correct10: 0,
      correct20: 0,
      correct30: 0,
      buzzCount: 0,
      buzzTotalElapsedMs: 0,
      fastestBuzzMs: 0,
      betCoinsWon: 0,
      betCoinsLost: 0,
      tacticalUsedCount: 0,
      betWins: 0,
      betTotal: 0,
      fastestBuzzCount: 0,
      currentStreak: 0,
      maxStreak: 0,
      hard30Correct: 0,
      betWinMaxWager: 0,
      allInWins: 0,
      midMatchRank: 0,
      shieldActive: false,
      hopeStarActive: false,
      lastTacticalType: 'none',
      lastTacticalAtMs: 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${params.roomCode}/players/${params.playerId}`);
  }
}

export async function syncRoomPlayerProfile(params: {
  roomCode: string;
  playerId: string;
  displayName: string;
  avatarId: string;
  avatarDataUrl?: string;
  frameId: string;
  activeCoverId?: string;
  activeTitle?: string;
  rankTierId?: RankTierId;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', params.roomCode, 'players', params.playerId), {
      displayName: params.displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Người chơi',
      avatarId: params.avatarId || 'av_laurel',
      avatarDataUrl: (params.avatarDataUrl || '').slice(0, LIMITS.AVATAR_DATA_URL_MAX),
      frameId: params.frameId || 'frame_pearl',
      activeCoverId: params.activeCoverId || 'cover_olympia_sunset',
      activeTitle: (params.activeTitle || '').slice(0, 60),
      rankTierId: params.rankTierId || 'bronze',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Best-effort cosmetic sync; never interrupt gameplay
  }
}

export async function addManualPlayerSlot(params: {
  roomCode: string;
  displayName: string;
  avatarId: string;
}): Promise<string> {
  const slotId = `manual_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const playerRef = doc(db, 'rooms', params.roomCode, 'players', slotId);
  try {
    await setDoc(playerRef, {
      id: slotId,
      roomId: params.roomCode,
      uid: '',
      displayName: params.displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Thí sinh',
      avatarId: params.avatarId || 'av_book',
      avatarDataUrl: '',
      frameId: 'frame_pearl',
      activeCoverId: 'cover_olympia_sunset',
      activeTitle: '',
      rankTierId: 'bronze',
      isManual: true,
      isGuest: false,
      linked: false,
      coins: 0,
      correctCount: 0,
      correct10: 0,
      correct20: 0,
      correct30: 0,
      buzzCount: 0,
      buzzTotalElapsedMs: 0,
      fastestBuzzMs: 0,
      betCoinsWon: 0,
      betCoinsLost: 0,
      tacticalUsedCount: 0,
      betWins: 0,
      betTotal: 0,
      fastestBuzzCount: 0,
      currentStreak: 0,
      maxStreak: 0,
      hard30Correct: 0,
      betWinMaxWager: 0,
      allInWins: 0,
      midMatchRank: 0,
      shieldActive: false,
      hopeStarActive: false,
      lastTacticalType: 'none',
      lastTacticalAtMs: 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return slotId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${params.roomCode}/players/${slotId}`);
  }
}

export async function linkManualPlayerSlot(params: {
  roomCode: string;
  slotId: string;
  uid: string;
  avatarId: string;
  avatarDataUrl?: string;
  frameId: string;
  activeCoverId?: string;
  activeTitle?: string;
  rankTierId?: RankTierId;
  isGuest: boolean;
}): Promise<void> {
  const playerRef = doc(db, 'rooms', params.roomCode, 'players', params.slotId);
  try {
    await updateDoc(playerRef, {
      uid: params.isGuest ? '' : params.uid,
      avatarId: params.avatarId || 'av_laurel',
      avatarDataUrl: (params.avatarDataUrl || '').slice(0, LIMITS.AVATAR_DATA_URL_MAX),
      frameId: params.frameId || 'frame_pearl',
      activeCoverId: params.activeCoverId || 'cover_olympia_sunset',
      activeTitle: (params.activeTitle || '').slice(0, 60),
      rankTierId: params.rankTierId || 'bronze',
      linked: true,
      isGuest: params.isGuest,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${params.roomCode}/players/${params.slotId}`);
  }
}

export async function removeRoomPlayer(roomCode: string, playerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rooms', roomCode, 'players', playerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `rooms/${roomCode}/players/${playerId}`);
  }
}

export async function updateRoomTargetQuestions(roomCode: string, targetQuestions: number): Promise<void> {
  const safeVal = Math.max(1, Math.min(100, Math.round(targetQuestions)));
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      targetQuestions: safeVal,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

// Snapshot mid-match rankings once the match passes halfway (used for "Cú Lội Ngược Dòng" achievement)
export async function recordMidMatchRanks(roomCode: string, players: RoomPlayer[]): Promise<void> {
  if (players.length === 0) return;
  const alreadyRecorded = players.some((p) => (p.midMatchRank ?? 0) > 0);
  if (alreadyRecorded) return;

  const sorted = [...players].sort((a, b) => {
    if (b.coins !== a.coins) return b.coins - a.coins;
    return b.correctCount - a.correctCount;
  });

  const batch = writeBatch(db);
  sorted.forEach((p, idx) => {
    batch.update(doc(db, 'rooms', roomCode, 'players', p.id), {
      midMatchRank: idx + 1,
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (err) {
    console.warn('Mid-match rank snapshot notice:', err);
  }
}

// External-Reading Quick Question Launcher (auto-increments Câu 1, Câu 2... with +10/+20/+30 or Tricky Yes/No Betting)
export async function launchQuickQuestion(params: {
  room: GameRoom;
  points: 10 | 20 | 30;
  type: QuestionType;
  category?: string;
  bettingDurationSec?: number;
  openBuzzerImmediately?: boolean;
  players?: RoomPlayer[];
}): Promise<void> {
  const { room, points, type } = params;
  const now = Date.now();
  const nextCount = Math.min(100, room.questionsAsked + 1);
  const difficulty: QuestionDifficulty = points === 30 ? 3 : points === 20 ? 2 : 1;
  const isBetting = type === 'betting';
  const qId = `quick_${nextCount}_${now.toString(36)}`;
  const durationSec = Math.max(5, Math.min(120, params.bettingDurationSec ?? room.bettingDurationSec ?? 18));
  const bettingRoundId = isBetting ? `bet_${qId}` : '';
  const openBuzz = isBetting ? false : (params.openBuzzerImmediately ?? false);

  try {
    await updateDoc(doc(db, 'rooms', room.roomCode), {
      status: 'playing',
      questionsAsked: nextCount,
      phase: isBetting ? 'betting' : 'question',
      currentQuestionId: qId,
      currentQuestionText: isBetting
        ? `⚔️ Câu hỏi Cá cược #${nextCount} (Tricky Yes/No) — Nghe Quản trò đọc & Đặt cược!`
        : `Câu hỏi #${nextCount} — Cấp độ ${difficulty} (+${points} Xu)`,
      currentQuestionCategory: (params.category || (isBetting ? 'Tricky Yes/No' : 'Đọc trực tiếp')).slice(
        0,
        LIMITS.CATEGORY_MAX,
      ),
      currentQuestionDifficulty: difficulty,
      currentQuestionPoints: points,
      currentQuestionType: type,
      revealedAnswer: '',
      revealedExplanation: '',
      buzzerOpen: openBuzz,
      buzzerOpenedAtMs: openBuzz ? now : 0,
      bettingRoundId,
      bettingEndsAtMs: isBetting ? now + durationSec * 1000 : 0,
      bettingDurationSec: durationSec,
      auctionWinnerPlayerId: '',
      auctionWinnerName: '',
      auctionWinnerBet: 0,
      auctionStatus: 'none',
      lastEventId: `ev_${now.toString(36)}`,
      lastEventType: 'info',
      lastEventMessage: isBetting
        ? `⚔️ Câu #${nextCount}: Sàn Cá cược Tricky Yes/No đã mở trong ${durationSec} giây!`
        : `Câu #${nextCount} (Cấp độ ${difficulty}: +${points} Xu) đã bắt đầu!`,
      lastEventDelta: 0,
      updatedAt: serverTimestamp(),
    });

    const halfway = Math.max(2, Math.floor((room.targetQuestions || 20) / 2));
    if (params.players && nextCount >= halfway) {
      void recordMidMatchRanks(room.roomCode, params.players);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${room.roomCode}`);
  }
}

export async function broadcastQuestion(params: {
  room: GameRoom;
  question: HostQuestion;
  bettingDurationSec?: number;
  players?: RoomPlayer[];
}): Promise<void> {
  const { room, question } = params;
  const now = Date.now();
  const durationSec = Math.max(5, Math.min(120, params.bettingDurationSec ?? room.bettingDurationSec ?? 18));
  const nextCount = question.used ? room.questionsAsked : Math.min(100, room.questionsAsked + 1);
  const isBetting = question.type === 'betting';
  const bettingRoundId = isBetting ? `bet_${question.id}_${now.toString(36)}` : '';

  const batch = writeBatch(db);
  batch.update(doc(db, 'rooms', room.roomCode, 'hostQuestions', question.id), {
    used: true,
  });
  batch.update(doc(db, 'rooms', room.roomCode), {
    status: 'playing',
    questionsAsked: nextCount,
    phase: isBetting ? 'betting' : 'question',
    currentQuestionId: question.id,
    currentQuestionText: question.text,
    currentQuestionCategory: question.category,
    currentQuestionDifficulty: question.difficulty,
    currentQuestionPoints: question.points,
    currentQuestionType: question.type,
    revealedAnswer: '',
    revealedExplanation: '',
    buzzerOpen: !isBetting,
    buzzerOpenedAtMs: isBetting ? 0 : now,
    bettingRoundId,
    bettingEndsAtMs: isBetting ? now + durationSec * 1000 : 0,
    bettingDurationSec: durationSec,
    auctionWinnerPlayerId: '',
    auctionWinnerName: '',
    auctionWinnerBet: 0,
    auctionStatus: 'none',
    lastEventId: `ev_${now.toString(36)}`,
    lastEventType: 'info',
    lastEventMessage: isBetting
      ? `⚔️ Câu hỏi Cá cược Tricky Yes/No đã mở! Đặt cược trong ${durationSec} giây!`
      : `Câu hỏi #${nextCount} (${question.category} · +${question.points} xu) đã lên sóng!`,
    lastEventDelta: 0,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const halfway = Math.max(2, Math.floor((room.targetQuestions || 20) / 2));
    if (params.players && nextCount >= halfway) {
      void recordMidMatchRanks(room.roomCode, params.players);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${room.roomCode}`);
  }
}

export async function toggleBuzzer(roomCode: string, open: boolean): Promise<void> {
  const now = Date.now();
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      buzzerOpen: open,
      buzzerOpenedAtMs: open ? now : 0,
      ...(open
        ? {
            lastEventId: `ev_${now.toString(36)}`,
            lastEventType: 'info',
            lastEventMessage: '🔔 Quản trò đã MỞ CHUÔNG! Bấm ngay để giành quyền trả lời!',
            lastEventDelta: 0,
          }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function clearQuestionBuzzes(roomCode: string, _questionId?: string): Promise<void> {
  if (!roomCode) return;
  try {
    const q = query(
      collection(db, 'rooms', roomCode, 'buzzes'),
      where('roomId', '==', roomCode),
      limit(200),
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `rooms/${roomCode}/buzzes`);
  }
}

// Reset Buzzer: deletes current buzzes & re-opens buzzer immediately (so #2 can buzz if #1 missed)
export async function resetBuzzerRound(roomCode: string, questionId?: string): Promise<void> {
  await clearQuestionBuzzes(roomCode, questionId);
  await toggleBuzzer(roomCode, true);
}

export async function pressBuzzer(params: {
  room: GameRoom;
  player: RoomPlayer;
}): Promise<void> {
  const { room, player } = params;
  if (!room.currentQuestionId || !room.buzzerOpen) return;
  const buzzId = `${room.currentQuestionId}_${player.id}`.slice(0, 128);
  const now = Date.now();
  const elapsedMs = Math.max(0, Math.min(3600000, room.buzzerOpenedAtMs > 0 ? now - room.buzzerOpenedAtMs : 0));

  try {
    await setDoc(doc(db, 'rooms', room.roomCode, 'buzzes', buzzId), {
      roomId: room.roomCode,
      questionId: room.currentQuestionId,
      playerId: player.id,
      displayName: player.displayName,
      avatarId: player.avatarId,
      activeTitle: (player.activeTitle || '').slice(0, 60),
      rankTierId: player.rankTierId || 'bronze',
      elapsedMs,
      buzzedAtMs: now,
      createdAt: serverTimestamp(),
    });

    // Record personal buzz speed stats on the player doc (best-effort so buzzer never blocks)
    if (elapsedMs > 0) {
      const prevCount = player.buzzCount ?? 0;
      const prevTotal = player.buzzTotalElapsedMs ?? 0;
      const prevFastest = player.fastestBuzzMs ?? 0;
      const nextFastest = prevFastest > 0 ? Math.min(prevFastest, elapsedMs) : elapsedMs;
      void updateDoc(doc(db, 'rooms', room.roomCode, 'players', player.id), {
        buzzCount: prevCount + 1,
        buzzTotalElapsedMs: prevTotal + elapsedMs,
        fastestBuzzMs: nextFastest,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${room.roomCode}/buzzes/${buzzId}`);
  }
}

// In-Match Tactical Items: Khiên Bảo Hộ (-20 xu OR 1 Free Shield Card from Rank) & Ngôi Sao Hy Vọng (-15 xu)
export async function activateTacticalItem(params: {
  room: GameRoom;
  player: RoomPlayer;
  item: 'shield' | 'hope_star';
  useFreeShieldCard?: boolean;
}): Promise<void> {
  const { room, player, item, useFreeShieldCard = false } = params;
  if (room.status !== 'playing') {
    throw new Error('Thẻ chiến thuật chỉ có thể kích hoạt khi trận đấu đang diễn ra.');
  }

  const isFreeShield = item === 'shield' && useFreeShieldCard;
  const cost = isFreeShield ? 0 : item === 'shield' ? LIMITS.TACTICAL_SHIELD_COST : LIMITS.TACTICAL_HOPE_STAR_COST;

  if (item === 'shield' && player.shieldActive) {
    throw new Error('Bạn đã bật Khiên Bảo Hộ rồi!');
  }
  if (item === 'hope_star' && player.hopeStarActive) {
    throw new Error('Bạn đã bật Ngôi Sao Hy Vọng rồi!');
  }
  if (!isFreeShield && player.coins < cost) {
    throw new Error(`Bạn cần tối thiểu ${cost} xu trong trận để kích hoạt vật phẩm này (hiện có ${player.coins} xu).`);
  }

  const playerRef = doc(db, 'rooms', room.roomCode, 'players', player.id);
  try {
    await updateDoc(playerRef, {
      coins: player.coins - cost,
      shieldActive: item === 'shield' ? true : Boolean(player.shieldActive),
      hopeStarActive: item === 'hope_star' ? true : Boolean(player.hopeStarActive),
      tacticalUsedCount: (player.tacticalUsedCount ?? 0) + 1,
      lastTacticalType: item,
      lastTacticalAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${room.roomCode}/players/${player.id}`);
  }
}

export async function placeAuctionBet(params: {
  room: GameRoom;
  player: RoomPlayer;
  amount: number;
}): Promise<void> {
  const { room, player } = params;
  if (!room.bettingRoundId || room.phase !== 'betting') return;
  const safeAmount = Math.floor(params.amount);
  if (safeAmount < LIMITS.MIN_BET || safeAmount > player.coins) {
    throw new Error(`Số xu cược phải từ ${LIMITS.MIN_BET} đến ${player.coins} xu.`);
  }
  const betId = `${room.bettingRoundId}_${player.id}`.slice(0, 128);
  const betRef = doc(db, 'rooms', room.roomCode, 'bets', betId);
  try {
    const existing = await getDoc(betRef);
    if (existing.exists()) {
      await updateDoc(betRef, {
        amount: safeAmount,
        placedAtMs: Date.now(),
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(betRef, {
        roomId: room.roomCode,
        bettingRoundId: room.bettingRoundId,
        playerId: player.id,
        displayName: player.displayName,
        avatarId: player.avatarId,
        amount: safeAmount,
        placedAtMs: Date.now(),
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rooms/${room.roomCode}/bets/${betId}`);
  }
}

export async function lockBettingAuction(
  room: GameRoom,
  bets: RoomBet[],
  players: RoomPlayer[] = [],
): Promise<void> {
  const roundBets = bets
    .filter((b) => b.bettingRoundId === room.bettingRoundId)
    .sort((a, b) => {
      if (b.amount !== a.amount) return b.amount - a.amount;
      return a.placedAtMs - b.placedAtMs;
    });

  const winner = roundBets[0];
  const now = Date.now();

  try {
    if (!winner) {
      await updateDoc(doc(db, 'rooms', room.roomCode), {
        phase: 'auction_locked',
        bettingEndsAtMs: 0,
        auctionWinnerPlayerId: '',
        auctionWinnerName: '',
        auctionWinnerBet: 0,
        auctionStatus: 'none',
        lastEventId: `ev_${now.toString(36)}`,
        lastEventType: 'info',
        lastEventMessage: 'Hết giờ đặt cược — không có người chơi nào tham gia đấu giá vòng này.',
        lastEventDelta: 0,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const winnerPlayer = players.find((p) => p.id === winner.playerId);
    const winnerLabel = formatPlayerIdentityText(
      winner.displayName,
      winnerPlayer?.rankTierId,
      winnerPlayer?.activeTitle,
    );

    await updateDoc(doc(db, 'rooms', room.roomCode), {
      phase: 'auction_locked',
      bettingEndsAtMs: 0,
      auctionWinnerPlayerId: winner.playerId,
      auctionWinnerName: winner.displayName,
      auctionWinnerBet: winner.amount,
      auctionStatus: 'pending',
      lastEventId: `ev_${now.toString(36)}`,
      lastEventType: 'auction_win',
      lastEventMessage: `⚔️ ${winnerLabel} đã cược cao nhất với ${winner.amount} xu và giành quyền trả lời!`,
      lastEventDelta: winner.amount,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${room.roomCode}`);
  }
}

export async function resolveBettingAuction(params: {
  room: GameRoom;
  winnerPlayer: RoomPlayer;
  isCorrect: boolean;
  answerText: string;
  explanationText?: string;
}): Promise<void> {
  const { room, winnerPlayer, isCorrect, answerText, explanationText } = params;
  const wager = room.auctionWinnerBet ?? 0;
  if (wager <= 0) return;

  // Khiên Bảo Hộ reduces coin loss by 50% if player answers WRONG on a Betting question!
  const shieldTriggered = !isCorrect && Boolean(winnerPlayer.shieldActive);
  const actualLoss = shieldTriggered ? Math.ceil(wager * 0.5) : wager;

  // All-in check: wagered all current coins (with wager >= 50)
  const wasAllIn = isCorrect && wager >= 50 && wager >= winnerPlayer.coins;

  // Correct = double reward (+wager profit, receiving 2x stake); Wrong = lose wager (or 50% with Shield)
  const nextCoins = isCorrect
    ? winnerPlayer.coins + wager
    : Math.max(0, winnerPlayer.coins - actualLoss);

  const nextStreak = isCorrect ? (winnerPlayer.currentStreak ?? 0) + 1 : 0;
  const nextMaxStreak = Math.max(winnerPlayer.maxStreak ?? 0, nextStreak);
  const nextBetWinMaxWager = isCorrect
    ? Math.max(winnerPlayer.betWinMaxWager ?? 0, wager)
    : (winnerPlayer.betWinMaxWager ?? 0);
  const nextAllInWins = (winnerPlayer.allInWins ?? 0) + (wasAllIn ? 1 : 0);
  const nextBetCoinsWon = (winnerPlayer.betCoinsWon ?? 0) + (isCorrect ? wager : 0);
  const nextBetCoinsLost = (winnerPlayer.betCoinsLost ?? 0) + (!isCorrect ? actualLoss : 0);

  const identityLabel = formatPlayerIdentityText(
    winnerPlayer.displayName,
    winnerPlayer.rankTierId,
    winnerPlayer.activeTitle,
  );

  const now = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'rooms', room.roomCode, 'players', winnerPlayer.id), {
    coins: nextCoins,
    correctCount: winnerPlayer.correctCount + (isCorrect ? 1 : 0),
    betWins: winnerPlayer.betWins + (isCorrect ? 1 : 0),
    betTotal: winnerPlayer.betTotal + 1,
    betCoinsWon: nextBetCoinsWon,
    betCoinsLost: nextBetCoinsLost,
    currentStreak: nextStreak,
    maxStreak: nextMaxStreak,
    betWinMaxWager: nextBetWinMaxWager,
    allInWins: nextAllInWins,
    shieldActive: shieldTriggered ? false : Boolean(winnerPlayer.shieldActive),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'rooms', room.roomCode), {
    phase: 'answer_revealed',
    auctionStatus: isCorrect ? 'won' : 'lost',
    revealedAnswer: answerText.slice(0, LIMITS.ANSWER_MAX),
    revealedExplanation: (explanationText || '').slice(0, LIMITS.EXPLANATION_MAX),
    lastEventId: `ev_${now.toString(36)}`,
    lastEventType: isCorrect ? 'bet_won' : 'bet_lost',
    lastEventMessage: isCorrect
      ? wasAllIn
        ? `🔥 TẤT TAY THÀNH CÔNG! ${identityLabel} All-in ${wager} xu và nhận gấp đôi (+${wager} xu lời)!`
        : `✨ ${identityLabel} trả lời ĐÚNG! Nhận gấp đôi số xu đã cược (+${wager} xu lời · tổng về ${wager * 2} xu)!`
      : shieldTriggered
        ? `🛡️ KHIÊN BẢO HỘ KÍCH HOẠT! ${identityLabel} trả lời sai nhưng chỉ mất 50% (-${actualLoss} xu thay vì -${wager} xu)!`
        : `💥 ${identityLabel} trả lời SAI và mất toàn bộ ${wager} xu đã cược!`,
    lastEventDelta: isCorrect ? wager : -actualLoss,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${room.roomCode}`);
  }
}

export async function awardCoinsToPlayer(params: {
  roomCode: string;
  player: RoomPlayer;
  delta: number;
  countAsCorrect?: boolean;
  wasFastestBuzz?: boolean;
  questionPoints?: number;
}): Promise<void> {
  const {
    roomCode,
    player,
    delta,
    countAsCorrect = delta > 0,
    wasFastestBuzz = false,
    questionPoints,
  } = params;
  const baseDelta = Math.round(delta);
  if (baseDelta === 0) return;

  // Ngôi Sao Hy Vọng doubles coins earned if player answers correctly on a 20 or 30 xu question!
  const hopeStarTriggered = Boolean(player.hopeStarActive) && (baseDelta === 20 || baseDelta === 30);
  const finalDelta = hopeStarTriggered ? baseDelta * 2 : baseDelta;

  const effectivePoints = questionPoints ?? baseDelta;
  const is10 = countAsCorrect && effectivePoints === 10;
  const is20 = countAsCorrect && effectivePoints === 20;
  const isHard30 = countAsCorrect && effectivePoints === 30;
  const nextStreak = countAsCorrect ? (player.currentStreak ?? 0) + 1 : 0;
  const nextMaxStreak = Math.max(player.maxStreak ?? 0, nextStreak);
  const nextFastestBuzz = (player.fastestBuzzCount ?? 0) + (countAsCorrect && wasFastestBuzz ? 1 : 0);
  const nextCorrect10 = (player.correct10 ?? 0) + (is10 ? 1 : 0);
  const nextCorrect20 = (player.correct20 ?? 0) + (is20 ? 1 : 0);
  const nextCorrect30 = (player.correct30 ?? 0) + (isHard30 ? 1 : 0);
  const nextHard30 = (player.hard30Correct ?? 0) + (isHard30 ? 1 : 0);

  const identityLabel = formatPlayerIdentityText(
    player.displayName,
    player.rankTierId,
    player.activeTitle,
  );

  const nextCoins = Math.max(-100000, Math.min(1000000, player.coins + finalDelta));
  const now = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'rooms', roomCode, 'players', player.id), {
    coins: nextCoins,
    correctCount: player.correctCount + (countAsCorrect ? 1 : 0),
    correct10: nextCorrect10,
    correct20: nextCorrect20,
    correct30: nextCorrect30,
    currentStreak: nextStreak,
    maxStreak: nextMaxStreak,
    fastestBuzzCount: nextFastestBuzz,
    hard30Correct: nextHard30,
    hopeStarActive: hopeStarTriggered ? false : Boolean(player.hopeStarActive),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'rooms', roomCode), {
    lastEventId: `ev_${now.toString(36)}`,
    lastEventType: hopeStarTriggered ? 'tactical' : 'coins',
    lastEventMessage: hopeStarTriggered
      ? `⭐ NGÔI SAO HY VỌNG NHÂN ĐÔI! ${identityLabel} nhận được +${finalDelta} xu (+${baseDelta} × 2)!`
      : finalDelta > 0
        ? `✨ ${identityLabel} nhận được +${finalDelta} xu!`
        : `Quản trò điều chỉnh ${finalDelta} xu cho ${identityLabel}.`,
    lastEventDelta: finalDelta,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}/players/${player.id}`);
  }
}

export async function clearPlayerTactical(
  roomCode: string,
  player: RoomPlayer,
  type: 'shield' | 'hope_star',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomCode, 'players', player.id), {
      shieldActive: type === 'shield' ? false : Boolean(player.shieldActive),
      hopeStarActive: type === 'hope_star' ? false : Boolean(player.hopeStarActive),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}/players/${player.id}`);
  }
}

export async function revealCurrentAnswer(
  roomCode: string,
  answerText: string,
  explanationText?: string,
): Promise<void> {
  const now = Date.now();
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      phase: 'answer_revealed',
      buzzerOpen: false,
      revealedAnswer: answerText.slice(0, LIMITS.ANSWER_MAX),
      revealedExplanation: (explanationText || '').slice(0, LIMITS.EXPLANATION_MAX),
      lastEventId: `ev_${now.toString(36)}`,
      lastEventType: 'info',
      lastEventMessage: '💡 Quản trò vừa công bố đáp án chính thức!',
      lastEventDelta: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function finishRoomMatch(room: GameRoom, players: RoomPlayer[]): Promise<string> {
  const sorted = [...players].sort((a, b) => {
    if (b.coins !== a.coins) return b.coins - a.coins;
    return b.correctCount - a.correctCount;
  });

  const results: MatchResultPlayer[] = sorted.map((p, idx) => {
    const finalRank = idx + 1;
    const finalCoins = Math.max(0, p.coins);
    const earnedRP = calculateMatchRP(finalCoins, finalRank);
    const earnedEXP = calculateMatchEXP(p.correctCount, finalRank);
    const comebackWin = finalRank === 1 && (p.midMatchRank ?? 0) >= 4;
    const buzzCount = p.buzzCount ?? 0;
    const avgBuzzMs = buzzCount > 0 ? Math.round((p.buzzTotalElapsedMs ?? 0) / buzzCount) : 0;

    return {
      playerId: p.id,
      uid: p.uid || '',
      displayName: p.displayName,
      avatarId: p.avatarId,
      frameId: p.frameId,
      activeCoverId: p.activeCoverId || 'cover_olympia_sunset',
      activeTitle: p.activeTitle || '',
      rankTierId: p.rankTierId || 'bronze',
      coins: finalCoins,
      rank: finalRank,
      earnedRP,
      earnedEXP,
      correctCount: p.correctCount,
      correct10: p.correct10 ?? 0,
      correct20: p.correct20 ?? 0,
      correct30: p.correct30 ?? p.hard30Correct ?? 0,
      betWins: p.betWins,
      betTotal: p.betTotal,
      betCoinsWon: p.betCoinsWon ?? 0,
      betCoinsLost: p.betCoinsLost ?? 0,
      buzzCount,
      avgBuzzMs,
      fastestBuzzMs: p.fastestBuzzMs ?? 0,
      tacticalUsedCount: p.tacticalUsedCount ?? 0,
      fastestBuzzCount: p.fastestBuzzCount ?? 0,
      maxStreak: p.maxStreak ?? 0,
      hard30Correct: p.hard30Correct ?? p.correct30 ?? 0,
      betWinMaxWager: p.betWinMaxWager ?? 0,
      allInWins: p.allInWins ?? 0,
      comebackWin,
    };
  });

  const participantUids = Array.from(
    new Set([room.hostUid, ...sorted.map((p) => p.uid).filter((u) => u && u.length > 0)]),
  ).slice(0, 50);

  const matchId = `match_${room.roomCode}_${Date.now().toString(36)}`;
  const batch = writeBatch(db);
  batch.set(doc(db, 'matches', matchId), {
    id: matchId,
    roomCode: room.roomCode,
    title: room.title,
    hostUid: room.hostUid,
    hostName: room.hostName,
    questionCount: room.questionsAsked,
    participantUids,
    results,
    isPublic: true,
    finishedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'rooms', room.roomCode), {
    status: 'finished',
    phase: 'idle',
    buzzerOpen: false,
    matchId,
    lastEventId: `ev_${Date.now().toString(36)}`,
    lastEventType: 'info',
    lastEventMessage: '🏆 Trận đấu đã khép lại! Vinh danh các nhà leo núi trên bục nhận giải!',
    lastEventDelta: 0,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return matchId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${matchId}`);
  }
}

export async function deleteMatchRecord(matchId: string): Promise<void> {
  if (!matchId) return;
  try {
    await deleteDoc(doc(db, 'matches', matchId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `matches/${matchId}`);
  }
}
