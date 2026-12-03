import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  firebaseDatabaseId,
  firebaseProjectId,
  handleFirestoreError,
  hasVerifiedActiveAuth,
  isTransientNetworkError,
  OperationType,
  withFirestoreRetry,
} from '../firebase';
import {
  ChatMessage,
  CoinTreeState,
  DailyCheckinState,
  DailyTaskItem,
  DirectThread,
  FamilyGroup,
  FriendEntry,
  MicSeat,
  RechargeRecord,
  RoomContributionEntry,
  ShareRewardState,
  UidDirectoryEntry,
  UserProfile,
  VoiceRoom,
  WalletTransaction,
} from '../types';
import {
  deriveYamiUidFromAuthUid,
  getCurrent30DayCycleBounds,
  getCurrent30DayCycleKey,
  normalizeCoinTreeState,
  ROOMS_AND_IDS_RESET_EPOCH_MS,
} from '../utils/storage';
import { calculateVipLevel } from '../utils/vip';

export interface SyncedUserExtras {
  dailyTasks?: DailyTaskItem[];
  dailyCheckin?: DailyCheckinState;
  shareReward?: ShareRewardState;
  coinTreeState?: CoinTreeState;
  recentRoomIds?: string[];
  walletTransactions?: WalletTransaction[];
  activeSessionId?: string;
}

export interface FetchedUserBundle {
  user: UserProfile;
  extras: SyncedUserExtras;
}

export interface RemoteDirectMessageDoc {
  id: string;
  fromUid: string;
  fromAuthUid: string;
  fromName: string;
  fromAvatar: string;
  toUid: string;
  toAuthUid: string;
  text: string;
  time: string;
}

export type RoomSyncScope =
  | 'full'
  | 'host_live'
  | 'admin_settings'
  | 'seats'
  | 'listeners'
  | 'gift'
  | 'coin_tree'
  | 'cover_image'
  | 'leave';

interface RemoteRoomMeta {
  hostAuthUid: string;
  hostUid: string;
  adminAuthUids: string[];
}

interface RemoteFamilyMeta {
  leaderAuthUid: string;
}

const remoteRoomMetaMap = new Map<string, RemoteRoomMeta>();
const remoteFamilyMetaMap = new Map<string, RemoteFamilyMeta>();
const confirmedUserYamiUidMap = new Map<string, string>();
const inspectedUserDocSet = new Set<string>();
const confirmedPublicUserAuthMap = new Map<string, string>();
const inspectedPublicUserDocSet = new Set<string>();
const inFlightUserSyncMap = new Map<string, Promise<SyncUserResult>>();

export async function waitForPendingUserSync(timeoutMs = 800): Promise<void> {
  const pending = Array.from(inFlightUserSyncMap.values());
  if (pending.length === 0) return;
  await Promise.race([
    Promise.allSettled(pending),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

const ALLOWED_USER_PRIVATE_KEYS = new Set([
  'authUid',
  'yamiUid',
  'name',
  'avatar',
  'email',
  'coins',
  'diamonds',
  'gems',
  'totalRecharged',
  'vipLevel',
  'familyId',
  'familyName',
  'familyColor',
  'level',
  'xp',
  'totalSentCoins',
  'claimedLevelRewards',
  'claimedRoomPolicyRewards',
  'claimedGrants',
  'charm',
  'bio',
  'cpPartner',
  'walletPassword',
  'dailyTasks',
  'dailyCheckin',
  'shareReward',
  'recentRoomIds',
  'walletTransactions',
  'coinTreeState',
  'activeSessionId',
  'cycleKey',
  'country',
  'language',
  'isCoinSeller',
  'updatedAt',
]);

const ALLOWED_PUBLIC_USER_KEYS = new Set([
  'yamiUid',
  'authUid',
  'name',
  'avatar',
  'vipLevel',
  'level',
  'coins',
  'totalRecharged',
  'charm',
  'familyId',
  'familyName',
  'familyColor',
  'cpPartner',
  'activeSessionId',
  'cycleKey',
  'country',
  'language',
  'isCoinSeller',
  'updatedAt',
]);

function safeNonNegInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : fallback;
}

function safeValidIdOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, 128);
  return /^[a-zA-Z0-9_-]+$/.test(trimmed) ? trimmed : null;
}

function isNotFoundFirestoreError(err: unknown): boolean {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return code === 'not-found' || msg.includes('no document to update');
}

function isPermissionDeniedError(err: unknown): boolean {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return code === 'permission-denied' || msg.includes('missing or insufficient permissions');
}

function isAuthAbortedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return msg.includes('firestore-write-aborted-auth-changed');
}

function sanitizeSeatsForFirestore(seats: MicSeat[]): Record<string, unknown>[] {
  const normalized: Record<string, unknown>[] = [];
  for (let i = 1; i <= 16; i++) {
    const existing = seats.find((s) => s.seatNumber === i);
    normalized.push({
      seatNumber: i,
      occupantId: existing?.occupantId ?? null,
      occupantUid: existing?.occupantUid ?? null,
      occupantName: existing?.occupantName ?? null,
      occupantAvatar: existing?.occupantAvatar ?? null,
      occupantVipLevel: existing?.occupantVipLevel ?? 0,
      occupantFamilyName: existing?.occupantFamilyName ?? null,
      occupantFamilyColor: existing?.occupantFamilyColor ?? null,
      charm: existing?.charm ?? 0,
      isBoss: Boolean(existing?.isBoss),
      isHost: Boolean(existing?.isHost),
      isAdmin: Boolean(existing?.isAdmin),
      isMuted: Boolean(existing?.isMuted),
      isSpeaking: Boolean(existing?.isSpeaking),
      isLocked: Boolean(existing?.isLocked),
    });
  }
  return normalized;
}

export async function fetchFirebaseUserBundle(
  authUid: string
): Promise<FetchedUserBundle | null> {
  const path = `users/${authUid}`;
  try {
    const snap = await withFirestoreRetry(() => getDoc(doc(db, 'users', authUid)), {
      maxAttempts: 3,
      baseDelayMs: 300,
    });
      if (!snap.exists()) return null;
    const data = snap.data();
    if (isPreResetDoc(data.updatedAt)) {
      return null;
    }
    const yamiUid = String(data.yamiUid || '').trim();
    if (!yamiUid) return null;
    confirmedUserYamiUidMap.set(authUid, yamiUid);
    const totalRecharged = typeof data.totalRecharged === 'number' ? data.totalRecharged : 0;
    const currentCycleKey = getCurrent30DayCycleKey();
    const isCurrentCycle = data.cycleKey === currentCycleKey;
    const user: UserProfile = {
      id: `usr-${yamiUid}`,
      uid: yamiUid,
      authUid,
      name: String(data.name || `User ${yamiUid}`),
      avatar: String(data.avatar || 'violet-rose'),
      email: typeof data.email === 'string' ? data.email : undefined,
      walletPassword: typeof data.walletPassword === 'string' ? data.walletPassword : undefined,
      coins: typeof data.coins === 'number' ? data.coins : 2_000_000,
      rechargeCoins: typeof data.rechargeCoins === 'number' && data.rechargeCoins >= 0 ? data.rechargeCoins : 0,
      diamonds: typeof data.diamonds === 'number' ? data.diamonds : 0,
      gems: typeof data.gems === 'number' && data.gems >= 0 ? Math.floor(data.gems) : 0,
      totalRecharged,
      vipLevel: calculateVipLevel(totalRecharged, yamiUid),
      isVip: calculateVipLevel(totalRecharged, yamiUid) > 0,
      isGuest: false,
      charm: isCurrentCycle && typeof data.charm === 'number' ? data.charm : 0,
      cpPartner:
        data.cpPartner && typeof data.cpPartner === 'object'
          ? (data.cpPartner as UserProfile['cpPartner'])
          : undefined,
      familyId: typeof data.familyId === 'string' ? data.familyId : undefined,
      familyName: typeof data.familyName === 'string' ? data.familyName : undefined,
      familyColor: data.familyColor ?? undefined,
      level: isCurrentCycle && typeof data.level === 'number' ? data.level : 0,
      xp: isCurrentCycle && typeof data.xp === 'number' ? data.xp : 0,
      totalSentCoins:
        isCurrentCycle && typeof data.totalSentCoins === 'number' ? data.totalSentCoins : 0,
      claimedLevelRewards:
        isCurrentCycle && Array.isArray(data.claimedLevelRewards)
          ? data.claimedLevelRewards.filter((n): n is number => typeof n === 'number')
          : [],
      claimedRoomPolicyRewards:
        isCurrentCycle && Array.isArray(data.claimedRoomPolicyRewards)
          ? data.claimedRoomPolicyRewards.filter((s): s is string => typeof s === 'string')
          : [],
      claimedGrants: Array.isArray(data.claimedGrants)
        ? data.claimedGrants.filter((s): s is string => typeof s === 'string')
        : [],
      sendingCycleKey: currentCycleKey,
      followers: 0,
      following: 0,
      bio:
        typeof data.bio === 'string' && data.bio.trim()
          ? data.bio
          : 'AUREVO Voice Party Member',
      country: typeof data.country === 'string' && data.country.trim() ? data.country.trim() : 'Global',
      language: typeof data.language === 'string' && data.language.trim() ? data.language.trim() : 'English',
      isCoinSeller: Boolean(data.isCoinSeller) || yamiUid === '6335528',
    };
    const extras: SyncedUserExtras = {
      dailyTasks: Array.isArray(data.dailyTasks) ? (data.dailyTasks as DailyTaskItem[]) : undefined,
      dailyCheckin:
        data.dailyCheckin && typeof data.dailyCheckin === 'object'
          ? (data.dailyCheckin as DailyCheckinState)
          : undefined,
      shareReward:
        data.shareReward && typeof data.shareReward === 'object'
          ? (data.shareReward as ShareRewardState)
          : undefined,
      coinTreeState:
        data.coinTreeState && typeof data.coinTreeState === 'object'
          ? normalizeCoinTreeState(data.coinTreeState as Partial<CoinTreeState>)
          : undefined,
      recentRoomIds: Array.isArray(data.recentRoomIds)
        ? data.recentRoomIds.filter((r): r is string => typeof r === 'string')
        : undefined,
      walletTransactions: Array.isArray(data.walletTransactions)
        ? (data.walletTransactions as WalletTransaction[])
        : undefined,
      activeSessionId:
        typeof data.activeSessionId === 'string' && data.activeSessionId.trim()
          ? data.activeSessionId.trim()
          : undefined,
    };
    return { user, extras };
  } catch (err) {
    if (isTransientNetworkError(err)) {
      console.warn(`Transient network warning reading ${path}:`, err);
      return null;
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchFirebaseUserDoc(authUid: string): Promise<UserProfile | null> {
  const bundle = await fetchFirebaseUserBundle(authUid);
  return bundle ? bundle.user : null;
}

export async function fetchAllPublicUsers(): Promise<UidDirectoryEntry[]> {
  const path = 'publicUsers';
  try {
    const snap = await withFirestoreRetry(() => getDocs(collection(db, 'publicUsers')), {
      maxAttempts: 3,
      baseDelayMs: 300,
    });
    const currentCycleKey = getCurrent30DayCycleKey();
    const entries: UidDirectoryEntry[] = [];
    snap.docs.forEach((d) => {
      const data = d.data();
      const rawUpdatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
      const updatedAtMs =
        rawUpdatedAt && typeof rawUpdatedAt.toMillis === 'function' ? rawUpdatedAt.toMillis() : null;
      if (updatedAtMs === null || updatedAtMs < ROOMS_AND_IDS_RESET_EPOCH_MS) {
        return;
      }
      const rowCycleKey = typeof data.cycleKey === 'string' ? data.cycleKey : undefined;
      const isCurrentCycle = rowCycleKey === currentCycleKey;
      entries.push({
        uid: String(data.yamiUid || d.id),
        authUid: typeof data.authUid === 'string' ? data.authUid : undefined,
        name: String(data.name || 'Yami Star User'),
        avatar: String(data.avatar || 'violet-rose'),
        vipLevel:
          typeof data.vipLevel === 'number' && data.vipLevel > 0
            ? Math.min(7, Math.floor(data.vipLevel))
            : calculateVipLevel(typeof data.totalRecharged === 'number' ? data.totalRecharged : 0),
        level: isCurrentCycle && typeof data.level === 'number' ? data.level : 0,
        coins: typeof data.coins === 'number' ? data.coins : 0,
        rechargeCoins: typeof data.rechargeCoins === 'number' && data.rechargeCoins >= 0 ? data.rechargeCoins : 0,
        totalRecharged: typeof data.totalRecharged === 'number' ? data.totalRecharged : 0,
        charm: isCurrentCycle && typeof data.charm === 'number' ? data.charm : 0,
        sendingCycleKey: rowCycleKey,
        familyId: typeof data.familyId === 'string' ? data.familyId : undefined,
        familyName: typeof data.familyName === 'string' ? data.familyName : undefined,
        familyColor: data.familyColor ?? undefined,
        cpPartner:
          data.cpPartner && typeof data.cpPartner === 'object'
            ? (data.cpPartner as UserProfile['cpPartner'])
            : null,
      });
    });
    return entries;
  } catch (err) {
    if (isTransientNetworkError(err)) {
      console.warn(`Transient network warning listing ${path}:`, err);
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function resolveFreeYamiUidFromFirestore(
  fallbackUid: string,
  authUid?: string
): Promise<string> {
  const activeAuthUid = authUid || auth.currentUser?.uid || '';
  const initialCandidate =
    fallbackUid && fallbackUid.trim()
      ? fallbackUid.trim()
      : deriveYamiUidFromAuthUid(activeAuthUid);

  if (!hasVerifiedActiveAuth(activeAuthUid || undefined)) {
    return initialCandidate;
  }

  let candidateNum = Number.parseInt(initialCandidate, 10);
  if (!Number.isFinite(candidateNum) || candidateNum < 2_000_000 || candidateNum > 9_999_999) {
    candidateNum = Number.parseInt(deriveYamiUidFromAuthUid(activeAuthUid), 10) || 2_000_000;
  }

  for (let attempt = 0; attempt < 24; attempt += 1) {
    if (!hasVerifiedActiveAuth(activeAuthUid || undefined)) {
      return initialCandidate;
    }
    const candidate = String(candidateNum);
    try {
      const snap = await withFirestoreRetry(() => getDoc(doc(db, 'publicUsers', candidate)), {
        maxAttempts: 2,
        baseDelayMs: 200,
        shouldContinue: () => hasVerifiedActiveAuth(activeAuthUid || undefined),
      });
      if (!snap.exists()) {
        return candidate;
      }
      const data = snap.data();
      const docOwner = String(data.authUid || '').trim();
      if (activeAuthUid && docOwner === activeAuthUid) {
        return candidate;
      }
      if (!docOwner && isPreResetDoc(data.updatedAt)) {
        return candidate;
      }
    } catch {
      return candidate;
    }
    candidateNum = 2_000_000 + ((candidateNum - 2_000_000 + 1 + attempt * 7) % 8_000_000);
  }

  return String(2_000_000 + (Date.now() % 8_000_000));
}

export interface SyncUserResult {
  status: 'ok' | 'skipped' | 'uid_mismatch';
  existingYamiUid?: string;
}

export async function syncUserToFirestore(
  user: UserProfile,
  authUid: string,
  extras?: SyncedUserExtras
): Promise<SyncUserResult> {
  if (!hasVerifiedActiveAuth(authUid)) {
    return { status: 'skipped' };
  }
  const safeUid = safeValidIdOrNull(user.uid);
  if (!safeUid) {
    return { status: 'skipped' };
  }

  const prevInFlight = inFlightUserSyncMap.get(authUid);
  const runTask = async (): Promise<SyncUserResult> => {
    if (prevInFlight) {
      await prevInFlight.catch(() => {});
    }
    if (!hasVerifiedActiveAuth(authUid)) {
      return { status: 'skipped' };
    }

    const cachedYamiUid = confirmedUserYamiUidMap.get(authUid);
    if (cachedYamiUid && cachedYamiUid !== safeUid) {
      return { status: 'uid_mismatch', existingYamiUid: cachedYamiUid };
    }

    let existingUserDocData: Record<string, unknown> | null = null;
    let forceReplaceUserDoc = false;
    if (!inspectedUserDocSet.has(authUid)) {
      try {
        const existingSnap = await getDoc(doc(db, 'users', authUid));
        if (!hasVerifiedActiveAuth(authUid)) {
          return { status: 'skipped' };
        }
        inspectedUserDocSet.add(authUid);
        if (existingSnap.exists()) {
          existingUserDocData = existingSnap.data() as Record<string, unknown>;
          const isOldPreReset = isPreResetDoc(existingUserDocData.updatedAt);
          const existingYamiUid = String(existingUserDocData.yamiUid || '').trim();
          if (existingYamiUid && !isOldPreReset) {
            confirmedUserYamiUidMap.set(authUid, existingYamiUid);
            if (existingYamiUid !== safeUid) {
              return { status: 'uid_mismatch', existingYamiUid };
            }
          }
          forceReplaceUserDoc =
            isOldPreReset ||
            Object.keys(existingUserDocData).some((k) => !ALLOWED_USER_PRIVATE_KEYS.has(k));
        }
      } catch (readErr) {
        if (!hasVerifiedActiveAuth(authUid) || isTransientNetworkError(readErr) || isPermissionDeniedError(readErr)) {
          return { status: 'skipped' };
        }
      }
    }

    if (!hasVerifiedActiveAuth(authUid)) {
      return { status: 'skipped' };
    }

    const vipLevel = calculateVipLevel(user.totalRecharged ?? 0, safeUid);
    const privatePath = `users/${authUid}`;
    const publicPath = `publicUsers/${safeUid}`;
    const activeCycleKey = String(user.sendingCycleKey || getCurrent30DayCycleKey()).slice(0, 32);
    const safeName = (user.name || '').trim().slice(0, 60) || `User ${safeUid}`;
    const safeAvatar = (user.avatar || '').trim().slice(0, 50000) || 'violet-rose';
    const safeEmail =
      typeof user.email === 'string' && user.email.trim()
        ? user.email.trim().slice(0, 160)
        : null;
    const safeFamilyId = safeValidIdOrNull(user.familyId);
    const safeFamilyName =
      typeof user.familyName === 'string' && user.familyName.trim()
        ? user.familyName.trim().slice(0, 40)
        : null;
    const safeFamilyColor =
      user.familyColor === 'red' || user.familyColor === 'gold' || user.familyColor === 'pink'
        ? user.familyColor
        : null;
    const safeLevel = Math.min(110, safeNonNegInt(user.level, 0));
    const safeXp = Math.min(100, safeNonNegInt(user.xp, 0));

    const privatePayload: Record<string, unknown> = {
      authUid,
      yamiUid: safeUid,
      name: safeName,
      avatar: safeAvatar,
      email: safeEmail,
      coins: safeNonNegInt(user.coins, 0),
      rechargeCoins: safeNonNegInt(user.rechargeCoins, 0),
      diamonds: safeNonNegInt(user.diamonds, 0),
      gems: safeNonNegInt(user.gems, 0),
      totalRecharged: safeNonNegInt(user.totalRecharged, 0),
      vipLevel,
      charm: safeNonNegInt(user.charm, 0),
      familyId: safeFamilyId,
      familyName: safeFamilyName,
      familyColor: safeFamilyColor,
      level: safeLevel,
      xp: safeXp,
      totalSentCoins: safeNonNegInt(user.totalSentCoins, 0),
      claimedLevelRewards: (user.claimedLevelRewards ?? [])
        .filter((n) => typeof n === 'number' && Number.isFinite(n))
        .slice(0, 11),
      claimedRoomPolicyRewards: (user.claimedRoomPolicyRewards ?? [])
        .filter((s) => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 100),
      claimedGrants: (user.claimedGrants ?? [])
        .filter((s) => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 50),
      cycleKey: activeCycleKey,
      bio: (user.bio || '').slice(0, 240),
      cpPartner:
        user.cpPartner && typeof user.cpPartner === 'object' ? user.cpPartner : null,
      walletPassword: user.walletPassword ? String(user.walletPassword).slice(0, 32) : null,
      country: (user.country || 'Global').slice(0, 40),
      language: (user.language || 'English').slice(0, 40),
      isCoinSeller: Boolean(user.isCoinSeller) || safeUid === '6335528',
      updatedAt: serverTimestamp(),
    };

    if (extras?.dailyTasks) {
      privatePayload.dailyTasks = extras.dailyTasks.slice(0, 8);
    } else if (forceReplaceUserDoc && Array.isArray(existingUserDocData?.dailyTasks)) {
      privatePayload.dailyTasks = (existingUserDocData.dailyTasks as DailyTaskItem[]).slice(0, 8);
    }
    if (extras?.dailyCheckin) {
      privatePayload.dailyCheckin = extras.dailyCheckin;
    } else if (
      forceReplaceUserDoc &&
      existingUserDocData?.dailyCheckin &&
      typeof existingUserDocData.dailyCheckin === 'object'
    ) {
      privatePayload.dailyCheckin = existingUserDocData.dailyCheckin;
    }
    if (extras?.shareReward) {
      privatePayload.shareReward = extras.shareReward;
    } else if (
      forceReplaceUserDoc &&
      existingUserDocData?.shareReward &&
      typeof existingUserDocData.shareReward === 'object'
    ) {
      privatePayload.shareReward = existingUserDocData.shareReward;
    }
    if (extras?.coinTreeState) {
      privatePayload.coinTreeState = normalizeCoinTreeState(extras.coinTreeState);
    } else if (
      forceReplaceUserDoc &&
      existingUserDocData?.coinTreeState &&
      typeof existingUserDocData.coinTreeState === 'object'
    ) {
      privatePayload.coinTreeState = normalizeCoinTreeState(
        existingUserDocData.coinTreeState as Partial<CoinTreeState>
      );
    }
    if (extras?.recentRoomIds) {
      privatePayload.recentRoomIds = extras.recentRoomIds.slice(0, 20);
    } else if (forceReplaceUserDoc && Array.isArray(existingUserDocData?.recentRoomIds)) {
      privatePayload.recentRoomIds = (existingUserDocData.recentRoomIds as string[]).slice(0, 20);
    }
    if (extras?.walletTransactions) {
      privatePayload.walletTransactions = extras.walletTransactions.slice(0, 30);
    } else if (
      forceReplaceUserDoc &&
      Array.isArray(existingUserDocData?.walletTransactions)
    ) {
      privatePayload.walletTransactions = (
        existingUserDocData.walletTransactions as WalletTransaction[]
      ).slice(0, 30);
    }
    if (extras?.activeSessionId && extras.activeSessionId.trim()) {
      privatePayload.activeSessionId = extras.activeSessionId.trim().slice(0, 128);
    } else if (
      forceReplaceUserDoc &&
      typeof existingUserDocData?.activeSessionId === 'string' &&
      existingUserDocData.activeSessionId.trim()
    ) {
      privatePayload.activeSessionId = existingUserDocData.activeSessionId.trim().slice(0, 128);
    }

    const publicPayload: Record<string, unknown> = {
      yamiUid: safeUid,
      authUid,
      name: safeName,
      avatar: safeAvatar,
      vipLevel,
      level: safeLevel,
      coins: safeNonNegInt(user.coins, 0),
      rechargeCoins: safeNonNegInt(user.rechargeCoins, 0),
      totalRecharged: safeNonNegInt(user.totalRecharged, 0),
      charm: safeNonNegInt(user.charm, 0),
      cycleKey: activeCycleKey,
      familyId: safeFamilyId,
      familyName: safeFamilyName,
      familyColor: safeFamilyColor,
      cpPartner:
        user.cpPartner && typeof user.cpPartner === 'object' ? user.cpPartner : null,
      country: (user.country || 'Global').slice(0, 40),
      language: (user.language || 'English').slice(0, 40),
      isCoinSeller: Boolean(user.isCoinSeller) || safeUid === '6335528',
      updatedAt: serverTimestamp(),
    };

    if (extras?.activeSessionId && extras.activeSessionId.trim()) {
      publicPayload.activeSessionId = extras.activeSessionId.trim().slice(0, 128);
    }

    const privateWrite = withFirestoreRetry(
      () => {
        if (!hasVerifiedActiveAuth(authUid)) {
          throw new Error('firestore-write-aborted-auth-changed');
        }
        return forceReplaceUserDoc
          ? setDoc(doc(db, 'users', authUid), privatePayload)
          : setDoc(doc(db, 'users', authUid), privatePayload, { merge: true });
      },
      { shouldContinue: () => hasVerifiedActiveAuth(authUid) }
    )
      .then(() => {
        confirmedUserYamiUidMap.set(authUid, safeUid);
      })
      .catch((err) => {
        if (!hasVerifiedActiveAuth(authUid) || isAuthAbortedError(err)) {
          return;
        }
        if (isTransientNetworkError(err)) {
          console.warn(`Queued/deferred offline write (${privatePath})`);
          return;
        }
        handleFirestoreError(err, OperationType.WRITE, privatePath);
      });

    let publicCollisionResolvedUid: string | undefined;
    const runPublicWrite = async () => {
      if (!hasVerifiedActiveAuth(authUid)) return;
      const knownPublicOwner = confirmedPublicUserAuthMap.get(safeUid);
      if (knownPublicOwner && knownPublicOwner !== authUid) {
        return;
      }
      let forceReplacePublicDoc = false;
      if (!inspectedPublicUserDocSet.has(safeUid)) {
        try {
          const pubSnap = await getDoc(doc(db, 'publicUsers', safeUid));
          if (!hasVerifiedActiveAuth(authUid)) return;
          if (pubSnap.exists()) {
            const pubData = pubSnap.data() as Record<string, unknown>;
            const pubOwner = String(pubData.authUid || '').trim();
            const isOldPreReset = isPreResetDoc(pubData.updatedAt);
            if (pubOwner && pubOwner !== authUid) {
              confirmedPublicUserAuthMap.set(safeUid, pubOwner);
              inspectedPublicUserDocSet.add(safeUid);
              return;
            }
            if (!pubOwner && !isOldPreReset) {
              confirmedPublicUserAuthMap.set(safeUid, '__unowned__');
              inspectedPublicUserDocSet.add(safeUid);
              return;
            }
            if (pubOwner === authUid) {
              confirmedPublicUserAuthMap.set(safeUid, pubOwner);
            }
            forceReplacePublicDoc =
              !pubOwner ||
              isOldPreReset ||
              Object.keys(pubData).some((k) => !ALLOWED_PUBLIC_USER_KEYS.has(k));
          }
        } catch (readErr) {
          if (
            !hasVerifiedActiveAuth(authUid) ||
            isTransientNetworkError(readErr) ||
            isPermissionDeniedError(readErr)
          ) {
            return;
          }
        }
      }

      if (!hasVerifiedActiveAuth(authUid)) return;

      await withFirestoreRetry(
        () => {
          if (!hasVerifiedActiveAuth(authUid)) {
            throw new Error('firestore-write-aborted-auth-changed');
          }
          return forceReplacePublicDoc
            ? setDoc(doc(db, 'publicUsers', safeUid), publicPayload)
            : setDoc(doc(db, 'publicUsers', safeUid), publicPayload, { merge: true });
        },
        { shouldContinue: () => hasVerifiedActiveAuth(authUid) }
      );
      inspectedPublicUserDocSet.add(safeUid);
      confirmedPublicUserAuthMap.set(safeUid, authUid);
    };

    const publicWrite = runPublicWrite().catch((err) => {
      if (!hasVerifiedActiveAuth(authUid) || isAuthAbortedError(err)) {
        return;
      }
      if (isTransientNetworkError(err)) {
        console.warn(`Queued/deferred offline write (${publicPath})`);
        return;
      }
      if (isPermissionDeniedError(err)) {
        inspectedPublicUserDocSet.delete(safeUid);
      }
      handleFirestoreError(err, OperationType.WRITE, publicPath);
    });

    await Promise.all([privateWrite, publicWrite]);
    if (publicCollisionResolvedUid) {
      return { status: 'uid_mismatch', existingYamiUid: publicCollisionResolvedUid };
    }
    return { status: 'ok' };
  };

  const taskPromise = runTask();
  inFlightUserSyncMap.set(authUid, taskPromise);
  try {
    return await taskPromise;
  } finally {
    if (inFlightUserSyncMap.get(authUid) === taskPromise) {
      inFlightUserSyncMap.delete(authUid);
    }
  }
}

export async function claimDeviceSessionInFirestore(
  authUid: string,
  yamiUid: string,
  sessionId: string
): Promise<void> {
  if (
    !auth.currentUser ||
    !auth.currentUser.emailVerified ||
    auth.currentUser.uid !== authUid
  ) {
    return;
  }
  const cleanSid = sessionId.trim().slice(0, 128);
  if (!cleanSid) return;

  const knownYamiUid = confirmedUserYamiUidMap.get(authUid);
  if (knownYamiUid && yamiUid && knownYamiUid !== yamiUid) {
    return;
  }

  const writes: Promise<void>[] = [
    updateDoc(doc(db, 'users', authUid), {
      activeSessionId: cleanSid,
      updatedAt: serverTimestamp(),
    }).catch(() => {}),
  ];

  const safeUid = safeValidIdOrNull(yamiUid);
  if (safeUid) {
    const pubOwner = confirmedPublicUserAuthMap.get(safeUid);
    if (!pubOwner || pubOwner === authUid) {
      writes.push(
        updateDoc(doc(db, 'publicUsers', safeUid), {
          activeSessionId: cleanSid,
          updatedAt: serverTimestamp(),
        }).catch(() => {})
      );
    }
  }

  await Promise.all(writes);
}

export function subscribeActiveDeviceSession(params: {
  authUid: string;
  yamiUid?: string;
  onSessionUpdate: (info: {
    source: 'users';
    activeSessionId: string | null;
    exists: boolean;
    fromCache: boolean;
  }) => void;
}): () => void {
  const { authUid, onSessionUpdate } = params;

  return onSnapshot(
    doc(db, 'users', authUid),
    (snap) => {
      const data = snap.data();
      const sid =
        data && typeof data.activeSessionId === 'string' && data.activeSessionId.trim()
          ? data.activeSessionId.trim()
          : null;
      onSessionUpdate({
        source: 'users',
        activeSessionId: sid,
        exists: snap.exists(),
        fromCache: snap.metadata.fromCache,
      });
    },
    (err) => {
      console.warn('Active session listener (users) error:', err.message);
    }
  );
}

export function subscribePublicUsers(
  onData: (entries: UidDirectoryEntry[]) => void
): () => void {
  const path = 'publicUsers';
  return onSnapshot(
    collection(db, 'publicUsers'),
    (snap) => {
      const currentCycleKey = getCurrent30DayCycleKey();
      const entries: UidDirectoryEntry[] = [];
      snap.docs.forEach((d) => {
        const data = d.data();
        const rawUpdatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
        const updatedAtMs =
          rawUpdatedAt && typeof rawUpdatedAt.toMillis === 'function' ? rawUpdatedAt.toMillis() : null;
        if (
          !d.metadata.hasPendingWrites &&
          (updatedAtMs === null || updatedAtMs < ROOMS_AND_IDS_RESET_EPOCH_MS)
        ) {
          return;
        }
        const rowCycleKey = typeof data.cycleKey === 'string' ? data.cycleKey : undefined;
        const isCurrentCycle = rowCycleKey === currentCycleKey;
        entries.push({
          uid: String(data.yamiUid || d.id),
          authUid: typeof data.authUid === 'string' ? data.authUid : undefined,
          name: String(data.name || 'Yami Star User'),
          avatar: String(data.avatar || 'violet-rose'),
          vipLevel:
            typeof data.vipLevel === 'number' && data.vipLevel > 0
              ? Math.min(7, Math.floor(data.vipLevel))
              : calculateVipLevel(typeof data.totalRecharged === 'number' ? data.totalRecharged : 0),
          level: isCurrentCycle && typeof data.level === 'number' ? data.level : 0,
          coins: typeof data.coins === 'number' ? data.coins : 0,
          rechargeCoins: typeof data.rechargeCoins === 'number' && data.rechargeCoins >= 0 ? data.rechargeCoins : 0,
          totalRecharged: typeof data.totalRecharged === 'number' ? data.totalRecharged : 0,
          charm: isCurrentCycle && typeof data.charm === 'number' ? data.charm : 0,
          sendingCycleKey: rowCycleKey,
          familyId: typeof data.familyId === 'string' ? data.familyId : undefined,
          familyName: typeof data.familyName === 'string' ? data.familyName : undefined,
          familyColor: data.familyColor ?? undefined,
          cpPartner:
            data.cpPartner && typeof data.cpPartner === 'object'
              ? (data.cpPartner as UserProfile['cpPartner'])
              : null,
          country: typeof data.country === 'string' ? data.country : undefined,
          language: typeof data.language === 'string' ? data.language : undefined,
          isCoinSeller: Boolean(data.isCoinSeller) || String(data.yamiUid || d.id) === '6335528',
        });
      });
      onData(entries);
    },
    (err) => {
      console.warn('PublicUsers listener error:', err.message, path);
    }
  );
}

function buildFullRoomPayload(room: VoiceRoom, resolvedHostAuthUid: string): Record<string, unknown> {
  const safeHostUid =
    String(room.hostUid || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64) ||
    deriveYamiUidFromAuthUid(resolvedHostAuthUid);
  const safeHostId = String(room.hostId || `usr-${safeHostUid}`).trim().slice(0, 64) || `usr-${safeHostUid}`;
  const safeTopic = ['Music', 'Gaming', 'Chatting', 'Poetry', 'Funny'].includes(room.topic)
    ? room.topic
    : 'Chatting';

  return {
    id: room.id,
    name: (room.name || 'Yami Star Room').trim().slice(0, 64) || 'Yami Star Room',
    topic: safeTopic,
    subtitle: (room.subtitle || '').slice(0, 120),
    announcement: room.announcement ? room.announcement.slice(0, 240) : null,
    bossMode: Boolean(room.bossMode),
    rocketLevel: Math.min(5, Math.max(1, room.rocketLevel ?? 1)),
    rocketProgress: Math.max(0, room.rocketProgress ?? 0),
    coinTreeCoins: Math.max(0, Math.floor(room.coinTreeCoins ?? 0)),
    hostId: safeHostId,
    hostUid: safeHostUid,
    hostAuthUid: resolvedHostAuthUid,
    hostName: (room.hostName || 'Host').trim().slice(0, 60) || 'Host',
    hostAvatar: (room.hostAvatar || 'violet-rose').slice(0, 50000) || 'violet-rose',
    hostVipLevel: Math.min(7, Math.max(0, Math.floor(room.hostVipLevel ?? 0))),
    hostFamilyName: room.hostFamilyName ? room.hostFamilyName.slice(0, 40) : null,
    hostFamilyColor: room.hostFamilyColor || null,
    adminIds: (room.adminIds || []).slice(0, 20),
    adminAuthUids: (room.adminAuthUids || []).slice(0, 20),
    coverImage: (room.coverImage || '').slice(0, 50000),
    listenersCount: Math.max(0, Math.floor(room.listenersCount)),
    isLive: Boolean(room.isLive),
    isPrivate: Boolean(room.isPrivate),
    password: room.password ? room.password.slice(0, 32) : null,
    country: (room.country || 'Global').slice(0, 40),
    language: (room.language || 'English').slice(0, 40),
    raisedHandUids: Array.isArray(room.raisedHandUids) ? room.raisedHandUids.slice(0, 50) : [],
    seats: sanitizeSeatsForFirestore(room.seats),
    updatedAt: serverTimestamp(),
  };
}

function buildScopedRoomUpdatePayload(
  room: VoiceRoom,
  scope: RoomSyncScope,
  roles: { isHost: boolean; isAdmin: boolean }
): Record<string, unknown> | null {
  const safeSeats = sanitizeSeatsForFirestore(room.seats);
  const safeListeners = Math.max(0, Math.floor(room.listenersCount));
  const safeRocketLevel = Math.min(5, Math.max(1, room.rocketLevel ?? 1));
  const safeRocketProgress = Math.max(0, room.rocketProgress ?? 0);

  if (scope === 'seats') {
    return {
      seats: safeSeats,
      raisedHandUids: Array.isArray(room.raisedHandUids) ? room.raisedHandUids.slice(0, 50) : [],
      updatedAt: serverTimestamp(),
    };
  }
  if (scope === 'listeners') {
    return {
      listenersCount: safeListeners,
      raisedHandUids: Array.isArray(room.raisedHandUids) ? room.raisedHandUids.slice(0, 50) : [],
      updatedAt: serverTimestamp(),
    };
  }
  if (scope === 'gift') {
    return {
      seats: safeSeats,
      rocketLevel: safeRocketLevel,
      rocketProgress: safeRocketProgress,
      coinTreeCoins: Math.max(0, Math.floor(room.coinTreeCoins ?? 0)),
      updatedAt: serverTimestamp(),
    };
  }
  if (scope === 'coin_tree') {
    if (!roles.isHost) {
      return null;
    }
    return {
      coinTreeCoins: Math.max(0, Math.floor(room.coinTreeCoins ?? 0)),
      updatedAt: serverTimestamp(),
    };
  }
  if (scope === 'cover_image') {
    if (!roles.isHost) {
      return null;
    }
    return {
      coverImage: (room.coverImage || '').slice(0, 50000),
      updatedAt: serverTimestamp(),
    };
  }
  if (scope === 'leave') {
    const patch: Record<string, unknown> = {
      seats: safeSeats,
      listenersCount: safeListeners,
      updatedAt: serverTimestamp(),
    };
    if (roles.isHost) {
      patch.isLive = Boolean(room.isLive);
    }
    return patch;
  }
  if (scope === 'host_live') {
    if (roles.isHost) {
      return {
        isLive: Boolean(room.isLive),
        listenersCount: safeListeners,
        updatedAt: serverTimestamp(),
      };
    }
    return { listenersCount: safeListeners, updatedAt: serverTimestamp() };
  }
  if (scope === 'admin_settings') {
    if (!roles.isHost && !roles.isAdmin) {
      return null;
    }
    return {
      bossMode: Boolean(room.bossMode),
      announcement: room.announcement ? room.announcement.slice(0, 240) : null,
      country: (room.country || 'Global').slice(0, 40),
      language: (room.language || 'English').slice(0, 40),
      raisedHandUids: Array.isArray(room.raisedHandUids) ? room.raisedHandUids.slice(0, 50) : [],
      updatedAt: serverTimestamp(),
    };
  }

  // 'full' for non-host falls back strictly to allowed participant seat update
  return {
    seats: safeSeats,
    raisedHandUids: Array.isArray(room.raisedHandUids) ? room.raisedHandUids.slice(0, 50) : [],
    updatedAt: serverTimestamp(),
  };
}

export async function syncRoomToFirestore(
  room: VoiceRoom,
  fallbackAuthUid: string,
  options?: { scope?: RoomSyncScope }
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;
  const currentAuthUid = currentUser.uid;
  const scope: RoomSyncScope = options?.scope ?? 'full';
  const roomPath = `rooms/${room.id}`;
  const roomRef = doc(db, 'rooms', room.id);

  try {
    let meta = remoteRoomMetaMap.get(room.id);
    if (!meta) {
      try {
        const snap = await getDoc(roomRef);
        if (snap.exists()) {
          const data = snap.data();
          meta = {
            hostAuthUid: String(data.hostAuthUid || ''),
            hostUid: String(data.hostUid || ''),
            adminAuthUids: Array.isArray(data.adminAuthUids)
              ? data.adminAuthUids.filter((id): id is string => typeof id === 'string')
              : [],
          };
          remoteRoomMetaMap.set(room.id, meta);
        }
      } catch (readErr) {
        if (!isTransientNetworkError(readErr) && !isPermissionDeniedError(readErr)) {
          console.warn(`Room preflight check warning (${roomPath}):`, readErr);
        }
      }
    }

    if (!meta) {
      // Room document does not exist in Firestore yet: only the actual creator/host may create it.
      const declaredHostAuthUid = room.hostAuthUid || fallbackAuthUid || currentAuthUid;
      if (declaredHostAuthUid !== currentAuthUid) {
        return;
      }
      if (scope !== 'full' && scope !== 'host_live') {
        return;
      }
      if (!hasVerifiedActiveAuth(currentAuthUid)) return;
      const createPayload = buildFullRoomPayload(room, currentAuthUid);
      await withFirestoreRetry(
        () => {
          if (!hasVerifiedActiveAuth(currentAuthUid)) {
            throw new Error('firestore-write-aborted-auth-changed');
          }
          return setDoc(roomRef, createPayload, { merge: true });
        },
        { shouldContinue: () => hasVerifiedActiveAuth(currentAuthUid) }
      );
      remoteRoomMetaMap.set(room.id, {
        hostAuthUid: currentAuthUid,
        hostUid: String(createPayload.hostUid || ''),
        adminAuthUids: (room.adminAuthUids || []).slice(0, 20),
      });
      return;
    }

    const isHost = meta.hostAuthUid === currentAuthUid;
    const isAdmin = meta.adminAuthUids.includes(currentAuthUid);

    if (isHost && scope === 'full') {
      if (!hasVerifiedActiveAuth(currentAuthUid)) return;
      const fullPayload = buildFullRoomPayload(room, meta.hostAuthUid);
      await withFirestoreRetry(
        () => {
          if (!hasVerifiedActiveAuth(currentAuthUid)) {
            throw new Error('firestore-write-aborted-auth-changed');
          }
          return setDoc(roomRef, fullPayload, { merge: true });
        },
        { shouldContinue: () => hasVerifiedActiveAuth(currentAuthUid) }
      );
      remoteRoomMetaMap.set(room.id, {
        hostAuthUid: meta.hostAuthUid,
        hostUid: String(fullPayload.hostUid || meta.hostUid),
        adminAuthUids: (room.adminAuthUids || []).slice(0, 20),
      });
      return;
    }

    const patch = buildScopedRoomUpdatePayload(room, scope, { isHost, isAdmin });
    if (!patch || !hasVerifiedActiveAuth(currentAuthUid)) return;

    await withFirestoreRetry(
      () => {
        if (!hasVerifiedActiveAuth(currentAuthUid)) {
          throw new Error('firestore-write-aborted-auth-changed');
        }
        return updateDoc(roomRef, patch);
      },
      { shouldContinue: () => hasVerifiedActiveAuth(currentAuthUid) }
    );
  } catch (err) {
    if (!hasVerifiedActiveAuth(currentAuthUid) || isAuthAbortedError(err)) {
      return;
    }
    if (isTransientNetworkError(err)) {
      console.warn(`Queued/deferred room sync (${roomPath})`);
      return;
    }
    if (isNotFoundFirestoreError(err)) {
      remoteRoomMetaMap.delete(room.id);
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, roomPath);
  }
}

export async function deleteRoomFromFirestore(roomId: string): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await deleteDoc(doc(db, 'rooms', roomId));
    remoteRoomMetaMap.delete(roomId);
  } catch (err) {
    console.warn('Delete room Firestore warning:', err);
  }
}

export function vacateUserFromRoomObj(
  room: VoiceRoom,
  userId: string,
  userUid?: string,
  markHostOfflineOnLeave = false
): VoiceRoom {
  const isHostUser =
    room.hostId === userId || (Boolean(userUid) && room.hostUid === userUid);
  const nextParticipantCharms: Record<string, number> = {
    ...(room.participantCharms ?? {}),
  };

  const nextSeats = room.seats.map((seat) => {
    const occupies =
      seat.occupantId === userId || (Boolean(userUid) && seat.occupantUid === userUid);
    if (!occupies) return seat;
    if (seat.isHost && !markHostOfflineOnLeave) return seat;
    if (seat.occupantId && (seat.charm ?? 0) > 0) {
      nextParticipantCharms[seat.occupantId] = Math.max(
        nextParticipantCharms[seat.occupantId] ?? 0,
        seat.charm ?? 0
      );
    }
    return {
      ...seat,
      occupantId: null,
      occupantUid: null,
      occupantName: null,
      occupantAvatar: null,
      occupantVipLevel: 0,
      occupantFamilyName: undefined,
      occupantFamilyColor: undefined,
      charm: 0,
      isMuted: false,
      isSpeaking: false,
    };
  });

  return {
    ...room,
    isLive: markHostOfflineOnLeave && isHostUser ? false : room.isLive,
    listenersCount: Math.max(1, room.listenersCount - 1),
    participantCharms: nextParticipantCharms,
    seats: nextSeats,
  };
}

export async function sendRoomMessageToFirestore(
  roomId: string,
  msg: ChatMessage,
  senderAuthUid: string
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  if (auth.currentUser.uid !== senderAuthUid) return;
  if (!remoteRoomMetaMap.has(roomId)) {
    try {
      const snap = await getDoc(doc(db, 'rooms', roomId));
      if (!snap.exists()) return;
      const data = snap.data();
      remoteRoomMetaMap.set(roomId, {
        hostAuthUid: String(data.hostAuthUid || ''),
        hostUid: String(data.hostUid || ''),
        adminAuthUids: Array.isArray(data.adminAuthUids)
          ? data.adminAuthUids.filter((id): id is string => typeof id === 'string')
          : [],
      });
    } catch {
      return;
    }
  }
  const msgPath = `rooms/${roomId}/messages/${msg.id}`;
  const payload: Record<string, unknown> = {
    id: msg.id,
    roomId,
    senderId: msg.senderId,
    senderUid: msg.senderUid || null,
    senderAuthUid,
    senderName: (msg.senderName || 'User').slice(0, 60),
    senderAvatar: (msg.senderAvatar || 'violet-rose').slice(0, 50000),
    senderVipLevel: Math.min(7, Math.max(0, Math.floor(msg.senderVipLevel ?? 0))),
    senderFamilyName: msg.senderFamilyName || null,
    senderFamilyColor: msg.senderFamilyColor || null,
    text: (msg.text || '...').slice(0, 500),
    timestamp: (msg.timestamp || '').slice(0, 32),
    type: msg.type,
    gift: msg.gift || null,
    createdAt: serverTimestamp(),
  };

  try {
    await withFirestoreRetry(
      () => {
        if (!hasVerifiedActiveAuth(senderAuthUid)) {
          throw new Error('firestore-write-aborted-auth-changed');
        }
        return setDoc(doc(db, 'rooms', roomId, 'messages', msg.id), payload);
      },
      { shouldContinue: () => hasVerifiedActiveAuth(senderAuthUid) }
    );
  } catch (err) {
    if (!hasVerifiedActiveAuth(senderAuthUid) || isAuthAbortedError(err)) {
      return;
    }
    if (isTransientNetworkError(err)) {
      console.warn(`Queued/deferred room message (${msgPath})`);
      return;
    }
    handleFirestoreError(err, OperationType.CREATE, msgPath);
  }
}

export async function clearRoomMessagesInFirestore(roomId: string): Promise<void> {
  if (!auth.currentUser) return;
  try {
    const snap = await getDocs(collection(db, 'rooms', roomId, 'messages'));
    if (snap.empty) return;
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => {
        batch.delete(d.ref);
      });
      await batch.commit();
    }
  } catch (err) {
    console.warn('Clear room messages Firestore warning:', err);
  }
}

export function subscribeRoomsFromFirestore(
  onData: (rooms: VoiceRoom[]) => void
): () => void {
  return onSnapshot(
    collection(db, 'rooms'),
    (snap) => {
      const activeIds = new Set<string>();
      const cycleStartMs = getCurrent30DayCycleBounds().startMs;
      const list: VoiceRoom[] = [];
      snap.docs.forEach((d) => {
        const data = d.data();
        const rawUpdatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
        const updatedAtMs =
          rawUpdatedAt && typeof rawUpdatedAt.toMillis === 'function'
            ? rawUpdatedAt.toMillis()
            : null;
        if (
          !d.metadata.hasPendingWrites &&
          (updatedAtMs === null || updatedAtMs < ROOMS_AND_IDS_RESET_EPOCH_MS)
        ) {
          return;
        }
        const id = String(data.id || d.id);
        const hostAuthUid = typeof data.hostAuthUid === 'string' ? data.hostAuthUid : '';
        const hostUid = String(data.hostUid || '');
        const adminAuthUids = Array.isArray(data.adminAuthUids)
          ? data.adminAuthUids.filter((uid): uid is string => typeof uid === 'string')
          : [];
        const isStaleCycleRoom = updatedAtMs !== null && updatedAtMs < cycleStartMs;
        const rawSeats = Array.isArray(data.seats) ? (data.seats as MicSeat[]) : [];
        const normalizedSeats = isStaleCycleRoom
          ? rawSeats.map((s) => ({ ...s, charm: 0 }))
          : rawSeats;
        activeIds.add(id);
        remoteRoomMetaMap.set(id, { hostAuthUid, hostUid, adminAuthUids });
        list.push({
          id,
          name: String(data.name || 'Yami Star Room'),
          topic: data.topic,
          subtitle: String(data.subtitle || ''),
          announcement: typeof data.announcement === 'string' ? data.announcement : undefined,
          bossMode: Boolean(data.bossMode),
          rocketLevel: isStaleCycleRoom
            ? 1
            : typeof data.rocketLevel === 'number'
              ? data.rocketLevel
              : 1,
          rocketProgress: isStaleCycleRoom
            ? 0
            : typeof data.rocketProgress === 'number'
              ? data.rocketProgress
              : 0,
          coinTreeCoins:
            typeof data.coinTreeCoins === 'number' && data.coinTreeCoins >= 0
              ? Math.floor(data.coinTreeCoins)
              : 0,
          hostId: String(data.hostId || ''),
          hostUid,
          hostAuthUid: hostAuthUid || undefined,
          hostName: String(data.hostName || 'Host'),
          hostAvatar: String(data.hostAvatar || 'violet-rose'),
          hostVipLevel:
            typeof data.hostVipLevel === 'number' ? Math.min(7, Math.max(0, data.hostVipLevel)) : 0,
          hostFamilyName: typeof data.hostFamilyName === 'string' ? data.hostFamilyName : undefined,
          hostFamilyColor: data.hostFamilyColor ?? undefined,
          adminIds: Array.isArray(data.adminIds) ? data.adminIds : [],
          adminAuthUids,
          participants: [],
          coverImage: String(data.coverImage || ''),
          listenersCount: typeof data.listenersCount === 'number' ? data.listenersCount : 1,
          isLive: Boolean(data.isLive),
          isPrivate: Boolean(data.isPrivate),
          password: typeof data.password === 'string' ? data.password : undefined,
          country: typeof data.country === 'string' ? data.country : 'Global',
          language: typeof data.language === 'string' ? data.language : 'English',
          raisedHandUids: Array.isArray(data.raisedHandUids)
            ? data.raisedHandUids.filter((u): u is string => typeof u === 'string')
            : [],
          createdByUser: true,
          seats: normalizedSeats,
          messages: [],
        });
      });
      Array.from(remoteRoomMetaMap.keys()).forEach((cachedId) => {
        if (!activeIds.has(cachedId)) {
          remoteRoomMetaMap.delete(cachedId);
        }
      });
      onData(list);
    },
    (err) => {
      console.warn('Rooms listener error:', err.message);
    }
  );
}

export function subscribeRoomMessages(
  roomId: string,
  onData: (messages: ChatMessage[]) => void
): () => void {
  const q = query(
    collection(db, 'rooms', roomId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ChatMessage[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          senderId: String(data.senderId || ''),
          senderUid: typeof data.senderUid === 'string' ? data.senderUid : undefined,
          senderName: String(data.senderName || 'User'),
          senderAvatar: String(data.senderAvatar || 'violet-rose'),
          senderVipLevel: typeof data.senderVipLevel === 'number' ? data.senderVipLevel : 0,
          senderFamilyName:
            typeof data.senderFamilyName === 'string' ? data.senderFamilyName : undefined,
          senderFamilyColor: data.senderFamilyColor ?? undefined,
          text: String(data.text || ''),
          timestamp: String(data.timestamp || ''),
          type: (data.type as ChatMessage['type']) || 'chat',
          gift: data.gift ?? undefined,
        };
      });
      onData(list);
    },
    (err) => {
      console.warn('Room messages listener error:', err.message);
    }
  );
}

export async function syncFamilyToFirestore(
  family: FamilyGroup,
  fallbackLeaderAuthUid: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;
  const currentAuthUid = currentUser.uid;
  const famPath = `families/${family.id}`;
  const famRef = doc(db, 'families', family.id);

  try {
    let meta = remoteFamilyMetaMap.get(family.id);
    if (!meta) {
      try {
        const snap = await getDoc(famRef);
        if (snap.exists()) {
          meta = { leaderAuthUid: String(snap.data().leaderAuthUid || '') };
          remoteFamilyMetaMap.set(family.id, meta);
        }
      } catch {
        // fallback below
      }
    }

    if (!meta) {
      const declaredLeader = family.leaderAuthUid || fallbackLeaderAuthUid || currentAuthUid;
      if (declaredLeader !== currentAuthUid) {
        return;
      }
      const payload: Record<string, unknown> = {
        id: family.id,
        name: family.name.slice(0, 40),
        tag: family.tag.slice(0, 10),
        slogan: (family.slogan || '').slice(0, 120),
        leaderUid: family.leaderUid,
        leaderAuthUid: currentAuthUid,
        nameColor: family.nameColor,
        level: Math.max(1, family.level),
        points: Math.max(0, family.points),
        members: family.members.slice(0, 100),
        messages: (family.messages || []).slice(-50),
        lastCheckInByUid: family.lastCheckInByUid || {},
        createdAt: family.createdAt.slice(0, 32),
        updatedAt: serverTimestamp(),
      };
      await withFirestoreRetry(
        () => {
          if (!hasVerifiedActiveAuth(currentAuthUid)) {
            throw new Error('firestore-write-aborted-auth-changed');
          }
          return setDoc(famRef, payload, { merge: true });
        },
        { shouldContinue: () => hasVerifiedActiveAuth(currentAuthUid) }
      );
      remoteFamilyMetaMap.set(family.id, { leaderAuthUid: currentAuthUid });
      return;
    }

    if (meta.leaderAuthUid === currentAuthUid) {
      const payload: Record<string, unknown> = {
        id: family.id,
        name: family.name.slice(0, 40),
        tag: family.tag.slice(0, 10),
        slogan: (family.slogan || '').slice(0, 120),
        leaderUid: family.leaderUid,
        leaderAuthUid: meta.leaderAuthUid,
        nameColor: family.nameColor,
        level: Math.max(1, family.level),
        points: Math.max(0, family.points),
        members: family.members.slice(0, 100),
        messages: (family.messages || []).slice(-50),
        lastCheckInByUid: family.lastCheckInByUid || {},
        createdAt: family.createdAt.slice(0, 32),
        updatedAt: serverTimestamp(),
      };
      await withFirestoreRetry(
        () => {
          if (!hasVerifiedActiveAuth(currentAuthUid)) {
            throw new Error('firestore-write-aborted-auth-changed');
          }
          return setDoc(famRef, payload, { merge: true });
        },
        { shouldContinue: () => hasVerifiedActiveAuth(currentAuthUid) }
      );
      return;
    }

    await withFirestoreRetry(
      () => {
        if (!hasVerifiedActiveAuth(currentAuthUid)) {
          throw new Error('firestore-write-aborted-auth-changed');
        }
        return updateDoc(famRef, {
          members: family.members.slice(0, 100),
          points: Math.max(0, family.points),
          level: Math.max(1, family.level),
          messages: (family.messages || []).slice(-50),
          lastCheckInByUid: family.lastCheckInByUid || {},
          updatedAt: serverTimestamp(),
        });
      },
      { shouldContinue: () => hasVerifiedActiveAuth(currentAuthUid) }
    );
  } catch (err) {
    if (!hasVerifiedActiveAuth(currentAuthUid) || isAuthAbortedError(err)) {
      return;
    }
    if (isTransientNetworkError(err)) {
      console.warn(`Queued/deferred family sync (${famPath})`);
      return;
    }
    if (isNotFoundFirestoreError(err)) {
      remoteFamilyMetaMap.delete(family.id);
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, famPath);
  }
}

export function subscribeFamiliesFromFirestore(
  onData: (families: FamilyGroup[]) => void
): () => void {
  return onSnapshot(
    collection(db, 'families'),
    (snap) => {
      const list: FamilyGroup[] = [];
      snap.docs.forEach((d) => {
        const data = d.data();
        if (!d.metadata.hasPendingWrites && isPreResetDoc(data.updatedAt)) {
          return;
        }
        const id = String(data.id || d.id);
        const leaderAuthUid = typeof data.leaderAuthUid === 'string' ? data.leaderAuthUid : '';
        if (leaderAuthUid) {
          remoteFamilyMetaMap.set(id, { leaderAuthUid });
        }
        list.push({
          id,
          name: String(data.name || 'Family'),
          tag: String(data.tag || 'FAM'),
          slogan: String(data.slogan || ''),
          leaderUid: String(data.leaderUid || ''),
          leaderAuthUid: leaderAuthUid || undefined,
          nameColor: data.nameColor || 'pink',
          level: typeof data.level === 'number' ? data.level : 1,
          points: typeof data.points === 'number' ? data.points : 0,
          members: Array.isArray(data.members)
            ? data.members.map((m) => ({
                ...m,
                vipLevel: typeof m.vipLevel === 'number' ? Math.min(7, Math.max(0, m.vipLevel)) : 0,
              }))
            : [],
          messages: Array.isArray(data.messages) ? data.messages : [],
          lastCheckInByUid:
            data.lastCheckInByUid && typeof data.lastCheckInByUid === 'object'
              ? (data.lastCheckInByUid as Record<string, string>)
              : {},
          createdAt: String(data.createdAt || ''),
        });
      });
      onData(list);
    },
    (err) => {
      console.warn('Families listener error:', err.message);
    }
  );
}

export async function ensureRoomDocInFirestore(
  room: VoiceRoom,
  authUid: string
): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'rooms', room.id));
    if (snap.exists()) {
      const data = snap.data();
      remoteRoomMetaMap.set(room.id, {
        hostAuthUid: String(data.hostAuthUid || ''),
        hostUid: String(data.hostUid || ''),
        adminAuthUids: Array.isArray(data.adminAuthUids)
          ? data.adminAuthUids.filter((id): id is string => typeof id === 'string')
          : [],
      });
      return true;
    }
    const declaredHostAuthUid = room.hostAuthUid || authUid;
    if (declaredHostAuthUid !== currentUser.uid) {
      return false;
    }
    await syncRoomToFirestore(
      { ...room, hostAuthUid: currentUser.uid },
      currentUser.uid,
      { scope: 'full' }
    );
    return remoteRoomMetaMap.has(room.id);
  } catch (err) {
    console.warn('ensureRoomDocInFirestore warning:', err);
    return false;
  }
}

export async function fetchPublicUserByYamiUid(
  yamiUid: string
): Promise<{
  uid: string;
  authUid?: string;
  name?: string;
  coins?: number;
  rechargeCoins?: number;
  isCoinSeller?: boolean;
} | null> {
  const safeUid = safeValidIdOrNull(yamiUid);
  if (!safeUid || !hasVerifiedActiveAuth()) return null;
  try {
    const snap = await withFirestoreRetry(() => getDoc(doc(db, 'publicUsers', safeUid)), {
      maxAttempts: 2,
      baseDelayMs: 250,
    });
    if (snap.exists()) {
      const data = snap.data();
      if (!isPreResetDoc(data.updatedAt)) {
        return {
          uid: String(data.yamiUid || safeUid),
          authUid: typeof data.authUid === 'string' && data.authUid.trim() ? data.authUid.trim() : undefined,
          name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : undefined,
          coins: typeof data.coins === 'number' ? data.coins : undefined,
          rechargeCoins:
            typeof data.rechargeCoins === 'number' ? data.rechargeCoins : undefined,
          isCoinSeller: Boolean(data.isCoinSeller) || safeUid === '6335528',
        };
      }
    }
    // Fallback query by yamiUid field in case doc ID differs
    const q = query(
      collection(db, 'publicUsers'),
      where('yamiUid', '==', safeUid),
      limit(1)
    );
    const qSnap = await getDocs(q);
    if (qSnap.empty) return null;
    const docData = qSnap.docs[0].data();
    if (isPreResetDoc(docData.updatedAt)) return null;
    return {
      uid: String(docData.yamiUid || safeUid),
      authUid: typeof docData.authUid === 'string' && docData.authUid.trim() ? docData.authUid.trim() : undefined,
      name: typeof docData.name === 'string' && docData.name.trim() ? docData.name.trim() : undefined,
      coins: typeof docData.coins === 'number' ? docData.coins : undefined,
      rechargeCoins:
        typeof docData.rechargeCoins === 'number' ? docData.rechargeCoins : undefined,
      isCoinSeller: Boolean(docData.isCoinSeller) || safeUid === '6335528',
    };
  } catch {
    return null;
  }
}

export async function deleteUserAccountFromFirestore(
  authUid: string,
  yamiUid?: string
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== authUid) return;
  try {
    await deleteDoc(doc(db, 'users', authUid)).catch(() => {});
    const safeUid = safeValidIdOrNull(yamiUid);
    if (safeUid) {
      await deleteDoc(doc(db, 'publicUsers', safeUid)).catch(() => {});
    }
    confirmedUserYamiUidMap.delete(authUid);
    inspectedUserDocSet.delete(authUid);
  } catch (err) {
    console.warn('Account delete Firestore warning:', err);
  }
}

export async function sendRechargeToFirestore(record: {
  id: string;
  fromUid: string;
  fromAuthUid: string;
  toUid: string;
  toAuthUid: string;
  toName: string;
  amount: number;
  creditType?: 'recharge' | 'diamonds' | 'recharge_vault';
  time: string;
}): Promise<void> {
  if (!hasVerifiedActiveAuth(record.fromAuthUid)) return;
  const path = `recharges/${record.id}`;
  try {
    await setDoc(doc(db, 'recharges', record.id), {
      ...record,
      creditType: record.creditType || 'recharge',
      claimed: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (!hasVerifiedActiveAuth(record.fromAuthUid)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeIncomingRecharges(
  authUid: string,
  onUnclaimed: (records: RechargeRecord[]) => void
): () => void {
  const q = query(
    collection(db, 'recharges'),
    where('toAuthUid', '==', authUid)
  );
  return onSnapshot(
    q,
    async (snap) => {
      if (snap.empty) return;
      const incoming: RechargeRecord[] = [];
      for (const docSnap of snap.docs) {
        const data = docSnap.data();
        if (data.claimed === true) continue;
        const rec: RechargeRecord = {
          id: String(data.id || docSnap.id),
          fromUid: String(data.fromUid || ''),
          fromAuthUid: typeof data.fromAuthUid === 'string' ? data.fromAuthUid : undefined,
          toUid: String(data.toUid || ''),
          toAuthUid: typeof data.toAuthUid === 'string' ? data.toAuthUid : undefined,
          toName: String(data.toName || ''),
          amount: typeof data.amount === 'number' ? data.amount : 0,
          creditType:
            data.creditType === 'diamonds'
              ? 'diamonds'
              : data.creditType === 'recharge_vault'
                ? 'recharge_vault'
                : 'recharge',
          time: String(data.time || ''),
          claimed: true,
        };
        incoming.push(rec);
        try {
          await updateDoc(doc(db, 'recharges', docSnap.id), { claimed: true });
        } catch (err) {
          console.warn('Failed to mark recharge claimed:', err);
        }
      }
      if (incoming.length > 0) {
        onUnclaimed(incoming);
      }
    },
    (err) => {
      console.warn('Incoming recharges listener error:', err.message);
    }
  );
}

export async function recordRoomContributionToFirestore(
  entry: RoomContributionEntry,
  authUid: string
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== authUid) return;
  const path = `roomContributions/${entry.id}`;
  const currentCycleKey = getCurrent30DayCycleKey();
  const payload: Record<string, unknown> = {
    id: entry.id,
    roomId: entry.roomId,
    yamiUid: entry.yamiUid,
    authUid,
    name: entry.name.slice(0, 60),
    avatar: entry.avatar.slice(0, 50000),
    vipLevel: Math.min(7, Math.max(0, Math.floor(entry.vipLevel ?? 0))),
    level: Math.min(110, Math.max(0, Math.floor(entry.level ?? 0))),
    dailyKey: entry.dailyKey,
    dailyTotal: Math.max(0, Math.floor(entry.dailyTotal)),
    weeklyKey: entry.weeklyKey,
    weeklyTotal: Math.max(0, Math.floor(entry.weeklyTotal)),
    monthlyKey: entry.monthlyKey,
    monthlyTotal: Math.max(0, Math.floor(entry.monthlyTotal)),
    cycleKey: entry.cycleKey || currentCycleKey,
    updatedAt: serverTimestamp(),
  };

  try {
    await withFirestoreRetry(
      () => {
        if (!hasVerifiedActiveAuth(authUid)) {
          throw new Error('firestore-write-aborted-auth-changed');
        }
        return setDoc(doc(db, 'roomContributions', entry.id), payload, { merge: true });
      },
      { shouldContinue: () => hasVerifiedActiveAuth(authUid) }
    );
  } catch (err) {
    if (!hasVerifiedActiveAuth(authUid) || isAuthAbortedError(err)) {
      return;
    }
    if (isTransientNetworkError(err)) {
      console.warn(`Queued/deferred room contribution (${path})`);
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeRoomContributionsFromFirestore(
  onData: (entries: RoomContributionEntry[]) => void
): () => void {
  return onSnapshot(
    collection(db, 'roomContributions'),
    (snap) => {
      const currentCycleKey = getCurrent30DayCycleKey();
      const list = snap.docs.reduce<RoomContributionEntry[]>((acc, d) => {
        const data = d.data();
        if (!d.metadata.hasPendingWrites && isPreResetDoc(data.updatedAt)) {
          return acc;
        }
        const rowCycleKey = typeof data.cycleKey === 'string' ? data.cycleKey : undefined;
        if (rowCycleKey === currentCycleKey) {
          acc.push({
            id: String(data.id || d.id),
            roomId: String(data.roomId || ''),
            yamiUid: String(data.yamiUid || ''),
            authUid: typeof data.authUid === 'string' ? data.authUid : undefined,
            name: String(data.name || 'User'),
            avatar: String(data.avatar || 'violet-rose'),
            vipLevel: typeof data.vipLevel === 'number' ? Math.min(7, Math.max(0, data.vipLevel)) : 0,
            level: typeof data.level === 'number' ? data.level : 0,
            dailyKey: String(data.dailyKey || ''),
            dailyTotal: typeof data.dailyTotal === 'number' ? data.dailyTotal : 0,
            weeklyKey: String(data.weeklyKey || ''),
            weeklyTotal: typeof data.weeklyTotal === 'number' ? data.weeklyTotal : 0,
            monthlyKey: String(data.monthlyKey || ''),
            monthlyTotal: typeof data.monthlyTotal === 'number' ? data.monthlyTotal : 0,
            cycleKey: currentCycleKey,
          });
        }
        return acc;
      }, []);
      onData(list);
    },
    (err) => {
      console.warn('RoomContributions listener error:', err.message);
    }
  );
}

export async function sendDirectMessageToFirestore(payload: {
  id: string;
  fromUid: string;
  fromAuthUid: string;
  fromName: string;
  fromAvatar: string;
  toUid: string;
  toAuthUid: string;
  text: string;
  time: string;
}): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== payload.fromAuthUid) return;
  try {
    await setDoc(doc(db, 'directMessages', payload.id), {
      id: payload.id,
      fromUid: payload.fromUid,
      fromAuthUid: payload.fromAuthUid,
      fromName: payload.fromName.slice(0, 60),
      fromAvatar: payload.fromAvatar.slice(0, 50000),
      toUid: payload.toUid,
      toAuthUid: payload.toAuthUid,
      text: payload.text.slice(0, 1000),
      time: payload.time.slice(0, 32),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('DirectMessage sync warning:', err);
  }
}

export function subscribeDirectMessages(
  authUid: string,
  onMessages: (msgs: RemoteDirectMessageDoc[]) => void
): () => void {
  const incomingQ = query(
    collection(db, 'directMessages'),
    where('toAuthUid', '==', authUid)
  );
  const outgoingQ = query(
    collection(db, 'directMessages'),
    where('fromAuthUid', '==', authUid)
  );
  const cache = new Map<string, RemoteDirectMessageDoc>();

  const emit = () => {
    onMessages(Array.from(cache.values()));
  };

  const mapSnap = (snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => {
    snap.docs.forEach((d) => {
      const data = d.data();
      cache.set(String(data.id || d.id), {
        id: String(data.id || d.id),
        fromUid: String(data.fromUid || ''),
        fromAuthUid: String(data.fromAuthUid || ''),
        fromName: String(data.fromName || 'User'),
        fromAvatar: String(data.fromAvatar || 'violet-rose'),
        toUid: String(data.toUid || ''),
        toAuthUid: String(data.toAuthUid || ''),
        text: String(data.text || ''),
        time: String(data.time || ''),
      });
    });
    emit();
  };

  const unsubIn = onSnapshot(incomingQ, mapSnap, (err) => {
    console.warn('DM incoming listener error:', err.message);
  });
  const unsubOut = onSnapshot(outgoingQ, mapSnap, (err) => {
    console.warn('DM outgoing listener error:', err.message);
  });

  return () => {
    unsubIn();
    unsubOut();
  };
}

function toFirestoreRestValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val)
      ? { integerValue: String(val) }
      : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreRestValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    Object.entries(val as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        fields[k] = toFirestoreRestValue(v);
      }
    });
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

/**
 * Called synchronously on app/tab close (`pagehide` / `beforeunload`) using
 * `fetch(..., { keepalive: true })` and Firestore REST `:commit` so the user
 * automatically vacates their room seat, decrements listener count, marks hosted
 * rooms offline if host closed app, and deletes their active `voicePeers` doc.
 */
export function cleanupRoomOnAppClose(params: {
  idToken: string;
  authUid: string;
  user: UserProfile;
  room: VoiceRoom;
  peerId?: string | null;
}): void {
  const { idToken, authUid, user, room, peerId } = params;
  if (!idToken || !authUid || !room.hostAuthUid) return;

  const isHost =
    room.hostId === user.id ||
    room.hostUid === user.uid ||
    room.hostAuthUid === authUid;
  const vacated = vacateUserFromRoomObj(room, user.id, user.uid, isHost);
  const sanitizedSeats = sanitizeSeatsForFirestore(vacated.seats);

  const dbPath = `projects/${firebaseProjectId}/databases/${firebaseDatabaseId}/documents`;
  const roomDocName = `${dbPath}/rooms/${room.id}`;
  const commitUrl = `https://firestore.googleapis.com/v1/${dbPath}:commit`;

  const fields: Record<string, unknown> = {
    seats: toFirestoreRestValue(sanitizedSeats),
    listenersCount: toFirestoreRestValue(Math.max(0, vacated.listenersCount)),
  };
  const fieldPaths = ['seats', 'listenersCount'];

  if (isHost) {
    fields.isLive = toFirestoreRestValue(false);
    fieldPaths.push('isLive');
  }

  const writes: Record<string, unknown>[] = [
    {
      update: {
        name: roomDocName,
        fields,
      },
      updateMask: { fieldPaths },
      updateTransforms: [
        {
          fieldPath: 'updatedAt',
          setToServerValue: 'REQUEST_TIME',
        },
      ],
    },
  ];

  if (peerId) {
    writes.push({
      delete: `${dbPath}/rooms/${room.id}/voicePeers/${peerId}`,
    });
  }

  try {
    void fetch(commitUrl, {
      method: 'POST',
      keepalive: true,
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ writes }),
    }).catch(() => {});
  } catch {
    // ignore fetch keepalive errors on teardown
  }
}

function getTimestampMillis(ts: unknown): number | null {
  if (ts && typeof ts === 'object' && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: unknown }).toMillis;
    if (typeof fn === 'function') {
      try {
        return (fn as () => number).call(ts);
      } catch {
        return null;
      }
    }
  }
  return null;
}

function isPreResetDoc(ts: unknown): boolean {
  const ms = getTimestampMillis(ts);
  return ms === null || ms < ROOMS_AND_IDS_RESET_EPOCH_MS;
}

export async function purgeAllRoomsAndIdsInFirestore(options?: {
  authUid?: string;
}): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const activeAuthUid = options?.authUid || auth.currentUser.uid;

  const commitDeleteRefs = async (refs: Array<ReturnType<typeof doc>>) => {
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
  };

  try {
    const myRoomsSnap = await getDocs(
      query(collection(db, 'rooms'), where('hostAuthUid', '==', activeAuthUid))
    );
    const staleMyRooms = myRoomsSnap.docs.filter((d) => isPreResetDoc(d.data().updatedAt));
    for (const roomDoc of staleMyRooms) {
      await clearRoomMessagesInFirestore(roomDoc.id);
      remoteRoomMetaMap.delete(roomDoc.id);
    }
    if (staleMyRooms.length > 0) {
      await commitDeleteRefs(staleMyRooms.map((d) => d.ref));
    }
  } catch (err) {
    console.warn('Firestore user rooms purge warning:', err);
  }

  try {
    const myPubSnap = await getDocs(
      query(collection(db, 'publicUsers'), where('authUid', '==', activeAuthUid))
    );
    const stalePub = myPubSnap.docs
      .filter((d) => isPreResetDoc(d.data().updatedAt))
      .map((d) => d.ref);
    if (stalePub.length > 0) {
      await commitDeleteRefs(stalePub);
    }
  } catch (err) {
    console.warn('Firestore user publicUsers purge warning:', err);
  }

  try {
    const myRankSnap = await getDocs(
      query(collection(db, 'gameRankings'), where('authUid', '==', activeAuthUid))
    );
    const staleRanks = myRankSnap.docs
      .filter((d) => isPreResetDoc(d.data().updatedAt))
      .map((d) => d.ref);
    if (staleRanks.length > 0) {
      await commitDeleteRefs(staleRanks);
    }
  } catch (err) {
    console.warn('Firestore user gameRankings purge warning:', err);
  }

  try {
    const myFamSnap = await getDocs(
      query(collection(db, 'families'), where('leaderAuthUid', '==', activeAuthUid))
    );
    const staleFams = myFamSnap.docs
      .filter((d) => isPreResetDoc(d.data().updatedAt))
      .map((d) => d.ref);
    if (staleFams.length > 0) {
      await commitDeleteRefs(staleFams);
    }
  } catch (err) {
    console.warn('Firestore user families purge warning:', err);
  }

  try {
    const myContribSnap = await getDocs(
      query(collection(db, 'roomContributions'), where('authUid', '==', activeAuthUid))
    );
    const staleContribs = myContribSnap.docs
      .filter((d) => isPreResetDoc(d.data().updatedAt))
      .map((d) => d.ref);
    if (staleContribs.length > 0) {
      await commitDeleteRefs(staleContribs);
    }
  } catch (err) {
    console.warn('Firestore user roomContributions purge warning:', err);
  }

  try {
    const myHistorySnap = await getDocs(
      query(collection(db, 'gameHistory'), where('authUid', '==', activeAuthUid))
    );
    const staleHistory = myHistorySnap.docs
      .filter((d) => isPreResetDoc(d.data().createdAt))
      .map((d) => d.ref);
    if (staleHistory.length > 0) {
      await commitDeleteRefs(staleHistory);
    }
  } catch (err) {
    console.warn('Firestore user gameHistory purge warning:', err);
  }

  try {
    const friendsSnap = await getDocs(
      query(collection(db, 'friends'), where('ownerAuthUid', '==', activeAuthUid))
    );
    const staleFriends = friendsSnap.docs
      .filter((d) => isPreResetDoc(d.data().updatedAt))
      .map((d) => d.ref);
    if (staleFriends.length > 0) {
      await commitDeleteRefs(staleFriends);
    }
  } catch (err) {
    console.warn('Firestore friends purge warning:', err);
  }
}

export function makeFriendshipDocId(ownerAuthUid: string, friendUid: string): string {
  const cleanOwner = ownerAuthUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'user';
  const cleanFriend = friendUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'friend';
  return `fr-${cleanOwner}-${cleanFriend}`.slice(0, 128);
}

export async function upsertFriendInFirestore(
  friend: FriendEntry,
  ownerAuthUid: string
): Promise<void> {
  if (!hasVerifiedActiveAuth(ownerAuthUid)) {
    return;
  }
  const docId = friend.id || makeFriendshipDocId(ownerAuthUid, friend.friendUid);
  const path = `friends/${docId}`;
  const ref = doc(db, 'friends', docId);
  try {
    const existingSnap = await getDoc(ref);
    if (!hasVerifiedActiveAuth(ownerAuthUid)) return;
    const basePayload = {
      id: docId,
      ownerAuthUid,
      ownerUid: friend.ownerUid,
      friendUid: friend.friendUid,
      friendAuthUid: friend.friendAuthUid || null,
      friendName: (friend.friendName || `User ${friend.friendUid}`).slice(0, 60),
      friendAvatar: (friend.friendAvatar || 'violet-rose').slice(0, 50000),
      friendVipLevel: Math.min(7, Math.max(0, Math.floor(friend.friendVipLevel ?? 0))),
      status: friend.status === 'pending' ? 'pending' : 'accepted',
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        friendName: basePayload.friendName,
        friendAvatar: basePayload.friendAvatar,
        friendVipLevel: basePayload.friendVipLevel,
        friendAuthUid: basePayload.friendAuthUid,
        status: basePayload.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (!hasVerifiedActiveAuth(ownerAuthUid)) return;
    if (isTransientNetworkError(err)) {
      console.warn(`Friends deferred offline write (${path})`);
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeFriendFromFirestore(
  friendshipId: string,
  ownerAuthUid: string
): Promise<void> {
  if (!hasVerifiedActiveAuth(ownerAuthUid)) {
    return;
  }
  const path = `friends/${friendshipId}`;
  try {
    await deleteDoc(doc(db, 'friends', friendshipId));
  } catch (err) {
    if (!hasVerifiedActiveAuth(ownerAuthUid) || isTransientNetworkError(err) || isNotFoundFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeFriendsFromFirestore(
  ownerAuthUid: string,
  onData: (friends: FriendEntry[]) => void
): () => void {
  if (!auth.currentUser || !auth.currentUser.emailVerified || auth.currentUser.uid !== ownerAuthUid) {
    return () => {};
  }
  const q = query(
    collection(db, 'friends'),
    where('ownerAuthUid', '==', ownerAuthUid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerUid: String(data.ownerUid || ''),
          friendUid: String(data.friendUid || ''),
          friendAuthUid: typeof data.friendAuthUid === 'string' ? data.friendAuthUid : undefined,
          friendName: String(data.friendName || `User ${data.friendUid || ''}`),
          friendAvatar: String(data.friendAvatar || 'violet-rose'),
          friendVipLevel:
            typeof data.friendVipLevel === 'number'
              ? Math.min(7, Math.max(0, data.friendVipLevel))
              : 0,
          status: data.status === 'pending' ? 'pending' : 'accepted',
        } satisfies FriendEntry;
      });
      onData(list);
    },
    (err) => {
      console.warn('Friends listener warning:', err.message);
    }
  );
}


