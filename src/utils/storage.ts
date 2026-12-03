import {
  DEFAULT_DAILY_TASKS,
  INITIAL_ROOMS,
  INITIAL_THREADS,
} from '../data/seedData';
import {
  CoinTreeState,
  CoinTreeTaskId,
  DailyCheckinState,
  DailyTaskItem,
  DirectThread,
  FamilyGroup,
  GameRankEntry,
  RechargeRecord,
  RoomContributionEntry,
  ShareRewardState,
  UidDirectoryEntry,
  UserProfile,
  VoiceRoom,
  WalletTransaction,
} from '../types';
import { calculateVipLevel } from './vip';

export const DAILY_CHECKIN_REWARDS = [
  10_000,
  20_000,
  35_000,
  50_000,
  75_000,
  100_000,
  200_000,
];

const KEYS = {
  USER: 'yami_star_user_v4',
  DAILY_TASKS: 'yami_star_daily_tasks_v4',
  DAILY_CHECKIN: 'dailyCheckin',
  SHARE_REWARD: 'yami_star_share_reward_v4',
  RECHARGE_HISTORY: 'yami_star_recharge_history_v4',
  UID_DIRECTORY: 'yami_star_uid_directory_v4',
  WALLET_TX: 'yami_star_wallet_tx_v4',
  GAME_RANKING: 'yami_star_game_ranking_v4',
  FAMILIES: 'yami_star_families_v4',
  ROOMS: 'yami_star_rooms_v4',
  THREADS: 'yami_star_threads_v4',
  FOLLOWED: 'yami_star_followed_hosts_v4',
  RECENT_ROOMS: 'yami_star_recent_rooms_v4',
  ROOM_CONTRIBUTIONS: 'yami_star_room_contributions_v4',
  DEVICE_SESSION_ID: 'yami_star_device_session_id_v4',
  ACTIVE_30DAY_CYCLE: 'yami_star_active_30day_cycle_v4',
  COIN_TREE_STATE: 'yami_star_coin_tree_v4',
  ROOMS_IDS_WIPE_V4: 'yami_rooms_ids_wipe_v4',
};

export const ROOMS_AND_IDS_RESET_EPOCH_MS = Date.UTC(2026, 10, 27, 4, 0, 0);
export const OFFICIAL_RECHARGE_UID = '6335528';
export const GRANT_6335528_15000M_KEY = 'grant_6335528_15000m_v1';
export const GRANT_6335528_15000M_AMOUNT = 15_000_000_000;
export const THIRTY_DAY_CYCLE_MS = 30 * 24 * 60 * 60 * 1000;
export const THIRTY_DAY_RESET_ANCHOR_MS = Date.UTC(2026, 10, 22, 11, 20, 0);

export function isOfficialIdsRechargeUser(uid?: string | null): boolean {
  return String(uid || '').trim() === OFFICIAL_RECHARGE_UID;
}

export function isCoinSellerUser(user?: Pick<UserProfile, 'uid' | 'isCoinSeller'> | null): boolean {
  if (!user) return false;
  return isOfficialIdsRechargeUser(user.uid) || Boolean(user.isCoinSeller);
}

export function applyOfficialGrantsForUser(
  profile: UserProfile,
  remoteClaimedGrants?: string[]
): { user: UserProfile; grantedAmount: number; grantTx?: WalletTransaction } {
  const mergedGrants = Array.from(
    new Set([
      ...(Array.isArray(profile.claimedGrants) ? profile.claimedGrants : []),
      ...(Array.isArray(remoteClaimedGrants) ? remoteClaimedGrants : []),
    ].filter((s): s is string => typeof s === 'string' && s.trim().length > 0))
  );

  if (profile.uid !== OFFICIAL_RECHARGE_UID) {
    return {
      user: mergedGrants.length > 0 ? { ...profile, claimedGrants: mergedGrants } : profile,
      grantedAmount: 0,
    };
  }

  if (mergedGrants.includes(GRANT_6335528_15000M_KEY)) {
    return {
      user: { ...profile, claimedGrants: mergedGrants },
      grantedAmount: 0,
    };
  }

  const nextGrants = [...mergedGrants, GRANT_6335528_15000M_KEY];
  const nextCoins = Math.max(0, Math.floor(profile.coins || 0)) + GRANT_6335528_15000M_AMOUNT;
  return {
    user: {
      ...profile,
      coins: nextCoins,
      claimedGrants: nextGrants,
    },
    grantedAmount: GRANT_6335528_15000M_AMOUNT,
    grantTx: {
      id: `wtx-${GRANT_6335528_15000M_KEY}`,
      title: 'Official Grant (+15,000M Coins)',
      detail: `IDs Recharger Balance · UID ${OFFICIAL_RECHARGE_UID}`,
      deltaLabel: `+${GRANT_6335528_15000M_AMOUNT.toLocaleString()} Coins`,
      time: formatTimeNow(),
    },
  };
}

export function getCurrent30DayCycleBounds(nowMs = Date.now()): {
  cycleKey: string;
  cycleIndex: number;
  startMs: number;
  nextResetMs: number;
} {
  const cycleIndex = Math.max(
    0,
    Math.floor((nowMs - THIRTY_DAY_RESET_ANCHOR_MS) / THIRTY_DAY_CYCLE_MS)
  );
  const startMs = THIRTY_DAY_RESET_ANCHOR_MS + cycleIndex * THIRTY_DAY_CYCLE_MS;
  return {
    cycleKey: `C30-${cycleIndex + 1}`,
    cycleIndex,
    startMs,
    nextResetMs: startMs + THIRTY_DAY_CYCLE_MS,
  };
}

export function getCurrent30DayCycleKey(nowMs = Date.now()): string {
  return getCurrent30DayCycleBounds(nowMs).cycleKey;
}

export function format30DayResetCountdown(nowMs = Date.now()): string {
  const { nextResetMs } = getCurrent30DayCycleBounds(nowMs);
  const diffSec = Math.max(0, Math.floor((nextResetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h`;
  }
  return `${pad(hours)}h ${pad(mins)}m`;
}

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore QuotaExceededError / private mode storage errors
  }
}

function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function ensureRoomsAndIdsWipeV4(): void {
  if (safeGetItem(KEYS.ROOMS_IDS_WIPE_V4) === 'true') return;
  safeSetItem(KEYS.ROOMS_IDS_WIPE_V4, 'true');

  try {
    const legacyKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('zariya_')) {
        legacyKeys.push(k);
      }
    }
    legacyKeys.forEach((k) => safeRemoveItem(k));
  } catch {
    // ignore storage enumeration errors
  }

  safeRemoveItem(KEYS.USER);
  safeRemoveItem(KEYS.DEVICE_SESSION_ID);
  safeSetItem(KEYS.ROOMS, JSON.stringify([]));
  safeSetItem(KEYS.RECENT_ROOMS, JSON.stringify([]));
  safeSetItem(KEYS.UID_DIRECTORY, JSON.stringify([]));
  safeSetItem(KEYS.THREADS, JSON.stringify([]));
  safeSetItem(KEYS.FOLLOWED, JSON.stringify([]));
  safeSetItem(KEYS.GAME_RANKING, JSON.stringify([]));
  safeSetItem(KEYS.ROOM_CONTRIBUTIONS, JSON.stringify([]));
  safeSetItem(KEYS.RECHARGE_HISTORY, JSON.stringify([]));
  safeSetItem(KEYS.FAMILIES, JSON.stringify([]));
  safeSetItem(KEYS.WALLET_TX, JSON.stringify([]));
  safeRemoveItem(KEYS.COIN_TREE_STATE);
}

export function ensure30DayCycleReset(force = false): {
  cycleKey: string;
  didReset: boolean;
} {
  ensureRoomsAndIdsWipeV4();
  const currentCycleKey = getCurrent30DayCycleKey();
  const storedCycle = safeGetItem(KEYS.ACTIVE_30DAY_CYCLE);
  if (!force && storedCycle === currentCycleKey) {
    return { cycleKey: currentCycleKey, didReset: false };
  }

  safeSetItem(KEYS.ACTIVE_30DAY_CYCLE, currentCycleKey);

  // 1. Reset Game Rankings & Room Sending Contributions
  safeSetItem(KEYS.GAME_RANKING, JSON.stringify([]));
  safeSetItem(KEYS.ROOM_CONTRIBUTIONS, JSON.stringify([]));

  // 2. Reset active local user's sending stats & charm (keep wallet coins, diamonds & VIP intact)
  const storedUser = safeParse<Partial<UserProfile> | null>(safeGetItem(KEYS.USER), null);
  if (storedUser && storedUser.name) {
    const keptVip = calculateVipLevel(storedUser.totalRecharged ?? 0, storedUser.uid);
    const resetUser: Partial<UserProfile> = {
      ...storedUser,
      isVip: keptVip > 0,
      vipLevel: keptVip,
      totalSentCoins: 0,
      level: 0,
      xp: 0,
      claimedLevelRewards: [],
      claimedRoomPolicyRewards: [],
      claimedGrants: Array.isArray(storedUser.claimedGrants)
        ? storedUser.claimedGrants.filter((s): s is string => typeof s === 'string')
        : [],
      charm: 0,
      sendingCycleKey: currentCycleKey,
    };
    safeSetItem(KEYS.USER, JSON.stringify(resetUser));
  }

  // 3. Reset directory charms & sender levels
  const storedDir = safeParse<UidDirectoryEntry[] | null>(
    safeGetItem(KEYS.UID_DIRECTORY),
    null
  );
  if (Array.isArray(storedDir)) {
    const resetDir = storedDir.map((entry) => ({
      ...entry,
      vipLevel: calculateVipLevel(entry.totalRecharged ?? 0, entry.uid),
      charm: 0,
      level: 0,
      sendingCycleKey: currentCycleKey,
    }));
    safeSetItem(KEYS.UID_DIRECTORY, JSON.stringify(resetDir));
  }

  // 4. Reset room seat charms, participant charms & room rocket progress
  const storedRooms = safeParse<VoiceRoom[] | null>(safeGetItem(KEYS.ROOMS), null);
  if (Array.isArray(storedRooms)) {
    const resetRooms = storedRooms.map((room) => ({
      ...room,
      rocketLevel: 1,
      rocketProgress: 0,
      participantCharms: {},
      seats: Array.isArray(room.seats)
        ? room.seats.map((seat) => ({ ...seat, charm: 0 }))
        : [],
    }));
    safeSetItem(KEYS.ROOMS, JSON.stringify(resetRooms));
  }

  return { cycleKey: currentCycleKey, didReset: true };
}

export function getLocalDeviceSessionId(): string | null {
  try {
    const val = localStorage.getItem(KEYS.DEVICE_SESSION_ID);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function issueFreshLocalDeviceSessionId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 18)
      : `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 8)}`;
  const sessionId = `sess-${Date.now().toString(36)}-${rand}`.slice(0, 128);
  safeSetItem(KEYS.DEVICE_SESSION_ID, sessionId);
  return sessionId;
}

export function clearLocalDeviceSessionId(): void {
  safeRemoveItem(KEYS.DEVICE_SESSION_ID);
}

export function deriveYamiUidFromAuthUid(authUid: string): string {
  const clean = (authUid || '').trim();
  if (!clean) {
    return allocateNewUserUid();
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < clean.length; i += 1) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const num = 2_000_000 + ((hash >>> 0) % 8_000_000);
  return String(num);
}

export function allocateNewUserUid(extraExistingUids: string[] = []): string {
  const existingSet = new Set<string>(extraExistingUids);
  loadUidDirectory().forEach((e) => {
    if (e.uid) existingSet.add(e.uid);
  });

  for (let attempt = 0; attempt < 64; attempt += 1) {
    let randVal = 0;
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      randVal = buf[0] % 8_000_000;
    } else {
      randVal = Math.floor(Math.random() * 8_000_000);
    }
    const candidate = String(2_000_000 + randVal);
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }

  return String(2_000_000 + (Date.now() % 8_000_000));
}

export function normalizeDailyTasks(raw: unknown): DailyTaskItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_DAILY_TASKS.map((t) => ({ ...t }));
  }
  return DEFAULT_DAILY_TASKS.map((def) => {
    const found = raw.find(
      (item) => item && typeof item === 'object' && (item as DailyTaskItem).id === def.id
    ) as Partial<DailyTaskItem> | undefined;
    if (!found) return { ...def };
    return {
      id: def.id,
      title: typeof found.title === 'string' && found.title ? found.title : def.title,
      subtitle: typeof found.subtitle === 'string' && found.subtitle ? found.subtitle : def.subtitle,
      reward: typeof found.reward === 'number' && Number.isFinite(found.reward) ? found.reward : def.reward,
      progress:
        typeof found.progress === 'number' && Number.isFinite(found.progress)
          ? Math.max(0, found.progress)
          : def.progress,
      target:
        typeof found.target === 'number' && Number.isFinite(found.target) && found.target > 0
          ? found.target
          : def.target,
      claimed: Boolean(found.claimed),
    };
  });
}

export function normalizeDailyCheckin(raw: unknown): DailyCheckinState {
  const parsed = raw && typeof raw === 'object' ? (raw as Partial<DailyCheckinState>) : null;
  return {
    streak:
      parsed && typeof parsed.streak === 'number' && Number.isFinite(parsed.streak) && parsed.streak >= 0
        ? Math.floor(parsed.streak)
        : 0,
    lastCheckinDate: parsed && typeof parsed.lastCheckinDate === 'string' ? parsed.lastCheckinDate : null,
    totalClaimedCoins:
      parsed &&
      typeof parsed.totalClaimedCoins === 'number' &&
      Number.isFinite(parsed.totalClaimedCoins) &&
      parsed.totalClaimedCoins >= 0
        ? Math.floor(parsed.totalClaimedCoins)
        : 0,
  };
}

export function normalizeShareReward(raw: unknown): ShareRewardState {
  const parsed = raw && typeof raw === 'object' ? (raw as Partial<ShareRewardState>) : null;
  return {
    sharesCount:
      parsed && typeof parsed.sharesCount === 'number' && Number.isFinite(parsed.sharesCount) && parsed.sharesCount >= 0
        ? Math.floor(parsed.sharesCount)
        : 0,
    totalEarned:
      parsed && typeof parsed.totalEarned === 'number' && Number.isFinite(parsed.totalEarned) && parsed.totalEarned >= 0
        ? Math.floor(parsed.totalEarned)
        : 0,
  };
}

export function getLocalDateKey(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getLocalWeekKey(date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayNum = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - dayNum);
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getLocalMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function loadDailyCheckin(): DailyCheckinState {
  const parsed = safeParse<Partial<DailyCheckinState> | null>(
    safeGetItem(KEYS.DAILY_CHECKIN),
    null
  );
  if (!parsed) {
    const initial: DailyCheckinState = {
      streak: 0,
      lastCheckinDate: null,
      totalClaimedCoins: 0,
    };
    saveDailyCheckin(initial);
    return initial;
  }
  return normalizeDailyCheckin(parsed);
}

export function saveDailyCheckin(state: DailyCheckinState): void {
  safeSetItem(KEYS.DAILY_CHECKIN, JSON.stringify(normalizeDailyCheckin(state)));
}

export function getNextDailyCheckinInfo(state: DailyCheckinState): {
  canClaimToday: boolean;
  nextDayNumber: number;
  rewardCoins: number;
} {
  const normalized = normalizeDailyCheckin(state);
  const today = getLocalDateKey(0);
  const yesterday = getLocalDateKey(-1);

  if (normalized.lastCheckinDate === today) {
    const currentDay = Math.max(1, ((normalized.streak - 1) % 7) + 1);
    return {
      canClaimToday: false,
      nextDayNumber: currentDay,
      rewardCoins: DAILY_CHECKIN_REWARDS[(currentDay - 1) % DAILY_CHECKIN_REWARDS.length],
    };
  }

  const nextStreak = normalized.lastCheckinDate === yesterday ? normalized.streak + 1 : 1;
  const dayNumber = ((nextStreak - 1) % 7) + 1;
  return {
    canClaimToday: true,
    nextDayNumber: dayNumber,
    rewardCoins: DAILY_CHECKIN_REWARDS[dayNumber - 1],
  };
}

export function loadRecentRoomIds(): string[] {
  ensureRoomsAndIdsWipeV4();
  const parsed = safeParse<string[]>(safeGetItem(KEYS.RECENT_ROOMS), []);
  return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
}

export function saveRecentRoomIds(ids: string[]): void {
  safeSetItem(KEYS.RECENT_ROOMS, JSON.stringify(ids.slice(0, 12)));
}

export function createNewUidAccount(params: {
  name: string;
  password: string;
  customUid?: string;
  initialCoins?: number;
}): { user?: UserProfile; error?: string } {
  const cleanName = params.name.trim();
  const cleanPass = params.password.trim();
  const rawCustomUid = (params.customUid || '').replace(/^uid\s*:?\s*/i, '').trim();

  if (cleanName.length < 2) {
    return { error: 'Name must be at least 2 characters.' };
  }
  if (cleanPass.length < 3) {
    return { error: 'Password must be at least 3 characters.' };
  }

  const directory = loadUidDirectory();
  if (rawCustomUid) {
    if (!/^[a-zA-Z0-9_-]{3,20}$/.test(rawCustomUid)) {
      return { error: 'UID must be 3-20 alphanumeric characters.' };
    }
    if (directory.some((e) => e.uid === rawCustomUid)) {
      return { error: 'This UID is already registered. Choose another or leave blank for auto UID.' };
    }
  }

  const assignedUid = rawCustomUid || allocateNewUserUid();
  const startCoins =
    typeof params.initialCoins === 'number' && Number.isFinite(params.initialCoins) && params.initialCoins >= 0
      ? Math.floor(params.initialCoins)
      : 2_000_000;

  const newUser: UserProfile = {
    id: `usr-${assignedUid}`,
    uid: assignedUid,
    name: cleanName,
    avatar: 'violet-rose',
    isGuest: false,
    isVip: false,
    vipLevel: 0,
    totalRecharged: 0,
    charm: 0,
    password: cleanPass,
    coins: startCoins,
    diamonds: 0,
    gems: 0,
    level: 0,
    xp: 0,
    totalSentCoins: 0,
    sendingCycleKey: getCurrent30DayCycleKey(),
    claimedLevelRewards: [],
    followers: 0,
    following: 0,
    bio: 'AUREVO Voice Party Member',
    country: 'Global',
    language: 'English',
    isCoinSeller: isOfficialIdsRechargeUser(assignedUid),
    blockedUids: [],
    privacySettings: {
      allowStrangerDms: true,
      showOnlineStatus: true,
      showRoomActivity: true,
    },
    notificationSettings: {
      roomInvites: true,
      giftsAndCoins: true,
      friendRequests: true,
      globalEvents: true,
    },
  };

  upsertUidDirectoryAccount(newUser);
  return { user: newUser };
}

export function loadUser(): UserProfile | null {
  ensureRoomsAndIdsWipeV4();
  const { cycleKey: activeCycleKey } = ensure30DayCycleReset();
  const parsed = safeParse<Partial<UserProfile> | null>(safeGetItem(KEYS.USER), null);
  if (!parsed || !parsed.name) return null;

  const uid =
    parsed.uid && parsed.uid.trim()
      ? parsed.uid.trim()
      : parsed.authUid
        ? deriveYamiUidFromAuthUid(parsed.authUid)
        : allocateNewUserUid();

  const coins =
    typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) && parsed.coins >= 0
      ? parsed.coins
      : 2_000_000;

  const dirEntry = loadUidDirectory().find((e) => e.uid === uid);

  const rechargeCoins =
    typeof parsed.rechargeCoins === 'number' &&
    Number.isFinite(parsed.rechargeCoins) &&
    parsed.rechargeCoins >= 0
      ? parsed.rechargeCoins
      : typeof dirEntry?.rechargeCoins === 'number' &&
          Number.isFinite(dirEntry.rechargeCoins) &&
          dirEntry.rechargeCoins >= 0
        ? dirEntry.rechargeCoins
        : 0;

  const diamonds =
    typeof parsed.diamonds === 'number' && Number.isFinite(parsed.diamonds) && parsed.diamonds >= 0
      ? parsed.diamonds
      : 0;

  const isSameCycle = parsed.sendingCycleKey === activeCycleKey;
  const level = isSameCycle && typeof parsed.level === 'number' ? parsed.level : 0;
  const xp = isSameCycle && typeof parsed.xp === 'number' ? parsed.xp : 0;
  const totalSentCoins =
    isSameCycle && typeof parsed.totalSentCoins === 'number'
      ? Math.max(0, parsed.totalSentCoins)
      : 0;
  const claimedLevelRewards =
    isSameCycle && Array.isArray(parsed.claimedLevelRewards)
      ? parsed.claimedLevelRewards.filter((n): n is number => typeof n === 'number')
      : [];
  const claimedRoomPolicyRewards =
    isSameCycle && Array.isArray(parsed.claimedRoomPolicyRewards)
      ? parsed.claimedRoomPolicyRewards.filter((s): s is string => typeof s === 'string')
      : [];
  const claimedGrants = Array.isArray(parsed.claimedGrants)
    ? parsed.claimedGrants.filter((s): s is string => typeof s === 'string')
    : [];

  const totalRecharged = Math.max(
    typeof parsed.totalRecharged === 'number' ? parsed.totalRecharged : 0,
    typeof dirEntry?.totalRecharged === 'number' ? dirEntry.totalRecharged : 0
  );

  const resolvedCharm = isSameCycle
    ? typeof parsed.charm === 'number'
      ? parsed.charm
      : dirEntry?.sendingCycleKey === activeCycleKey
        ? dirEntry?.charm ?? 0
        : 0
    : 0;

  const resolvedVipLevel = calculateVipLevel(totalRecharged, uid);

  const loadedUser: UserProfile = {
    id: parsed.id || `usr-${uid}`,
    uid,
    authUid: parsed.authUid ?? dirEntry?.authUid,
    name: parsed.name,
    avatar: parsed.avatar || 'violet-rose',
    isGuest: false,
    isVip: resolvedVipLevel > 0,
    vipLevel: resolvedVipLevel,
    totalRecharged,
    charm: resolvedCharm,
    cpPartner: parsed.cpPartner ?? null,
    familyId: parsed.familyId ?? dirEntry?.familyId,
    familyName: parsed.familyName ?? dirEntry?.familyName,
    familyColor: parsed.familyColor ?? dirEntry?.familyColor,
    email: parsed.email,
    password: parsed.password,
    walletPassword: parsed.walletPassword ?? dirEntry?.walletPassword,
    coins,
    rechargeCoins,
    diamonds,
    gems: typeof parsed.gems === 'number' && parsed.gems >= 0 ? Math.floor(parsed.gems) : 0,
    level,
    xp,
    totalSentCoins,
    sendingCycleKey: activeCycleKey,
    claimedLevelRewards,
    claimedRoomPolicyRewards,
    claimedGrants,
    followers: typeof parsed.followers === 'number' ? parsed.followers : 0,
    following: typeof parsed.following === 'number' ? parsed.following : 0,
    bio: parsed.bio || 'AUREVO Voice Party Member',
    country: typeof parsed.country === 'string' && parsed.country ? parsed.country : dirEntry?.country || 'Global',
    language: typeof parsed.language === 'string' && parsed.language ? parsed.language : dirEntry?.language || 'English',
    isCoinSeller:
      isOfficialIdsRechargeUser(uid) ||
      Boolean(parsed.isCoinSeller ?? dirEntry?.isCoinSeller),
    blockedUids: Array.isArray(parsed.blockedUids) ? parsed.blockedUids : [],
    privacySettings: parsed.privacySettings ?? {
      allowStrangerDms: true,
      showOnlineStatus: true,
      showRoomActivity: true,
    },
    notificationSettings: parsed.notificationSettings ?? {
      roomInvites: true,
      giftsAndCoins: true,
      friendRequests: true,
      globalEvents: true,
    },
  };

  if (
    parsed.sendingCycleKey !== activeCycleKey ||
    parsed.vipLevel !== resolvedVipLevel ||
    Boolean(parsed.isVip) !== (resolvedVipLevel > 0)
  ) {
    saveUser(loadedUser);
    upsertUidDirectoryAccount(loadedUser);
  }
  return loadedUser;
}

export function saveUser(user: UserProfile): void {
  const vipLevel = calculateVipLevel(user.totalRecharged ?? 0, user.uid);
  safeSetItem(
    KEYS.USER,
    JSON.stringify({
      ...user,
      isVip: vipLevel > 0,
      vipLevel,
    })
  );
}

export function clearUserSession(): void {
  safeRemoveItem(KEYS.USER);
}

export function normalizeRooms(rooms: VoiceRoom[]): VoiceRoom[] {
  const seenLiveHosts = new Set<string>();

  return (Array.isArray(rooms) ? rooms : [])
    .filter((room): room is VoiceRoom => Boolean(room && typeof room === 'object' && room.id))
    .map((room) => {
      const safeSeats = (Array.isArray(room.seats) ? room.seats : []).map((seat) => ({
        ...seat,
        occupantVipLevel: typeof seat.occupantVipLevel === 'number' ? seat.occupantVipLevel : 0,
      }));
      const safeCoinTreeCoins =
        typeof room.coinTreeCoins === 'number' && room.coinTreeCoins >= 0
          ? Math.floor(room.coinTreeCoins)
          : 0;
      const normalizedRoom: VoiceRoom = {
        ...room,
        hostVipLevel: typeof room.hostVipLevel === 'number' ? room.hostVipLevel : 0,
        coinTreeCoins: safeCoinTreeCoins,
        name: room.name || 'Yami Star Room',
        hostName: room.hostName || 'Host',
        hostUid: room.hostUid || '',
        subtitle: room.subtitle || '',
        seats: safeSeats,
      };

      if (!normalizedRoom.isLive) {
        return normalizedRoom;
      }

      const hostKey = normalizedRoom.hostUid
        ? `uid:${normalizedRoom.hostUid}`
        : `id:${normalizedRoom.hostId}`;

      if (seenLiveHosts.has(hostKey)) {
        return { ...normalizedRoom, isLive: false };
      }

      seenLiveHosts.add(hostKey);
      return normalizedRoom;
    })
    .sort((a, b) => {
      const aLive = a.isLive ? 1 : 0;
      const bLive = b.isLive ? 1 : 0;
      return bLive - aLive;
    });
}

export function loadRooms(): VoiceRoom[] {
  ensureRoomsAndIdsWipeV4();
  ensure30DayCycleReset();
  const stored = safeParse<VoiceRoom[] | null>(safeGetItem(KEYS.ROOMS), null);
  if (!stored || !Array.isArray(stored)) {
    saveRooms(INITIAL_ROOMS);
    return INITIAL_ROOMS;
  }
  return normalizeRooms(stored);
}

export function saveRooms(rooms: VoiceRoom[]): void {
  safeSetItem(KEYS.ROOMS, JSON.stringify(rooms));
}

export function loadThreads(): DirectThread[] {
  ensureRoomsAndIdsWipeV4();
  const stored = safeParse<DirectThread[] | null>(safeGetItem(KEYS.THREADS), null);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    saveThreads(INITIAL_THREADS);
    return INITIAL_THREADS;
  }
  return stored;
}

export function saveThreads(threads: DirectThread[]): void {
  safeSetItem(KEYS.THREADS, JSON.stringify(threads));
}

export function loadFollowedHosts(): string[] {
  ensureRoomsAndIdsWipeV4();
  return safeParse<string[]>(safeGetItem(KEYS.FOLLOWED), []);
}

export function saveFollowedHosts(ids: string[]): void {
  safeSetItem(KEYS.FOLLOWED, JSON.stringify(ids));
}

export function loadDailyTasks(): DailyTaskItem[] {
  const stored = safeParse<DailyTaskItem[] | null>(safeGetItem(KEYS.DAILY_TASKS), null);
  const normalized = normalizeDailyTasks(stored);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    saveDailyTasks(normalized);
  }
  return normalized;
}

export function saveDailyTasks(tasks: DailyTaskItem[]): void {
  safeSetItem(KEYS.DAILY_TASKS, JSON.stringify(normalizeDailyTasks(tasks)));
}

export function loadShareReward(): ShareRewardState {
  const stored = safeParse<ShareRewardState | null>(safeGetItem(KEYS.SHARE_REWARD), null);
  const normalized = normalizeShareReward(stored);
  if (!stored) {
    saveShareReward(normalized);
  }
  return normalized;
}

export function saveShareReward(state: ShareRewardState): void {
  safeSetItem(KEYS.SHARE_REWARD, JSON.stringify(normalizeShareReward(state)));
}

export function loadUidDirectory(): UidDirectoryEntry[] {
  ensureRoomsAndIdsWipeV4();
  ensure30DayCycleReset();
  const stored = safeParse<UidDirectoryEntry[] | null>(
    safeGetItem(KEYS.UID_DIRECTORY),
    null
  );
  if (!stored || !Array.isArray(stored)) {
    saveUidDirectory([]);
    return [];
  }
  return stored.map((entry) => {
    const computedVip = calculateVipLevel(entry.totalRecharged ?? 0, entry.uid);
    return {
      ...entry,
      vipLevel: computedVip || entry.vipLevel || 0,
    };
  });
}

export function saveUidDirectory(entries: UidDirectoryEntry[]): void {
  safeSetItem(KEYS.UID_DIRECTORY, JSON.stringify(entries));
}

export function mergeUserIntoDirectory(
  dir: UidDirectoryEntry[],
  user: UserProfile
): UidDirectoryEntry[] {
  const exists = dir.some((e) => e.uid === user.uid);
  const resolvedTotalRecharged = user.totalRecharged ?? 0;
  const activeCycleKey = user.sendingCycleKey || getCurrent30DayCycleKey();

  return exists
    ? dir.map((e) => {
        if (e.uid !== user.uid) return e;
        const nextTotalRecharged = Math.max(e.totalRecharged ?? 0, resolvedTotalRecharged);
        const nextVipLevel = calculateVipLevel(nextTotalRecharged, user.uid);
        return {
          ...e,
          authUid: user.authUid || e.authUid,
          name: user.name,
          avatar: user.avatar,
          coins: user.coins,
          rechargeCoins: user.rechargeCoins ?? e.rechargeCoins ?? 0,
          diamonds: user.diamonds,
          gems: user.gems ?? e.gems ?? 0,
          charm: user.charm ?? (e.sendingCycleKey === activeCycleKey ? e.charm ?? 0 : 0),
          totalRecharged: nextTotalRecharged,
          vipLevel: nextVipLevel,
          level: user.level ?? 0,
          sendingCycleKey: activeCycleKey,
          familyId: user.familyId,
          familyName: user.familyName,
          familyColor: user.familyColor,
          cpPartner: user.cpPartner !== undefined ? user.cpPartner : e.cpPartner,
          password: user.password || e.password,
          walletPassword:
            user.walletPassword !== undefined ? user.walletPassword : e.walletPassword,
          email: user.email || e.email,
          country: user.country || e.country,
          language: user.language || e.language,
          isCoinSeller: isOfficialIdsRechargeUser(user.uid) || Boolean(user.isCoinSeller ?? e.isCoinSeller),
          claimedGrants:
            Array.isArray(user.claimedGrants) || Array.isArray(e.claimedGrants)
              ? Array.from(
                  new Set([...(e.claimedGrants ?? []), ...(user.claimedGrants ?? [])])
                )
              : undefined,
        };
      })
    : [
        ...dir,
        {
          uid: user.uid,
          authUid: user.authUid,
          name: user.name,
          avatar: user.avatar,
          coins: user.coins,
          rechargeCoins: user.rechargeCoins ?? 0,
          diamonds: user.diamonds,
          gems: user.gems ?? 0,
          charm: user.charm ?? 0,
          totalRecharged: resolvedTotalRecharged,
          vipLevel: calculateVipLevel(resolvedTotalRecharged, user.uid),
          level: user.level ?? 0,
          sendingCycleKey: activeCycleKey,
          familyId: user.familyId,
          familyName: user.familyName,
          familyColor: user.familyColor,
          cpPartner: user.cpPartner ?? null,
          password: user.password,
          walletPassword: user.walletPassword,
          email: user.email,
          country: user.country,
          language: user.language,
          isCoinSeller: isOfficialIdsRechargeUser(user.uid) || Boolean(user.isCoinSeller),
          claimedGrants: user.claimedGrants,
        },
      ];
}

export function upsertUidDirectoryAccount(user: UserProfile): void {
  const dir = loadUidDirectory();
  const next = mergeUserIntoDirectory(dir, user);
  saveUidDirectory(next);
}

export function findUidDirectoryAccountByEmail(email?: string): UserProfile | null {
  const cleaned = email?.trim().toLowerCase();
  if (!cleaned) return null;
  const found = loadUidDirectory().find((e) => e.email?.trim().toLowerCase() === cleaned);
  if (!found) return null;
  const activeCycleKey = getCurrent30DayCycleKey();
  const isCurrentCycle = found.sendingCycleKey === activeCycleKey;
  const emailVipLevel = calculateVipLevel(found.totalRecharged ?? 0, found.uid);
  return {
    id: `usr-${found.uid}`,
    uid: found.uid,
    authUid: found.authUid,
    name: found.name,
    avatar: found.avatar,
    isGuest: false,
    isVip: emailVipLevel > 0,
    vipLevel: emailVipLevel,
    totalRecharged: found.totalRecharged ?? 0,
    charm: isCurrentCycle ? found.charm ?? 0 : 0,
    familyId: found.familyId,
    familyName: found.familyName,
    familyColor: found.familyColor,
    email: found.email,
    password: found.password,
    walletPassword: found.walletPassword,
    coins: found.coins,
    rechargeCoins: typeof found.rechargeCoins === 'number' ? found.rechargeCoins : 0,
    diamonds: typeof found.diamonds === 'number' ? found.diamonds : 0,
    gems: typeof found.gems === 'number' ? found.gems : 0,
    level: isCurrentCycle && typeof found.level === 'number' ? found.level : 0,
    xp: 0,
    totalSentCoins: 0,
    claimedLevelRewards: [],
    sendingCycleKey: activeCycleKey,
    followers: 0,
    following: 0,
    bio: 'AUREVO Voice Party Member',
    country: found.country || 'Global',
    language: found.language || 'English',
    isCoinSeller: isOfficialIdsRechargeUser(found.uid) || Boolean(found.isCoinSeller),
  };
}

export function authenticateWithUidAndPassword(
  uidInput: string,
  passwordInput: string
): { user?: UserProfile; error?: string } {
  const uid = uidInput.trim();
  const pass = passwordInput.trim();
  if (!uid || !pass) {
    return { error: 'Please enter both UID and Password.' };
  }

  const directory = loadUidDirectory();
  const found = directory.find((e) => e.uid === uid);
  const activeCycleKey = getCurrent30DayCycleKey();

  if (found) {
    if (found.password) {
      if (pass !== found.password) {
        return { error: `Incorrect password for UID ${uid}.` };
      }
    } else if (pass.length < 3) {
      return { error: 'Password must be at least 3 characters.' };
    }

    const activePass = found.password || pass;
    const isCurrentCycle = found.sendingCycleKey === activeCycleKey;
    const authVipLevel = calculateVipLevel(found.totalRecharged ?? 0, found.uid);
    const loggedUser: UserProfile = {
      id: `usr-${found.uid}`,
      uid: found.uid,
      authUid: found.authUid,
      name: found.name,
      avatar: found.avatar,
      isGuest: false,
      isVip: authVipLevel > 0,
      vipLevel: authVipLevel,
      totalRecharged: found.totalRecharged ?? 0,
      charm: isCurrentCycle ? found.charm ?? 0 : 0,
      familyId: found.familyId,
      familyName: found.familyName,
      familyColor: found.familyColor,
      email: found.email,
      password: activePass,
      walletPassword: found.walletPassword,
      coins: found.coins,
      rechargeCoins: typeof found.rechargeCoins === 'number' ? found.rechargeCoins : 0,
      diamonds: typeof found.diamonds === 'number' ? found.diamonds : 0,
      gems: typeof found.gems === 'number' ? found.gems : 0,
      level: isCurrentCycle && typeof found.level === 'number' ? found.level : 0,
      xp: 0,
      totalSentCoins: 0,
      claimedLevelRewards: [],
      claimedGrants: found.claimedGrants,
      sendingCycleKey: activeCycleKey,
      followers: 0,
      following: 0,
      bio: 'AUREVO Voice Party Member',
      country: found.country || 'Global',
      language: found.language || 'English',
      isCoinSeller: isOfficialIdsRechargeUser(found.uid) || Boolean(found.isCoinSeller),
    };
    if (!found.password) {
      upsertUidDirectoryAccount(loggedUser);
    }
    return { user: loggedUser };
  }

  return {
    error: 'Account not found. Sign in with Google or Create Account to get your AUREVO UID.',
  };
}

export function loadRechargeRecords(): RechargeRecord[] {
  ensureRoomsAndIdsWipeV4();
  return safeParse<RechargeRecord[]>(safeGetItem(KEYS.RECHARGE_HISTORY), []);
}

export function saveRechargeRecords(records: RechargeRecord[]): void {
  safeSetItem(KEYS.RECHARGE_HISTORY, JSON.stringify(records));
}

export function loadWalletTransactions(): WalletTransaction[] {
  ensureRoomsAndIdsWipeV4();
  const parsed = safeParse<WalletTransaction[]>(safeGetItem(KEYS.WALLET_TX), []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveWalletTransactions(txs: WalletTransaction[]): void {
  safeSetItem(KEYS.WALLET_TX, JSON.stringify(txs));
}

export function loadGameRanking(): GameRankEntry[] {
  ensureRoomsAndIdsWipeV4();
  const { cycleKey } = ensure30DayCycleReset();
  const parsed = safeParse<GameRankEntry[]>(safeGetItem(KEYS.GAME_RANKING), []);
  return Array.isArray(parsed)
    ? parsed
        .filter((e) => e && e.cycleKey === cycleKey && e.totalWon > 0)
        .map((e) => ({ ...e, vipLevel: typeof e.vipLevel === 'number' ? e.vipLevel : 0 }))
    : [];
}

export function saveGameRanking(entries: GameRankEntry[]): void {
  const cycleKey = getCurrent30DayCycleKey();
  const scoped = entries
    .filter((e) => e && e.totalWon > 0 && (!e.cycleKey || e.cycleKey === cycleKey))
    .map((e) => ({
      ...e,
      vipLevel: typeof e.vipLevel === 'number' ? e.vipLevel : 0,
      cycleKey: e.cycleKey || cycleKey,
    }));
  safeSetItem(KEYS.GAME_RANKING, JSON.stringify(scoped));
}

export function loadRoomContributions(): RoomContributionEntry[] {
  ensureRoomsAndIdsWipeV4();
  const { cycleKey } = ensure30DayCycleReset();
  const parsed = safeParse<RoomContributionEntry[]>(
    safeGetItem(KEYS.ROOM_CONTRIBUTIONS),
    []
  );
  return Array.isArray(parsed)
    ? parsed
        .filter((e) => e && e.cycleKey === cycleKey)
        .map((e) => ({ ...e, vipLevel: typeof e.vipLevel === 'number' ? e.vipLevel : 0 }))
    : [];
}

export function saveRoomContributions(entries: RoomContributionEntry[]): void {
  const cycleKey = getCurrent30DayCycleKey();
  const scoped = entries
    .filter((e) => e && (!e.cycleKey || e.cycleKey === cycleKey))
    .map((e) => ({
      ...e,
      vipLevel: typeof e.vipLevel === 'number' ? e.vipLevel : 0,
      cycleKey: e.cycleKey || cycleKey,
    }));
  safeSetItem(KEYS.ROOM_CONTRIBUTIONS, JSON.stringify(scoped));
}

export function computeFamilyLevel(points: number): number {
  if (points >= 100_000_000) return 10;
  if (points >= 50_000_000) return 9;
  if (points >= 25_000_000) return 8;
  if (points >= 10_000_000) return 7;
  if (points >= 5_000_000) return 6;
  if (points >= 2_000_000) return 5;
  if (points >= 1_000_000) return 4;
  if (points >= 250_000) return 3;
  if (points >= 50_000) return 2;
  return 1;
}

export function normalizeFamilies(families: FamilyGroup[]): FamilyGroup[] {
  const safeFamilies = (Array.isArray(families) ? families : []).filter(
    (f): f is FamilyGroup => Boolean(f && typeof f === 'object' && f.id)
  );

  return safeFamilies
    .map((family) => {
      const safeMembers = (Array.isArray(family.members) ? family.members : []).map((m) => ({
        ...m,
        vipLevel: typeof m.vipLevel === 'number' ? m.vipLevel : 0,
      }));
      const nextPoints = Math.max(0, family.points || 0);
      return {
        ...family,
        name: family.name || 'Family',
        tag: family.tag || 'FAM',
        slogan: family.slogan || '',
        members: safeMembers,
        level: Math.max(family.level || 1, computeFamilyLevel(nextPoints)),
        messages: Array.isArray(family.messages)
          ? family.messages.map((msg) => ({
              ...msg,
              senderVipLevel: typeof msg.senderVipLevel === 'number' ? msg.senderVipLevel : 0,
            }))
          : [],
        lastCheckInByUid: family.lastCheckInByUid || {},
      };
    })
    .sort((a, b) => b.points - a.points);
}

export function loadFamilies(): FamilyGroup[] {
  ensureRoomsAndIdsWipeV4();
  const stored = safeParse<FamilyGroup[] | null>(safeGetItem(KEYS.FAMILIES), null);
  if (!stored || !Array.isArray(stored)) {
    saveFamilies([]);
    return [];
  }
  return normalizeFamilies(stored);
}

export function saveFamilies(families: FamilyGroup[]): void {
  safeSetItem(KEYS.FAMILIES, JSON.stringify(families));
}

export function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const COIN_TREE_TASK_IDS: CoinTreeTaskId[] = [
  'game_consumption',
  'recharge_coins',
  'active_room',
  'active_new_room',
  'mic_room',
  'mic_new_room',
  'gifts_users',
  'gifts_new_users',
  'gift_coins',
  'owner_active_room',
  'owner_mic',
  'owner_convene',
  'owner_activity',
];

export function getCoinTreeDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultCoinTreeState(dateKey = getCoinTreeDateKey()): CoinTreeState {
  const progress = {} as Record<CoinTreeTaskId, number>;
  COIN_TREE_TASK_IDS.forEach((id) => {
    progress[id] = 0;
  });
  return {
    dateKey,
    progress,
    claimedMilestones: [],
    giftedRecipientsToday: [],
    visitedRoomsToday: [],
  };
}

export function normalizeCoinTreeState(
  raw?: Partial<CoinTreeState> | null
): CoinTreeState {
  const todayKey = getCoinTreeDateKey();
  if (!raw || raw.dateKey !== todayKey) {
    return createDefaultCoinTreeState(todayKey);
  }
  const base = createDefaultCoinTreeState(todayKey);
  const rawProgress = (raw.progress || {}) as Partial<Record<CoinTreeTaskId, unknown>>;
  COIN_TREE_TASK_IDS.forEach((id) => {
    const val = rawProgress[id];
    base.progress[id] = typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  });
  base.claimedMilestones = Array.isArray(raw.claimedMilestones)
    ? Array.from(
        new Set(
          raw.claimedMilestones.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
        )
      ).slice(0, 60)
    : [];
  base.giftedRecipientsToday = Array.isArray(raw.giftedRecipientsToday)
    ? Array.from(
        new Set(
          raw.giftedRecipientsToday.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
        )
      ).slice(0, 100)
    : [];
  base.visitedRoomsToday = Array.isArray(raw.visitedRoomsToday)
    ? Array.from(
        new Set(
          raw.visitedRoomsToday.filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
        )
      ).slice(0, 100)
    : [];
  return base;
}

export function loadCoinTreeState(): CoinTreeState {
  const stored = safeParse<Partial<CoinTreeState> | null>(safeGetItem(KEYS.COIN_TREE_STATE), null);
  const normalized = normalizeCoinTreeState(stored);
  if (!stored || stored.dateKey !== normalized.dateKey) {
    saveCoinTreeState(normalized);
  }
  return normalized;
}

export function saveCoinTreeState(state: CoinTreeState): void {
  safeSetItem(KEYS.COIN_TREE_STATE, JSON.stringify(normalizeCoinTreeState(state)));
}
