import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  auth,
  db,
  handleFirestoreError,
  isTransientNetworkError,
  measureFirebasePingMs,
  OperationType,
  withFirestoreRetry,
} from '../firebase';
import { GameHistoryEntry, GameRankEntry } from '../types';
import {
  deriveYamiUidFromAuthUid,
  getCurrent30DayCycleBounds,
  getCurrent30DayCycleKey,
  getLocalDateKey,
  ROOMS_AND_IDS_RESET_EPOCH_MS,
} from '../utils/storage';
import { publishRtdbGameLobbyState } from './firebaseRealtime';
import {
  validateGameBetOnServer,
  verifyGameRewardOnServer,
} from './serverGameEngine';

export const WIN_BOOST_FACTOR = 1.0;

export type FirebaseGameId =
  | 'delicious'
  | 'luck77'
  | 'greedy_box'
  | 'fruit'
  | 'racing'
  | 'rocket'
  | 'olympus'
  | 'dragon_tiger'
  | 'teenpatti'
  | 'ludo'
  | 'turntable'
  | 'smash_egg'
  | 'lucky_bag';

export interface RoundBettorEntry {
  uid: string;
  name: string;
  avatar: string;
  bet: number;
  win: number;
  label?: string;
}

export interface GameWinnerFeedEntry {
  uid: string;
  name: string;
  avatar: string;
  bet: number;
  win: number;
  label: string;
  roundNum: number;
  at: number;
}

export interface SharedGameState {
  gameId: FirebaseGameId;
  roundNum: number;
  jackpot: number;
  history: string[];
  pools: Record<string, number>;
  roundBets: Record<string, RoundBettorEntry>;
  recentWinners: GameWinnerFeedEntry[];
  lastWinUid: string | null;
  lastWinName: string | null;
  lastWinBet: number;
  lastWinAmount: number;
  lastWinLabel: string | null;
  lastWinRound: number | null;
  roundSeed: number;
  phaseStartedAtMs: number;
}

export interface UserGameBetRecord {
  gameId: FirebaseGameId;
  bet: number;
  win: number;
  label: string;
  at: number;
}

export interface UserGameStats {
  authUid: string;
  yamiUid: string;
  todayDate: string;
  todayWinByGame: Record<string, number>;
  totalBet: number;
  totalWon: number;
  gamesPlayed: number;
  recentBets: UserGameBetRecord[];
}

export const DEFAULT_GAME_SEEDS: Record<
  FirebaseGameId,
  { roundNum: number; jackpot: number; history: string[]; pools: Record<string, number> }
> = {
  greedy_box: {
    roundNum: 1717,
    jackpot: 3_649_500_000,
    history: ['emerald', 'purple', 'cyan_dragon', 'emerald', 'ice_silver', 'purple', 'ruby_gold'],
    pools: {},
  },
  luck77: {
    roundNum: 2868,
    jackpot: 0,
    history: ['watermelon', 'plum', 'seven', 'plum', 'plum', 'plum', 'watermelon', 'seven', 'watermelon'],
    pools: {},
  },
  delicious: {
    roundNum: 2114,
    jackpot: 124_102_000_000,
    history: ['cabbage', 'corn', 'corn', 'carrot', 'hotdog', 'tomato', 'kebab', 'carrot'],
    pools: {},
  },
  fruit: {
    roundNum: 853,
    jackpot: 445_069_865,
    history: ['🍇', '🍇', '🍑', '🍓', '🥝', '🍇', '🍒', '🍓'],
    pools: {},
  },
  racing: {
    roundNum: 420,
    jackpot: 88_500_000,
    history: ['bmw', 'mercedes', 'porsche', 'bmw', 'lambo', 'vw', 'mercedes', 'bmw'],
    pools: {},
  },
  rocket: {
    roundNum: 1762692,
    jackpot: 15_000_000,
    history: ['1.44', '3.28', '1.29', '1.89', '5.03', '1.50'],
    pools: {},
  },
  olympus: {
    roundNum: 100,
    jackpot: 50_000_000,
    history: ['⚡', '👑', '💎', '🏆', '⏳', '💍'],
    pools: {},
  },
  dragon_tiger: {
    roundNum: 512,
    jackpot: 12_000_000,
    history: ['D', 'T', 'D', 'T', 'Tie'],
    pools: {},
  },
  teenpatti: {
    roundNum: 312,
    jackpot: 25_000_000,
    history: ['P', 'B', 'P', 'P', 'B'],
    pools: {},
  },
  ludo: {
    roundNum: 88,
    jackpot: 5_000_000,
    history: ['🎲6', '🎲5', '🎲6'],
    pools: {},
  },
  turntable: {
    roundNum: 640,
    jackpot: 32_000_000,
    history: ['🪙', '✨', '🌟', '💰', '👑', '💎'],
    pools: {},
  },
  smash_egg: {
    roundNum: 205,
    jackpot: 9_000_000,
    history: ['🥚', '🐣', '💥'],
    pools: {},
  },
  lucky_bag: {
    roundNum: 190,
    jackpot: 11_000_000,
    history: ['🧧', '💎', '🪙'],
    pools: {},
  },
};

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

function isPreResetTimestamp(ts: unknown): boolean {
  const ms = getTimestampMillis(ts);
  return ms === null || ms < ROOMS_AND_IDS_RESET_EPOCH_MS;
}

function sanitizeValidId(raw: string | undefined | null, fallback = 'player'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

function sanitizeSafeName(raw: string | undefined | null): string {
  const trimmed = String(raw || '').trim().slice(0, 60);
  return trimmed || 'Player';
}

function sanitizeSafeAvatar(raw: string | undefined | null): string {
  const s = String(raw || '').trim();
  if (!s || s.length > 512) return 'violet-rose';
  return s;
}

function isFirebaseUserVerified(): boolean {
  return Boolean(auth.currentUser && auth.currentUser.emailVerified);
}

function isBrowserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

function isVersionConflictError(err: unknown): boolean {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    code === 'aborted' ||
    code === 'failed-precondition' ||
    msg.includes('does not match the required base version') ||
    msg.includes('stored version') ||
    msg.includes('Transaction lock')
  );
}

const docMutationQueues = new Map<string, Promise<unknown>>();

function enqueueDocMutation<T>(queueKey: string, task: () => Promise<T>): Promise<T> {
  const prev = docMutationQueues.get(queueKey) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(() => task());
  const tracked = next.finally(() => {
    if (docMutationQueues.get(queueKey) === tracked) {
      docMutationQueues.delete(queueKey);
    }
  });
  docMutationQueues.set(queueKey, tracked);
  return next;
}

async function runTransactionWithRetry<T>(
  fn: Parameters<typeof runTransaction<T>>[1],
  maxAttempts = 6
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await runTransaction(db, fn);
    } catch (err) {
      lastError = err;
      const retryable = isVersionConflictError(err) || isTransientNetworkError(err);
      if (!retryable || attempt === maxAttempts - 1) {
        throw err;
      }
      const delayMs = 90 * Math.pow(1.6, attempt) + Math.floor(Math.random() * 80);
      await new Promise((resolve) => window.setTimeout(resolve, Math.min(2500, delayMs)));
    }
  }
  throw lastError;
}

/**
 * Deterministic PRNG from a Firestore roundSeed [0, 1) and step index.
 */
export function seededRandom(seed: number, step = 0): number {
  const x = Math.sin((seed * 100_000 + step + 1) * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export async function ensureGameStateDoc(gameId: FirebaseGameId): Promise<SharedGameState | null> {
  if (!isFirebaseUserVerified() || !auth.currentUser || !isBrowserOnline()) return null;
  const authUid = auth.currentUser.uid;
  const path = `gameStates/${gameId}`;
  return enqueueDocMutation(`gameStates:${gameId}`, async () => {
    const ref = doc(db, 'gameStates', gameId);
    const seed = DEFAULT_GAME_SEEDS[gameId];
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        if (!isPreResetTimestamp(data.updatedAt)) {
          return parseGameStateDoc(gameId, data);
        }
      }
      const initial: SharedGameState = {
        gameId,
        roundNum: seed.roundNum,
        jackpot: seed.jackpot,
        history: seed.history.slice(0, 24),
        pools: seed.pools,
        roundBets: {},
        recentWinners: [],
        lastWinUid: null,
        lastWinName: null,
        lastWinBet: 0,
        lastWinAmount: 0,
        lastWinLabel: null,
        lastWinRound: null,
        roundSeed: Math.random(),
        phaseStartedAtMs: Date.now(),
      };
      await setDoc(ref, {
        ...initial,
        updatedByAuthUid: authUid,
        updatedAt: serverTimestamp(),
      });
      return initial;
    } catch (err) {
      if (isVersionConflictError(err) || isTransientNetworkError(err)) {
        console.warn(`GameState bootstrap warning (${path}):`, err);
        return null;
      }
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  });
}

function parseGameStateDoc(gameId: FirebaseGameId, data: Record<string, unknown>): SharedGameState {
  const seed = DEFAULT_GAME_SEEDS[gameId];
  const rawHistory = Array.isArray(data.history)
    ? data.history
        .filter((h): h is string => typeof h === 'string' && h.length > 0)
        .map((h) => h.slice(0, 32))
        .slice(0, 24)
    : seed.history;

  const rawPools: Record<string, number> = {};
  if (data.pools && typeof data.pools === 'object' && !Array.isArray(data.pools)) {
    Object.entries(data.pools as Record<string, unknown>)
      .slice(0, 20)
      .forEach(([k, v]) => {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          rawPools[k] = Math.floor(v);
        }
      });
  }

  const rawRoundBets: Record<string, RoundBettorEntry> = {};
  if (data.roundBets && typeof data.roundBets === 'object' && !Array.isArray(data.roundBets)) {
    Object.entries(data.roundBets as Record<string, unknown>)
      .slice(0, 30)
      .forEach(([key, val]) => {
        if (!val || typeof val !== 'object' || Array.isArray(val)) return;
        const item = val as Record<string, unknown>;
        const betVal =
          typeof item.bet === 'number' && Number.isFinite(item.bet)
            ? Math.max(0, Math.floor(item.bet))
            : 0;
        const winVal =
          typeof item.win === 'number' && Number.isFinite(item.win)
            ? Math.max(0, Math.floor(item.win))
            : 0;
        const uidVal = sanitizeValidId(typeof item.uid === 'string' ? item.uid : key, key);
        rawRoundBets[uidVal] = {
          uid: uidVal,
          name: sanitizeSafeName(typeof item.name === 'string' ? item.name : undefined),
          avatar: sanitizeSafeAvatar(typeof item.avatar === 'string' ? item.avatar : undefined),
          bet: betVal,
          win: winVal,
          label: typeof item.label === 'string' ? item.label.slice(0, 60) : undefined,
        };
      });
  }

  const rawRecentWinners: GameWinnerFeedEntry[] = [];
  const seenWinnerUids = new Set<string>();
  if (Array.isArray(data.recentWinners)) {
    data.recentWinners.slice(0, 15).forEach((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
      const item = entry as Record<string, unknown>;
      const winVal =
        typeof item.win === 'number' && Number.isFinite(item.win)
          ? Math.max(0, Math.floor(item.win))
          : 0;
      if (winVal <= 0) return;
      const winnerUid = sanitizeValidId(typeof item.uid === 'string' ? item.uid : '', 'player');
      if (seenWinnerUids.has(winnerUid)) return;
      seenWinnerUids.add(winnerUid);
      rawRecentWinners.push({
        uid: winnerUid,
        name: sanitizeSafeName(typeof item.name === 'string' ? item.name : undefined),
        avatar: sanitizeSafeAvatar(typeof item.avatar === 'string' ? item.avatar : undefined),
        bet:
          typeof item.bet === 'number' && Number.isFinite(item.bet)
            ? Math.max(0, Math.floor(item.bet))
            : 0,
        win: winVal,
        label: typeof item.label === 'string' ? item.label.slice(0, 80) : 'Win',
        roundNum:
          typeof item.roundNum === 'number' && item.roundNum >= 1
            ? Math.floor(item.roundNum)
            : seed.roundNum,
        at: typeof item.at === 'number' && item.at >= 0 ? Math.floor(item.at) : Date.now(),
      });
    });
  }

  const updatedAtMs = getTimestampMillis(data.updatedAt);
  const cycleStartMs = getCurrent30DayCycleBounds().startMs;
  const resetCutoffMs = Math.max(cycleStartMs, ROOMS_AND_IDS_RESET_EPOCH_MS);
  const isStaleDoc = updatedAtMs !== null && updatedAtMs < resetCutoffMs;

  return {
    gameId,
    roundNum:
      typeof data.roundNum === 'number' && data.roundNum >= 1
        ? Math.floor(data.roundNum)
        : seed.roundNum,
    jackpot:
      typeof data.jackpot === 'number' && data.jackpot >= 0
        ? Math.floor(data.jackpot)
        : seed.jackpot,
    history: rawHistory,
    pools: isStaleDoc ? {} : rawPools,
    roundBets: isStaleDoc ? {} : rawRoundBets,
    recentWinners: isStaleDoc ? [] : rawRecentWinners,
    lastWinUid: isStaleDoc ? null : typeof data.lastWinUid === 'string' ? data.lastWinUid : null,
    lastWinName: isStaleDoc ? null : typeof data.lastWinName === 'string' ? data.lastWinName : null,
    lastWinBet: isStaleDoc
      ? 0
      : typeof data.lastWinBet === 'number' && data.lastWinBet >= 0
        ? Math.floor(data.lastWinBet)
        : 0,
    lastWinAmount: isStaleDoc
      ? 0
      : typeof data.lastWinAmount === 'number' && data.lastWinAmount >= 0
        ? Math.floor(data.lastWinAmount)
        : 0,
    lastWinLabel: isStaleDoc ? null : typeof data.lastWinLabel === 'string' ? data.lastWinLabel : null,
    lastWinRound: isStaleDoc
      ? null
      : typeof data.lastWinRound === 'number' && data.lastWinRound >= 1
        ? Math.floor(data.lastWinRound)
        : null,
    roundSeed:
      typeof data.roundSeed === 'number' && data.roundSeed >= 0 && data.roundSeed <= 1
        ? data.roundSeed
        : 0.5,
    phaseStartedAtMs:
      typeof data.phaseStartedAtMs === 'number' && data.phaseStartedAtMs >= 0
        ? data.phaseStartedAtMs
        : Date.now(),
  };
}

export function subscribeFirebaseGameState(
  gameId: FirebaseGameId,
  onData: (state: SharedGameState) => void
): () => void {
  if (!isFirebaseUserVerified()) return () => {};
  const path = `gameStates/${gameId}`;
  const ref = doc(db, 'gameStates', gameId);
  void ensureGameStateDoc(gameId).catch((err) => {
    console.warn(`GameState bootstrap warning (${path}):`, err);
  });

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      onData(parseGameStateDoc(gameId, snap.data()));
    },
    (err) => {
      console.warn(`GameState listener warning (${path}):`, err.message);
    }
  );
}

export async function placeFirebaseGameBet(
  gameId: FirebaseGameId,
  slotKey: string,
  amount: number,
  bettor?: {
    uid?: string;
    name?: string;
    avatar?: string;
    label?: string;
  }
): Promise<void> {
  if (!isFirebaseUserVerified() || !auth.currentUser || !isBrowserOnline()) return;
  if (!Number.isFinite(amount) || amount <= 0) return;
  const cleanSlot = sanitizeValidId(slotKey, 'slot');
  const cleanAmount = Math.floor(amount);
  const authUid = auth.currentUser.uid;
  const bettorUid = bettor?.uid ? sanitizeValidId(bettor.uid) : null;
  const bettorName = bettor?.name ? sanitizeSafeName(bettor.name) : null;
  const bettorAvatar = sanitizeSafeAvatar(bettor?.avatar);
  const bettorLabel = bettor?.label ? bettor.label.slice(0, 60) : cleanSlot;
  const path = `gameStates/${gameId}`;

  return enqueueDocMutation(`gameStates:${gameId}`, async () => {
    const ref = doc(db, 'gameStates', gameId);
    try {
      await runTransactionWithRetry(async (tx) => {
        const snap = await tx.get(ref);
        const seed = DEFAULT_GAME_SEEDS[gameId];
        if (!snap.exists() || isPreResetTimestamp(snap.data().updatedAt)) {
          const nextPools = {
            ...seed.pools,
            [cleanSlot]: (seed.pools[cleanSlot] || 0) + cleanAmount,
          };
          const nextRoundBets: Record<string, RoundBettorEntry> = {};
          if (bettorUid && bettorName) {
            nextRoundBets[bettorUid] = {
              uid: bettorUid,
              name: bettorName,
              avatar: bettorAvatar,
              bet: cleanAmount,
              win: 0,
              label: bettorLabel,
            };
          }
          tx.set(ref, {
            gameId,
            roundNum: seed.roundNum,
            jackpot: seed.jackpot + cleanAmount,
            history: seed.history.slice(0, 24),
            pools: nextPools,
            roundBets: nextRoundBets,
            recentWinners: [],
            lastWinUid: null,
            lastWinName: null,
            lastWinBet: 0,
            lastWinAmount: 0,
            lastWinLabel: null,
            lastWinRound: null,
            roundSeed: Math.random(),
            phaseStartedAtMs: Date.now(),
            updatedByAuthUid: authUid,
            updatedAt: serverTimestamp(),
          });
          return;
        }

        const current = parseGameStateDoc(gameId, snap.data());
        const nextPools: Record<string, number> = { ...current.pools };
        if (Object.keys(nextPools).length < 20 || cleanSlot in nextPools) {
          nextPools[cleanSlot] = (nextPools[cleanSlot] || 0) + cleanAmount;
        }

        const nextRoundBets: Record<string, RoundBettorEntry> = { ...current.roundBets };
        if (bettorUid && bettorName) {
          if (Object.keys(nextRoundBets).length < 30 || bettorUid in nextRoundBets) {
            const existing = nextRoundBets[bettorUid];
            nextRoundBets[bettorUid] = {
              uid: bettorUid,
              name: bettorName,
              avatar: bettorAvatar,
              bet: (existing?.bet || 0) + cleanAmount,
              win: existing?.win || 0,
              label: bettorLabel,
            };
          }
        }

        // Clear any previous round's displayed winner as soon as new bets are placed
        tx.update(ref, {
          pools: nextPools,
          roundBets: nextRoundBets,
          jackpot: current.jackpot + cleanAmount,
          recentWinners: [],
          lastWinUid: null,
          lastWinName: null,
          lastWinBet: 0,
          lastWinAmount: 0,
          lastWinLabel: null,
          lastWinRound: null,
          updatedByAuthUid: authUid,
          updatedAt: serverTimestamp(),
        });
      });
    } catch (err) {
      if (isVersionConflictError(err) || isTransientNetworkError(err)) {
        console.warn(`GameState bet resilience warning (${path}):`, err);
        return;
      }
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  });
}

export async function recordFirebaseGameCashOut(params: {
  gameId: FirebaseGameId;
  roundNum?: number;
  winUid: string;
  winName: string;
  winAvatar?: string;
  betAmount: number;
  winAmount: number;
  winLabel?: string;
}): Promise<void> {
  if (!isFirebaseUserVerified() || !auth.currentUser || !isBrowserOnline()) return;
  const cleanWin = Math.max(0, Math.floor(params.winAmount));
  if (cleanWin <= 0) return;

  const authUid = auth.currentUser.uid;
  const cleanUid = sanitizeValidId(params.winUid);
  const cleanName = sanitizeSafeName(params.winName);
  const cleanAvatar = sanitizeSafeAvatar(params.winAvatar);
  const cleanBet = Math.max(0, Math.floor(params.betAmount));
  const cleanLabel = (params.winLabel || 'Cash Out').slice(0, 80);
  const path = `gameStates/${params.gameId}`;

  return enqueueDocMutation(`gameStates:${params.gameId}`, async () => {
    const ref = doc(db, 'gameStates', params.gameId);
    try {
      await runTransactionWithRetry(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const current = parseGameStateDoc(params.gameId, snap.data());
        const effectiveRound = params.roundNum ?? current.roundNum;

        const nextRoundBets: Record<string, RoundBettorEntry> = { ...current.roundBets };
        const existingBettor = nextRoundBets[cleanUid];
        const resolvedBet = cleanBet > 0 ? cleanBet : existingBettor?.bet || 0;
        nextRoundBets[cleanUid] = {
          uid: cleanUid,
          name: cleanName,
          avatar: cleanAvatar,
          bet: resolvedBet,
          win: cleanWin,
          label: cleanLabel.slice(0, 60),
        };

        const winnerEntry: GameWinnerFeedEntry = {
          uid: cleanUid,
          name: cleanName,
          avatar: cleanAvatar,
          bet: resolvedBet,
          win: cleanWin,
          label: cleanLabel,
          roundNum: effectiveRound,
          at: Date.now(),
        };

        tx.update(ref, {
          roundBets: nextRoundBets,
          recentWinners: [winnerEntry],
          lastWinUid: cleanUid,
          lastWinName: cleanName,
          lastWinBet: resolvedBet,
          lastWinAmount: cleanWin,
          lastWinLabel: cleanLabel,
          lastWinRound: effectiveRound,
          updatedByAuthUid: authUid,
          updatedAt: serverTimestamp(),
        });
      });
    } catch (err) {
      if (isVersionConflictError(err) || isTransientNetworkError(err)) {
        console.warn(`GameState cashout resilience warning (${path}):`, err);
        return;
      }
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  });
}

export async function settleFirebaseGameRound(params: {
  gameId: FirebaseGameId;
  expectedRoundNum?: number;
  resultToken: string;
  advanceRound?: boolean;
  clearPools?: boolean;
  winUid?: string | null;
  winName?: string | null;
  winAvatar?: string | null;
  betAmount?: number;
  winAmount: number;
  winLabel?: string | null;
}): Promise<void> {
  if (!isFirebaseUserVerified() || !auth.currentUser || !isBrowserOnline()) return;
  const authUid = auth.currentUser.uid;
  const {
    gameId,
    expectedRoundNum,
    resultToken,
    advanceRound = true,
    clearPools = true,
    winUid,
    winName,
    winAvatar,
    betAmount = 0,
    winAmount,
    winLabel,
  } = params;
  const path = `gameStates/${gameId}`;
  const cleanToken = String(resultToken || '?').slice(0, 32) || '?';
  const cleanWinAmount = Math.max(0, Math.floor(winAmount));
  const cleanBetAmount = Math.max(0, Math.floor(betAmount));
  const cleanWinUid = cleanWinAmount > 0 && winUid ? sanitizeValidId(winUid) : null;
  const cleanWinName = cleanWinAmount > 0 && winName ? sanitizeSafeName(winName) : null;
  const cleanWinAvatar = sanitizeSafeAvatar(winAvatar);
  const cleanWinLabel = winLabel ? winLabel.slice(0, 80) : null;

  return enqueueDocMutation(`gameStates:${gameId}`, async () => {
    const ref = doc(db, 'gameStates', gameId);
    try {
      await runTransactionWithRetry(async (tx) => {
        const snap = await tx.get(ref);
        const seed = DEFAULT_GAME_SEEDS[gameId];
        if (!snap.exists() || isPreResetTimestamp(snap.data().updatedAt)) {
          const hasWinner = Boolean(cleanWinUid && cleanWinName && cleanWinAmount > 0);
          const initialWinners: GameWinnerFeedEntry[] = hasWinner
            ? [
                {
                  uid: cleanWinUid as string,
                  name: cleanWinName as string,
                  avatar: cleanWinAvatar,
                  bet: cleanBetAmount,
                  win: cleanWinAmount,
                  label: cleanWinLabel || 'Win',
                  roundNum: seed.roundNum,
                  at: Date.now(),
                },
              ]
            : [];

          tx.set(ref, {
            gameId,
            roundNum: seed.roundNum + (advanceRound ? 1 : 0),
            jackpot: seed.jackpot,
            history: [cleanToken, ...seed.history].slice(0, 24),
            pools: clearPools ? {} : seed.pools,
            roundBets: {},
            recentWinners: initialWinners,
            lastWinUid: hasWinner ? cleanWinUid : null,
            lastWinName: hasWinner ? cleanWinName : null,
            lastWinBet: hasWinner ? cleanBetAmount : 0,
            lastWinAmount: hasWinner ? cleanWinAmount : 0,
            lastWinLabel: hasWinner ? cleanWinLabel : null,
            lastWinRound: hasWinner ? seed.roundNum : null,
            roundSeed: Math.random(),
            phaseStartedAtMs: Date.now(),
            updatedByAuthUid: authUid,
            updatedAt: serverTimestamp(),
          });
          return;
        }

        const current = parseGameStateDoc(gameId, snap.data());
        const alreadyAdvanced =
          expectedRoundNum !== undefined && current.roundNum > expectedRoundNum;

        const nextRound = alreadyAdvanced
          ? current.roundNum
          : current.roundNum + (advanceRound ? 1 : 0);
        const nextHistory = alreadyAdvanced
          ? current.history
          : [cleanToken, ...current.history].slice(0, 24);
        const nextPools = alreadyAdvanced
          ? current.pools
          : clearPools
            ? {}
            : current.pools;
        const nextRoundBets = alreadyAdvanced
          ? current.roundBets
          : clearPools
            ? {}
            : current.roundBets;

        const resolvedRoundNum = expectedRoundNum ?? current.roundNum;
        const existingRoundBet = cleanWinUid ? current.roundBets[cleanWinUid]?.bet || 0 : 0;
        const effectiveWinBet = cleanBetAmount > 0 ? cleanBetAmount : existingRoundBet;
        const hasWin = Boolean(cleanWinAmount > 0 && cleanWinUid && cleanWinName);

        let nextRecentWinners: GameWinnerFeedEntry[] = [];
        let nextWinUid: string | null = null;
        let nextWinName: string | null = null;
        let nextWinBet = 0;
        let nextWinAmount = 0;
        let nextWinLabel: string | null = null;
        let nextWinRound: number | null = null;

        if (hasWin && (!alreadyAdvanced || cleanWinAmount >= current.lastWinAmount)) {
          nextRecentWinners = [
            {
              uid: cleanWinUid as string,
              name: cleanWinName as string,
              avatar: cleanWinAvatar,
              bet: effectiveWinBet,
              win: cleanWinAmount,
              label: cleanWinLabel || 'Win',
              roundNum: resolvedRoundNum,
              at: Date.now(),
            },
          ];
          nextWinUid = cleanWinUid;
          nextWinName = cleanWinName;
          nextWinBet = effectiveWinBet;
          nextWinAmount = cleanWinAmount;
          nextWinLabel = cleanWinLabel;
          nextWinRound = resolvedRoundNum;
        } else if (alreadyAdvanced && current.lastWinAmount > 0) {
          nextRecentWinners = current.recentWinners;
          nextWinUid = current.lastWinUid;
          nextWinName = current.lastWinName;
          nextWinBet = current.lastWinBet;
          nextWinAmount = current.lastWinAmount;
          nextWinLabel = current.lastWinLabel;
          nextWinRound = current.lastWinRound;
        }

        tx.update(ref, {
          roundNum: nextRound,
          jackpot: current.jackpot,
          history: nextHistory,
          pools: nextPools,
          roundBets: nextRoundBets,
          recentWinners: nextRecentWinners,
          lastWinUid: nextWinUid,
          lastWinName: nextWinName,
          lastWinBet: nextWinBet,
          lastWinAmount: nextWinAmount,
          lastWinLabel: nextWinLabel,
          lastWinRound: nextWinRound,
          roundSeed: alreadyAdvanced ? current.roundSeed : Math.random(),
          phaseStartedAtMs: alreadyAdvanced ? current.phaseStartedAtMs : Date.now(),
          updatedByAuthUid: authUid,
          updatedAt: serverTimestamp(),
        });
      });
    } catch (err) {
      if (isVersionConflictError(err) || isTransientNetworkError(err)) {
        console.warn(`GameState settlement resilience warning (${path}):`, err);
        return;
      }
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  });
}

export async function recordUserGamePlayToFirestore(params: {
  yamiUid: string;
  gameId: FirebaseGameId;
  betDelta?: number;
  winDelta?: number;
  label?: string;
}): Promise<void> {
  if (!isFirebaseUserVerified() || !auth.currentUser || !isBrowserOnline()) return;
  const authUid = auth.currentUser.uid;
  const cleanYamiUid = sanitizeValidId(
    params.yamiUid,
    deriveYamiUidFromAuthUid(authUid)
  );
  const betAdd = Math.max(0, Math.floor(params.betDelta ?? 0));
  const winAdd = Math.max(0, Math.floor(params.winDelta ?? 0));
  if (betAdd === 0 && winAdd === 0) return;

  const todayDate = getLocalDateKey(0);
  const currentCycleKey = getCurrent30DayCycleKey();
  const path = `userGameStats/${authUid}`;

  const allowedStatsKeys = new Set([
    'authUid',
    'yamiUid',
    'todayDate',
    'todayWinByGame',
    'totalBet',
    'totalWon',
    'gamesPlayed',
    'recentBets',
    'cycleKey',
    'updatedAt',
  ]);

  return enqueueDocMutation(`userGameStats:${authUid}`, async () => {
    const ref = doc(db, 'userGameStats', authUid);
    try {
      await runTransactionWithRetry(async (tx) => {
        if (!isFirebaseUserVerified() || auth.currentUser?.uid !== authUid) return;
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          const nextTodayMap: Record<string, number> = {};
          if (winAdd > 0) nextTodayMap[params.gameId] = winAdd;
          const recentBets: UserGameBetRecord[] = [
            {
              gameId: params.gameId,
              bet: betAdd,
              win: winAdd,
              label: (params.label || params.gameId).slice(0, 60),
              at: Date.now(),
            },
          ];
          tx.set(ref, {
            authUid,
            yamiUid: cleanYamiUid,
            cycleKey: currentCycleKey,
            todayDate,
            todayWinByGame: nextTodayMap,
            totalBet: betAdd,
            totalWon: winAdd,
            gamesPlayed: betAdd > 0 ? 1 : 0,
            recentBets,
            updatedAt: serverTimestamp(),
          });
          return;
        }

        const data = snap.data();
        const isPreReset = isPreResetTimestamp(data.updatedAt);
        const isCurrentCycle = !isPreReset && data.cycleKey === currentCycleKey;
        const sameDay = isCurrentCycle && data.todayDate === todayDate;
        const baseMap: Record<string, number> =
          sameDay && data.todayWinByGame && typeof data.todayWinByGame === 'object'
            ? { ...(data.todayWinByGame as Record<string, number>) }
            : {};

        if (winAdd > 0 && (Object.keys(baseMap).length < 20 || params.gameId in baseMap)) {
          baseMap[params.gameId] = Math.max(0, Math.floor(baseMap[params.gameId] || 0)) + winAdd;
        }

        const existingBets =
          isCurrentCycle && Array.isArray(data.recentBets)
            ? (data.recentBets as UserGameBetRecord[])
            : [];
        const nextBets: UserGameBetRecord[] = [
          {
            gameId: params.gameId,
            bet: betAdd,
            win: winAdd,
            label: (params.label || params.gameId).slice(0, 60),
            at: Date.now(),
          },
          ...existingBets,
        ].slice(0, 15);

        const prevTotalBet =
          isCurrentCycle && typeof data.totalBet === 'number'
            ? Math.max(0, Math.floor(data.totalBet))
            : 0;
        const prevTotalWon =
          isCurrentCycle && typeof data.totalWon === 'number'
            ? Math.max(0, Math.floor(data.totalWon))
            : 0;
        const prevGamesPlayed =
          isCurrentCycle && typeof data.gamesPlayed === 'number'
            ? Math.max(0, Math.floor(data.gamesPlayed))
            : 0;

        const hasLegacyKeys = Object.keys(data).some((k) => !allowedStatsKeys.has(k));
        const existingYamiUid = typeof data.yamiUid === 'string' ? data.yamiUid : '';
        const needsReplace =
          isPreReset ||
          hasLegacyKeys ||
          !existingYamiUid ||
          existingYamiUid !== cleanYamiUid ||
          String(data.authUid || '') !== authUid;

        if (needsReplace) {
          tx.set(ref, {
            authUid,
            yamiUid: cleanYamiUid,
            cycleKey: currentCycleKey,
            todayDate,
            todayWinByGame: baseMap,
            totalBet: prevTotalBet + betAdd,
            totalWon: prevTotalWon + winAdd,
            gamesPlayed: prevGamesPlayed + (betAdd > 0 ? 1 : 0),
            recentBets: nextBets,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(ref, {
            yamiUid: existingYamiUid,
            cycleKey: currentCycleKey,
            todayDate,
            todayWinByGame: baseMap,
            totalBet: prevTotalBet + betAdd,
            totalWon: prevTotalWon + winAdd,
            gamesPlayed: prevGamesPlayed + (betAdd > 0 ? 1 : 0),
            recentBets: nextBets,
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (err) {
      if (!isFirebaseUserVerified() || auth.currentUser?.uid !== authUid) {
        return;
      }
      if (isVersionConflictError(err) || isTransientNetworkError(err)) {
        console.warn(`UserGameStats resilience warning (${path}):`, err);
        return;
      }
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  });
}

export function subscribeUserGameStats(
  authUid: string | null,
  onData: (stats: UserGameStats) => void
): () => void {
  if (!authUid || !isFirebaseUserVerified()) return () => {};
  const path = `userGameStats/${authUid}`;
  return onSnapshot(
    doc(db, 'userGameStats', authUid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const todayDate = getLocalDateKey(0);
      const currentCycleKey = getCurrent30DayCycleKey();
      const isCurrentCycle =
        !isPreResetTimestamp(data.updatedAt) && data.cycleKey === currentCycleKey;
      if (!isCurrentCycle) {
        onData({
          authUid,
          yamiUid: String(data.yamiUid || ''),
          todayDate,
          todayWinByGame: {},
          totalBet: 0,
          totalWon: 0,
          gamesPlayed: 0,
          recentBets: [],
        });
        return;
      }
      const isToday = data.todayDate === todayDate;
      const todayWinByGame: Record<string, number> = {};
      if (isToday && data.todayWinByGame && typeof data.todayWinByGame === 'object') {
        Object.entries(data.todayWinByGame as Record<string, unknown>).forEach(([k, v]) => {
          if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
            todayWinByGame[k] = Math.floor(v);
          }
        });
      }
      onData({
        authUid,
        yamiUid: String(data.yamiUid || ''),
        todayDate,
        todayWinByGame,
        totalBet: typeof data.totalBet === 'number' ? data.totalBet : 0,
        totalWon: typeof data.totalWon === 'number' ? data.totalWon : 0,
        gamesPlayed: typeof data.gamesPlayed === 'number' ? data.gamesPlayed : 0,
        recentBets: Array.isArray(data.recentBets) ? (data.recentBets as UserGameBetRecord[]) : [],
      });
    },
    (err) => {
      console.warn(`UserGameStats listener warning (${path}):`, err.message);
    }
  );
}

export async function syncGameRankEntryToFirestore(
  entry: GameRankEntry,
  authUid: string
): Promise<void> {
  if (
    !isFirebaseUserVerified() ||
    !auth.currentUser ||
    auth.currentUser.uid !== authUid ||
    !isBrowserOnline()
  ) {
    return;
  }
  const yamiUid = sanitizeValidId(entry.uid, deriveYamiUidFromAuthUid(authUid));
  const path = `gameRankings/${yamiUid}`;
  const currentCycleKey = getCurrent30DayCycleKey();
  const payload = {
    yamiUid,
    authUid,
    name: sanitizeSafeName(entry.name),
    avatar: (entry.avatar || 'violet-rose').slice(0, 50000),
    vipLevel: Math.min(7, Math.max(0, Math.floor(entry.vipLevel ?? 0))),
    totalWon: Math.max(0, Math.floor(entry.totalWon)),
    bestWin: Math.max(0, Math.floor(entry.bestWin)),
    winsCount: Math.max(0, Math.floor(entry.winsCount)),
    lastGame: (entry.lastGame || 'Party Game').slice(0, 40),
    cycleKey: entry.cycleKey || currentCycleKey,
    updatedAt: serverTimestamp(),
  };

  try {
    await withFirestoreRetry(
      () => {
        if (!isFirebaseUserVerified() || auth.currentUser?.uid !== authUid) {
          throw new Error('firestore-write-aborted-auth-changed');
        }
        return setDoc(doc(db, 'gameRankings', yamiUid), payload, { merge: true });
      },
      {
        shouldContinue: () => isFirebaseUserVerified() && auth.currentUser?.uid === authUid,
      }
    );
  } catch (err) {
    if (!isFirebaseUserVerified() || auth.currentUser?.uid !== authUid) {
      return;
    }
    if (isTransientNetworkError(err)) {
      console.warn(`GameRankings deferred offline write (${path})`);
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeGameRankingsFromFirestore(
  onData: (entries: GameRankEntry[]) => void
): () => void {
  if (!isFirebaseUserVerified()) return () => {};
  const q = query(collection(db, 'gameRankings'), orderBy('totalWon', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const currentCycleKey = getCurrent30DayCycleKey();
      const list = snap.docs.reduce<GameRankEntry[]>((acc, d) => {
        const data = d.data();
        if (!d.metadata.hasPendingWrites && isPreResetTimestamp(data.updatedAt)) {
          return acc;
        }
        const rowCycleKey = typeof data.cycleKey === 'string' ? data.cycleKey : undefined;
        const totalWon = typeof data.totalWon === 'number' ? data.totalWon : 0;
        if (rowCycleKey === currentCycleKey && totalWon > 0) {
          acc.push({
            uid: String(data.yamiUid || d.id),
            name: String(data.name || 'Player'),
            avatar: String(data.avatar || 'violet-rose'),
            vipLevel: typeof data.vipLevel === 'number' ? Math.min(7, Math.max(0, data.vipLevel)) : 0,
            totalWon,
            bestWin: typeof data.bestWin === 'number' ? data.bestWin : 0,
            winsCount: typeof data.winsCount === 'number' ? data.winsCount : 0,
            lastGame: String(data.lastGame || 'Party Game'),
            cycleKey: currentCycleKey,
          });
        }
        return acc;
      }, []);
      onData(list);
    },
    (err) => {
      console.warn('GameRankings listener warning:', err.message);
    }
  );
}

export async function recordGameHistoryToFirestore(params: {
  yamiUid: string;
  gameId: FirebaseGameId;
  roundNum: number;
  bet: number;
  win: number;
  label: string;
  serverVerified: boolean;
  receiptToken?: string;
}): Promise<void> {
  if (!isFirebaseUserVerified() || !auth.currentUser || !isBrowserOnline()) return;
  const authUid = auth.currentUser.uid;
  const cleanId = `gh-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const path = `gameHistory/${cleanId}`;
  const cleanBet = Math.max(0, Math.floor(params.bet));
  const cleanWin = Math.max(0, Math.floor(params.win));
  const payload = {
    id: cleanId,
    authUid,
    yamiUid: sanitizeValidId(params.yamiUid, deriveYamiUidFromAuthUid(authUid)),
    gameId: params.gameId,
    roundNum: Math.max(1, Math.floor(params.roundNum)),
    bet: cleanBet,
    win: cleanWin,
    net: cleanWin - cleanBet,
    label: (params.label || 'Round Settled').slice(0, 80),
    serverVerified: Boolean(params.serverVerified),
    receiptToken: params.receiptToken ? params.receiptToken.slice(0, 160) : null,
    cycleKey: getCurrent30DayCycleKey(),
    createdAt: serverTimestamp(),
  };

  try {
    await withFirestoreRetry(
      () => {
        if (!isFirebaseUserVerified() || auth.currentUser?.uid !== authUid) {
          throw new Error('firestore-write-aborted-auth-changed');
        }
        return setDoc(doc(db, 'gameHistory', cleanId), payload);
      },
      {
        shouldContinue: () => isFirebaseUserVerified() && auth.currentUser?.uid === authUid,
      }
    );
  } catch (err) {
    if (!isFirebaseUserVerified() || auth.currentUser?.uid !== authUid) return;
    if (isTransientNetworkError(err)) return;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeGameHistoryFromFirestore(
  authUid: string,
  onData: (entries: GameHistoryEntry[]) => void
): () => void {
  if (!isFirebaseUserVerified() || !auth.currentUser || auth.currentUser.uid !== authUid) {
    return () => {};
  }
  const q = query(
    collection(db, 'gameHistory'),
    where('authUid', '==', authUid),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const currentCycleKey = getCurrent30DayCycleKey();
      const rows = snap.docs
        .reduce<GameHistoryEntry[]>((acc, d) => {
          const data = d.data();
          const cycleKey = typeof data.cycleKey === 'string' ? data.cycleKey : undefined;
          if (cycleKey && cycleKey !== currentCycleKey) return acc;
          const createdAtMs = getTimestampMillis(data.createdAt);
          if (
            !d.metadata.hasPendingWrites &&
            (createdAtMs === null || createdAtMs < ROOMS_AND_IDS_RESET_EPOCH_MS)
          ) {
            return acc;
          }
          acc.push({
            id: d.id,
            gameId: String(data.gameId || 'delicious'),
            roundNum: typeof data.roundNum === 'number' ? data.roundNum : 1,
            bet: typeof data.bet === 'number' ? data.bet : 0,
            win: typeof data.win === 'number' ? data.win : 0,
            net: typeof data.net === 'number' ? data.net : 0,
            label: String(data.label || 'Round Settled'),
            serverVerified: Boolean(data.serverVerified),
            receiptToken: typeof data.receiptToken === 'string' ? data.receiptToken : undefined,
            cycleKey,
            createdAtMs: createdAtMs ?? Date.now(),
          });
          return acc;
        }, [])
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 40);
      onData(rows);
    },
    (err) => {
      console.warn('GameHistory listener warning:', err.message);
    }
  );
}

/**
 * Shared React hook connecting any of the 13 games to Firebase Firestore.
 * Syncs round numbers, jackpots, history, shared pools, live bettors (with bet/win),
 * single-show winner announcements, and per-user daily winnings in real time.
 */
export function useFirebaseGameRoom(options: {
  gameId: FirebaseGameId;
  userUid?: string;
  userName: string;
  userAvatar?: string;
  defaultRoundNum?: number;
  defaultJackpot?: number;
  defaultHistory?: string[];
  defaultPools?: Record<string, number>;
}) {
  const {
    gameId,
    userUid,
    userName,
    userAvatar = 'violet-rose',
    defaultRoundNum,
    defaultJackpot,
    defaultHistory,
    defaultPools,
  } = options;
  const seed = DEFAULT_GAME_SEEDS[gameId];
  const effectiveUid = useMemo(
    () =>
      sanitizeValidId(
        userUid,
        auth.currentUser?.uid ? deriveYamiUidFromAuthUid(auth.currentUser.uid) : 'guest-player'
      ),
    [userUid]
  );

  const [isFirebaseLive, setIsFirebaseLive] = useState<boolean>(() => isFirebaseUserVerified());
  const [roundNum, setRoundNum] = useState<number>(defaultRoundNum ?? seed.roundNum);
  const [jackpot, setJackpot] = useState<number>(defaultJackpot ?? seed.jackpot);
  const [history, setHistory] = useState<string[]>(defaultHistory ?? seed.history);
  const [pools, setPools] = useState<Record<string, number>>(defaultPools ?? seed.pools);
  const [roundBettors, setRoundBettors] = useState<RoundBettorEntry[]>([]);
  const [settledRoundBettors, setSettledRoundBettors] = useState<RoundBettorEntry[]>([]);
  const [recentWinners, setRecentWinners] = useState<GameWinnerFeedEntry[]>([]);
  const [todayWin, setTodayWin] = useState<number>(0);
  const [roundSeed, setRoundSeed] = useState<number>(() => Math.random());
  const [phaseStartedAtMs, setPhaseStartedAtMs] = useState<number>(() => Date.now());
  const [pingMs, setPingMs] = useState<number>(98);
  const [isOnline, setIsOnline] = useState<boolean>(() => isBrowserOnline());
  const [lastWinner, setLastWinner] = useState<{
    name: string;
    bet?: number;
    amount: number;
    label?: string;
  } | null>(null);

  const authUid = auth.currentUser?.uid || null;
  const roundNumRef = useRef(roundNum);
  const myRoundBetRef = useRef(0);
  const roundBettorsRef = useRef<RoundBettorEntry[]>([]);
  const shownWinKeysRef = useRef<Set<string>>(new Set());
  const winDisplayTimerRef = useRef<number | null>(null);
  const isOnlineRef = useRef(isOnline);
  roundNumRef.current = roundNum;
  roundBettorsRef.current = roundBettors;
  isOnlineRef.current = isOnline;

  const clearActiveWinnerDisplay = useCallback(() => {
    if (winDisplayTimerRef.current !== null) {
      window.clearTimeout(winDisplayTimerRef.current);
      winDisplayTimerRef.current = null;
    }
    setLastWinner(null);
    setRecentWinners([]);
  }, []);

  const showWinnerOnce = useCallback(
    (
      winKey: string,
      winner: { name: string; bet?: number; amount: number; label?: string },
      feedEntry: GameWinnerFeedEntry
    ) => {
      if (shownWinKeysRef.current.has(winKey)) {
        return;
      }
      shownWinKeysRef.current.add(winKey);
      if (shownWinKeysRef.current.size > 120) {
        const first = shownWinKeysRef.current.values().next().value;
        if (first) shownWinKeysRef.current.delete(first);
      }

      if (winDisplayTimerRef.current !== null) {
        window.clearTimeout(winDisplayTimerRef.current);
      }

      setLastWinner(winner);
      setRecentWinners([feedEntry]);

      winDisplayTimerRef.current = window.setTimeout(() => {
        winDisplayTimerRef.current = null;
        setLastWinner(null);
        setRecentWinners([]);
      }, 3200);
    },
    []
  );

  useEffect(() => {
    setRoundNum(defaultRoundNum ?? seed.roundNum);
    setJackpot(defaultJackpot ?? seed.jackpot);
    setHistory(defaultHistory ?? seed.history);
    setPools(defaultPools ?? seed.pools);
    setRoundBettors([]);
    setSettledRoundBettors([]);
    shownWinKeysRef.current.clear();
    clearActiveWinnerDisplay();
    setTodayWin(0);
    setPhaseStartedAtMs(Date.now());
    myRoundBetRef.current = 0;
  }, [gameId, clearActiveWinnerDisplay]);

  useEffect(() => {
    return () => {
      if (winDisplayTimerRef.current !== null) {
        window.clearTimeout(winDisplayTimerRef.current);
        winDisplayTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    const pollPing = async () => {
      const res = await measureFirebasePingMs();
      if (!active) return;
      setPingMs(res.pingMs);
      setIsOnline(res.isOnline);
    };
    void pollPing();
    const id = window.setInterval(() => void pollPing(), 12000);
    const onOnline = () => {
      setIsOnline(true);
      void pollPing();
    };
    const onOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      active = false;
      window.clearInterval(id);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [gameId]);

  useEffect(() => {
    const verified = isFirebaseUserVerified();
    setIsFirebaseLive(verified);
    if (!verified || !auth.currentUser) return;

    const unsubState = subscribeFirebaseGameState(gameId, (remote) => {
      setRoundNum(remote.roundNum);
      setJackpot(remote.jackpot);
      if (remote.history.length > 0) setHistory(remote.history);
      setPools(remote.pools);
      const remoteBettorList = Object.values(remote.roundBets).sort(
        (a, b) => Math.max(b.win, b.bet) - Math.max(a.win, a.bet)
      );
      setRoundBettors(remoteBettorList);
      if (remoteBettorList.length > 0) {
        setSettledRoundBettors(remoteBettorList);
      }
      setRoundSeed(remote.roundSeed);
      setPhaseStartedAtMs(remote.phaseStartedAtMs);

      if (remote.lastWinName && remote.lastWinAmount > 0 && remote.lastWinUid) {
        const winRound = remote.lastWinRound ?? remote.roundNum;
        const winKey = `${gameId}:${winRound}:${remote.lastWinUid}:${remote.lastWinAmount}:${remote.lastWinLabel || ''}`;
        showWinnerOnce(
          winKey,
          {
            name: remote.lastWinName,
            bet: remote.lastWinBet,
            amount: remote.lastWinAmount,
            label: remote.lastWinLabel || undefined,
          },
          {
            uid: remote.lastWinUid,
            name: remote.lastWinName,
            avatar: remote.recentWinners[0]?.avatar || 'violet-rose',
            bet: remote.lastWinBet,
            win: remote.lastWinAmount,
            label: remote.lastWinLabel || 'Win',
            roundNum: winRound,
            at: Date.now(),
          }
        );
      } else if (remote.lastWinAmount <= 0) {
        clearActiveWinnerDisplay();
      }
    });

    const unsubStats = subscribeUserGameStats(auth.currentUser.uid, (stats) => {
      const savedToday = stats.todayWinByGame[gameId] || 0;
      setTodayWin((prev) => Math.max(prev, savedToday));
    });

    return () => {
      unsubState();
      unsubStats();
    };
  }, [gameId, authUid, showWinnerOnce, clearActiveWinnerDisplay]);

  const prevPoolsRef = useRef<Record<string, number>>(pools);
  prevPoolsRef.current = pools;

  const recordBet = useCallback(
    (slotKey: string, amount: number, label?: string) => {
      if (amount <= 0) return;
      if (!isOnlineRef.current || !isBrowserOnline()) return;
      clearActiveWinnerDisplay();
      myRoundBetRef.current += amount;

      const updatedPools = {
        ...prevPoolsRef.current,
        [slotKey]: (prevPoolsRef.current[slotKey] || 0) + amount,
      };
      setPools(updatedPools);
      setJackpot((prev) => prev + amount);

      setRoundBettors((prev) => {
        const idx = prev.findIndex((b) => b.uid === effectiveUid);
        const nextEntry: RoundBettorEntry =
          idx >= 0
            ? {
                ...prev[idx],
                name: userName,
                avatar: userAvatar,
                bet: prev[idx].bet + amount,
                label: label || prev[idx].label || slotKey,
              }
            : {
                uid: effectiveUid,
                name: userName,
                avatar: userAvatar,
                bet: amount,
                win: 0,
                label: label || slotKey,
              };
        const updated =
          idx >= 0 ? prev.map((b, i) => (i === idx ? nextEntry : b)) : [nextEntry, ...prev];
        setSettledRoundBettors(updated);
        return updated;
      });

      void validateGameBetOnServer({
        userUid: effectiveUid,
        gameId,
        slotKey,
        betAmount: amount,
      }).catch(() => {});

      void publishRtdbGameLobbyState({
        gameId,
        roundNum: roundNumRef.current,
        pools: updatedPools,
        status: 'betting',
      }).catch(() => {});

      if (isFirebaseUserVerified()) {
        void placeFirebaseGameBet(gameId, slotKey, amount, {
          uid: effectiveUid,
          name: userName,
          avatar: userAvatar,
          label: label || slotKey,
        }).catch(() => {});
        void recordUserGamePlayToFirestore({
          yamiUid: effectiveUid,
          gameId,
          betDelta: amount,
          winDelta: 0,
          label: label || slotKey,
        }).catch(() => {});
      }
    },
    [gameId, effectiveUid, userName, userAvatar, clearActiveWinnerDisplay]
  );

  const recordCashOut = useCallback(
    (winAmount: number, winLabel?: string, explicitBetAmount?: number) => {
      if (winAmount <= 0) return;
      if (!isOnlineRef.current || !isBrowserOnline()) return;
      const resolvedBet =
        explicitBetAmount && explicitBetAmount > 0 ? explicitBetAmount : myRoundBetRef.current;
      const labelStr = (winLabel || 'Cash Out').slice(0, 80);
      const settledRound = roundNumRef.current;

      setRoundBettors((prev) => {
        const idx = prev.findIndex((b) => b.uid === effectiveUid);
        const nextEntry: RoundBettorEntry = {
          uid: effectiveUid,
          name: userName,
          avatar: userAvatar,
          bet: resolvedBet,
          win: winAmount,
          label: labelStr,
        };
        const updated =
          idx >= 0 ? prev.map((b, i) => (i === idx ? nextEntry : b)) : [nextEntry, ...prev];
        setSettledRoundBettors(updated);
        return updated;
      });

      const winKey = `${gameId}:${settledRound}:${effectiveUid}:${winAmount}:${labelStr}`;
      showWinnerOnce(
        winKey,
        {
          name: userName,
          bet: resolvedBet,
          amount: winAmount,
          label: labelStr,
        },
        {
          uid: effectiveUid,
          name: userName,
          avatar: userAvatar,
          bet: resolvedBet,
          win: winAmount,
          label: labelStr,
          roundNum: settledRound,
          at: Date.now(),
        }
      );

      void verifyGameRewardOnServer({
        userUid: effectiveUid,
        gameId,
        roundNum: settledRound,
        bet: resolvedBet,
        win: winAmount,
        label: labelStr,
      })
        .then((res) => {
          if (isFirebaseUserVerified()) {
            void recordGameHistoryToFirestore({
              yamiUid: effectiveUid,
              gameId,
              roundNum: settledRound,
              bet: resolvedBet,
              win: winAmount,
              label: labelStr,
              serverVerified: Boolean(res.serverVerified),
              receiptToken: res.receiptToken,
            }).catch(() => {});
          }
        })
        .catch(() => {});

      if (isFirebaseUserVerified()) {
        void recordFirebaseGameCashOut({
          gameId,
          roundNum: settledRound,
          winUid: effectiveUid,
          winName: userName,
          winAvatar: userAvatar,
          betAmount: resolvedBet,
          winAmount,
          winLabel: labelStr,
        }).catch(() => {});
      }
    },
    [gameId, effectiveUid, userName, userAvatar, showWinnerOnce]
  );

  const recordSettlement = useCallback(
    (params: {
      expectedRoundNum?: number;
      resultToken: string;
      advanceRound?: boolean;
      clearPools?: boolean;
      winAmount: number;
      winLabel?: string;
      betAmount?: number;
    }) => {
      if (!isOnlineRef.current || !isBrowserOnline()) return;
      const {
        expectedRoundNum,
        resultToken,
        advanceRound = true,
        clearPools = true,
        winAmount,
        winLabel,
        betAmount,
      } = params;

      const resolvedBet =
        betAmount && betAmount > 0 ? betAmount : myRoundBetRef.current;
      const settledRound = expectedRoundNum ?? roundNumRef.current;

      const snapshotBettors = roundBettorsRef.current.map((b) =>
        b.uid === effectiveUid
          ? {
              ...b,
              bet: resolvedBet > 0 ? resolvedBet : b.bet,
              win: Math.max(b.win, winAmount),
              label: winLabel || b.label,
            }
          : b
      );
      if (snapshotBettors.length > 0) {
        setSettledRoundBettors(snapshotBettors);
      } else if (resolvedBet > 0 || winAmount > 0) {
        setSettledRoundBettors([
          {
            uid: effectiveUid,
            name: userName,
            avatar: userAvatar,
            bet: resolvedBet,
            win: winAmount,
            label: winLabel,
          },
        ]);
      } else {
        setSettledRoundBettors([]);
      }

      if (winAmount > 0) {
        setTodayWin((prev) => prev + winAmount);
        const winKey = `${gameId}:${settledRound}:${effectiveUid}:${winAmount}:${winLabel || ''}`;
        showWinnerOnce(
          winKey,
          {
            name: userName,
            bet: resolvedBet,
            amount: winAmount,
            label: winLabel,
          },
          {
            uid: effectiveUid,
            name: userName,
            avatar: userAvatar,
            bet: resolvedBet,
            win: winAmount,
            label: winLabel || resultToken,
            roundNum: settledRound,
            at: Date.now(),
          }
        );
      } else {
        clearActiveWinnerDisplay();
      }

      setHistory((prev) => [resultToken, ...prev].slice(0, 24));
      if (advanceRound) {
        setRoundNum((prev) => prev + 1);
      }
      if (clearPools) {
        setPools({});
        setRoundBettors([]);
        myRoundBetRef.current = 0;
      }

      void publishRtdbGameLobbyState({
        gameId,
        roundNum: advanceRound ? settledRound + 1 : settledRound,
        pools: clearPools ? {} : prevPoolsRef.current,
        status: 'settled',
      }).catch(() => {});

      if (resolvedBet > 0 || winAmount > 0) {
        void verifyGameRewardOnServer({
          userUid: effectiveUid,
          gameId,
          roundNum: settledRound,
          bet: resolvedBet,
          win: winAmount,
          label: winLabel || resultToken,
        })
          .then((res) => {
            if (isFirebaseUserVerified()) {
              void recordGameHistoryToFirestore({
                yamiUid: effectiveUid,
                gameId,
                roundNum: settledRound,
                bet: resolvedBet,
                win: winAmount,
                label: winLabel || resultToken,
                serverVerified: Boolean(res.serverVerified),
                receiptToken: res.receiptToken,
              }).catch(() => {});
            }
          })
          .catch(() => {});
      }

      if (isFirebaseUserVerified()) {
        void settleFirebaseGameRound({
          gameId,
          expectedRoundNum: settledRound,
          resultToken,
          advanceRound,
          clearPools,
          winUid: winAmount > 0 ? effectiveUid : null,
          winName: winAmount > 0 ? userName : null,
          winAvatar: winAmount > 0 ? userAvatar : null,
          betAmount: resolvedBet,
          winAmount,
          winLabel: winLabel || null,
        }).catch(() => {});

        if (winAmount > 0) {
          void recordUserGamePlayToFirestore({
            yamiUid: effectiveUid,
            gameId,
            betDelta: 0,
            winDelta: winAmount,
            label: winLabel || resultToken,
          }).catch(() => {});
        }
      }
    },
    [gameId, userName, userAvatar, effectiveUid, showWinnerOnce, clearActiveWinnerDisplay]
  );

  return {
    isFirebaseLive,
    roundNum,
    setRoundNum,
    jackpot,
    setJackpot,
    history,
    setHistory,
    pools,
    setPools,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    todayWin,
    setTodayWin,
    roundSeed,
    phaseStartedAtMs,
    pingMs,
    isOnline,
    lastWinner,
    recordBet,
    recordCashOut,
    recordSettlement,
  };
}

/**
 * Computes synchronized countdown seconds from Firebase `phaseStartedAtMs`
 * so connected devices spin and close betting together, falling back safely
 * to local cycle duration if `phaseStartedAtMs` is stale or offline.
 */
export function computeSyncedRemainingSeconds(
  phaseStartedAtMs: number,
  bettingDurationSec: number,
  isFirebaseLive: boolean
): number {
  if (!isFirebaseLive || !phaseStartedAtMs || phaseStartedAtMs <= 0) {
    return bettingDurationSec;
  }
  const elapsedSec = (Date.now() - phaseStartedAtMs) / 1000;
  // If remote timestamp is older than ~2 full cycles (idle room), start fresh locally
  if (elapsedSec < -2 || elapsedSec > bettingDurationSec + 18) {
    return bettingDurationSec;
  }
  const rem = Math.ceil(bettingDurationSec - Math.max(0, elapsedSec));
  return Math.max(1, Math.min(bettingDurationSec, rem));
}
