import type { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAIL = 'tongthethuan2020@gmail.com';

// Volumetric constraints synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  DISPLAY_NAME_MAX: 50,
  ROOM_TITLE_MAX: 100,
  ROOM_CODE_LEN: 6,
  QUESTION_TEXT_MAX: 1000,
  ANSWER_MAX: 300,
  EXPLANATION_MAX: 500,
  CATEGORY_MAX: 60,
  SHOP_NAME_MAX: 80,
  SHOP_DESC_MAX: 240,
  AVATAR_DATA_URL_MAX: 15000,
  MIN_BET: 10,
  TACTICAL_SHIELD_COST: 20,
  TACTICAL_HOPE_STAR_COST: 15,
} as const;

export type ShopCategory = 'background' | 'frame' | 'avatar' | 'cover' | 'title' | 'effect' | 'other';
export type ItemRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';

export type RankTierId = 'bronze' | 'silver' | 'gold' | 'platinum' | 'olympia';

export interface SeasonHistoryEntry {
  seasonId: string;
  seasonLabel: string;
  peakTierId: RankTierId;
  peakRP: number;
  finalRP: number;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  category: ShopCategory;
  rarity?: ItemRarity;
  setTag?: string;
  exclusiveUnlock?: 'rank_olympia';
  price: number;
  imageUrl: string;
  previewGradient: string;
  accentColor: string;
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface AppSettings {
  id: string;
  announcement?: string;
  defaultBettingSec: number;
  shieldCost: number;
  hopeStarCost: number;
  soundEnabledByDefault: boolean;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  avatarId: string;
  avatarDataUrl?: string;
  frameId: string;
  activeBackgroundId: string;
  activeCoverId?: string;
  ownedBackgroundIds: string[];
  ownedFrameIds: string[];
  ownedAvatarIds?: string[];
  ownedCoverIds?: string[];
  ownedItemIds: string[];
  accumulatedCoins: number;
  totalMatches: number;
  totalWins: number;
  betWins: number;
  betTotal: number;
  lastClaimedMatchId?: string;
  // Seasonal Rank (6-Month Cycle)
  seasonId?: string;
  seasonRP?: number;
  seasonPeakRP?: number;
  claimedRankRewards?: RankTierId[];
  seasonHistory?: SeasonHistoryEntry[];
  unlockedTitles?: string[];
  activeTitle?: string;
  freeShieldCards?: number;
  // Level & Experience Points (Permanent progression)
  exp?: number;
  level?: number;
  // Multi-Tier Achievement Progress & Claims
  claimedAchievementIds?: string[];
  bestFastestBuzzesInMatch?: number;
  bestWinStreakInMatch?: number;
  bestHard30InMatch?: number;
  totalHard30Correct?: number;
  betWins100Plus?: number;
  betWins250Plus?: number;
  allInWins?: number;
  comebackWins?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GuestIdentity {
  guestId: string;
  displayName: string;
  avatarId: string;
  frameId: string;
  activeBackgroundId: string;
  activeCoverId?: string;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  avatarId: string;
  avatarDataUrl?: string;
  frameId: string;
  activeCoverId?: string;
  accumulatedCoins: number;
  totalMatches: number;
  totalWins: number;
  betWins: number;
  betTotal: number;
  seasonId?: string;
  seasonRP?: number;
  exp?: number;
  level?: number;
  activeTitle?: string;
  isPublic: boolean;
  updatedAt?: Timestamp;
}

export type RoomStatus = 'lobby' | 'playing' | 'finished';
export type RoomPhase = 'idle' | 'question' | 'betting' | 'auction_locked' | 'answer_revealed';
export type QuestionType = 'regular' | 'betting';
export type QuestionDifficulty = 1 | 2 | 3;

export interface HostQuestion {
  id: string;
  roomId: string;
  hostUid: string;
  text: string;
  answer: string;
  explanation?: string;
  category: string;
  difficulty: QuestionDifficulty;
  points: 10 | 20 | 30;
  type: QuestionType;
  used: boolean;
  orderIndex: number;
  createdAt?: Timestamp;
}

export interface GameRoom {
  roomCode: string;
  title: string;
  hostUid: string;
  hostName: string;
  status: RoomStatus;
  allowGuests: boolean;
  targetQuestions: number;
  questionsAsked: number;
  phase: RoomPhase;
  currentQuestionId?: string;
  currentQuestionText?: string;
  currentQuestionCategory?: string;
  currentQuestionDifficulty?: QuestionDifficulty;
  currentQuestionPoints?: number;
  currentQuestionType?: QuestionType;
  revealedAnswer?: string;
  revealedExplanation?: string;
  buzzerOpen: boolean;
  buzzerOpenedAtMs: number;
  bettingRoundId: string;
  bettingEndsAtMs: number;
  bettingDurationSec: number;
  auctionWinnerPlayerId?: string;
  auctionWinnerName?: string;
  auctionWinnerBet?: number;
  auctionStatus: 'none' | 'pending' | 'won' | 'lost';
  lastEventId?: string;
  lastEventType: 'none' | 'coins' | 'auction_win' | 'bet_won' | 'bet_lost' | 'tactical' | 'info';
  lastEventMessage?: string;
  lastEventDelta?: number;
  matchId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RoomPlayer {
  id: string;
  roomId: string;
  uid: string;
  displayName: string;
  avatarId: string;
  avatarDataUrl?: string;
  frameId: string;
  activeCoverId?: string;
  activeTitle?: string;
  rankTierId?: RankTierId;
  isManual: boolean;
  isGuest: boolean;
  linked: boolean;
  coins: number;
  correctCount: number;
  betWins: number;
  betTotal: number;
  // Detailed In-Match Statistics (for Achievements & Post-Match Awards)
  correct10?: number;
  correct20?: number;
  correct30?: number;
  buzzCount?: number;
  buzzTotalElapsedMs?: number;
  fastestBuzzMs?: number;
  betCoinsWon?: number;
  betCoinsLost?: number;
  tacticalUsedCount?: number;
  fastestBuzzCount?: number;
  currentStreak?: number;
  maxStreak?: number;
  hard30Correct?: number;
  betWinMaxWager?: number;
  allInWins?: number;
  midMatchRank?: number;
  shieldActive?: boolean;
  hopeStarActive?: boolean;
  lastTacticalType?: 'none' | 'shield' | 'hope_star';
  lastTacticalAtMs?: number;
  joinedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RoomBuzz {
  id: string;
  roomId: string;
  questionId: string;
  playerId: string;
  displayName: string;
  avatarId: string;
  activeTitle?: string;
  rankTierId?: RankTierId;
  elapsedMs: number;
  buzzedAtMs: number;
  createdAt?: Timestamp;
}

export interface RoomBet {
  id: string;
  roomId: string;
  bettingRoundId: string;
  playerId: string;
  displayName: string;
  avatarId: string;
  amount: number;
  placedAtMs: number;
  createdAt?: Timestamp;
}

export interface MatchResultPlayer {
  playerId: string;
  uid: string;
  displayName: string;
  avatarId: string;
  frameId: string;
  activeCoverId?: string;
  activeTitle?: string;
  rankTierId?: RankTierId;
  coins: number;
  rank: number;
  earnedRP?: number;
  earnedEXP?: number;
  correctCount: number;
  correct10?: number;
  correct20?: number;
  correct30?: number;
  betWins: number;
  betTotal: number;
  betCoinsWon?: number;
  betCoinsLost?: number;
  buzzCount?: number;
  avgBuzzMs?: number;
  fastestBuzzMs?: number;
  tacticalUsedCount?: number;
  fastestBuzzCount?: number;
  maxStreak?: number;
  hard30Correct?: number;
  betWinMaxWager?: number;
  allInWins?: number;
  comebackWin?: boolean;
}

export interface MatchRecord {
  id: string;
  roomCode: string;
  title: string;
  hostUid: string;
  hostName: string;
  questionCount: number;
  participantUids: string[];
  results: MatchResultPlayer[];
  isPublic: boolean;
  finishedAt?: Timestamp;
}

export type AppView = 'home' | 'leaderboard' | 'achievements' | 'shop' | 'guide' | 'room';
