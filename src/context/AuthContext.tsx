import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getRedirectResult, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase/config';
import { DEFAULT_SHOP_ITEMS } from '../data/catalog';
import {
  ACHIEVEMENTS,
  RANK_TIERS,
  calculateLevelUpBonusCoins,
  calculateMatchEXP,
  calculateMatchRP,
  countClaimableAchievements,
  countClaimableRankRewards,
  formatSeasonLabel,
  getCurrentSeason,
  getEffectiveSeasonRP,
  getLevelFromTotalExp,
  getRankTierForRP,
  type LevelProgressInfo,
  type RankTierDefinition,
  type SeasonInfo,
} from '../data/progression';
import {
  ADMIN_EMAIL,
  LIMITS,
  type AppSettings,
  type GuestIdentity,
  type MatchRecord,
  type RankTierId,
  type SeasonHistoryEntry,
  type ShopItem,
  type UserProfile,
} from '../types/game';
import { detectInAppBrowser, mapAuthErrorToVietnamese } from '../utils/inAppBrowser';

export interface AuthNotice {
  title: string;
  message: string;
  suggestExternalBrowser: boolean;
  inAppName?: string;
}

const GUEST_STORAGE_KEY = 'olympia_guest_identity_v1';

const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 'global',
  announcement: '',
  defaultBettingSec: 18,
  shieldCost: LIMITS.TACTICAL_SHIELD_COST,
  hopeStarCost: LIMITS.TACTICAL_HOPE_STAR_COST,
  soundEnabledByDefault: true,
  updatedBy: ADMIN_EMAIL,
};

function loadOrCreateGuest(): GuestIdentity {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GuestIdentity;
      if (parsed.guestId && parsed.displayName) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const fresh: GuestIdentity = {
    guestId: `guest_${Date.now().toString(36)}_${suffix}`,
    displayName: `Khách ${suffix}`,
    avatarId: 'av_crystal',
    frameId: 'frame_pearl',
    activeBackgroundId: 'bg_olympia_celestial',
    activeCoverId: 'cover_olympia_sunset',
  };
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // ignore
  }
  return fresh;
}

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  guest: GuestIdentity;
  isGuestMode: boolean;
  isAdmin: boolean;
  shopItems: ShopItem[];
  appSettings: AppSettings;
  activeBackground: ShopItem;
  activeCover: ShopItem;
  currentDisplayName: string;
  currentAvatarId: string;
  currentAvatarDataUrl: string;
  currentFrameId: string;
  currentCoverId: string;
  currentTitle: string;
  accumulatedCoins: number;
  currentSeason: SeasonInfo;
  effectiveSeasonRP: number;
  currentRankTier: RankTierDefinition;
  levelInfo: LevelProgressInfo;
  freeShieldCards: number;
  claimableRankCount: number;
  claimableAchievementCount: number;
  isItemOwned: (item: ShopItem) => boolean;
  authNotice: AuthNotice | null;
  clearAuthNotice: () => void;
  signInGoogle: (options?: { force?: boolean }) => Promise<void>;
  signOutUser: () => Promise<void>;
  updateProfileSettings: (updates: {
    displayName: string;
    avatarId: string;
    avatarDataUrl?: string;
    frameId: string;
    activeBackgroundId?: string;
    activeCoverId?: string;
    activeTitle?: string;
  }) => Promise<void>;
  equipTitle: (title: string) => Promise<void>;
  purchaseShopItem: (item: ShopItem) => Promise<{ ok: boolean; message: string }>;
  equipShopItem: (item: ShopItem) => Promise<void>;
  claimMatchRewards: (match: MatchRecord) => Promise<{
    claimed: boolean;
    alreadyClaimed?: boolean;
    coinsEarned: number;
    levelUpBonusCoins: number;
    earnedRP: number;
    earnedEXP: number;
    leveledUpTo: number | null;
    error?: string;
  }>;
  claimRankReward: (tierId: RankTierId) => Promise<{ ok: boolean; message: string }>;
  claimAchievement: (achievementId: string) => Promise<{ ok: boolean; message: string; rewardCoins: number }>;
  consumeFreeShieldCard: () => Promise<boolean>;
  adminSaveShopItem: (item: Omit<ShopItem, 'updatedBy' | 'updatedAt'>) => Promise<void>;
  adminDeleteShopItem: (itemId: string) => Promise<void>;
  adminSeedDefaultShop: () => Promise<void>;
  adminSaveAppSettings: (settings: Omit<AppSettings, 'id' | 'updatedBy' | 'updatedAt'>) => Promise<void>;
  adminDeleteMatch: (matchId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [guest, setGuest] = useState<GuestIdentity>(() => loadOrCreateGuest());
  const [firestoreShopItems, setFirestoreShopItems] = useState<ShopItem[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(null);
  const rolloverAttemptedRef = useRef<string>('');

  const currentSeason = useMemo(() => getCurrentSeason(), []);

  const isAdmin = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  // Subscribe to Firebase Auth & cleanly consume any pending redirect result without crashing
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code && code !== 'auth/no-auth-event') {
        console.warn('getRedirectResult notice:', code);
      }
    });
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setAuthNotice(null);
      } else {
        setProfile(null);
      }
    });
    return unsub;
  }, []);

  // Ensure UserProfile & public LeaderboardEntry exist, then subscribe to UserProfile
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !firebaseUser.email) return;
    const uid = firebaseUser.uid;
    const email = firebaseUser.email;
    let active = true;

    const ensureUserDoc = async () => {
      const userRef = doc(db, 'users', uid);
      const lbRef = doc(db, 'leaderboard', uid);
      try {
        const [snap, lbSnap] = await Promise.all([getDoc(userRef), getDoc(lbRef)]);
        if (!snap.exists() && active) {
          const initialName = (firebaseUser.displayName || email.split('@')[0] || 'Nhà leo núi')
            .trim()
            .slice(0, LIMITS.DISPLAY_NAME_MAX);
          const batch = writeBatch(db);
          batch.set(userRef, {
            uid,
            email,
            displayName: initialName,
            avatarId: 'av_laurel',
            avatarDataUrl: '',
            frameId: 'frame_pearl',
            activeBackgroundId: 'bg_olympia_celestial',
            activeCoverId: 'cover_olympia_sunset',
            ownedBackgroundIds: ['bg_olympia_celestial'],
            ownedFrameIds: ['frame_pearl'],
            ownedAvatarIds: [],
            ownedCoverIds: ['cover_olympia_sunset'],
            ownedItemIds: [],
            accumulatedCoins: 0,
            totalMatches: 0,
            totalWins: 0,
            betWins: 0,
            betTotal: 0,
            seasonId: currentSeason.id,
            seasonRP: 0,
            seasonPeakRP: 0,
            claimedRankRewards: [],
            seasonHistory: [],
            unlockedTitles: [],
            activeTitle: '',
            freeShieldCards: 0,
            exp: 0,
            level: 1,
            claimedAchievementIds: [],
            bestFastestBuzzesInMatch: 0,
            bestWinStreakInMatch: 0,
            bestHard30InMatch: 0,
            totalHard30Correct: 0,
            betWins100Plus: 0,
            betWins250Plus: 0,
            allInWins: 0,
            comebackWins: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(lbRef, {
            uid,
            displayName: initialName,
            avatarId: 'av_laurel',
            avatarDataUrl: '',
            frameId: 'frame_pearl',
            activeCoverId: 'cover_olympia_sunset',
            accumulatedCoins: 0,
            totalMatches: 0,
            totalWins: 0,
            betWins: 0,
            betTotal: 0,
            seasonId: currentSeason.id,
            seasonRP: 0,
            exp: 0,
            level: 1,
            activeTitle: '',
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } else if (snap.exists() && !lbSnap.exists() && active) {
          // Repair missing leaderboard entry on legacy accounts so coin/rank/shop batches never fail with NOT_FOUND
          const p = snap.data() as UserProfile;
          const lv = getLevelFromTotalExp(p.exp ?? 0);
          await setDoc(lbRef, {
            uid,
            displayName: (p.displayName || 'Nhà leo núi').slice(0, LIMITS.DISPLAY_NAME_MAX),
            avatarId: p.avatarId || 'av_laurel',
            avatarDataUrl: (p.avatarDataUrl || '').slice(0, LIMITS.AVATAR_DATA_URL_MAX),
            frameId: p.frameId || 'frame_pearl',
            activeCoverId: p.activeCoverId || 'cover_olympia_sunset',
            accumulatedCoins: Math.max(0, p.accumulatedCoins ?? 0),
            totalMatches: Math.max(0, p.totalMatches ?? 0),
            totalWins: Math.max(0, p.totalWins ?? 0),
            betWins: Math.max(0, Math.min(p.betWins ?? 0, p.betTotal ?? 0)),
            betTotal: Math.max(0, p.betTotal ?? 0),
            seasonId: p.seasonId || currentSeason.id,
            seasonRP: Math.max(0, p.seasonRP ?? 0),
            exp: Math.max(0, p.exp ?? 0),
            level: lv.level,
            activeTitle: (p.activeTitle || '').slice(0, 60),
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn('ensureUserDoc notice:', err);
      }
    };

    void ensureUserDoc();

    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      },
    );

    return () => {
      active = false;
      unsub();
    };
  }, [authReady, firebaseUser?.uid, firebaseUser?.email, firebaseUser?.displayName, currentSeason.id]);

  // Automatic 6-month Season Rollover: archives previous peak badge and resets seasonRP to 0
  useEffect(() => {
    if (!firebaseUser?.uid || !profile) return;
    if (profile.seasonId === currentSeason.id) return;
    const rolloverKey = `${firebaseUser.uid}_${currentSeason.id}`;
    if (rolloverAttemptedRef.current === rolloverKey) return;
    rolloverAttemptedRef.current = rolloverKey;

    const runRollover = async () => {
      const prevSeasonId = profile.seasonId;
      const prevRP = Math.max(0, profile.seasonRP ?? 0);
      const prevPeakRP = Math.max(prevRP, profile.seasonPeakRP ?? 0);
      const existingHistory = Array.isArray(profile.seasonHistory) ? profile.seasonHistory : [];

      let nextHistory: SeasonHistoryEntry[] = existingHistory;
      if (prevSeasonId && prevSeasonId !== currentSeason.id && (prevPeakRP > 0 || prevRP > 0)) {
        const alreadyArchived = existingHistory.some((h) => h.seasonId === prevSeasonId);
        if (!alreadyArchived) {
          const peakTier = getRankTierForRP(prevPeakRP);
          nextHistory = [
            {
              seasonId: prevSeasonId,
              seasonLabel: formatSeasonLabel(prevSeasonId),
              peakTierId: peakTier.id,
              peakRP: prevPeakRP,
              finalRP: prevRP,
            },
            ...existingHistory,
          ].slice(0, 30);
        }
      }

      const lbRef = doc(db, 'leaderboard', firebaseUser.uid);
      const lbSnap = await getDoc(lbRef).catch(() => null);
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', firebaseUser.uid), {
        seasonId: currentSeason.id,
        seasonRP: 0,
        seasonPeakRP: 0,
        claimedRankRewards: [],
        seasonHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });
      if (lbSnap?.exists()) {
        batch.update(lbRef, {
          seasonId: currentSeason.id,
          seasonRP: 0,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        console.warn('Season rollover notice:', err);
      }
    };

    void runRollover();
  }, [firebaseUser?.uid, profile, currentSeason.id]);

  // Subscribe to live Shop items (Tyler's price/item overrides sync in real time to all users)
  useEffect(() => {
    if (!authReady) return;
    const shopRef = collection(db, 'shopItems');
    const q = isAdmin
      ? query(shopRef, limit(200))
      : query(shopRef, where('isActive', '==', true), limit(200));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: ShopItem[] = [];
        snap.forEach((docSnap) => {
          items.push(docSnap.data() as ShopItem);
        });
        setFirestoreShopItems(items);
      },
      (err) => {
        console.warn('Shop listener notice:', err.message);
      },
    );
    return unsub;
  }, [authReady, isAdmin]);

  // Subscribe to global AppSettings
  useEffect(() => {
    if (!authReady) return;
    const unsub = onSnapshot(
      doc(db, 'appSettings', 'global'),
      (snap) => {
        if (snap.exists()) {
          setAppSettings(snap.data() as AppSettings);
        }
      },
      () => {
        // fallback silently to defaults
      },
    );
    return unsub;
  }, [authReady]);

  // Merge Firestore items over DEFAULT_SHOP_ITEMS so Tyler's custom prices & new items apply live
  const shopItems = useMemo(() => {
    const merged = new Map<string, ShopItem>();
    for (const item of DEFAULT_SHOP_ITEMS) {
      merged.set(item.id, item);
    }
    for (const item of firestoreShopItems) {
      const base = merged.get(item.id);
      merged.set(item.id, {
        ...base,
        ...item,
        rarity: item.rarity ?? base?.rarity ?? 'Common',
        setTag: item.setTag ?? base?.setTag,
        exclusiveUnlock: item.exclusiveUnlock ?? base?.exclusiveUnlock,
      });
    }
    return Array.from(merged.values())
      .filter((item) => isAdmin || item.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [firestoreShopItems, isAdmin]);

  const activeBackgroundId = profile?.activeBackgroundId ?? guest.activeBackgroundId ?? 'bg_olympia_celestial';
  const activeBackground = useMemo(() => {
    return (
      shopItems.find((i) => i.category === 'background' && i.id === activeBackgroundId) ??
      DEFAULT_SHOP_ITEMS[0]
    );
  }, [shopItems, activeBackgroundId]);

  const currentCoverId = profile?.activeCoverId ?? guest.activeCoverId ?? 'cover_olympia_sunset';
  const activeCover = useMemo(() => {
    return (
      shopItems.find((i) => i.category === 'cover' && i.id === currentCoverId) ??
      shopItems.find((i) => i.category === 'cover') ??
      DEFAULT_SHOP_ITEMS.find((i) => i.category === 'cover')!
    );
  }, [shopItems, currentCoverId]);

  const effectiveSeasonRP = useMemo(
    () => getEffectiveSeasonRP(profile, currentSeason.id),
    [profile, currentSeason.id],
  );
  const currentRankTier = useMemo(() => getRankTierForRP(effectiveSeasonRP), [effectiveSeasonRP]);
  const levelInfo = useMemo(() => getLevelFromTotalExp(profile?.exp ?? 0), [profile?.exp]);
  const claimableRankCount = useMemo(() => countClaimableRankRewards(profile), [profile]);
  const claimableAchievementCount = useMemo(() => countClaimableAchievements(profile), [profile]);

  // Exclusive Top-Rank Frame can ONLY be owned by unlocking it via Rank Đỉnh Olympia (3.500+ RP)
  const isItemOwned = useCallback(
    (item: ShopItem): boolean => {
      if (item.exclusiveUnlock === 'rank_olympia') {
        return Boolean(profile?.ownedFrameIds?.includes(item.id));
      }
      if (isAdmin) return true;
      if (item.isDefault || item.price === 0) return true;
      if (!profile) return false;
      if (item.category === 'background') return profile.ownedBackgroundIds.includes(item.id);
      if (item.category === 'frame') return profile.ownedFrameIds.includes(item.id);
      if (item.category === 'avatar') return (profile.ownedAvatarIds ?? []).includes(item.id);
      if (item.category === 'cover') return (profile.ownedCoverIds ?? ['cover_olympia_sunset']).includes(item.id);
      return profile.ownedItemIds.includes(item.id);
    },
    [isAdmin, profile],
  );

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const signInGoogle = useCallback(async (options?: { force?: boolean }) => {
    const inApp = detectInAppBrowser();
    if (inApp.isInApp && !options?.force) {
      setAuthNotice({
        title: 'Mở bằng Safari / Chrome để đăng nhập Google',
        message: `Trình duyệt nhúng của ${inApp.appName} thường chặn hoặc làm mất phiên đăng nhập Google ("missing initial state"). Hãy mở liên kết này bằng Safari hoặc Chrome để đăng nhập mượt mà, hoặc tiếp tục Chơi nhanh (Guest) ngay bây giờ.`,
        suggestExternalBrowser: true,
        inAppName: inApp.appName,
      });
      return;
    }

    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const mapped = mapAuthErrorToVietnamese(err);
      // Silent close when user intentionally closed the Google popup window
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthNotice({
        ...mapped,
        inAppName: inApp.isInApp ? inApp.appName : undefined,
      });
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const updateProfileSettings = useCallback(
    async (updates: {
      displayName: string;
      avatarId: string;
      avatarDataUrl?: string;
      frameId: string;
      activeBackgroundId?: string;
      activeCoverId?: string;
      activeTitle?: string;
    }) => {
      const cleanName = updates.displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Nhà leo núi';
      const cleanAvatarData = (updates.avatarDataUrl ?? '').slice(0, LIMITS.AVATAR_DATA_URL_MAX);

      if (!firebaseUser || !profile) {
        const nextGuest: GuestIdentity = {
          ...guest,
          displayName: cleanName,
          avatarId: updates.avatarId.startsWith('av_') ? updates.avatarId : 'av_crystal',
          frameId: 'frame_pearl',
          activeBackgroundId: 'bg_olympia_celestial',
          activeCoverId: 'cover_olympia_sunset',
        };
        setGuest(nextGuest);
        try {
          localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(nextGuest));
        } catch {
          // ignore
        }
        return;
      }

      const nextBgCandidate = updates.activeBackgroundId ?? profile.activeBackgroundId;
      const ownedBg = isAdmin || profile.ownedBackgroundIds.includes(nextBgCandidate)
        ? nextBgCandidate
        : profile.activeBackgroundId;

      const isExclusiveFrame = updates.frameId === 'frame_season_olympia';
      const ownedFrame =
        profile.ownedFrameIds.includes(updates.frameId) || (isAdmin && !isExclusiveFrame)
          ? updates.frameId
          : profile.frameId;

      const ownedAvatars = profile.ownedAvatarIds ?? [];
      const ownedAvatar =
        isAdmin || updates.avatarId.startsWith('av_') || ownedAvatars.includes(updates.avatarId)
          ? updates.avatarId
          : profile.avatarId;

      const nextCoverCandidate = updates.activeCoverId ?? profile.activeCoverId ?? 'cover_olympia_sunset';
      const ownedCovers = profile.ownedCoverIds ?? ['cover_olympia_sunset'];
      const ownedCover =
        isAdmin || nextCoverCandidate === 'cover_olympia_sunset' || ownedCovers.includes(nextCoverCandidate)
          ? nextCoverCandidate
          : (profile.activeCoverId ?? 'cover_olympia_sunset');

      const unlockedTitles = profile.unlockedTitles ?? [];
      const nextTitleCandidate = updates.activeTitle !== undefined ? updates.activeTitle : (profile.activeTitle ?? '');
      const validTitle =
        nextTitleCandidate === '' || isAdmin || unlockedTitles.includes(nextTitleCandidate)
          ? nextTitleCandidate.slice(0, 60)
          : (profile.activeTitle ?? '');

      const batch = writeBatch(db);
      batch.update(doc(db, 'users', firebaseUser.uid), {
        displayName: cleanName,
        avatarId: ownedAvatar,
        avatarDataUrl: cleanAvatarData,
        frameId: ownedFrame,
        activeBackgroundId: ownedBg,
        activeCoverId: ownedCover,
        activeTitle: validTitle,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'leaderboard', firebaseUser.uid), {
        displayName: cleanName,
        avatarId: ownedAvatar,
        avatarDataUrl: cleanAvatarData,
        frameId: ownedFrame,
        activeCoverId: ownedCover,
        activeTitle: validTitle,
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [firebaseUser, profile, guest, isAdmin],
  );

  const equipTitle = useCallback(
    async (title: string) => {
      if (!firebaseUser || !profile) return;
      const unlocked = profile.unlockedTitles ?? [];
      if (title !== '' && !isAdmin && !unlocked.includes(title)) return;
      const cleanTitle = title.slice(0, 60);
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', firebaseUser.uid), {
        activeTitle: cleanTitle,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'leaderboard', firebaseUser.uid), {
        activeTitle: cleanTitle,
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [firebaseUser, profile, isAdmin],
  );

  const equipShopItem = useCallback(
    async (item: ShopItem): Promise<void> => {
      if (!firebaseUser || !profile) return;
      if (!isItemOwned(item)) return;

      const batch = writeBatch(db);
      const userRef = doc(db, 'users', firebaseUser.uid);
      const lbRef = doc(db, 'leaderboard', firebaseUser.uid);

      if (item.category === 'background') {
        batch.update(userRef, {
          activeBackgroundId: item.id,
          updatedAt: serverTimestamp(),
        });
      } else if (item.category === 'frame') {
        batch.update(userRef, {
          frameId: item.id,
          updatedAt: serverTimestamp(),
        });
        batch.update(lbRef, {
          frameId: item.id,
          updatedAt: serverTimestamp(),
        });
      } else if (item.category === 'avatar') {
        batch.update(userRef, {
          avatarId: item.id,
          avatarDataUrl: '',
          updatedAt: serverTimestamp(),
        });
        batch.update(lbRef, {
          avatarId: item.id,
          avatarDataUrl: '',
          updatedAt: serverTimestamp(),
        });
      } else if (item.category === 'cover') {
        batch.update(userRef, {
          activeCoverId: item.id,
          updatedAt: serverTimestamp(),
        });
        batch.update(lbRef, {
          activeCoverId: item.id,
          updatedAt: serverTimestamp(),
        });
      } else {
        return;
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [firebaseUser, profile, isItemOwned],
  );

  const purchaseShopItem = useCallback(
    async (item: ShopItem): Promise<{ ok: boolean; message: string }> => {
      if (!firebaseUser || !profile) {
        return { ok: false, message: 'Vui lòng đăng nhập Google để mua và sở hữu vật phẩm bằng xu tích luỹ.' };
      }

      if (isItemOwned(item)) {
        await equipShopItem(item);
        return { ok: true, message: `Đã trang bị "${item.name}"!` };
      }

      if (item.exclusiveUnlock === 'rank_olympia') {
        return {
          ok: false,
          message:
            'Khung Avatar Nguyệt Quế Mùa là phần thưởng ĐỘC QUYỀN — chỉ mở khoá khi đạt bậc Rank Đỉnh Olympia (3.500+ RP), không bán bằng xu!',
        };
      }

      const userRef = doc(db, 'users', firebaseUser.uid);
      const lbRef = doc(db, 'leaderboard', firebaseUser.uid);
      const [freshUserSnap, lbSnap] = await Promise.all([getDoc(userRef), getDoc(lbRef)]);
      const freshProfile = (freshUserSnap.exists() ? freshUserSnap.data() : profile) as UserProfile;

      if (freshProfile.accumulatedCoins < item.price) {
        return {
          ok: false,
          message: `Bạn cần thêm ${item.price - freshProfile.accumulatedCoins} xu tích luỹ để mở khoá "${item.name}".`,
        };
      }

      const nextCoins = Math.max(0, freshProfile.accumulatedCoins - item.price);
      const nextBgs =
        item.category === 'background'
          ? Array.from(new Set([...freshProfile.ownedBackgroundIds, item.id]))
          : freshProfile.ownedBackgroundIds;
      const nextFrames =
        item.category === 'frame'
          ? Array.from(new Set([...freshProfile.ownedFrameIds, item.id]))
          : freshProfile.ownedFrameIds;
      const nextAvatars =
        item.category === 'avatar'
          ? Array.from(new Set([...(freshProfile.ownedAvatarIds ?? []), item.id]))
          : (freshProfile.ownedAvatarIds ?? []);
      const nextCovers =
        item.category === 'cover'
          ? Array.from(new Set([...(freshProfile.ownedCoverIds ?? ['cover_olympia_sunset']), item.id]))
          : (freshProfile.ownedCoverIds ?? ['cover_olympia_sunset']);
      const nextItems =
        !['background', 'frame', 'avatar', 'cover'].includes(item.category)
          ? Array.from(new Set([...freshProfile.ownedItemIds, item.id]))
          : freshProfile.ownedItemIds;

      const nextActiveBg = item.category === 'background' ? item.id : freshProfile.activeBackgroundId;
      const nextActiveFrame = item.category === 'frame' ? item.id : freshProfile.frameId;
      const nextActiveAvatar = item.category === 'avatar' ? item.id : freshProfile.avatarId;
      const nextActiveCover = item.category === 'cover' ? item.id : (freshProfile.activeCoverId ?? 'cover_olympia_sunset');

      const batch = writeBatch(db);
      batch.update(userRef, {
        accumulatedCoins: nextCoins,
        ownedBackgroundIds: nextBgs,
        ownedFrameIds: nextFrames,
        ownedAvatarIds: nextAvatars,
        ownedCoverIds: nextCovers,
        ownedItemIds: nextItems,
        activeBackgroundId: nextActiveBg,
        frameId: nextActiveFrame,
        avatarId: nextActiveAvatar,
        activeCoverId: nextActiveCover,
        updatedAt: serverTimestamp(),
      });
      if (lbSnap.exists()) {
        batch.update(lbRef, {
          accumulatedCoins: nextCoins,
          frameId: nextActiveFrame,
          avatarId: nextActiveAvatar,
          activeCoverId: nextActiveCover,
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        return { ok: true, message: `Đã mở khoá và trang bị "${item.name}"!` };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể hoàn tất giao dịch.';
        return { ok: false, message: `Giao dịch thất bại: ${msg}` };
      }
    },
    [firebaseUser, profile, isItemOwned, equipShopItem],
  );

  const claimMatchRewards = useCallback(
    async (match: MatchRecord): Promise<{
      claimed: boolean;
      alreadyClaimed?: boolean;
      coinsEarned: number;
      levelUpBonusCoins: number;
      earnedRP: number;
      earnedEXP: number;
      leveledUpTo: number | null;
      error?: string;
    }> => {
      if (!firebaseUser) {
        return { claimed: false, coinsEarned: 0, levelUpBonusCoins: 0, earnedRP: 0, earnedEXP: 0, leveledUpTo: null };
      }
      if (!match.id || match.id === 'local') {
        return { claimed: false, coinsEarned: 0, levelUpBonusCoins: 0, earnedRP: 0, earnedEXP: 0, leveledUpTo: null };
      }
      const myResult = match.results.find((r) => r.uid === firebaseUser.uid);
      if (!myResult) {
        return { claimed: false, coinsEarned: 0, levelUpBonusCoins: 0, earnedRP: 0, earnedEXP: 0, leveledUpTo: null };
      }

      const userRef = doc(db, 'users', firebaseUser.uid);
      const lbRef = doc(db, 'leaderboard', firebaseUser.uid);
      const claimRef = doc(db, 'users', firebaseUser.uid, 'claimedMatches', match.id);

      try {
        const [existingClaim, freshUserSnap, lbSnap] = await Promise.all([
          getDoc(claimRef),
          getDoc(userRef),
          getDoc(lbRef),
        ]);

        if (existingClaim.exists()) {
          return {
            claimed: false,
            alreadyClaimed: true,
            coinsEarned: 0,
            levelUpBonusCoins: 0,
            earnedRP: 0,
            earnedEXP: 0,
            leveledUpTo: null,
          };
        }

        if (!freshUserSnap.exists()) {
          return {
            claimed: false,
            coinsEarned: 0,
            levelUpBonusCoins: 0,
            earnedRP: 0,
            earnedEXP: 0,
            leveledUpTo: null,
            error: 'Hồ sơ người chơi chưa đồng bộ xong, hãy thử bấm nhận lại.',
          };
        }

        const freshProfile = freshUserSnap.data() as UserProfile;
        const coinsEarned = Math.max(0, Math.min(10000, Math.round(myResult.coins || 0)));
        const earnedRP =
          typeof myResult.earnedRP === 'number'
            ? Math.max(0, Math.min(20000, Math.round(myResult.earnedRP)))
            : calculateMatchRP(myResult.coins, myResult.rank);
        const earnedEXP =
          typeof myResult.earnedEXP === 'number'
            ? Math.max(0, Math.min(5000, Math.round(myResult.earnedEXP)))
            : calculateMatchEXP(myResult.correctCount, myResult.rank);

        const prevExp = Math.max(0, freshProfile.exp ?? 0);
        const oldLevelInfo = getLevelFromTotalExp(prevExp);
        const nextExp = Math.min(10000000, prevExp + earnedEXP);
        const newLevelInfo = getLevelFromTotalExp(nextExp);
        const levelUpBonusCoins = calculateLevelUpBonusCoins(oldLevelInfo.level, newLevelInfo.level);
        const leveledUpTo = newLevelInfo.level > oldLevelInfo.level ? newLevelInfo.level : null;

        const wonMatch = myResult.rank === 1 ? 1 : 0;
        const nextCoins = freshProfile.accumulatedCoins + coinsEarned + levelUpBonusCoins;
        const nextMatches = freshProfile.totalMatches + 1;
        const nextWins = freshProfile.totalWins + wonMatch;
        const addedBetTotal = Math.max(0, myResult.betTotal || 0);
        const addedBetWins = Math.min(addedBetTotal, Math.max(0, myResult.betWins || 0));
        const nextBetTotal = freshProfile.betTotal + addedBetTotal;
        const nextBetWins = Math.min(nextBetTotal, freshProfile.betWins + addedBetWins);

        const baseSeasonRP = freshProfile.seasonId === currentSeason.id ? Math.max(0, freshProfile.seasonRP ?? 0) : 0;
        const basePeakRP =
          freshProfile.seasonId === currentSeason.id ? Math.max(baseSeasonRP, freshProfile.seasonPeakRP ?? 0) : 0;
        const nextSeasonRP = Math.min(1000000, baseSeasonRP + earnedRP);
        const nextSeasonPeakRP = Math.max(basePeakRP, nextSeasonRP);

        // Achievement progression counters
        const matchFastestBuzzes = Math.max(0, myResult.fastestBuzzCount ?? 0);
        const matchMaxStreak = Math.max(0, myResult.maxStreak ?? 0);
        const matchHard30 = Math.max(0, myResult.hard30Correct ?? myResult.correct30 ?? 0);
        const matchBetMax = Math.max(0, myResult.betWinMaxWager ?? 0);
        const matchAllInWins = Math.max(0, myResult.allInWins ?? 0);
        const matchComeback = myResult.comebackWin ? 1 : 0;

        const nextBestFastest = Math.max(freshProfile.bestFastestBuzzesInMatch ?? 0, matchFastestBuzzes);
        const nextBestStreak = Math.max(freshProfile.bestWinStreakInMatch ?? 0, matchMaxStreak);
        const nextBestHard30 = Math.max(freshProfile.bestHard30InMatch ?? 0, matchHard30);
        const nextTotalHard30 = (freshProfile.totalHard30Correct ?? 0) + matchHard30;
        const nextBetWins100 = (freshProfile.betWins100Plus ?? 0) + (matchBetMax >= 100 ? 1 : 0);
        const nextBetWins250 = (freshProfile.betWins250Plus ?? 0) + (matchBetMax >= 250 ? 1 : 0);
        const nextAllInWins = (freshProfile.allInWins ?? 0) + matchAllInWins;
        const nextComebackWins = (freshProfile.comebackWins ?? 0) + matchComeback;

        const batch = writeBatch(db);
        batch.set(claimRef, {
          matchId: match.id,
          uid: firebaseUser.uid,
          coinsEarned: coinsEarned + levelUpBonusCoins,
          claimedAt: serverTimestamp(),
        });
        batch.update(userRef, {
          accumulatedCoins: nextCoins,
          totalMatches: nextMatches,
          totalWins: nextWins,
          betWins: nextBetWins,
          betTotal: nextBetTotal,
          lastClaimedMatchId: match.id,
          seasonId: currentSeason.id,
          seasonRP: nextSeasonRP,
          seasonPeakRP: nextSeasonPeakRP,
          exp: nextExp,
          level: newLevelInfo.level,
          bestFastestBuzzesInMatch: nextBestFastest,
          bestWinStreakInMatch: nextBestStreak,
          bestHard30InMatch: nextBestHard30,
          totalHard30Correct: nextTotalHard30,
          betWins100Plus: nextBetWins100,
          betWins250Plus: nextBetWins250,
          allInWins: nextAllInWins,
          comebackWins: nextComebackWins,
          updatedAt: serverTimestamp(),
        });
        if (lbSnap.exists()) {
          batch.update(lbRef, {
            accumulatedCoins: nextCoins,
            totalMatches: nextMatches,
            totalWins: nextWins,
            betWins: nextBetWins,
            betTotal: nextBetTotal,
            seasonId: currentSeason.id,
            seasonRP: nextSeasonRP,
            exp: nextExp,
            level: newLevelInfo.level,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(lbRef, {
            uid: firebaseUser.uid,
            displayName: (freshProfile.displayName || 'Nhà leo núi').slice(0, LIMITS.DISPLAY_NAME_MAX),
            avatarId: freshProfile.avatarId || 'av_laurel',
            avatarDataUrl: (freshProfile.avatarDataUrl || '').slice(0, LIMITS.AVATAR_DATA_URL_MAX),
            frameId: freshProfile.frameId || 'frame_pearl',
            activeCoverId: freshProfile.activeCoverId || 'cover_olympia_sunset',
            accumulatedCoins: nextCoins,
            totalMatches: nextMatches,
            totalWins: nextWins,
            betWins: nextBetWins,
            betTotal: nextBetTotal,
            seasonId: currentSeason.id,
            seasonRP: nextSeasonRP,
            exp: nextExp,
            level: newLevelInfo.level,
            activeTitle: (freshProfile.activeTitle || '').slice(0, 60),
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        return {
          claimed: true,
          coinsEarned,
          levelUpBonusCoins,
          earnedRP,
          earnedEXP,
          leveledUpTo,
        };
      } catch (err) {
        console.error('claimMatchRewards error:', err);
        return {
          claimed: false,
          coinsEarned: 0,
          levelUpBonusCoins: 0,
          earnedRP: 0,
          earnedEXP: 0,
          leveledUpTo: null,
          error: err instanceof Error ? err.message : 'Không thể cộng xu trận đấu. Vui lòng bấm nhận lại.',
        };
      }
    },
    [firebaseUser, currentSeason.id],
  );

  const claimRankReward = useCallback(
    async (tierId: RankTierId): Promise<{ ok: boolean; message: string }> => {
      if (!firebaseUser || !profile) {
        return { ok: false, message: 'Vui lòng đăng nhập Google để nhận thưởng bậc Rank.' };
      }
      const tier = RANK_TIERS.find((t) => t.id === tierId);
      if (!tier) return { ok: false, message: 'Bậc Rank không hợp lệ.' };

      const userRef = doc(db, 'users', firebaseUser.uid);
      const lbRef = doc(db, 'leaderboard', firebaseUser.uid);
      const [freshUserSnap, lbSnap] = await Promise.all([getDoc(userRef), getDoc(lbRef)]);
      const freshProfile = (freshUserSnap.exists() ? freshUserSnap.data() : profile) as UserProfile;

      const rp = getEffectiveSeasonRP(freshProfile, currentSeason.id);
      if (rp < tier.minRP) {
        return { ok: false, message: `Bạn cần tối thiểu ${tier.minRP.toLocaleString('vi-VN')} RP để mở khoá bậc ${tier.name}.` };
      }

      const claimed = freshProfile.claimedRankRewards ?? [];
      if (claimed.includes(tierId)) {
        return { ok: false, message: 'Bạn đã nhận thưởng mốc Rank này trong mùa giải hiện tại.' };
      }

      const nextCoins = freshProfile.accumulatedCoins + tier.rewardCoins;
      const nextClaimed = [...claimed, tierId];
      const nextFreeShields = Math.min(100, (freshProfile.freeShieldCards ?? 0) + tier.rewardShieldCards);
      const nextTitles = tier.rewardTitle
        ? Array.from(new Set([...(freshProfile.unlockedTitles ?? []), tier.rewardTitle]))
        : (freshProfile.unlockedTitles ?? []);
      const nextFrames = tier.rewardFrameId
        ? Array.from(new Set([...freshProfile.ownedFrameIds, tier.rewardFrameId]))
        : freshProfile.ownedFrameIds;

      const batch = writeBatch(db);
      batch.update(userRef, {
        accumulatedCoins: nextCoins,
        claimedRankRewards: nextClaimed,
        freeShieldCards: nextFreeShields,
        unlockedTitles: nextTitles,
        ownedFrameIds: nextFrames,
        updatedAt: serverTimestamp(),
      });
      if (lbSnap.exists()) {
        batch.update(lbRef, {
          accumulatedCoins: nextCoins,
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        return {
          ok: true,
          message: `Đã nhận quà bậc ${tier.name}: ${tier.rewardSummary}!`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi máy chủ.';
        return { ok: false, message: `Không thể nhận quà Rank lúc này: ${msg}` };
      }
    },
    [firebaseUser, profile, currentSeason.id],
  );

  const claimAchievement = useCallback(
    async (achievementId: string): Promise<{ ok: boolean; message: string; rewardCoins: number }> => {
      if (!firebaseUser || !profile) {
        return { ok: false, message: 'Vui lòng đăng nhập Google để nhận thưởng thành tựu.', rewardCoins: 0 };
      }
      const ach = ACHIEVEMENTS.find((a) => a.id === achievementId);
      if (!ach) return { ok: false, message: 'Không tìm thấy thành tựu.', rewardCoins: 0 };

      const userRef = doc(db, 'users', firebaseUser.uid);
      const lbRef = doc(db, 'leaderboard', firebaseUser.uid);
      const [freshUserSnap, lbSnap] = await Promise.all([getDoc(userRef), getDoc(lbRef)]);
      const freshProfile = (freshUserSnap.exists() ? freshUserSnap.data() : profile) as UserProfile;

      const claimed = freshProfile.claimedAchievementIds ?? [];
      if (claimed.includes(achievementId)) {
        return { ok: false, message: 'Bạn đã nhận thưởng thành tựu này rồi.', rewardCoins: 0 };
      }

      const currentVal = ach.getCurrentValue(freshProfile);
      if (currentVal < ach.target) {
        return {
          ok: false,
          message: `Chưa đạt điều kiện (${currentVal}/${ach.target} ${ach.unitLabel}).`,
          rewardCoins: 0,
        };
      }

      const nextCoins = freshProfile.accumulatedCoins + ach.rewardCoins;
      const nextClaimed = [...claimed, achievementId];

      const batch = writeBatch(db);
      batch.update(userRef, {
        accumulatedCoins: nextCoins,
        claimedAchievementIds: nextClaimed,
        updatedAt: serverTimestamp(),
      });
      if (lbSnap.exists()) {
        batch.update(lbRef, {
          accumulatedCoins: nextCoins,
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        return {
          ok: true,
          message: `Đã nhận +${ach.rewardCoins} Xu từ thành tựu "${ach.title}"!`,
          rewardCoins: ach.rewardCoins,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi máy chủ.';
        return { ok: false, message: `Không thể nhận thưởng thành tựu: ${msg}`, rewardCoins: 0 };
      }
    },
    [firebaseUser, profile],
  );

  const consumeFreeShieldCard = useCallback(async (): Promise<boolean> => {
    if (!firebaseUser || !profile) return false;
    const currentCards = profile.freeShieldCards ?? 0;
    if (currentCards < 1) return false;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        freeShieldCards: currentCards - 1,
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  }, [firebaseUser, profile]);

  const adminSaveShopItem = useCallback(
    async (item: Omit<ShopItem, 'updatedBy' | 'updatedAt'>) => {
      if (!isAdmin || !firebaseUser?.email) {
        throw new Error('Chỉ tài khoản quản trị viên Tyler mới có quyền chỉnh sửa cửa hàng.');
      }
      const cleanId = item.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      try {
        await setDoc(doc(db, 'shopItems', cleanId), {
          id: cleanId,
          name: item.name.trim().slice(0, LIMITS.SHOP_NAME_MAX),
          description: item.description.trim().slice(0, LIMITS.SHOP_DESC_MAX),
          category: item.category,
          rarity: item.rarity ?? 'Common',
          setTag: (item.setTag ?? 'classic').slice(0, 40),
          ...(item.exclusiveUnlock ? { exclusiveUnlock: item.exclusiveUnlock } : {}),
          price: Math.max(0, Math.min(1000000, Math.round(item.price))),
          imageUrl: item.imageUrl.trim().slice(0, 500),
          previewGradient: item.previewGradient.trim().slice(0, 200),
          accentColor: item.accentColor.trim().slice(0, 40) || '#eab308',
          isDefault: Boolean(item.isDefault),
          isActive: Boolean(item.isActive),
          sortOrder: Math.max(0, Math.min(10000, Math.round(item.sortOrder))),
          updatedBy: firebaseUser.email,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `shopItems/${cleanId}`);
      }
    },
    [isAdmin, firebaseUser?.email],
  );

  const adminDeleteShopItem = useCallback(
    async (itemId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'shopItems', itemId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `shopItems/${itemId}`);
      }
    },
    [isAdmin],
  );

  const adminSeedDefaultShop = useCallback(async () => {
    if (!isAdmin || !firebaseUser?.email) return;
    const batch = writeBatch(db);
    for (const item of DEFAULT_SHOP_ITEMS) {
      batch.set(doc(db, 'shopItems', item.id), {
        ...item,
        rarity: item.rarity ?? 'Common',
        setTag: item.setTag ?? 'classic',
        updatedBy: firebaseUser.email,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'shopItems');
    }
  }, [isAdmin, firebaseUser?.email]);

  const adminSaveAppSettings = useCallback(
    async (settings: Omit<AppSettings, 'id' | 'updatedBy' | 'updatedAt'>) => {
      if (!isAdmin || !firebaseUser?.email) {
        throw new Error('Chỉ tài khoản quản trị viên Tyler mới có quyền thay đổi cài đặt hệ thống.');
      }
      try {
        await setDoc(doc(db, 'appSettings', 'global'), {
          id: 'global',
          announcement: (settings.announcement ?? '').trim().slice(0, 240),
          defaultBettingSec: Math.max(10, Math.min(60, Math.round(settings.defaultBettingSec))),
          shieldCost: Math.max(5, Math.min(200, Math.round(settings.shieldCost))),
          hopeStarCost: Math.max(5, Math.min(200, Math.round(settings.hopeStarCost))),
          soundEnabledByDefault: Boolean(settings.soundEnabledByDefault),
          updatedBy: firebaseUser.email,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'appSettings/global');
      }
    },
    [isAdmin, firebaseUser?.email],
  );

  const adminDeleteMatch = useCallback(
    async (matchId: string) => {
      if (!isAdmin || !matchId) return;
      try {
        await deleteDoc(doc(db, 'matches', matchId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `matches/${matchId}`);
      }
    },
    [isAdmin],
  );

  const value: AuthContextValue = {
    authReady,
    firebaseUser,
    profile,
    guest,
    isGuestMode: !firebaseUser,
    isAdmin,
    shopItems,
    appSettings,
    activeBackground,
    activeCover,
    currentDisplayName: profile?.displayName ?? guest.displayName,
    currentAvatarId: profile?.avatarId ?? guest.avatarId,
    currentAvatarDataUrl: profile?.avatarDataUrl ?? '',
    currentFrameId: profile?.frameId ?? guest.frameId,
    currentCoverId,
    currentTitle: profile?.activeTitle ?? '',
    accumulatedCoins: profile?.accumulatedCoins ?? 0,
    currentSeason,
    effectiveSeasonRP,
    currentRankTier,
    levelInfo,
    freeShieldCards: profile?.freeShieldCards ?? 0,
    claimableRankCount,
    claimableAchievementCount,
    isItemOwned,
    authNotice,
    clearAuthNotice,
    signInGoogle,
    signOutUser,
    updateProfileSettings,
    equipTitle,
    purchaseShopItem,
    equipShopItem,
    claimMatchRewards,
    claimRankReward,
    claimAchievement,
    consumeFreeShieldCard,
    adminSaveShopItem,
    adminDeleteShopItem,
    adminSeedDefaultShop,
    adminSaveAppSettings,
    adminDeleteMatch,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
