import type { RankTierId, UserProfile } from '../types/game';

// =========================================================================
// 1. SEASONAL RANK SYSTEM (6-MONTH CYCLE — ELEVATED DIFFICULTY)
//    - Mùa 1: 01/01 – 30/06 (ID: YYYY-S1)
//    - Mùa 2: 01/07 – 31/12 (ID: YYYY-S2)
// =========================================================================

export const SEASON_OLYMPIA_FRAME_ID = 'frame_season_olympia';

export interface SeasonInfo {
  id: string;
  year: number;
  half: 1 | 2;
  label: string;
  shortLabel: string;
  dateRangeLabel: string;
  daysRemaining: number;
}

export function getCurrentSeason(now: Date = new Date()): SeasonInfo {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0..11
  const half: 1 | 2 = month < 6 ? 1 : 2;
  const id = `${year}-S${half}`;
  const endDate =
    half === 1
      ? new Date(year, 5, 30, 23, 59, 59, 999)
      : new Date(year, 11, 31, 23, 59, 59, 999);
  const msLeft = Math.max(0, endDate.getTime() - now.getTime());
  const daysRemaining = Math.max(1, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));

  return {
    id,
    year,
    half,
    label: `Mùa ${half} / ${year}`,
    shortLabel: `M${half}-${year}`,
    dateRangeLabel: half === 1 ? `01/01/${year} – 30/06/${year}` : `01/07/${year} – 31/12/${year}`,
    daysRemaining,
  };
}

export function formatSeasonLabel(seasonId: string): string {
  const m = /^(\d{4})-S([12])$/.exec(seasonId);
  if (!m) return seasonId;
  return `Mùa ${m[2]} / ${m[1]}`;
}

/**
 * Exact End-of-Match RP Formula:
 *   BaseCoins = Math.max(0, finalCoins)
 *   Multiplier:
 *     Rank 1 -> ×2.0
 *     Rank 2 -> ×1.5
 *     Rank 3 -> ×1.0
 *     Rank 4+ -> Math.max(0, 1.0 - (rankPosition - 3) * 0.2)
 *   RP = Math.round(BaseCoins * Multiplier)
 */
export function getRankMultiplier(rankPosition: number): number {
  if (rankPosition <= 1) return 2.0;
  if (rankPosition === 2) return 1.5;
  if (rankPosition === 3) return 1.0;
  const raw = 1.0 - (rankPosition - 3) * 0.2;
  return Math.max(0, Math.round(raw * 10) / 10);
}

export function calculateMatchRP(finalCoins: number, rankPosition: number): number {
  const baseCoins = Math.max(0, Math.round(finalCoins));
  const multiplier = getRankMultiplier(rankPosition);
  return Math.round(baseCoins * multiplier);
}

export interface RankTierDefinition {
  id: RankTierId;
  name: string;
  metalLabel: string;
  fullName: string;
  minRP: number;
  maxRP: number | null;
  emblemUrl: string;
  rewardCoins: number;
  rewardShieldCards: number;
  rewardTitle?: string;
  rewardFrameId?: string;
  rewardSummary: string;
  accentColor: string;
  gradientClass: string;
  badgeClass: string;
  ringClass: string;
}

export const RANK_TIERS: RankTierDefinition[] = [
  {
    id: 'bronze',
    name: 'Khởi Nguyên',
    metalLabel: '',
    fullName: 'Khởi Nguyên',
    minRP: 0,
    maxRP: 499,
    emblemUrl: '/assets/ranks/rank_bronze.png',
    rewardCoins: 30,
    rewardShieldCards: 0,
    rewardSummary: '+30 Xu',
    accentColor: '#cd7f32',
    gradientClass: 'from-amber-800 via-orange-700 to-amber-600',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-300',
    ringClass: 'ring-orange-400/70',
  },
  {
    id: 'silver',
    name: 'Học Giả',
    metalLabel: '',
    fullName: 'Học Giả',
    minRP: 500,
    maxRP: 1199,
    emblemUrl: '/assets/ranks/rank_silver.png',
    rewardCoins: 80,
    rewardShieldCards: 1,
    rewardSummary: '+80 Xu + 1 Thẻ Khiên Bảo Hộ',
    accentColor: '#94a3b8',
    gradientClass: 'from-slate-600 via-slate-500 to-sky-500',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    ringClass: 'ring-slate-300/80',
  },
  {
    id: 'gold',
    name: 'Hiền Triết',
    metalLabel: '',
    fullName: 'Hiền Triết',
    minRP: 1200,
    maxRP: 2199,
    emblemUrl: '/assets/ranks/rank_gold.png',
    rewardCoins: 150,
    rewardShieldCards: 0,
    rewardTitle: 'Hiền Triết Mùa',
    rewardSummary: '+150 Xu + Danh hiệu "Hiền Triết Mùa"',
    accentColor: '#eab308',
    gradientClass: 'from-amber-600 via-yellow-500 to-amber-400',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    ringClass: 'ring-amber-400/80',
  },
  {
    id: 'platinum',
    name: 'Á Thần',
    metalLabel: '',
    fullName: 'Á Thần',
    minRP: 2200,
    maxRP: 3499,
    emblemUrl: '/assets/ranks/rank_platinum.png',
    rewardCoins: 250,
    rewardShieldCards: 0,
    rewardTitle: 'Á Thần Tri Thức',
    rewardSummary: '+250 Xu + Danh hiệu "Á Thần Tri Thức"',
    accentColor: '#38bdf8',
    gradientClass: 'from-indigo-700 via-sky-500 to-cyan-400',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
    ringClass: 'ring-sky-400/80',
  },
  {
    id: 'olympia',
    name: 'Đỉnh Olympia',
    metalLabel: '',
    fullName: 'Đỉnh Olympia',
    minRP: 3500,
    maxRP: null,
    emblemUrl: '/assets/ranks/rank_olympia.png',
    rewardCoins: 450,
    rewardShieldCards: 0,
    rewardFrameId: SEASON_OLYMPIA_FRAME_ID,
    rewardSummary: '+450 Xu + Khung Avatar Nguyệt Quế Mùa (Độc quyền)',
    accentColor: '#f59e0b',
    gradientClass: 'from-indigo-900 via-amber-500 to-yellow-300',
    badgeClass: 'bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-200 text-amber-950 border-amber-400',
    ringClass: 'ring-amber-300',
  },
];

export function getRankTierById(tierId: RankTierId | undefined): RankTierDefinition {
  return RANK_TIERS.find((t) => t.id === tierId) ?? RANK_TIERS[0];
}

export function getRankTierForRP(rp: number): RankTierDefinition {
  const safeRP = Math.max(0, Math.round(rp || 0));
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (safeRP >= RANK_TIERS[i].minRP) return RANK_TIERS[i];
  }
  return RANK_TIERS[0];
}

export function getNextRankTier(rp: number): RankTierDefinition | null {
  const current = getRankTierForRP(rp);
  const idx = RANK_TIERS.findIndex((t) => t.id === current.id);
  if (idx < 0 || idx >= RANK_TIERS.length - 1) return null;
  return RANK_TIERS[idx + 1];
}

export function getEffectiveSeasonRP(profile: UserProfile | null, currentSeasonId?: string): number {
  if (!profile) return 0;
  const activeId = currentSeasonId ?? getCurrentSeason().id;
  if (profile.seasonId && profile.seasonId !== activeId) return 0;
  return Math.max(0, profile.seasonRP ?? 0);
}

// =========================================================================
// 1B. PERMANENT LEVEL & EXP SYSTEM
//     - Match EXP: +100 (hoàn thành trận) + 15 * câu đúng + 50 (nếu Top 3)
//     - Level L -> L+1 cần: 200 + (L - 1) * 100 EXP
//     - Quà lên cấp tự động: +50 Xu/cấp, mốc chia hết 5 (+150 Xu), mốc chia hết 10 (+300 Xu)
// =========================================================================

export interface LevelProgressInfo {
  level: number;
  totalExp: number;
  currentLevelExp: number;
  nextLevelExp: number;
  progressPct: number;
}

export function calculateMatchEXP(correctCount: number, rankPosition: number): number {
  const safeCorrect = Math.max(0, Math.round(correctCount || 0));
  const top3Bonus = rankPosition >= 1 && rankPosition <= 3 ? 50 : 0;
  return 100 + safeCorrect * 15 + top3Bonus;
}

export function getExpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 200 + (safeLevel - 1) * 100;
}

export function getLevelFromTotalExp(totalExp: number): LevelProgressInfo {
  const safeExp = Math.max(0, Math.round(totalExp || 0));
  let level = 1;
  let remaining = safeExp;
  while (level < 200) {
    const needed = getExpRequiredForLevel(level);
    if (remaining < needed) {
      return {
        level,
        totalExp: safeExp,
        currentLevelExp: remaining,
        nextLevelExp: needed,
        progressPct: Math.min(100, Math.round((remaining / needed) * 100)),
      };
    }
    remaining -= needed;
    level += 1;
  }
  return {
    level: 200,
    totalExp: safeExp,
    currentLevelExp: 0,
    nextLevelExp: getExpRequiredForLevel(200),
    progressPct: 100,
  };
}

export function getLevelUpCoinReward(reachedLevel: number): number {
  if (reachedLevel <= 1) return 0;
  if (reachedLevel % 10 === 0) return 300;
  if (reachedLevel % 5 === 0) return 150;
  return 50;
}

export function calculateLevelUpBonusCoins(oldLevel: number, newLevel: number): number {
  if (newLevel <= oldLevel) return 0;
  let total = 0;
  for (let lv = oldLevel + 1; lv <= newLevel; lv++) {
    total += getLevelUpCoinReward(lv);
  }
  return total;
}

export function formatPlayerIdentityText(
  displayName: string,
  rankTierId?: RankTierId,
  activeTitle?: string,
): string {
  const tier = getRankTierById(rankTierId);
  const titlePart = activeTitle?.trim() ? ` — ${activeTitle.trim()}` : '';
  return `[${tier.name}] ${displayName}${titlePart}`;
}

// =========================================================================
// 2. MULTI-TIER ACHIEVEMENT SYSTEM (5 GROUPS · 20 MILESTONES)
// =========================================================================

export type AchievementGroupId = 'dedication' | 'glory' | 'speed_streak' | 'hard_expert' | 'betting_clutch';

export interface AchievementGroupMeta {
  id: AchievementGroupId;
  title: string;
  subtitle: string;
  accentClass: string;
}

export const ACHIEVEMENT_GROUPS: AchievementGroupMeta[] = [
  {
    id: 'dedication',
    title: 'Chuyên Cần',
    subtitle: 'Số trận đã hoàn thành trên hành trình chinh phục Olympia',
    accentClass: 'from-sky-500 to-indigo-600',
  },
  {
    id: 'glory',
    title: 'Vinh Quang',
    subtitle: 'Số lần bước lên bục vinh quang Top 1 chung cuộc',
    accentClass: 'from-amber-500 to-yellow-600',
  },
  {
    id: 'speed_streak',
    title: 'Tốc Độ & Chuỗi Thắng',
    subtitle: 'Kỷ lục bấm chuông thần tốc và chuỗi trả lời đúng liên tiếp trong 1 trận',
    accentClass: 'from-violet-500 to-fuchsia-600',
  },
  {
    id: 'hard_expert',
    title: 'Chuyên Gia Câu Khó',
    subtitle: 'Bản lĩnh chinh phục các câu hỏi Cấp độ 3 mức thưởng 30 Xu',
    accentClass: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'betting_clutch',
    title: 'Đấu Trí & Cá Cược',
    subtitle: 'Bản lĩnh đấu giá Tricky Yes/No, All-in và những pha lội ngược dòng',
    accentClass: 'from-rose-500 to-orange-600',
  },
];

export interface AchievementDefinition {
  id: string;
  groupId: AchievementGroupId;
  title: string;
  tierRoman: string;
  description: string;
  target: number;
  unitLabel: string;
  rewardCoins: number;
  getCurrentValue: (profile: UserProfile | null) => number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  // Nhóm 1: Chuyên Cần (Số trận đã hoàn thành)
  {
    id: 'ach_matches_1',
    groupId: 'dedication',
    title: 'Bước Chân Đầu Tiên',
    tierRoman: 'I',
    description: 'Hoàn thành 1 trận đấu bất kỳ trong Đấu trường Olympia.',
    target: 1,
    unitLabel: 'trận',
    rewardCoins: 50,
    getCurrentValue: (p) => p?.totalMatches ?? 0,
  },
  {
    id: 'ach_matches_5',
    groupId: 'dedication',
    title: 'Khách Quen Quán Cà Phê',
    tierRoman: 'II',
    description: 'Hoàn thành 5 trận đấu tích luỹ.',
    target: 5,
    unitLabel: 'trận',
    rewardCoins: 80,
    getCurrentValue: (p) => p?.totalMatches ?? 0,
  },
  {
    id: 'ach_matches_15',
    groupId: 'dedication',
    title: 'Cư Dân Đỉnh Olympia',
    tierRoman: 'III',
    description: 'Hoàn thành 15 trận đấu tích luỹ.',
    target: 15,
    unitLabel: 'trận',
    rewardCoins: 150,
    getCurrentValue: (p) => p?.totalMatches ?? 0,
  },
  {
    id: 'ach_matches_30',
    groupId: 'dedication',
    title: 'Huyền Thoại Bất Tử',
    tierRoman: 'IV',
    description: 'Hoàn thành 30 trận đấu tích luỹ.',
    target: 30,
    unitLabel: 'trận',
    rewardCoins: 300,
    getCurrentValue: (p) => p?.totalMatches ?? 0,
  },

  // Nhóm 2: Vinh Quang (Số lần đạt Top 1 chung cuộc)
  {
    id: 'ach_wins_1',
    groupId: 'glory',
    title: 'Nhà Vô Địch',
    tierRoman: 'I',
    description: 'Đạt Top 1 chung cuộc 1 lần.',
    target: 1,
    unitLabel: 'lần Top 1',
    rewardCoins: 100,
    getCurrentValue: (p) => p?.totalWins ?? 0,
  },
  {
    id: 'ach_wins_5',
    groupId: 'glory',
    title: 'Thống Trị Tuyệt Đối',
    tierRoman: 'II',
    description: 'Đạt Top 1 chung cuộc 5 lần.',
    target: 5,
    unitLabel: 'lần Top 1',
    rewardCoins: 250,
    getCurrentValue: (p) => p?.totalWins ?? 0,
  },
  {
    id: 'ach_wins_10',
    groupId: 'glory',
    title: 'Độc Cô Cầu Bại',
    tierRoman: 'III',
    description: 'Đạt Top 1 chung cuộc 10 lần.',
    target: 10,
    unitLabel: 'lần Top 1',
    rewardCoins: 500,
    getCurrentValue: (p) => p?.totalWins ?? 0,
  },
  {
    id: 'ach_wins_20',
    groupId: 'glory',
    title: 'Vị Thần Trên Đỉnh Olympia',
    tierRoman: 'IV',
    description: 'Đạt Top 1 chung cuộc 20 lần.',
    target: 20,
    unitLabel: 'lần Top 1',
    rewardCoins: 1000,
    getCurrentValue: (p) => p?.totalWins ?? 0,
  },

  // Nhóm 3: Tốc Độ & Chuỗi Thắng (Trong 1 trận)
  {
    id: 'ach_buzz_5',
    groupId: 'speed_streak',
    title: 'Tia Chớp Bấm Chuông I',
    tierRoman: 'I',
    description: 'Bấm chuông nhanh nhất (Top 1 chuông) và trả lời đúng 5 lần trong 1 trận.',
    target: 5,
    unitLabel: 'lần/trận',
    rewardCoins: 60,
    getCurrentValue: (p) => p?.bestFastestBuzzesInMatch ?? 0,
  },
  {
    id: 'ach_buzz_10',
    groupId: 'speed_streak',
    title: 'Tia Chớp Bấm Chuông II',
    tierRoman: 'II',
    description: 'Bấm chuông nhanh nhất và trả lời đúng 10 lần trong 1 trận.',
    target: 10,
    unitLabel: 'lần/trận',
    rewardCoins: 120,
    getCurrentValue: (p) => p?.bestFastestBuzzesInMatch ?? 0,
  },
  {
    id: 'ach_streak_5',
    groupId: 'speed_streak',
    title: 'Chuỗi Bất Bại I',
    tierRoman: 'I',
    description: 'Trả lời đúng liên tiếp 5 câu trong 1 trận đấu.',
    target: 5,
    unitLabel: 'câu liên tiếp',
    rewardCoins: 80,
    getCurrentValue: (p) => p?.bestWinStreakInMatch ?? 0,
  },
  {
    id: 'ach_streak_10',
    groupId: 'speed_streak',
    title: 'Chuỗi Bất Bại II',
    tierRoman: 'II',
    description: 'Trả lời đúng liên tiếp 10 câu trong 1 trận đấu.',
    target: 10,
    unitLabel: 'câu liên tiếp',
    rewardCoins: 180,
    getCurrentValue: (p) => p?.bestWinStreakInMatch ?? 0,
  },

  // Nhóm 4: Chuyên Gia Câu Khó (Mức 30 Xu)
  {
    id: 'ach_hard_3',
    groupId: 'hard_expert',
    title: 'Bách Khoa Toàn Thư I',
    tierRoman: 'I',
    description: 'Trả lời đúng 3 câu mức 30 Xu trong cùng 1 trận đấu.',
    target: 3,
    unitLabel: 'câu 30 xu/trận',
    rewardCoins: 100,
    getCurrentValue: (p) => p?.bestHard30InMatch ?? 0,
  },
  {
    id: 'ach_hard_6',
    groupId: 'hard_expert',
    title: 'Bách Khoa Toàn Thư II',
    tierRoman: 'II',
    description: 'Trả lời đúng 6 câu mức 30 Xu trong cùng 1 trận đấu.',
    target: 6,
    unitLabel: 'câu 30 xu/trận',
    rewardCoins: 220,
    getCurrentValue: (p) => p?.bestHard30InMatch ?? 0,
  },
  {
    id: 'ach_hard_50',
    groupId: 'hard_expert',
    title: 'Bộ Não Siêu Việt',
    tierRoman: 'III',
    description: 'Tích luỹ trả lời đúng tổng cộng 50 câu mức 30 Xu qua các trận.',
    target: 50,
    unitLabel: 'câu 30 xu',
    rewardCoins: 350,
    getCurrentValue: (p) => p?.totalHard30Correct ?? 0,
  },

  // Nhóm 5: Đấu Trí & Cá Cược (Tricky Yes/No)
  {
    id: 'ach_bet_100',
    groupId: 'betting_clutch',
    title: 'Tay Cược Bản Lĩnh',
    tierRoman: 'I',
    description: 'Thắng 1 câu Cá cược Tricky Yes/No với mức cược từ 100 Xu trở lên.',
    target: 1,
    unitLabel: 'lần',
    rewardCoins: 120,
    getCurrentValue: (p) => p?.betWins100Plus ?? 0,
  },
  {
    id: 'ach_bet_250',
    groupId: 'betting_clutch',
    title: 'Vua Sòng Bạc',
    tierRoman: 'II',
    description: 'Thắng 1 câu Cá cược Tricky Yes/No với mức cược từ 250 Xu trở lên.',
    target: 1,
    unitLabel: 'lần',
    rewardCoins: 250,
    getCurrentValue: (p) => p?.betWins250Plus ?? 0,
  },
  {
    id: 'ach_allin_1',
    groupId: 'betting_clutch',
    title: 'Tất Tay (All-in) I',
    tierRoman: 'I',
    description: 'Cược toàn bộ số xu hiện có (từ 50 Xu trở lên) và trả lời ĐÚNG 1 lần.',
    target: 1,
    unitLabel: 'lần All-in',
    rewardCoins: 150,
    getCurrentValue: (p) => p?.allInWins ?? 0,
  },
  {
    id: 'ach_allin_3',
    groupId: 'betting_clutch',
    title: 'Tất Tay (All-in) II',
    tierRoman: 'II',
    description: 'Chiến thắng Tất Tay (All-in ≥ 50 Xu) thành công 3 lần.',
    target: 3,
    unitLabel: 'lần All-in',
    rewardCoins: 350,
    getCurrentValue: (p) => p?.allInWins ?? 0,
  },
  {
    id: 'ach_comeback',
    groupId: 'betting_clutch',
    title: 'Cú Lội Ngược Dòng',
    tierRoman: '★',
    description: 'Đứng từ hạng 4 trở xuống ở nửa đầu trận nhưng bứt phá lên Top 1 chung cuộc.',
    target: 1,
    unitLabel: 'lần',
    rewardCoins: 180,
    getCurrentValue: (p) => p?.comebackWins ?? 0,
  },
];

export function countClaimableRankRewards(profile: UserProfile | null): number {
  if (!profile) return 0;
  const rp = getEffectiveSeasonRP(profile);
  const claimed = new Set(profile.claimedRankRewards ?? []);
  return RANK_TIERS.filter((tier) => rp >= tier.minRP && !claimed.has(tier.id)).length;
}

export function countClaimableAchievements(profile: UserProfile | null): number {
  if (!profile) return 0;
  const claimed = new Set(profile.claimedAchievementIds ?? []);
  return ACHIEVEMENTS.filter(
    (ach) => ach.getCurrentValue(profile) >= ach.target && !claimed.has(ach.id),
  ).length;
}
