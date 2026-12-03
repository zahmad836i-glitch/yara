/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, onIdTokenChanged, User as FirebaseUser } from 'firebase/auth';
import { Loader2, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import yamiStarLoginBg from './assets/images/yami_star_login_bg_1795751995114.jpg';
import { TOPIC_COVER_MAP } from './utils/roomCovers';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { BottomNav } from './components/BottomNav';
import { CreateRoomModal } from './components/CreateRoomModal';
import { ExploreView } from './components/ExploreView';
import { FamilyModal } from './components/FamilyModal';
import { GameId, PartyGamesModal } from './components/games/PartyGamesModal';
import { HomeView } from './components/HomeView';
import {
  buildProfileFromFirebaseUser,
  fetchRemoteBundleSafe,
  LoginSuccessOptions,
  LoginView,
} from './components/LoginView';
import { MessagesView } from './components/MessagesView';
import { PartyHubView } from './components/PartyHubView';
import { PartyListKind, PartyListsModal } from './components/PartyListsModal';
import { ProfileView } from './components/ProfileView';
import { RechargeModal } from './components/RechargeModal';
import { RoomPolicyModal } from './components/RoomPolicyModal';
import { RoomView } from './components/RoomView';
import { SettingsModal } from './components/SettingsModal';
import { VipCenterModal } from './components/VipCenterModal';
import { WalletModal } from './components/WalletModal';
import { buildInitialSeats, DEFAULT_ROOM_PARTICIPANTS } from './data/seedData';
import {
  auth,
  consumeGoogleRedirectResult,
  hasVerifiedActiveAuth,
  isBrowserOnline,
  measureFirebasePingMs,
  signInWithGooglePopup,
  signOutFirebase,
  testFirestoreConnection,
} from './firebase';
import { makeSafePeerId } from './services/firebaseVoice';
import { useLivePresence } from './services/firebaseRealtime';
import {
  claimDeviceSessionInFirestore,
  cleanupRoomOnAppClose,
  clearRoomMessagesInFirestore,
  deleteRoomFromFirestore,
  deleteUserAccountFromFirestore,
  fetchFirebaseUserBundle,
  fetchPublicUserByYamiUid,
  makeFriendshipDocId,
  purgeAllRoomsAndIdsInFirestore,
  recordRoomContributionToFirestore,
  resolveFreeYamiUidFromFirestore,
  sendDirectMessageToFirestore,
  sendRechargeToFirestore,
  sendRoomMessageToFirestore,
  subscribeActiveDeviceSession,
  subscribeDirectMessages,
  subscribeFamiliesFromFirestore,
  subscribeFriendsFromFirestore,
  subscribeIncomingRecharges,
  subscribePublicUsers,
  subscribeRoomContributionsFromFirestore,
  subscribeRoomMessages,
  subscribeRoomsFromFirestore,
  syncFamilyToFirestore,
  syncRoomToFirestore,
  syncUserToFirestore,
  upsertFriendInFirestore,
  vacateUserFromRoomObj,
  waitForPendingUserSync,
} from './services/firestoreSync';
import {
  subscribeGameHistoryFromFirestore,
  subscribeGameRankingsFromFirestore,
  syncGameRankEntryToFirestore,
} from './services/firebaseGames';
import {
  AdminActivityEntry,
  AdminPermission,
  AdminRecord,
  AdminRole,
  AppTab,
  BanHistoryRecord,
  ChatMessage,
  CoinTreeState,
  CpPartner,
  DailyCheckinState,
  DailyTaskItem,
  DirectThread,
  ExcludeAllCategory,
  FamilyGroup,
  FamilyNameColor,
  FraudAlertItem,
  FriendEntry,
  GameHistoryEntry,
  GameRankEntry,
  GiftItem,
  HostSalaryRecord,
  LoginActivityRecord,
  ModerationReport,
  RechargePackageItem,
  RechargeRecord,
  RoomContributionEntry,
  ShareRewardState,
  UidDirectoryEntry,
  UserProfile,
  VoiceRoom,
  WalletTransaction,
} from './types';
import { getCoinTreeMilestoneByKey } from './utils/coinTreeConfig';
import {
  applyOfficialGrantsForUser,
  clearLocalDeviceSessionId,
  clearUserSession,
  computeFamilyLevel,
  ensure30DayCycleReset,
  formatTimeNow,
  getCurrent30DayCycleKey,
  getLocalDateKey,
  getLocalDeviceSessionId,
  getLocalMonthKey,
  getLocalWeekKey,
  getNextDailyCheckinInfo,
  GRANT_6335528_15000M_KEY,
  isOfficialIdsRechargeUser,
  issueFreshLocalDeviceSessionId,
  OFFICIAL_RECHARGE_UID,
  loadCoinTreeState,
  loadDailyCheckin,
  loadDailyTasks,
  loadFamilies,
  loadGameRanking,
  loadRecentRoomIds,
  loadRechargeRecords,
  loadRoomContributions,
  loadRooms,
  loadShareReward,
  loadThreads,
  loadUidDirectory,
  loadUser,
  loadWalletTransactions,
  mergeUserIntoDirectory,
  normalizeCoinTreeState,
  normalizeDailyCheckin,
  normalizeDailyTasks,
  normalizeFamilies,
  normalizeRooms,
  normalizeShareReward,
  saveCoinTreeState,
  saveDailyCheckin,
  saveDailyTasks,
  saveFamilies,
  saveGameRanking,
  saveRecentRoomIds,
  saveRechargeRecords,
  saveRoomContributions,
  saveRooms,
  saveShareReward,
  saveThreads,
  saveUidDirectory,
  saveUser,
  saveWalletTransactions,
  upsertUidDirectoryAccount,
} from './utils/storage';
import {
  computeSenderLevelProgress,
  getNewlyUnlockedLevelRewards,
  LEVEL_BRACKETS,
} from './utils/level';
import {
  calculateRechargeWithVipBonus,
  calculateVipLevel,
  formatMillionLabel,
  getVipTierInfo,
} from './utils/vip';
import {
  detectDeviceLabel,
  formatIsoTimestampNow,
  loadAdminActivities,
  loadAdminRecords,
  loadBanHistory,
  loadDismissedFraudIds,
  loadHostSalaries,
  loadLoginActivity,
  loadManagedGifts,
  loadRechargePackages,
  saveAdminActivities,
  saveAdminRecords,
  saveBanHistory,
  saveDismissedFraudIds,
  saveHostSalaries,
  saveLoginActivity,
  saveManagedGifts,
  saveRechargePackages,
} from './utils/adminStorage';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(() => loadUser());
  const [rooms, setRooms] = useState<VoiceRoom[]>(() => loadRooms());
  const [threads, setThreads] = useState<DirectThread[]>(() => loadThreads());
  const [dailyTasks, setDailyTasks] = useState<DailyTaskItem[]>(() => loadDailyTasks());
  const [coinTreeState, setCoinTreeState] = useState<CoinTreeState>(() => loadCoinTreeState());
  const newRoomVisitRef = useRef<Set<string>>(new Set());
  const [shareReward, setShareReward] = useState<ShareRewardState>(() => loadShareReward());
  const [uidDirectory, setUidDirectory] = useState<UidDirectoryEntry[]>(() => loadUidDirectory());
  const [rechargeHistory, setRechargeHistory] = useState<RechargeRecord[]>(() =>
    loadRechargeRecords()
  );
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(() =>
    loadWalletTransactions()
  );
  const [gameRanking, setGameRanking] = useState<GameRankEntry[]>(() => loadGameRanking());
  const [roomContributions, setRoomContributions] = useState<RoomContributionEntry[]>(() =>
    loadRoomContributions()
  );
  const [families, setFamilies] = useState<FamilyGroup[]>(() => loadFamilies());
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [gameHistory, setGameHistory] = useState<GameHistoryEntry[]>([]);
  const [dailyCheckin, setDailyCheckin] = useState<DailyCheckinState>(() => loadDailyCheckin());
  const [recentRoomIds, setRecentRoomIds] = useState<string[]>(() => loadRecentRoomIds());
  const [firebaseAuthUid, setFirebaseAuthUid] = useState<string | null>(
    () => auth.currentUser?.uid || null
  );
  const [authLoading, setAuthLoading] = useState<boolean>(() => !user);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [isRoomMinimized, setIsRoomMinimized] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showFamilyModal, setShowFamilyModal] = useState(false);
  const [walletUnlocked, setWalletUnlocked] = useState(false);
  const [gamesModalState, setGamesModalState] = useState<{ open: boolean; game: GameId }>({
    open: false,
    game: 'fruit',
  });
  const [partyListsState, setPartyListsState] = useState<{ open: boolean; kind: PartyListKind }>({
    open: false,
    kind: 'room',
  });
  const [showRoomPolicyModal, setShowRoomPolicyModal] = useState(false);
  const [showVipModal, setShowVipModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [reports, setReports] = useState<ModerationReport[]>(() => {
    try {
      const raw = localStorage.getItem('yami_star_reports_v4');
      return raw ? (JSON.parse(raw) as ModerationReport[]) : [];
    } catch {
      return [];
    }
  });
  const [adminRecords, setAdminRecords] = useState<AdminRecord[]>(() =>
    loadAdminRecords(loadUser())
  );
  const [adminActivities, setAdminActivities] = useState<AdminActivityEntry[]>(() =>
    loadAdminActivities()
  );
  const [rechargePackages, setRechargePackages] = useState<RechargePackageItem[]>(() =>
    loadRechargePackages()
  );
  const [hostSalaries, setHostSalaries] = useState<HostSalaryRecord[]>(() =>
    loadHostSalaries()
  );
  const [managedGifts, setManagedGifts] = useState<GiftItem[]>(() => loadManagedGifts());
  const [banHistory, setBanHistory] = useState<BanHistoryRecord[]>(() => loadBanHistory());
  const [loginActivity, setLoginActivity] = useState<LoginActivityRecord[]>(() =>
    loadLoginActivity()
  );
  const [dismissedFraudIds, setDismissedFraudIds] = useState<string[]>(() =>
    loadDismissedFraudIds()
  );
  const [levelRewardToast, setLevelRewardToast] = useState<{
    level: number;
    rewardCoins: number;
  } | null>(null);
  const [kickedOutNotice, setKickedOutNotice] = useState<string | null>(null);
  const [isNetOnline, setIsNetOnline] = useState<boolean>(() => isBrowserOnline());
  const isNetOnlineRef = useRef<boolean>(isNetOnline);
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);
  const offlineNoticeTimerRef = useRef<number | null>(null);
  const consecutivePingFailuresRef = useRef<number>(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const seenRechargeIdsRef = useRef<Set<string>>(new Set(rechargeHistory.map((r) => r.id)));
  const idTokenRef = useRef<string | null>(null);
  const activeRoomRef = useRef<VoiceRoom | null>(null);
  const userRef = useRef<UserProfile | null>(user);
  const firebaseAuthUidRef = useRef<string | null>(firebaseAuthUid);
  const unloadCleanedRef = useRef<string | null>(null);
  const activeSessionIdRef = useRef<string | null>(getLocalDeviceSessionId());
  const claimingSessionRef = useRef<string | null>(null);
  const sessionClaimPromiseRef = useRef<{ sid: string; promise: Promise<void> } | null>(null);
  const loginInProgressRef = useRef<boolean>(false);
  const forcedLogoutInFlightRef = useRef<boolean>(false);
  const activeCycleKeyRef = useRef<string>(getCurrent30DayCycleKey());
  const recentlyCreatedRoomTimestampsRef = useRef<Map<string, number>>(new Map());
  const authSessionGenRef = useRef<number>(0);
  const officialGrantCheckRef = useRef<string | null>(null);

  if (user && !activeSessionIdRef.current) {
    activeSessionIdRef.current = issueFreshLocalDeviceSessionId();
  }

  userRef.current = user;
  firebaseAuthUidRef.current = firebaseAuthUid;
  isNetOnlineRef.current = isNetOnline;

  useEffect(() => {
    try {
      localStorage.setItem('yami_star_reports_v4', JSON.stringify(reports));
    } catch {
      // ignore storage quota errors
    }
  }, [reports]);

  useEffect(() => {
    saveAdminRecords(adminRecords);
  }, [adminRecords]);

  useEffect(() => {
    saveAdminActivities(adminActivities);
  }, [adminActivities]);

  useEffect(() => {
    saveRechargePackages(rechargePackages);
  }, [rechargePackages]);

  useEffect(() => {
    saveHostSalaries(hostSalaries);
  }, [hostSalaries]);

  useEffect(() => {
    saveManagedGifts(managedGifts);
  }, [managedGifts]);

  useEffect(() => {
    saveBanHistory(banHistory);
  }, [banHistory]);

  useEffect(() => {
    saveLoginActivity(loginActivity);
  }, [loginActivity]);

  useEffect(() => {
    saveDismissedFraudIds(dismissedFraudIds);
  }, [dismissedFraudIds]);

  const { presenceByUid } = useLivePresence({
    uid: user?.uid,
    name: user?.name,
    avatar: user?.avatar,
    activeRoomId,
    enabled: Boolean(user && isNetOnline),
  });

  const showOfflineNotice = (message: string) => {
    setOfflineNotice(message);
    if (offlineNoticeTimerRef.current !== null) {
      window.clearTimeout(offlineNoticeTimerRef.current);
    }
    offlineNoticeTimerRef.current = window.setTimeout(() => {
      setOfflineNotice(null);
      offlineNoticeTimerRef.current = null;
    }, 3600);
  };

  const isNetworkReady = (): boolean => isBrowserOnline() && isNetOnlineRef.current;

  const requireNetOnline = (message: string): boolean => {
    if (!isNetworkReady()) {
      showOfflineNotice(message);
      return false;
    }
    return true;
  };

  useEffect(() => {
    let cancelled = false;

    const handleOffline = () => {
      if (cancelled) return;
      consecutivePingFailuresRef.current = 2;
      isNetOnlineRef.current = false;
      setIsNetOnline(false);
    };

    const verifyOnline = async (immediateFromEvent = false) => {
      if (!isBrowserOnline()) {
        handleOffline();
        return;
      }
      if (immediateFromEvent) {
        consecutivePingFailuresRef.current = 0;
        isNetOnlineRef.current = true;
        setIsNetOnline(true);
        return;
      }
      const res = await measureFirebasePingMs();
      if (cancelled) return;
      if (res.isOnline && isBrowserOnline()) {
        consecutivePingFailuresRef.current = 0;
        isNetOnlineRef.current = true;
        setIsNetOnline(true);
      } else if (!isBrowserOnline()) {
        handleOffline();
      } else {
        consecutivePingFailuresRef.current += 1;
        if (consecutivePingFailuresRef.current >= 2) {
          isNetOnlineRef.current = false;
          setIsNetOnline(false);
        }
      }
    };

    const onOnline = () => {
      void verifyOnline(true);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', onOnline);
    void verifyOnline(false);

    const intervalId = window.setInterval(() => {
      void verifyOnline(false);
    }, 15000);

    return () => {
      cancelled = true;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', onOnline);
      window.clearInterval(intervalId);
      if (offlineNoticeTimerRef.current !== null) {
        window.clearTimeout(offlineNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isNetOnline) return;
    setGamesModalState((prev) => (prev.open ? { ...prev, open: false } : prev));
    setShowCreateModal(false);

    const currentRoom = activeRoomRef.current;
    const currentUser = userRef.current;
    if (currentRoom) {
      if (currentUser) {
        setRooms((prev) =>
          prev.map((r) =>
            r.id === currentRoom.id
              ? vacateUserFromRoomObj(r, currentUser.id, currentUser.uid, false)
              : r
          )
        );
      }
      setActiveRoomId(null);
      setIsRoomMinimized(false);
      showOfflineNotice(
        'Net off ho gaya! Internet on hone tak room, game aur coins update band hain.'
      );
    }
  }, [isNetOnline]);

  const performForcedRemoteLogout = async (mode: 'remote' | 'local-tab') => {
    if (forcedLogoutInFlightRef.current || !userRef.current) return;
    forcedLogoutInFlightRef.current = true;
    authSessionGenRef.current += 1;
    const mySessionId = activeSessionIdRef.current;
    const currentUser = userRef.current;
    const currentRoom = activeRoomRef.current;
    const currentAuthUid = firebaseAuthUidRef.current;

    try {
      if (currentRoom) {
        const isHost =
          currentRoom.hostId === currentUser.id ||
          currentRoom.hostUid === currentUser.uid ||
          (Boolean(currentAuthUid) && currentRoom.hostAuthUid === currentAuthUid);

        const vacatedRoom = vacateUserFromRoomObj(
          currentRoom,
          currentUser.id,
          currentUser.uid,
          isHost
        );

        setRooms((prev) => {
          const next = normalizeRooms(
            prev.map((r) => (r.id === currentRoom.id ? vacatedRoom : r))
          );
          saveRooms(next);
          return next;
        });

        if (mode === 'remote' && currentAuthUid && currentRoom.hostAuthUid) {
          await Promise.race([
            syncRoomToFirestore(vacatedRoom, currentAuthUid, { scope: 'leave' }).catch(() => {}),
            new Promise((resolve) => setTimeout(resolve, 1200)),
          ]);
        }
      }
    } finally {
      activeSessionIdRef.current = null;
      claimingSessionRef.current = null;
      sessionClaimPromiseRef.current = null;
      const localStoredSid = getLocalDeviceSessionId();
      if (mode === 'remote') {
        if (!localStoredSid || localStoredSid === mySessionId) {
          clearLocalDeviceSessionId();
        }
        clearUserSession();
        firebaseAuthUidRef.current = null;
        setFirebaseAuthUid(null);
        await waitForPendingUserSync(600).catch(() => {});
        await Promise.race([
          signOutFirebase().catch(() => {}),
          new Promise((resolve) => setTimeout(resolve, 600)),
        ]);
      }
      setWalletUnlocked(false);
      setShowCreateModal(false);
      setShowRechargeModal(false);
      setShowWalletModal(false);
      setShowFamilyModal(false);
      setGamesModalState((prev) => ({ ...prev, open: false }));
      setPartyListsState((prev) => ({ ...prev, open: false }));
      setShowRoomPolicyModal(false);
      setActiveRoomId(null);
      setIsRoomMinimized(false);
      setActiveTab('home');
      setKickedOutNotice('Your ID login out');
      setUser(null);
      forcedLogoutInFlightRef.current = false;
    }
  };

  useEffect(() => {
    void testFirestoreConnection();
    let cancelled = false;
    let redirectCheckPending = true;
    const restoringAuthUids = new Set<string>();

    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) {
        setAuthLoading(false);
      }
    }, 3500);

    const restoreOrCompleteGoogleSession = async (
      fbUser: FirebaseUser,
      options: { fromRedirect: boolean }
    ) => {
      if (
        cancelled ||
        userRef.current ||
        loginInProgressRef.current ||
        forcedLogoutInFlightRef.current ||
        restoringAuthUids.has(fbUser.uid)
      ) {
        if (!cancelled && userRef.current) {
          setAuthLoading(false);
        }
        return;
      }

      restoringAuthUids.add(fbUser.uid);
      try {
        const remoteResult = await fetchRemoteBundleSafe(fbUser.uid);
        if (
          cancelled ||
          userRef.current ||
          loginInProgressRef.current ||
          forcedLogoutInFlightRef.current
        ) {
          return;
        }

        if (remoteResult.status === 'found') {
          const bundle = remoteResult.bundle;
          const localSid = activeSessionIdRef.current || getLocalDeviceSessionId();
          if (
            !options.fromRedirect &&
            localSid &&
            bundle.extras.activeSessionId &&
            bundle.extras.activeSessionId !== localSid
          ) {
            clearLocalDeviceSessionId();
            clearUserSession();
            activeSessionIdRef.current = null;
            claimingSessionRef.current = null;
            sessionClaimPromiseRef.current = null;
            setKickedOutNotice('Your ID login out');
            firebaseAuthUidRef.current = null;
            setFirebaseAuthUid(null);
            setAuthLoading(false);
            void signOutFirebase().catch(() => {});
            return;
          }

          const resolvedSid = options.fromRedirect
            ? issueFreshLocalDeviceSessionId()
            : localSid || bundle.extras.activeSessionId || issueFreshLocalDeviceSessionId();

          const restoredVip = calculateVipLevel(
            bundle.user.totalRecharged ?? 0,
            bundle.user.uid
          );
          const baseHydratedUser: UserProfile = {
            ...bundle.user,
            vipLevel: restoredVip,
            isVip: restoredVip > 0,
            authUid: fbUser.uid,
            email: fbUser.email || bundle.user.email,
            name: fbUser.displayName || bundle.user.name,
            avatar: fbUser.photoURL || bundle.user.avatar,
          };
          const {
            user: hydratedUser,
            grantedAmount,
            grantTx,
          } = applyOfficialGrantsForUser(baseHydratedUser, bundle.user.claimedGrants);
          if (grantTx) {
            setWalletTransactions((prev) =>
              prev.some((t) => t.id === grantTx.id) ? prev : [grantTx, ...prev]
            );
          }
          upsertUidDirectoryAccount(hydratedUser);

          const needsClaim =
            options.fromRedirect ||
            !bundle.extras.activeSessionId ||
            !localSid ||
            grantedAmount > 0;
          const claimPromise = needsClaim
            ? (options.fromRedirect || grantedAmount > 0
                ? syncUserToFirestore(hydratedUser, fbUser.uid, { activeSessionId: resolvedSid })
                : claimDeviceSessionInFirestore(fbUser.uid, hydratedUser.uid, resolvedSid)
              )
                .then(() => undefined)
                .catch(() => {})
            : undefined;

          if (claimPromise && options.fromRedirect) {
            await Promise.race([
              claimPromise,
              new Promise<void>((resolve) => window.setTimeout(resolve, 2000)),
            ]);
          }

          handleLogin(hydratedUser, {
            sessionId: resolvedSid,
            claimPromise,
            extras: bundle.extras,
          });
          return;
        }

        if (remoteResult.status === 'timeout') {
          return;
        }

        const seedProfile = buildProfileFromFirebaseUser(fbUser);
        const resolvedUid = await resolveFreeYamiUidFromFirestore(seedProfile.uid, fbUser.uid);
        const rawFallbackProfile =
          resolvedUid === seedProfile.uid
            ? seedProfile
            : buildProfileFromFirebaseUser(fbUser, resolvedUid);
        const { user: fallbackProfile, grantTx } = applyOfficialGrantsForUser(rawFallbackProfile);
        if (grantTx) {
          setWalletTransactions((prev) =>
            prev.some((t) => t.id === grantTx.id) ? prev : [grantTx, ...prev]
          );
        }
        upsertUidDirectoryAccount(fallbackProfile);
        const resolvedSid = issueFreshLocalDeviceSessionId();
        const claimPromise = syncUserToFirestore(fallbackProfile, fbUser.uid, {
          activeSessionId: resolvedSid,
        })
          .then(() => undefined)
          .catch(() => {});
        await Promise.race([
          claimPromise,
          new Promise<void>((resolve) => window.setTimeout(resolve, 2000)),
        ]);
        handleLogin(fallbackProfile, { sessionId: resolvedSid, claimPromise });
      } finally {
        restoringAuthUids.delete(fbUser.uid);
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    };

    void consumeGoogleRedirectResult()
      .then(async (redirectUser) => {
        redirectCheckPending = false;
        if (cancelled) return;
        if (redirectUser) {
          setFirebaseAuthUid(redirectUser.uid);
          await restoreOrCompleteGoogleSession(redirectUser, { fromRedirect: true });
        } else if (
          auth.currentUser &&
          !userRef.current &&
          !loginInProgressRef.current &&
          !forcedLogoutInFlightRef.current
        ) {
          setFirebaseAuthUid(auth.currentUser.uid);
          await restoreOrCompleteGoogleSession(auth.currentUser, { fromRedirect: false });
        } else if (!userRef.current && !loginInProgressRef.current) {
          setAuthLoading(false);
        }
      })
      .catch(() => {
        redirectCheckPending = false;
        if (!cancelled && !auth.currentUser && !userRef.current) {
          setAuthLoading(false);
        }
      });

    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      const nextAuthUid = fbUser?.uid || null;
      const currentUser = userRef.current;

      if (!fbUser) {
        setFirebaseAuthUid(null);
        if (!cancelled && !redirectCheckPending && !currentUser) {
          setAuthLoading(false);
        }
        return;
      }

      if (currentUser) {
        if (!currentUser.authUid || currentUser.authUid !== nextAuthUid) {
          setFirebaseAuthUid(null);
          if (currentUser.authUid && currentUser.authUid !== nextAuthUid) {
            void signOutFirebase().catch(() => {});
          }
          if (!cancelled) {
            setAuthLoading(false);
          }
          return;
        }
        setFirebaseAuthUid(nextAuthUid);
        if (!cancelled) {
          setAuthLoading(false);
        }
        return;
      }

      setFirebaseAuthUid(nextAuthUid);

      if (
        !redirectCheckPending &&
        !loginInProgressRef.current &&
        !forcedLogoutInFlightRef.current
      ) {
        setAuthLoading(true);
        void restoreOrCompleteGoogleSession(fbUser, { fromRedirect: false });
      }
    });

    const unsubToken = onIdTokenChanged(auth, (fbUser) => {
      if (!fbUser) {
        idTokenRef.current = null;
        return;
      }
      void fbUser
        .getIdToken()
        .then((tok) => {
          idTokenRef.current = tok;
        })
        .catch(() => {});
    });

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
      unsubAuth();
      unsubToken();
    };
  }, []);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  useEffect(() => {
    if (user) {
      saveUser(user);
      setUidDirectory((prev) => mergeUserIntoDirectory(prev, user));
      setFamilies((prev) =>
        normalizeFamilies(
          prev.map((fam) => ({
            ...fam,
            members: fam.members.map((m) =>
              m.uid === user.uid
                ? {
                    ...m,
                    name: user.name,
                    avatar: user.avatar,
                    vipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
                  }
                : m
            ),
          }))
        )
      );
    }
  }, [user]);

  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === 'yami_star_device_session_id_v4' && userRef.current) {
        const mySid = activeSessionIdRef.current;
        if (mySid && e.newValue && e.newValue !== mySid) {
          void performForcedRemoteLogout('local-tab');
          return;
        }
      }
      if (e.key === 'yami_star_rooms_v4' && e.newValue) {
        setRooms(loadRooms());
      }
      if (e.key === 'yami_star_families_v4' && e.newValue) {
        setFamilies(loadFamilies());
      }
      if (e.key === 'yami_star_uid_directory_v4' && e.newValue) {
        setUidDirectory(loadUidDirectory());
      }
      if (e.key === 'yami_star_recharge_history_v4' && e.newValue && user) {
        const latest = loadRechargeRecords();
        setRechargeHistory(latest);
        const unseenForMe = latest.filter(
          (rec) => rec.toUid === user.uid && !seenRechargeIdsRef.current.has(rec.id)
        );
        if (unseenForMe.length > 0) {
          let addedCoins = 0;
          let addedDiamonds = 0;
          let addedCharm = 0;
          unseenForMe.forEach((rec) => {
            seenRechargeIdsRef.current.add(rec.id);
            if (rec.creditType === 'diamonds') {
              addedDiamonds += rec.amount;
              addedCharm += rec.amount;
            } else {
              addedCoins += rec.amount;
            }
          });
          setUser((prev) => {
            if (!prev) return prev;
            const bonusInfo =
              addedCoins > 0
                ? calculateRechargeWithVipBonus(addedCoins, prev.totalRecharged ?? 0, prev.uid)
                : null;
            const nextTotalRecharged = bonusInfo
              ? bonusInfo.nextTotalRecharged
              : prev.totalRecharged ?? 0;
            const nextCoinsCredited = bonusInfo ? bonusInfo.totalCoinsCredited : 0;
            const nextVipLevel = calculateVipLevel(nextTotalRecharged, prev.uid);
            return {
              ...prev,
              coins: prev.coins + nextCoinsCredited,
              diamonds: (prev.diamonds ?? 0) + addedDiamonds,
              charm: (prev.charm ?? 0) + addedCharm,
              totalRecharged: nextTotalRecharged,
              vipLevel: nextVipLevel,
              isVip: nextVipLevel > 0,
            };
          });
        }
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, [user]);

  useEffect(() => {
    if (
      user &&
      firebaseAuthUid &&
      user.authUid === firebaseAuthUid &&
      !forcedLogoutInFlightRef.current &&
      hasVerifiedActiveAuth(firebaseAuthUid)
    ) {
      void syncUserToFirestore(user, firebaseAuthUid, {
        dailyTasks,
        dailyCheckin,
        shareReward,
        coinTreeState,
        recentRoomIds,
        walletTransactions,
      })
        .then((res) => {
          if (res.status === 'uid_mismatch' && res.existingYamiUid) {
            const alignedUid = res.existingYamiUid;
            setUser((prev) =>
              prev && prev.authUid === firebaseAuthUid && prev.uid !== alignedUid
                ? { ...prev, id: `usr-${alignedUid}`, uid: alignedUid }
                : prev
            );
            return;
          }
          if (localStorage.getItem('yami_rooms_ids_wipe_fs_v4') !== 'true') {
            localStorage.setItem('yami_rooms_ids_wipe_fs_v4', 'true');
            void purgeAllRoomsAndIdsInFirestore({
              authUid: firebaseAuthUid,
            });
          }
        })
        .catch((err) => {
          console.warn('Firestore user sync warning:', err);
        });
    }
  }, [
    user,
    firebaseAuthUid,
    dailyTasks,
    dailyCheckin,
    shareReward,
    coinTreeState,
    recentRoomIds,
    walletTransactions,
  ]);

  useEffect(() => {
    if (
      !user ||
      user.uid !== OFFICIAL_RECHARGE_UID ||
      !firebaseAuthUid ||
      user.authUid !== firebaseAuthUid ||
      forcedLogoutInFlightRef.current ||
      !hasVerifiedActiveAuth(firebaseAuthUid)
    ) {
      return;
    }
    if ((user.claimedGrants ?? []).includes(GRANT_6335528_15000M_KEY)) {
      return;
    }
    const checkKey = `${firebaseAuthUid}:${user.uid}`;
    if (officialGrantCheckRef.current === checkKey) return;
    officialGrantCheckRef.current = checkKey;

    let cancelled = false;
    void fetchFirebaseUserBundle(firebaseAuthUid)
      .then((remoteBundle) => {
        if (cancelled) return;
        const currentUser = userRef.current;
        if (!currentUser || currentUser.uid !== OFFICIAL_RECHARGE_UID) return;
        const remoteGrants = remoteBundle?.user.claimedGrants ?? [];
        const {
          user: grantedUser,
          grantedAmount,
          grantTx,
        } = applyOfficialGrantsForUser(currentUser, remoteGrants);

        if (grantedAmount > 0) {
          setUser((prev) => {
            if (!prev || prev.uid !== OFFICIAL_RECHARGE_UID) return prev;
            const prevGrants = prev.claimedGrants ?? [];
            if (prevGrants.includes(GRANT_6335528_15000M_KEY)) return prev;
            return {
              ...prev,
              coins: prev.coins + grantedAmount,
              claimedGrants: Array.from(
                new Set([...prevGrants, ...(grantedUser.claimedGrants ?? [])])
              ),
            };
          });
          if (grantTx) {
            setWalletTransactions((prev) =>
              prev.some((t) => t.id === grantTx.id) ? prev : [grantTx, ...prev]
            );
          }
        } else if (
          grantedUser.claimedGrants &&
          grantedUser.claimedGrants.length > (currentUser.claimedGrants?.length ?? 0)
        ) {
          setUser((prev) =>
            prev
              ? {
                  ...prev,
                  claimedGrants: Array.from(
                    new Set([...(prev.claimedGrants ?? []), ...(grantedUser.claimedGrants ?? [])])
                  ),
                }
              : prev
          );
        }
      })
      .catch(() => {
        if (officialGrantCheckRef.current === checkKey) {
          officialGrantCheckRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid, user?.authUid, user?.claimedGrants, firebaseAuthUid]);

  useEffect(() => {
    if (!user || !firebaseAuthUid) return;
    if (!activeSessionIdRef.current) {
      activeSessionIdRef.current = getLocalDeviceSessionId() || issueFreshLocalDeviceSessionId();
    }
    const effectSid = activeSessionIdRef.current;

    let cancelled = false;
    let claimIssued = false;
    let confirmedMine = false;
    let lastServerSid: string | null = null;
    const isClaimingThisSid = claimingSessionRef.current === effectSid;
    let claimSettled = !isClaimingThisSid;
    let claimSettledAt = claimSettled ? 0 : Date.now();
    let postClaimVerifyTimer: number | null = null;

    const schedulePostClaimCheck = () => {
      if (postClaimVerifyTimer !== null) {
        window.clearTimeout(postClaimVerifyTimer);
      }
      postClaimVerifyTimer = window.setTimeout(() => {
        if (
          cancelled ||
          confirmedMine ||
          forcedLogoutInFlightRef.current ||
          loginInProgressRef.current
        ) {
          return;
        }
        if (
          activeSessionIdRef.current === effectSid &&
          lastServerSid &&
          lastServerSid !== effectSid
        ) {
          void performForcedRemoteLogout('remote');
        }
      }, 900);
    };

    if (isClaimingThisSid) {
      const pending = sessionClaimPromiseRef.current;
      const activeClaimPromise =
        pending && pending.sid === effectSid
          ? pending.promise
          : claimDeviceSessionInFirestore(firebaseAuthUid, user.uid, effectSid).catch(() => {});
      void activeClaimPromise.finally(() => {
        if (cancelled) return;
        claimSettled = true;
        claimSettledAt = Date.now();
        // Discard stale activeSessionId snapshots observed while the new login claim was still committing
        lastServerSid = null;
      });
    }

    const unsubSession = subscribeActiveDeviceSession({
      authUid: firebaseAuthUid,
      yamiUid: user.uid,
      onSessionUpdate: ({ activeSessionId, exists, fromCache }) => {
        const mySid = activeSessionIdRef.current;
        if (
          !mySid ||
          mySid !== effectSid ||
          forcedLogoutInFlightRef.current ||
          loginInProgressRef.current
        ) {
          return;
        }

        if (!activeSessionId) {
          if (!claimIssued && (!fromCache || !exists)) {
            claimIssued = true;
            claimingSessionRef.current = mySid;
            claimSettled = false;
            const claimPromise = claimDeviceSessionInFirestore(
              firebaseAuthUid,
              user.uid,
              mySid
            ).catch(() => {});
            sessionClaimPromiseRef.current = { sid: mySid, promise: claimPromise };
            void claimPromise.finally(() => {
              if (cancelled) return;
              claimSettled = true;
              claimSettledAt = Date.now();
              if (lastServerSid && lastServerSid !== mySid && !confirmedMine) {
                schedulePostClaimCheck();
              }
            });
          }
          return;
        }

        if (activeSessionId === mySid) {
          if (!fromCache) {
            confirmedMine = true;
            lastServerSid = mySid;
            if (claimingSessionRef.current === mySid) {
              claimingSessionRef.current = null;
            }
            if (sessionClaimPromiseRef.current?.sid === mySid) {
              sessionClaimPromiseRef.current = null;
            }
            if (postClaimVerifyTimer !== null) {
              window.clearTimeout(postClaimVerifyTimer);
              postClaimVerifyTimer = null;
            }
          }
          return;
        }

        if (fromCache) {
          return;
        }

        lastServerSid = activeSessionId;

        if (confirmedMine) {
          void performForcedRemoteLogout('remote');
          return;
        }

        if (!claimSettled) {
          return;
        }

        if (Date.now() - claimSettledAt >= 900) {
          void performForcedRemoteLogout('remote');
        } else {
          schedulePostClaimCheck();
        }
      },
    });

    return () => {
      cancelled = true;
      if (postClaimVerifyTimer !== null) {
        window.clearTimeout(postClaimVerifyTimer);
      }
      unsubSession();
    };
  }, [firebaseAuthUid, user?.uid]);

  useEffect(() => {
    if (!firebaseAuthUid) return;

    const unsubUsers = subscribePublicUsers((remoteEntries) => {
      const currentCycleKey = getCurrent30DayCycleKey();
      const activeUser = userRef.current;
      setUidDirectory((prev) => {
        const prevMap = new Map<string, UidDirectoryEntry>();
        prev.forEach((entry) => prevMap.set(entry.uid, entry));
        const mergedMap = new Map<string, UidDirectoryEntry>();

        remoteEntries.forEach((remote) => {
          const existing = prevMap.get(remote.uid);
          const remoteCurrentCycle = remote.sendingCycleKey === currentCycleKey;
          const remoteCharm = remoteCurrentCycle ? remote.charm ?? 0 : 0;
          const remoteLevel = remoteCurrentCycle ? remote.level ?? 0 : 0;
          if (existing) {
            const isLocalSession = activeUser?.uid === remote.uid;
            const existingCurrentCycle = existing.sendingCycleKey === currentCycleKey;
            const existingCharm = existingCurrentCycle ? existing.charm ?? 0 : 0;
            const existingLevel = existingCurrentCycle ? existing.level ?? 0 : 0;
            mergedMap.set(remote.uid, {
              ...existing,
              authUid: remote.authUid || existing.authUid,
              name: isLocalSession ? existing.name : remote.name,
              avatar: isLocalSession ? existing.avatar : remote.avatar,
              coins: isLocalSession ? existing.coins : Math.max(existing.coins, remote.coins),
              totalRecharged: Math.max(existing.totalRecharged ?? 0, remote.totalRecharged ?? 0),
              vipLevel: calculateVipLevel(
                Math.max(existing.totalRecharged ?? 0, remote.totalRecharged ?? 0),
                remote.uid
              ),
              level: isLocalSession ? existingLevel : Math.max(existingLevel, remoteLevel),
              charm: isLocalSession ? existingCharm : Math.max(existingCharm, remoteCharm),
              sendingCycleKey: currentCycleKey,
              familyId: remote.familyId ?? existing.familyId,
              familyName: remote.familyName ?? existing.familyName,
              familyColor: remote.familyColor ?? existing.familyColor,
              cpPartner: remote.cpPartner !== undefined ? remote.cpPartner : existing.cpPartner,
            });
          } else {
            mergedMap.set(remote.uid, {
              ...remote,
              charm: remoteCharm,
              level: remoteLevel,
              sendingCycleKey: currentCycleKey,
            });
          }
        });

        if (activeUser && !mergedMap.has(activeUser.uid)) {
          const activeEntry = prevMap.get(activeUser.uid);
          if (activeEntry) {
            mergedMap.set(activeUser.uid, activeEntry);
          } else {
            const merged = mergeUserIntoDirectory([], activeUser);
            if (merged[0]) mergedMap.set(activeUser.uid, merged[0]);
          }
        }

        return Array.from(mergedMap.values());
      });
    });

    const unsubRooms = subscribeRoomsFromFirestore((remoteRooms) => {
      const now = Date.now();
      recentlyCreatedRoomTimestampsRef.current.forEach((createdAt, roomId) => {
        if (now - createdAt > 12000) {
          recentlyCreatedRoomTimestampsRef.current.delete(roomId);
        }
      });

      setRooms((prev) => {
        const prevMap = new Map<string, VoiceRoom>();
        prev.forEach((r) => prevMap.set(r.id, r));
        const mergedIds = new Set<string>();
        const mergedList: VoiceRoom[] = remoteRooms.map((remote) => {
          mergedIds.add(remote.id);
          recentlyCreatedRoomTimestampsRef.current.delete(remote.id);
          const local = prevMap.get(remote.id);
          const mergedCharms: Record<string, number> = {
            ...(local?.participantCharms ?? {}),
          };
          remote.seats.forEach((s) => {
            if (s.occupantId && (s.charm ?? 0) > 0) {
              mergedCharms[s.occupantId] = Math.max(
                mergedCharms[s.occupantId] ?? 0,
                s.charm ?? 0
              );
            }
          });
          const mergedSeats = remote.seats.map((rs) => {
            const localSeat = local?.seats.find((ls) => ls.seatNumber === rs.seatNumber);
            if (localSeat && rs.occupantId && localSeat.occupantId === rs.occupantId) {
              return {
                ...rs,
                charm: Math.max(rs.charm ?? 0, localSeat.charm ?? 0),
              };
            }
            return rs;
          });
          return {
            ...remote,
            seats: mergedSeats,
            participants: local?.participants || [],
            participantCharms: mergedCharms,
            messages: local?.messages || [],
          };
        });

        prev.forEach((localRoom) => {
          if (!mergedIds.has(localRoom.id)) {
            const createdAt = recentlyCreatedRoomTimestampsRef.current.get(localRoom.id);
            if (typeof createdAt === 'number' && now - createdAt <= 12000) {
              mergedList.push(localRoom);
            }
          }
        });
        return normalizeRooms(mergedList);
      });
    });

    const unsubFamilies = subscribeFamiliesFromFirestore((remoteFamilies) => {
      if (remoteFamilies.length === 0) return;
      setFamilies((prev) => {
        const map = new Map<string, FamilyGroup>();
        prev.forEach((f) => map.set(f.id, f));
        remoteFamilies.forEach((rf) => {
          const local = map.get(rf.id);
          map.set(rf.id, {
            ...rf,
            points: Math.max(rf.points, local?.points ?? 0),
            messages:
              rf.messages && rf.messages.length >= (local?.messages?.length ?? 0)
                ? rf.messages
                : local?.messages || [],
          });
        });
        return normalizeFamilies(Array.from(map.values()));
      });
    });

    const unsubRecharges = subscribeIncomingRecharges(firebaseAuthUid, (incoming) => {
      if (!isNetworkReady()) return;
      const fresh = incoming.filter((r) => !seenRechargeIdsRef.current.has(r.id));
      if (fresh.length === 0) return;
      let addedBaseCoins = 0;
      let addedDiamonds = 0;
      let addedCharm = 0;
      fresh.forEach((r) => {
        seenRechargeIdsRef.current.add(r.id);
        if (r.creditType === 'diamonds') {
          addedDiamonds += r.amount;
          addedCharm += r.amount;
        } else {
          addedBaseCoins += r.amount;
        }
      });
      if (addedDiamonds <= 0 && addedBaseCoins <= 0) return;

      let runningRecharged = userRef.current?.totalRecharged ?? 0;
      const computedRecords = fresh.map((r) => {
        if (r.creditType === 'diamonds') {
          return { record: r, totalCoins: 0, bonusCoins: 0 };
        }
        const calc = calculateRechargeWithVipBonus(r.amount, runningRecharged, userRef.current?.uid);
        runningRecharged = calc.nextTotalRecharged;
        return {
          record: r,
          totalCoins: calc.totalCoinsCredited,
          bonusCoins: calc.extraCoins,
        };
      });
      const totalCreditedCoins = computedRecords.reduce((sum, item) => sum + item.totalCoins, 0);

      setRechargeHistory((prev) => [...fresh, ...prev]);
      setUser((prev) => {
        if (!prev) return prev;
        const nextTotalRecharged = (prev.totalRecharged ?? 0) + addedBaseCoins;
        const nextVipLevel = calculateVipLevel(nextTotalRecharged, prev.uid);
        return {
          ...prev,
          coins: prev.coins + totalCreditedCoins,
          diamonds: (prev.diamonds ?? 0) + addedDiamonds,
          charm: (prev.charm ?? 0) + addedCharm,
          totalRecharged: nextTotalRecharged,
          vipLevel: nextVipLevel,
          isVip: nextVipLevel > 0,
        };
      });
      if (totalCreditedCoins > 0) {
        setCoinTreeState((prev) => {
          const base = normalizeCoinTreeState(prev);
          return {
            ...base,
            progress: {
              ...base.progress,
              recharge_coins: base.progress.recharge_coins + totalCreditedCoins,
            },
          };
        });
      }
      setWalletTransactions((prev) => [
        ...computedRecords.map(({ record: r, totalCoins, bonusCoins }) => ({
          id: `wtx-${r.id}`,
          title:
            r.creditType === 'diamonds'
              ? 'Received Diamonds 💎'
              : 'IDs Recharge Received',
          detail:
            r.creditType === 'diamonds'
              ? `From UID ${r.fromUid} (+${r.amount.toLocaleString()} 💎 & Charm)`
              : bonusCoins > 0
                ? `From Official Recharger UID ${r.fromUid} (+${r.amount.toLocaleString()} + ${bonusCoins.toLocaleString()} VIP Bonus)`
                : `From Official Recharger UID ${r.fromUid} (+${totalCoins.toLocaleString()} Coins)`,
          deltaLabel:
            r.creditType === 'diamonds'
              ? `+${r.amount.toLocaleString()} 💎`
              : `+${totalCoins.toLocaleString()} Coins`,
          time: r.time || formatTimeNow(),
        })),
        ...prev,
      ]);
    });

    const unsubGameRankings = subscribeGameRankingsFromFirestore((remoteRankings) => {
      const currentCycleKey = getCurrent30DayCycleKey();
      setGameRanking((prev) => {
        const byUid = new Map<string, GameRankEntry>();
        prev
          .filter((e) => e.cycleKey === currentCycleKey && e.totalWon > 0)
          .forEach((e) => byUid.set(e.uid, e));
        remoteRankings.forEach((remote) => {
          if (remote.cycleKey !== currentCycleKey || remote.totalWon <= 0) return;
          const existing = byUid.get(remote.uid);
          if (!existing || remote.totalWon >= existing.totalWon) {
            byUid.set(remote.uid, remote);
          }
        });
        return Array.from(byUid.values()).sort((a, b) => b.totalWon - a.totalWon);
      });
    });

    const unsubRoomContributions = subscribeRoomContributionsFromFirestore((remoteEntries) => {
      const currentCycleKey = getCurrent30DayCycleKey();
      setRoomContributions((prev) => {
        const byId = new Map<string, RoomContributionEntry>();
        prev
          .filter((e) => e.cycleKey === currentCycleKey)
          .forEach((e) => byId.set(e.id, e));
        remoteEntries.forEach((remote) => {
          if (remote.cycleKey !== currentCycleKey) return;
          const local = byId.get(remote.id);
          if (!local) {
            byId.set(remote.id, remote);
          } else {
            byId.set(remote.id, {
              ...remote,
              dailyTotal:
                remote.dailyKey === local.dailyKey
                  ? Math.max(remote.dailyTotal, local.dailyTotal)
                  : remote.dailyKey > local.dailyKey
                    ? remote.dailyTotal
                    : local.dailyTotal,
              dailyKey: remote.dailyKey >= local.dailyKey ? remote.dailyKey : local.dailyKey,
              weeklyTotal:
                remote.weeklyKey === local.weeklyKey
                  ? Math.max(remote.weeklyTotal, local.weeklyTotal)
                  : remote.weeklyKey > local.weeklyKey
                    ? remote.weeklyTotal
                    : local.weeklyTotal,
              weeklyKey: remote.weeklyKey >= local.weeklyKey ? remote.weeklyKey : local.weeklyKey,
              monthlyTotal:
                remote.monthlyKey === local.monthlyKey
                  ? Math.max(remote.monthlyTotal, local.monthlyTotal)
                  : remote.monthlyKey > local.monthlyKey
                    ? remote.monthlyTotal
                    : local.monthlyTotal,
              monthlyKey:
                remote.monthlyKey >= local.monthlyKey ? remote.monthlyKey : local.monthlyKey,
              cycleKey: currentCycleKey,
            });
          }
        });
        return Array.from(byId.values());
      });
    });

    const unsubDms = subscribeDirectMessages(firebaseAuthUid, (remoteDms) => {
      if (remoteDms.length === 0) return;
      setThreads((prev) => {
        const nextThreads = prev.map((t) => ({ ...t, messages: [...t.messages] }));
        const sorted = [...remoteDms].sort((a, b) => a.id.localeCompare(b.id));

        sorted.forEach((dm) => {
          const isFromMe = dm.fromAuthUid === firebaseAuthUid;
          const peerUid = isFromMe ? dm.toUid : dm.fromUid;
          if (!peerUid) return;
          const peerEntry = uidDirectory.find((e) => e.uid === peerUid);
          const peerName = isFromMe ? peerEntry?.name || `User ${peerUid}` : dm.fromName;
          const peerAvatar = isFromMe ? peerEntry?.avatar || 'indigo-cyan' : dm.fromAvatar;

          let idx = nextThreads.findIndex(
            (t) => t.peerId === `uid-${peerUid}` || t.peerId === peerUid
          );
          if (idx === -1) {
            nextThreads.unshift({
              id: `thread-uid-${peerUid}`,
              peerId: `uid-${peerUid}`,
              peerName,
              peerAvatar,
              peerStatus: 'Online · AUREVO',
              unread: 0,
              messages: [],
            });
            idx = 0;
          }
          const thread = nextThreads[idx];
          if (!thread.messages.some((m) => m.id === dm.id)) {
            nextThreads[idx] = {
              ...thread,
              peerName,
              peerAvatar,
              unread: isFromMe ? thread.unread : thread.unread + 1,
              messages: [
                ...thread.messages,
                {
                  id: dm.id,
                  fromMe: isFromMe,
                  text: dm.text,
                  time: dm.time || formatTimeNow(),
                },
              ],
            };
          }
        });

        return nextThreads;
      });
    });

    const unsubFriends = subscribeFriendsFromFirestore(firebaseAuthUid, (remoteFriends) => {
      setFriends(remoteFriends);
    });

    const unsubGameHistory = subscribeGameHistoryFromFirestore(firebaseAuthUid, (entries) => {
      setGameHistory(entries);
    });

    return () => {
      unsubUsers();
      unsubRooms();
      unsubFamilies();
      unsubRecharges();
      unsubGameRankings();
      unsubRoomContributions();
      unsubDms();
      unsubFriends();
      unsubGameHistory();
    };
  }, [firebaseAuthUid, user?.uid]);

  const clearedRoomChatAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!activeRoomId || !firebaseAuthUid) return;
    let firstSnap = true;
    const unsubMsgs = subscribeRoomMessages(activeRoomId, (remoteMsgs) => {
      if (remoteMsgs.length === 0) {
        if (!firstSnap) {
          setRooms((prev) =>
            prev.map((room) => (room.id === activeRoomId ? { ...room, messages: [] } : room))
          );
        }
        firstSnap = false;
        return;
      }
      firstSnap = false;
      setRooms((prev) =>
        prev.map((room) => {
          if (room.id !== activeRoomId) return room;
          const byId = new Map<string, ChatMessage>();
          room.messages.forEach((m) => byId.set(m.id, m));
          remoteMsgs.forEach((m) => byId.set(m.id, m));
          return { ...room, messages: Array.from(byId.values()) };
        })
      );
    });
    return () => unsubMsgs();
  }, [activeRoomId, firebaseAuthUid]);

  useEffect(() => {
    saveRooms(rooms);
  }, [rooms]);

  useEffect(() => {
    saveThreads(threads);
  }, [threads]);

  useEffect(() => {
    saveDailyTasks(dailyTasks);
  }, [dailyTasks]);

  useEffect(() => {
    saveCoinTreeState(coinTreeState);
  }, [coinTreeState]);

  useEffect(() => {
    if (!activeRoomId || !user || !isNetOnline) return;
    const intervalId = window.setInterval(() => {
      if (!isNetworkReady()) return;
      const currentRoom = activeRoomRef.current;
      const currentUser = userRef.current;
      if (!currentRoom || !currentUser) return;
      const onMic = currentRoom.seats.some(
        (s) => s.occupantId === currentUser.id || s.occupantUid === currentUser.uid
      );
      const isRoomOwner =
        currentRoom.hostId === currentUser.id ||
        currentRoom.hostUid === currentUser.uid ||
        (Boolean(firebaseAuthUidRef.current) &&
          currentRoom.hostAuthUid === firebaseAuthUidRef.current);
      const isNewRoom = newRoomVisitRef.current.has(currentRoom.id);

      setCoinTreeState((prev) => {
        const base = normalizeCoinTreeState(prev);
        return {
          ...base,
          progress: {
            ...base.progress,
            active_room: base.progress.active_room + 1,
            active_new_room: base.progress.active_new_room + (isNewRoom ? 1 : 0),
            mic_room: base.progress.mic_room + (onMic ? 1 : 0),
            mic_new_room: base.progress.mic_new_room + (onMic && isNewRoom ? 1 : 0),
            owner_active_room: base.progress.owner_active_room + (isRoomOwner ? 1 : 0),
            owner_mic: base.progress.owner_mic + (isRoomOwner && onMic ? 1 : 0),
          },
        };
      });
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, [activeRoomId, Boolean(user), isNetOnline]);

  useEffect(() => {
    saveShareReward(shareReward);
  }, [shareReward]);

  useEffect(() => {
    saveUidDirectory(uidDirectory);
  }, [uidDirectory]);

  useEffect(() => {
    saveRechargeRecords(rechargeHistory);
  }, [rechargeHistory]);

  useEffect(() => {
    saveWalletTransactions(walletTransactions);
  }, [walletTransactions]);

  useEffect(() => {
    saveGameRanking(gameRanking);
  }, [gameRanking]);

  useEffect(() => {
    saveRoomContributions(roomContributions);
  }, [roomContributions]);

  useEffect(() => {
    saveFamilies(families);
  }, [families]);

  useEffect(() => {
    saveDailyCheckin(dailyCheckin);
  }, [dailyCheckin]);

  useEffect(() => {
    saveRecentRoomIds(recentRoomIds);
  }, [recentRoomIds]);

  useEffect(() => {
    const checkCycleRollover = () => {
      const nextCycleKey = getCurrent30DayCycleKey();
      if (nextCycleKey === activeCycleKeyRef.current) return;
      activeCycleKeyRef.current = nextCycleKey;
      ensure30DayCycleReset(true);

      setGameRanking([]);
      setRoomContributions([]);
      setUser((prev) =>
        prev
          ? {
              ...prev,
              totalSentCoins: 0,
              level: 0,
              xp: 0,
              claimedLevelRewards: [],
              claimedRoomPolicyRewards: [],
              charm: 0,
              sendingCycleKey: nextCycleKey,
            }
          : prev
      );
      setUidDirectory((prev) =>
        prev.map((entry) => ({
          ...entry,
          charm: 0,
          level: 0,
          sendingCycleKey: nextCycleKey,
        }))
      );
      setRooms((prev) =>
        normalizeRooms(
          prev.map((room) => ({
            ...room,
            rocketLevel: 1,
            rocketProgress: 0,
            participantCharms: {},
            seats: room.seats.map((seat) => ({ ...seat, charm: 0 })),
          }))
        )
      );
    };

    const intervalId = window.setInterval(checkCycleRollover, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkCycleRollover();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId && r.isLive) || null,
    [rooms, activeRoomId]
  );

  activeRoomRef.current = activeRoom;

  useEffect(() => {
    unloadCleanedRef.current = null;
  }, [activeRoomId]);

  useEffect(() => {
    const handleAppExit = () => {
      const currentRoom = activeRoomRef.current;
      const currentUser = userRef.current;
      const currentAuthUid = firebaseAuthUidRef.current;
      if (!currentRoom || !currentUser) return;
      if (unloadCleanedRef.current === currentRoom.id) return;
      unloadCleanedRef.current = currentRoom.id;

      const isHost =
        currentRoom.hostId === currentUser.id ||
        currentRoom.hostUid === currentUser.uid ||
        (Boolean(currentAuthUid) && currentRoom.hostAuthUid === currentAuthUid);

      // Immediately vacate seat locally & persist to localStorage before tab teardown
      setRooms((prev) => {
        const next = normalizeRooms(
          prev.map((r) =>
            r.id === currentRoom.id
              ? vacateUserFromRoomObj(r, currentUser.id, currentUser.uid, isHost)
              : r
          )
        );
        saveRooms(next);
        return next;
      });

      if (currentAuthUid && idTokenRef.current) {
        cleanupRoomOnAppClose({
          idToken: idTokenRef.current,
          authUid: currentAuthUid,
          user: currentUser,
          room: currentRoom,
          peerId: makeSafePeerId(currentAuthUid, currentUser.uid),
        });
      }
    };

    window.addEventListener('pagehide', handleAppExit);
    window.addEventListener('beforeunload', handleAppExit);
    return () => {
      window.removeEventListener('pagehide', handleAppExit);
      window.removeEventListener('beforeunload', handleAppExit);
    };
  }, []);

  const userLiveRoom = useMemo(
    () =>
      user
        ? rooms.find((r) => r.isLive && (r.hostUid === user.uid || r.hostId === user.id)) || null
        : null,
    [rooms, user]
  );

  const unreadCount = useMemo(
    () => threads.reduce((acc, t) => acc + t.unread, 0),
    [threads]
  );

  const handleRechargeUid = async (
    targetUid: string,
    amount: number,
    mode: 'recharge' | 'diamonds' = 'diamonds'
  ): Promise<{ ok: boolean; message: string }> => {
    if (!user) return { ok: false, message: 'No active user session.' };
    if (!requireNetOnline('Net off hai! Internet on karein tab coins send/increase honge.')) {
      return {
        ok: false,
        message: 'No internet connection. Coins cannot increase or decrease while offline.',
      };
    }

    const creditType: 'recharge' | 'diamonds' = mode === 'recharge' ? 'recharge' : 'diamonds';

    const normalizedUid = targetUid.replace(/^uid\s*:?\s*/i, '').trim();
    if (!normalizedUid) {
      return { ok: false, message: 'Please enter a valid recipient ID.' };
    }
    if (normalizedUid === user.uid) {
      return { ok: false, message: 'Enter another user ID to send coins.' };
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, message: 'Enter a valid coin amount.' };
    }
    if (user.coins < amount) {
      return { ok: false, message: 'Insufficient coins in wallet.' };
    }

    const latestDir = uidDirectory.length > 0 ? uidDirectory : loadUidDirectory();
    const existing = latestDir.find((entry) => entry.uid === normalizedUid);
    let recipientName = existing ? existing.name : `User ${normalizedUid}`;
    let recipientAuthUid = existing?.authUid;

    if (!recipientAuthUid && firebaseAuthUid) {
      const remotePublic = await fetchPublicUserByYamiUid(normalizedUid);
      if (remotePublic) {
        recipientAuthUid = remotePublic.authUid;
        if (remotePublic.name) {
          recipientName = remotePublic.name;
        }
      }
    }

    const record: RechargeRecord = {
      id: `rch-${Date.now()}`,
      fromUid: user.uid,
      fromAuthUid: firebaseAuthUid || undefined,
      toUid: normalizedUid,
      toAuthUid: recipientAuthUid,
      toName: recipientName,
      amount,
      creditType,
      time: formatTimeNow(),
    };
    seenRechargeIdsRef.current.add(record.id);

    if (firebaseAuthUid && recipientAuthUid) {
      try {
        await sendRechargeToFirestore({
          id: record.id,
          fromUid: user.uid,
          fromAuthUid: firebaseAuthUid,
          toUid: normalizedUid,
          toAuthUid: recipientAuthUid,
          toName: recipientName,
          amount,
          creditType,
          time: record.time,
        });
      } catch (err) {
        seenRechargeIdsRef.current.delete(record.id);
        const msg = err instanceof Error ? err.message : 'Recharge transfer failed.';
        return { ok: false, message: msg };
      }
    }

    const nextDirectory: UidDirectoryEntry[] = existing
      ? latestDir.map((entry) =>
          entry.uid === normalizedUid
            ? creditType === 'recharge'
              ? (() => {
                  const calc = calculateRechargeWithVipBonus(
                    amount,
                    entry.totalRecharged ?? 0,
                    normalizedUid
                  );
                  return {
                    ...entry,
                    authUid: recipientAuthUid || entry.authUid,
                    name: recipientName,
                    coins: (entry.coins ?? 0) + calc.totalCoinsCredited,
                    totalRecharged: calc.nextTotalRecharged,
                    vipLevel: calc.nextVipLevel,
                  };
                })()
              : {
                  ...entry,
                  authUid: recipientAuthUid || entry.authUid,
                  name: recipientName,
                  diamonds: (entry.diamonds ?? 0) + amount,
                  charm: (entry.charm ?? 0) + amount,
                  vipLevel: entry.vipLevel ?? calculateVipLevel(entry.totalRecharged ?? 0, normalizedUid),
                }
            : entry
        )
      : [
          ...latestDir,
          creditType === 'recharge'
            ? (() => {
                const calc = calculateRechargeWithVipBonus(amount, 0, normalizedUid);
                return {
                  uid: normalizedUid,
                  authUid: recipientAuthUid,
                  name: recipientName,
                  avatar: 'indigo-cyan',
                  coins: calc.totalCoinsCredited,
                  diamonds: 0,
                  charm: 0,
                  totalRecharged: calc.nextTotalRecharged,
                  vipLevel: calc.nextVipLevel,
                };
              })()
            : {
                uid: normalizedUid,
                authUid: recipientAuthUid,
                name: recipientName,
                avatar: 'indigo-cyan',
                coins: 0,
                diamonds: amount,
                charm: amount,
                totalRecharged: 0,
                vipLevel: 0,
              },
        ];

    const nextTotalSent = (user.totalSentCoins ?? 0) + amount;
    const levelProgress = computeSenderLevelProgress(nextTotalSent);
    const newlyUnlocked = getNewlyUnlockedLevelRewards(
      levelProgress.level,
      user.claimedLevelRewards ?? []
    );
    const levelBonusCoins = newlyUnlocked.reduce((sum, b) => sum + b.rewardCoins, 0);
    const nextClaimedRewards = Array.from(
      new Set([...(user.claimedLevelRewards ?? []), ...newlyUnlocked.map((b) => b.toLevel)])
    );

    saveUidDirectory(nextDirectory);
    setUidDirectory(nextDirectory);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            coins: Math.max(0, prev.coins - amount + levelBonusCoins),
            totalSentCoins: (prev.totalSentCoins ?? 0) + amount,
            level: levelProgress.level,
            xp: levelProgress.xpPercent,
            claimedLevelRewards: nextClaimedRewards,
          }
        : prev
    );

    if (newlyUnlocked.length > 0) {
      const topUnlock = newlyUnlocked[newlyUnlocked.length - 1];
      setLevelRewardToast({ level: topUnlock.toLevel, rewardCoins: levelBonusCoins });
      setTimeout(() => setLevelRewardToast(null), 5000);
    }

    if (creditType === 'diamonds') {
      setRooms((prev) =>
        prev.map((room) => {
          const nextParticipantCharms = { ...(room.participantCharms ?? {}) };
          const recipientParticipant = room.participants.find((p) => p.uid === normalizedUid);
          const recipientSeat = room.seats.find((s) => s.occupantUid === normalizedUid);
          const recipientIdKey =
            recipientSeat?.occupantId || recipientParticipant?.id || `usr-${normalizedUid}`;
          const isInRoom = Boolean(recipientSeat || recipientParticipant || room.hostUid === normalizedUid);
          if (isInRoom) {
            const prevCharm = Math.max(
              nextParticipantCharms[recipientIdKey] ?? 0,
              recipientSeat?.charm ?? 0
            );
            nextParticipantCharms[recipientIdKey] = prevCharm + amount;
          }
          const updatedRoom: VoiceRoom = {
            ...room,
            participantCharms: nextParticipantCharms,
            seats: room.seats.map((s) =>
              s.occupantUid === normalizedUid
                ? {
                    ...s,
                    charm: (s.charm ?? 0) + amount,
                  }
                : s
            ),
          };
          if (isInRoom && firebaseAuthUid) {
            void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'gift' }).catch(() => {});
          }
          return updatedRoom;
        })
      );
    }

    setRechargeHistory((prev) => {
      const next = [record, ...prev];
      saveRechargeRecords(next);
      return next;
    });

    setWalletTransactions((prev) => [
      ...newlyUnlocked.map((b) => ({
        id: `wtx-lvl-${b.toLevel}-${Date.now()}`,
        title: `Level ${b.toLevel} Milestone Reward`,
        detail: `Unlocked Lv.${b.toLevel} (${formatMillionLabel(b.bracketSendRequired)} sent)`,
        deltaLabel: `+${b.rewardCoins.toLocaleString()} Coins`,
        time: formatTimeNow(),
      })),
      {
        id: `wtx-${Date.now()}`,
        title:
          creditType === 'recharge'
            ? `IDs Recharge → UID ${normalizedUid}`
            : `Sent Coins → 💎 to UID ${normalizedUid}`,
        detail:
          creditType === 'recharge'
            ? `${recipientName} (+${amount.toLocaleString()} Coins)`
            : `${recipientName} (+${amount.toLocaleString()} 💎)`,
        deltaLabel: `-${amount.toLocaleString()} Coins`,
        time: formatTimeNow(),
      },
      ...prev,
    ]);

    const levelNote =
      newlyUnlocked.length > 0
        ? ` · 🎉 Lv.${newlyUnlocked[newlyUnlocked.length - 1].toLevel} Reward +${formatMillionLabel(levelBonusCoins)} Coins!`
        : '';
    return {
      ok: true,
      message:
        creditType === 'recharge'
          ? `IDs Recharged ${amount.toLocaleString()} Coins → ${recipientName} (UID ${normalizedUid}) received +${amount.toLocaleString()} Coins!${levelNote}`
          : `Sent ${amount.toLocaleString()} Coins → ${recipientName} (UID ${normalizedUid}) received +${amount.toLocaleString()} 💎 Diamonds & +${amount.toLocaleString()} Charm!${levelNote}`,
    };
  };

  const handleClaimLevelReward = (milestoneLevel: number): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active session.' };
    if (!requireNetOnline('Net off hai! Internet on karein tab level reward claim hoga.')) {
      return { ok: false, message: 'No internet connection. Coins cannot change while offline.' };
    }
    const bracket = LEVEL_BRACKETS.find((b) => b.toLevel === milestoneLevel);
    if (!bracket) return { ok: false, message: 'Invalid level milestone.' };
    const currentProgress = computeSenderLevelProgress(user.totalSentCoins ?? 0);
    const effectiveLevel = Math.max(user.level, currentProgress.level);
    if (effectiveLevel < milestoneLevel) {
      return {
        ok: false,
        message: `Reach Level ${milestoneLevel} to unlock ${formatMillionLabel(bracket.rewardCoins)} Coins reward.`,
      };
    }
    const alreadyClaimed = user.claimedLevelRewards ?? [];
    if (alreadyClaimed.includes(milestoneLevel)) {
      return { ok: false, message: `Level ${milestoneLevel} reward already claimed.` };
    }
    const nextClaimed = [...alreadyClaimed, milestoneLevel];
    setUser((prev) =>
      prev
        ? {
            ...prev,
            coins: prev.coins + bracket.rewardCoins,
            claimedLevelRewards: nextClaimed,
          }
        : prev
    );
    setWalletTransactions((prev) => [
      {
        id: `wtx-lvl-${milestoneLevel}-${Date.now()}`,
        title: `Level ${milestoneLevel} Milestone Reward`,
        detail: `Claimed Lv.${milestoneLevel} Reward`,
        deltaLabel: `+${bracket.rewardCoins.toLocaleString()} Coins`,
        time: formatTimeNow(),
      },
      ...prev,
    ]);
    setLevelRewardToast({ level: milestoneLevel, rewardCoins: bracket.rewardCoins });
    setTimeout(() => setLevelRewardToast(null), 5000);
    return {
      ok: true,
      message: `+${formatMillionLabel(bracket.rewardCoins)} Coins claimed for reaching Lv.${milestoneLevel}!`,
    };
  };

  const handleClaimRoomPolicyReward = (payload: {
    claimKey: string;
    tierLabel: string;
    role: 'owner' | 'sponsor';
    coins: number;
    theme: string;
    title?: string;
    frameName?: string;
  }): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active session.' };
    if (!requireNetOnline('Net off hai! Internet on karein tab room policy reward claim hoga.')) {
      return { ok: false, message: 'No internet connection. Coins cannot change while offline.' };
    }
    const claimed = user.claimedRoomPolicyRewards ?? [];
    if (claimed.includes(payload.claimKey)) {
      return {
        ok: false,
        message: `Tier ${payload.tierLabel} (${payload.role === 'owner' ? 'Room Owner' : 'Top Sponsor'}) reward already claimed this period.`,
      };
    }

    const nextClaimed = [...claimed, payload.claimKey].slice(-100);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            coins: prev.coins + payload.coins,
            claimedRoomPolicyRewards: nextClaimed,
          }
        : prev
    );
    const extrasList = [
      `Theme: ${payload.theme} (7d)`,
      payload.title ? `Title: ${payload.title} (7d)` : null,
      payload.frameName ? `Cover: ${payload.frameName} (7d)` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    setWalletTransactions((prev) => [
      {
        id: `wtx-policy-${Date.now()}`,
        title: `Room Policy ${payload.tierLabel} (${payload.role === 'owner' ? 'Owner' : 'Sponsor'})`,
        detail: extrasList || `Unlocked ${payload.tierLabel} milestone`,
        deltaLabel: `+${payload.coins.toLocaleString()} Coins`,
        time: formatTimeNow(),
      },
      ...prev,
    ]);

    return {
      ok: true,
      message: `Claimed +${formatMillionLabel(payload.coins)} Coins + ${extrasList}!`,
    };
  };

  // Rate: 20,000 Diamonds = 10,000 Coins (2 Diamonds = 1 Coin)
  const handleConvertWallet = (
    direction: 'coins_to_diamonds' | 'diamonds_to_coins',
    diamondUnits: number
  ): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active user.' };
    if (!requireNetOnline('Net off hai! Internet on karein tab wallet convert hoga.')) {
      return {
        ok: false,
        message: 'No internet connection. Coins cannot increase or decrease while offline.',
      };
    }
    const cleanUnits = Math.floor(diamondUnits);
    if (!Number.isFinite(cleanUnits) || cleanUnits < 2) {
      return {
        ok: false,
        message: 'Minimum 2 Diamonds (= 1 Coin). Rate: 20,000 💎 = 10,000 Coins.',
      };
    }

    const coinAmount = Math.floor(cleanUnits / 2);
    const effectiveDiamonds = coinAmount * 2;

    if (direction === 'coins_to_diamonds') {
      if (user.coins < coinAmount) {
        return {
          ok: false,
          message: `Need ${coinAmount.toLocaleString()} coins to get ${effectiveDiamonds.toLocaleString()} diamonds.`,
        };
      }
      setUser((prev) =>
        prev
          ? {
              ...prev,
              coins: prev.coins - coinAmount,
              diamonds: prev.diamonds + effectiveDiamonds,
            }
          : prev
      );
      setWalletTransactions((prev) => [
        {
          id: `wtx-${Date.now()}`,
          title: 'Converted Coins to Diamonds',
          detail: `${coinAmount.toLocaleString()} Coins`,
          deltaLabel: `+${effectiveDiamonds.toLocaleString()} 💎`,
          time: formatTimeNow(),
        },
        ...prev,
      ]);
      return {
        ok: true,
        message: `Converted ${coinAmount.toLocaleString()} coins into +${effectiveDiamonds.toLocaleString()} diamonds!`,
      };
    }

    if (user.diamonds < effectiveDiamonds) {
      return {
        ok: false,
        message: `Need ${effectiveDiamonds.toLocaleString()} diamonds to convert into ${coinAmount.toLocaleString()} coins.`,
      };
    }
    setUser((prev) =>
      prev
        ? {
            ...prev,
            diamonds: prev.diamonds - effectiveDiamonds,
            coins: prev.coins + coinAmount,
          }
        : prev
    );
    setCoinTreeState((prev) => {
      const base = normalizeCoinTreeState(prev);
      return {
        ...base,
        progress: {
          ...base.progress,
          recharge_coins: base.progress.recharge_coins + coinAmount,
        },
      };
    });
    setWalletTransactions((prev) => [
      {
        id: `wtx-${Date.now()}`,
        title: 'Converted Diamonds to Coins',
        detail: `${effectiveDiamonds.toLocaleString()} 💎`,
        deltaLabel: `+${coinAmount.toLocaleString()} Coins`,
        time: formatTimeNow(),
      },
      ...prev,
    ]);
    return {
      ok: true,
      message: `Converted ${effectiveDiamonds.toLocaleString()} diamonds into +${coinAmount.toLocaleString()} coins!`,
    };
  };

  // Rate: 2,000,000 Gems = 200,000 Coins (10 Gems = 1 Coin)
  const handleExchangeGemsToCoins = (gemUnits: number): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active user.' };
    if (!requireNetOnline('Net off hai! Internet on karein tab gems exchange honge.')) {
      return { ok: false, message: 'No internet connection. Coins cannot change while offline.' };
    }
    const cleanGems = Math.floor(gemUnits);
    if (!Number.isFinite(cleanGems) || cleanGems < 10) {
      return {
        ok: false,
        message: 'Minimum 10 Gems (= 1 Coin). Rate: 2,000,000 Gems = 200,000 Coins.',
      };
    }

    const coinGain = Math.floor(cleanGems / 10);
    const effectiveGems = coinGain * 10;
    const currentGems = user.gems ?? 0;

    if (currentGems < effectiveGems) {
      return {
        ok: false,
        message: `Need ${effectiveGems.toLocaleString()} Gems to exchange for ${coinGain.toLocaleString()} Coins.`,
      };
    }

    setUser((prev) =>
      prev
        ? {
            ...prev,
            gems: Math.max(0, (prev.gems ?? 0) - effectiveGems),
            coins: prev.coins + coinGain,
          }
        : prev
    );

    setWalletTransactions((prev) => [
      {
        id: `wtx-gem-${Date.now()}`,
        title: 'Exchanged Gems to Coins',
        detail: `${effectiveGems.toLocaleString()} Game Gems`,
        deltaLabel: `+${coinGain.toLocaleString()} Coins`,
        time: formatTimeNow(),
      },
      ...prev,
    ]);

    return {
      ok: true,
      message: `Exchanged ${effectiveGems.toLocaleString()} Gems into +${coinGain.toLocaleString()} Coins!`,
    };
  };

  const markTaskProgress = (taskId: DailyTaskItem['id']) => {
    setDailyTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, progress: task.target } : task
      )
    );
  };

  const handleClaimTask = (taskId: DailyTaskItem['id']) => {
    if (!requireNetOnline('Net off hai! Internet on karein tab task reward claim hoga.')) return;
    const task = dailyTasks.find((t) => t.id === taskId);
    if (!task || task.claimed) return;

    setDailyTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, progress: t.target, claimed: true } : t
      )
    );
    setUser((prev) => (prev ? { ...prev, coins: prev.coins + task.reward } : prev));
  };

  const handleShareInvite = () => {
    if (!requireNetOnline('Net off hai! Internet on karein tab invite reward milega.')) return;
    const WIN_AMOUNT = 1000000;
    setShareReward((prev) => ({
      sharesCount: prev.sharesCount + 1,
      totalEarned: prev.totalEarned + WIN_AMOUNT,
      lastSharedAt: formatTimeNow(),
    }));
    setUser((prev) => (prev ? { ...prev, coins: prev.coins + WIN_AMOUNT } : prev));
  };

  const handleBalanceDelta = (delta: number) => {
    if (!isNetworkReady()) return;
    setUser((prev) =>
      prev ? { ...prev, coins: Math.max(0, prev.coins + delta) } : prev
    );
  };

  // Game bets award 10% Gems automatically (e.g., 2,000,000 Coins bet = 200,000 Gems)
  const handleGameBalanceDelta = (delta: number) => {
    if (!isNetworkReady()) return;
    const gemsEarned = delta < 0 ? Math.floor(Math.abs(delta) * 0.1) : 0;
    if (delta < 0) {
      const betSpent = Math.abs(Math.floor(delta));
      if (betSpent > 0) {
        setCoinTreeState((prev) => {
          const base = normalizeCoinTreeState(prev);
          return {
            ...base,
            progress: {
              ...base.progress,
              game_consumption: base.progress.game_consumption + betSpent,
            },
          };
        });
      }
    }
    setUser((prev) =>
      prev
        ? {
            ...prev,
            coins: Math.max(0, prev.coins + delta),
            gems: Math.max(0, (prev.gems ?? 0) + gemsEarned),
          }
        : prev
    );
  };

  const handleClaimCoinTreePool = (roomId: string) => {
    if (!user) return;
    if (!requireNetOnline('Net off hai! Internet on karein tab Coin Tree coins claim honge.')) return;
    const targetRoom = rooms.find((r) => r.id === roomId);
    if (!targetRoom) return;
    const isOwner =
      targetRoom.hostId === user.id ||
      targetRoom.hostUid === user.uid ||
      (Boolean(firebaseAuthUid) && targetRoom.hostAuthUid === firebaseAuthUid);
    if (!isOwner) return;
    const poolCoins = Math.max(0, Math.floor(targetRoom.coinTreeCoins ?? 0));
    if (poolCoins <= 0) return;

    setUser((prev) => (prev ? { ...prev, coins: prev.coins + poolCoins } : prev));
    setWalletTransactions((prev) => [
      {
        id: `wtx-tree-pool-${Date.now()}`,
        title: 'Coin Tree 5% Claimed',
        detail: `${targetRoom.name} gift pool`,
        deltaLabel: `+${poolCoins.toLocaleString()} Coins`,
        time: formatTimeNow(),
      },
      ...prev,
    ]);

    const claimMsg: ChatMessage = {
      id: `tree-claim-${Date.now()}`,
      senderId: 'system',
      senderName: 'System',
      senderAvatar: targetRoom.hostAvatar,
      text: `🌳 ${user.name} claimed ${poolCoins.toLocaleString()} coins from Room Coin Tree!`,
      timestamp: formatTimeNow(),
      type: 'system',
    };

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        const updatedRoom: VoiceRoom = {
          ...r,
          coinTreeCoins: 0,
          messages: [...r.messages, claimMsg],
        };
        if (firebaseAuthUid && updatedRoom.hostAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'coin_tree' }).catch(() => {});
          void sendRoomMessageToFirestore(roomId, claimMsg, firebaseAuthUid).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleClaimCoinTreeTask = (milestoneKey: string) => {
    if (!user) return;
    if (!requireNetOnline('Net off hai! Internet on karein tab Coin Tree task claim hoga.')) return;
    const match = getCoinTreeMilestoneByKey(milestoneKey);
    if (!match) return;
    const { task, milestone } = match;
    const currentNormalized = normalizeCoinTreeState(coinTreeState);
    if ((currentNormalized.progress[task.id] ?? 0) < milestone.target) return;
    if (currentNormalized.claimedMilestones.includes(milestoneKey)) return;

    const rewardCoins = milestone.reward;

    setCoinTreeState({
      ...currentNormalized,
      claimedMilestones: [...currentNormalized.claimedMilestones, milestoneKey],
    });
    setUser((prev) => (prev ? { ...prev, coins: prev.coins + rewardCoins } : prev));
    setWalletTransactions((prev) => [
      {
        id: `wtx-tree-task-${Date.now()}`,
        title: `Coin Tree: ${task.title}`,
        detail: 'Daily Coin Tree Task',
        deltaLabel: `+${rewardCoins.toLocaleString()} Coins`,
        time: formatTimeNow(),
      },
      ...prev,
    ]);
  };

  const handleCompleteRoomOwnerTreeAction = (
    roomId: string,
    kind: 'convene' | 'activity'
  ) => {
    if (!user) return;
    if (!requireNetOnline('Net off hai! Internet on karein tab action complete hoga.')) return;
    const targetRoom = rooms.find((r) => r.id === roomId);
    if (!targetRoom) return;
    const isOwner =
      targetRoom.hostId === user.id ||
      targetRoom.hostUid === user.uid ||
      (Boolean(firebaseAuthUid) && targetRoom.hostAuthUid === firebaseAuthUid);
    if (!isOwner) return;

    const taskKey = kind === 'convene' ? 'owner_convene' : 'owner_activity';
    setCoinTreeState((prev) => {
      const base = normalizeCoinTreeState(prev);
      return {
        ...base,
        progress: {
          ...base.progress,
          [taskKey]: Math.max(1, base.progress[taskKey]),
        },
      };
    });

    const noticeMsg: ChatMessage = {
      id: `tree-owner-${kind}-${Date.now()}`,
      senderId: 'system',
      senderName: 'System',
      senderAvatar: targetRoom.hostAvatar,
      text:
        kind === 'convene'
          ? `📢 ${user.name} initiated a room convene!`
          : `🚩 ${user.name} posted a new room activity!`,
      timestamp: formatTimeNow(),
      type: 'system',
    };
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId ? { ...r, messages: [...r.messages, noticeMsg] } : r
      )
    );
    if (firebaseAuthUid && targetRoom.hostAuthUid) {
      void sendRoomMessageToFirestore(roomId, noticeMsg, firebaseAuthUid).catch(() => {});
    }
  };

  const recordRoomContribution = (roomId: string, sentCoins: number) => {
    if (!user || !roomId || sentCoins <= 0) return;
    const dailyKey = getLocalDateKey(0);
    const weeklyKey = getLocalWeekKey();
    const monthlyKey = getLocalMonthKey();
    const cycleKey = getCurrent30DayCycleKey();
    const docId = `${roomId}_${user.uid}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

    let updatedEntry: RoomContributionEntry | null = null;
    setRoomContributions((prev) => {
      const existing = prev.find((e) => e.id === docId);
      const isSameCycle = existing?.cycleKey === cycleKey;
      updatedEntry =
        existing && isSameCycle
          ? {
              ...existing,
              authUid: firebaseAuthUid || existing.authUid,
              name: user.name,
              avatar: user.avatar,
              vipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
              level: user.level,
              dailyKey,
              dailyTotal:
                existing.dailyKey === dailyKey ? existing.dailyTotal + sentCoins : sentCoins,
              weeklyKey,
              weeklyTotal:
                existing.weeklyKey === weeklyKey ? existing.weeklyTotal + sentCoins : sentCoins,
              monthlyKey,
              monthlyTotal:
                existing.monthlyKey === monthlyKey ? existing.monthlyTotal + sentCoins : sentCoins,
              cycleKey,
            }
          : {
              id: docId,
              roomId,
              yamiUid: user.uid,
              authUid: firebaseAuthUid || undefined,
              name: user.name,
              avatar: user.avatar,
              vipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
              level: user.level,
              dailyKey,
              dailyTotal: sentCoins,
              weeklyKey,
              weeklyTotal: sentCoins,
              monthlyKey,
              monthlyTotal: sentCoins,
              cycleKey,
            };

      if (existing) {
        return prev.map((e) => (e.id === docId ? updatedEntry! : e));
      }
      return [updatedEntry!, ...prev];
    });

    if (firebaseAuthUid) {
      queueMicrotask(() => {
        if (updatedEntry) {
          void recordRoomContributionToFirestore(updatedEntry, firebaseAuthUid).catch((err) =>
            console.warn('Room contribution sync warning:', err)
          );
        }
      });
    }
  };

  const handleSendDirectCoinsInRoom = async (
    targetUid: string,
    amount: number
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await handleRechargeUid(targetUid, amount, 'diamonds');
    if (res.ok && activeRoomId && user) {
      recordRoomContribution(activeRoomId, amount);
      const targetEntry = uidDirectory.find((e) => e.uid === targetUid);
      const activeRoom = rooms.find((r) => r.id === activeRoomId);
      const targetSeat = activeRoom?.seats.find((s) => s.occupantUid === targetUid);
      const recipientLabel =
        targetSeat?.occupantName || targetEntry?.name || `UID ${targetUid}`;
      const coinGiftMsg: ChatMessage = {
        id: `gift-coin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: user.id,
        senderUid: user.uid,
        senderName: user.name,
        senderAvatar: user.avatar,
        senderVipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
        senderFamilyName: user.familyName,
        senderFamilyColor: user.familyColor,
        text: `sent ${amount.toLocaleString()} Coins → ${recipientLabel} (+${amount.toLocaleString()} 💎 & Charm)`,
        timestamp: formatTimeNow(),
        type: 'gift',
        gift: {
          id: 'direct-coins',
          name: 'Direct Coins',
          emoji: '💎',
          coins: amount,
          quantity: 1,
          recipientName: recipientLabel,
        },
      };
      setRooms((prev) =>
        prev.map((room) =>
          room.id === activeRoomId
            ? { ...room, messages: [...room.messages, coinGiftMsg] }
            : room
        )
      );
      if (firebaseAuthUid) {
        void sendRoomMessageToFirestore(activeRoomId, coinGiftMsg, firebaseAuthUid).catch(() => {});
      }
    }
    return res;
  };

  const awardFamilyHonorPoints = (pointsToAdd: number) => {
    if (!user || pointsToAdd <= 0) return;
    const myFamily = families.find(
      (f) => f.id === user.familyId || f.members.some((m) => m.uid === user.uid)
    );
    if (!myFamily) return;

    const updated = normalizeFamilies(
      families.map((fam) => {
        if (fam.id !== myFamily.id) return fam;
        const nextPoints = fam.points + pointsToAdd;
        return {
          ...fam,
          points: nextPoints,
          level: computeFamilyLevel(nextPoints),
          members: fam.members.map((m) =>
            m.uid === user.uid ? { ...m, contribution: (m.contribution ?? 0) + pointsToAdd } : m
          ),
        };
      })
    );
    setFamilies(updated);
    const updatedMine = updated.find((f) => f.id === myFamily.id);
    if (updatedMine && firebaseAuthUid) {
      void syncFamilyToFirestore(updatedMine, firebaseAuthUid).catch((err) =>
        console.warn('Family honor sync warning:', err)
      );
    }
  };

  const handleClaimDailyCheckin = (): { ok: boolean; reward: number; dayNumber: number } => {
    const info = getNextDailyCheckinInfo(dailyCheckin);
    if (!requireNetOnline('Net off hai! Internet on karein tab daily check-in reward milega.')) {
      return { ok: false, reward: info.rewardCoins, dayNumber: info.nextDayNumber };
    }
    if (!info.canClaimToday) {
      return { ok: false, reward: info.rewardCoins, dayNumber: info.nextDayNumber };
    }
    const today = getLocalDateKey(0);
    const yesterday = getLocalDateKey(-1);
    const nextStreak = dailyCheckin.lastCheckinDate === yesterday ? dailyCheckin.streak + 1 : 1;
    const nextState: DailyCheckinState = {
      streak: nextStreak,
      lastCheckinDate: today,
      totalClaimedCoins: dailyCheckin.totalClaimedCoins + info.rewardCoins,
    };
    saveDailyCheckin(nextState);
    setDailyCheckin(nextState);
    setUser((prev) => (prev ? { ...prev, coins: prev.coins + info.rewardCoins } : prev));
    setWalletTransactions((prev) => [
      {
        id: `wtx-${Date.now()}`,
        title: `Daily Check-in Day ${info.nextDayNumber}`,
        detail: '7-Day Login Streak Reward',
        deltaLabel: `+${info.rewardCoins.toLocaleString()} Coins`,
        time: formatTimeNow(),
      },
      ...prev,
    ]);
    markTaskProgress('checkin');
    return { ok: true, reward: info.rewardCoins, dayNumber: info.nextDayNumber };
  };

  const handleConnectGoogleSync = async (): Promise<{ ok: boolean; message: string }> => {
    if (!user) return { ok: false, message: 'No active session.' };
    loginInProgressRef.current = true;
    try {
      const fbUser = await signInWithGooglePopup();
      const freshSid = issueFreshLocalDeviceSessionId();
      activeSessionIdRef.current = freshSid;
      claimingSessionRef.current = freshSid;
      const updatedUser: UserProfile = {
        ...user,
        authUid: fbUser.uid,
        email: user.email || fbUser.email || undefined,
      };
      await syncUserToFirestore(updatedUser, fbUser.uid, { activeSessionId: freshSid });
      sessionClaimPromiseRef.current = { sid: freshSid, promise: Promise.resolve() };
      setUser(updatedUser);
      setFirebaseAuthUid(fbUser.uid);
      const hostedRoom = rooms.find((r) => r.hostUid === updatedUser.uid || r.hostId === updatedUser.id);
      if (hostedRoom) {
        await syncRoomToFirestore({ ...hostedRoom, hostAuthUid: fbUser.uid }, fbUser.uid, {
          scope: 'full',
        });
      }
      const myFam = families.find((f) => f.leaderUid === updatedUser.uid);
      if (myFam) {
        await syncFamilyToFirestore({ ...myFam, leaderAuthUid: fbUser.uid }, fbUser.uid);
      }
      return { ok: true, message: 'Google Cloud Sync connected! Data synced live.' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled.';
      return { ok: false, message: msg };
    } finally {
      loginInProgressRef.current = false;
    }
  };

  const handleSetCpPartner = (partner: CpPartner | null) => {
    setUser((prev) => (prev ? { ...prev, cpPartner: partner } : prev));
  };

  const handleBoostCpIntimacy = () => {
    setUser((prev) => {
      if (!prev || !prev.cpPartner) return prev;
      const nextIntimacy = prev.cpPartner.intimacy + 100;
      return {
        ...prev,
        cpPartner: {
          ...prev.cpPartner,
          intimacy: nextIntimacy,
          level: Math.max(1, Math.floor(nextIntimacy / 500) + 1),
        },
      };
    });
  };

  const handleUpgradeVip = (targetVipLevel: number): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active session.' };
    if (!requireNetOnline('Net off hai! Internet on karein tab VIP unlock hoga.')) {
      return {
        ok: false,
        message: 'No internet connection. Coins cannot change while offline.',
      };
    }
    const tier = getVipTierInfo(targetVipLevel);
    if (!tier) {
      return { ok: false, message: 'Invalid VIP tier selected.' };
    }
    const currentTotal = user.totalRecharged ?? 0;
    const currentVip = calculateVipLevel(currentTotal, user.uid);
    if (currentVip >= tier.level) {
      return { ok: false, message: `${tier.label} (${tier.title}) is already unlocked!` };
    }
    const neededCoins = Math.max(0, tier.requiredRecharge - currentTotal);
    if (user.coins < neededCoins) {
      return {
        ok: false,
        message: `Need ${neededCoins.toLocaleString()} coins to unlock ${tier.label}.`,
      };
    }

    const nextTotalRecharged = Math.max(currentTotal, tier.requiredRecharge);
    const nextVip = calculateVipLevel(nextTotalRecharged, user.uid);
    const tx: WalletTransaction = {
      id: `wtx-vip-${tier.level}-${Date.now()}`,
      title: `Unlocked ${tier.label} · ${tier.title}`,
      detail: tier.perk,
      deltaLabel: `-${neededCoins.toLocaleString()} Coins`,
      time: formatTimeNow(),
    };

    setUser((prev) =>
      prev
        ? {
            ...prev,
            coins: Math.max(0, prev.coins - neededCoins),
            totalRecharged: nextTotalRecharged,
            vipLevel: nextVip,
            isVip: nextVip > 0,
          }
        : prev
    );
    setWalletTransactions((prev) => [tx, ...prev]);

    setRooms((prev) =>
      normalizeRooms(
        prev.map((room) => {
          const isHost = room.hostUid === user.uid || room.hostId === user.id;
          const isSeated = room.seats.some(
            (s) => s.occupantUid === user.uid || s.occupantId === user.id
          );
          if (!isHost && !isSeated) return room;
          const updatedRoom: VoiceRoom = {
            ...room,
            hostVipLevel: isHost ? nextVip : room.hostVipLevel,
            seats: room.seats.map((s) =>
              s.occupantUid === user.uid || s.occupantId === user.id
                ? { ...s, occupantVipLevel: nextVip }
                : s
            ),
          };
          if (firebaseAuthUid && (isHost || updatedRoom.hostAuthUid)) {
            void syncRoomToFirestore(updatedRoom, firebaseAuthUid, {
              scope: isHost ? 'full' : 'seats',
            }).catch(() => {});
          }
          return updatedRoom;
        })
      )
    );

    return {
      ok: true,
      message: `${tier.label} (${tier.title}) unlocked! Enjoy ${tier.perk}.`,
    };
  };

  const handleRecordGameWin = (gameName: string, winAmount: number) => {
    if (!user || winAmount <= 0 || !isNetworkReady()) return;
    awardFamilyHonorPoints(Math.max(50, Math.floor(winAmount / 20)));
    const currentCycleKey = getCurrent30DayCycleKey();
    const myVip = user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid);
    const rawPrevEntry = gameRanking.find((e) => e.uid === user.uid);
    const prevEntry =
      rawPrevEntry && rawPrevEntry.cycleKey === currentCycleKey ? rawPrevEntry : undefined;
    const updatedEntry: GameRankEntry = prevEntry
      ? {
          ...prevEntry,
          name: user.name,
          avatar: user.avatar,
          vipLevel: myVip,
          totalWon: prevEntry.totalWon + winAmount,
          bestWin: Math.max(prevEntry.bestWin, winAmount),
          winsCount: prevEntry.winsCount + 1,
          lastGame: gameName,
          cycleKey: currentCycleKey,
        }
      : {
          uid: user.uid,
          name: user.name,
          avatar: user.avatar,
          vipLevel: myVip,
          totalWon: winAmount,
          bestWin: winAmount,
          winsCount: 1,
          lastGame: gameName,
          cycleKey: currentCycleKey,
        };

    setGameRanking((prev) => {
      const scoped = prev.filter((e) => e.cycleKey === currentCycleKey);
      const exists = scoped.some((e) => e.uid === user.uid);
      if (exists) {
        return scoped.map((e) => (e.uid === user.uid ? updatedEntry : e));
      }
      return [...scoped, updatedEntry];
    });

    if (firebaseAuthUid) {
      void syncGameRankEntryToFirestore(updatedEntry, firebaseAuthUid).catch((err) =>
        console.warn('Game ranking sync warning:', err)
      );
    }
  };

  const handleLogin = (loggedInUser: UserProfile, options?: LoginSuccessOptions) => {
    authSessionGenRef.current += 1;
    officialGrantCheckRef.current = null;
    const sid = options?.sessionId || issueFreshLocalDeviceSessionId();
    const extras = options?.extras;
    let lastUid: string | null = userRef.current?.uid || null;
    if (!lastUid) {
      try {
        lastUid = localStorage.getItem('yami_star_last_uid_v4');
      } catch {
        lastUid = null;
      }
    }
    const isDifferentAccount = Boolean(lastUid && lastUid !== loggedInUser.uid);
    try {
      localStorage.setItem('yami_star_last_uid_v4', loggedInUser.uid);
    } catch {
      // ignore storage errors
    }

    const dirAccount = uidDirectory.find((e) => e.uid === loggedInUser.uid);
    const isAccountBanned = Boolean(loggedInUser.isBanned || dirAccount?.isBanned);
    const isAccountSuspended = Boolean(loggedInUser.isSuspended || dirAccount?.isSuspended);
    const isAccountRestricted = isAccountBanned || isAccountSuspended;
    const loginEntry: LoginActivityRecord = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      uid: loggedInUser.uid,
      name: loggedInUser.name,
      method: loggedInUser.authUid ? 'Google' : loggedInUser.email ? 'Email' : 'UID',
      deviceLabel: detectDeviceLabel(),
      ipRegion: loggedInUser.country || 'Global',
      status: isAccountRestricted ? 'blocked' : 'success',
      createdAt: formatIsoTimestampNow(),
    };
    setLoginActivity((prev) => [loginEntry, ...prev].slice(0, 200));

    if (isAccountRestricted) {
      const reasonText = dirAccount?.suspendReason || dirAccount?.banReason;
      const durationText = dirAccount?.suspendUntil ? ` (${dirAccount.suspendUntil})` : '';
      setKickedOutNotice(
        `Account UID ${loggedInUser.uid} is ${isAccountBanned ? 'banned' : 'suspended'}${durationText}${
          reasonText ? `: ${reasonText}` : '.'
        }`
      );
      setAuthLoading(false);
      clearUserSession();
      return;
    }

    forcedLogoutInFlightRef.current = false;
    loginInProgressRef.current = false;
    activeSessionIdRef.current = sid;
    claimingSessionRef.current = sid;
    sessionClaimPromiseRef.current = options?.claimPromise
      ? { sid, promise: options.claimPromise }
      : null;
    userRef.current = loggedInUser;
    const verifiedAuthUid =
      loggedInUser.authUid && auth.currentUser?.uid === loggedInUser.authUid
        ? loggedInUser.authUid
        : null;
    firebaseAuthUidRef.current = verifiedAuthUid;
    setFirebaseAuthUid(verifiedAuthUid);
    setAuthLoading(false);
    setKickedOutNotice(null);
    if (extras?.dailyTasks) {
      setDailyTasks(normalizeDailyTasks(extras.dailyTasks));
    }
    if (extras?.dailyCheckin) {
      setDailyCheckin(normalizeDailyCheckin(extras.dailyCheckin));
    } else if (isDifferentAccount) {
      setDailyCheckin({ streak: 0, lastCheckinDate: null, totalClaimedCoins: 0 });
    }
    if (extras?.shareReward) {
      setShareReward(normalizeShareReward(extras.shareReward));
    }
    if (extras?.coinTreeState) {
      setCoinTreeState(normalizeCoinTreeState(extras.coinTreeState));
    } else if (isDifferentAccount) {
      setCoinTreeState(normalizeCoinTreeState(null));
    }
    if (Array.isArray(extras?.recentRoomIds)) {
      setRecentRoomIds(extras.recentRoomIds.filter((id): id is string => typeof id === 'string'));
    } else if (isDifferentAccount) {
      setRecentRoomIds([]);
    }
    if (Array.isArray(extras?.walletTransactions)) {
      setWalletTransactions(extras.walletTransactions);
    } else if (isDifferentAccount) {
      setWalletTransactions([]);
    }
    saveUser(loggedInUser);
    setUser(loggedInUser);
    setWalletUnlocked(false);
    setShowCreateModal(false);
    setShowRechargeModal(false);
    setShowWalletModal(false);
    setShowFamilyModal(false);
    setShowRoomPolicyModal(false);
    setActiveTab('home');
    setActiveRoomId(null);
    setIsRoomMinimized(false);
  };

  const handleLogout = async () => {
    const logoutGen = ++authSessionGenRef.current;
    officialGrantCheckRef.current = null;
    const currentRoom = activeRoomRef.current;
    const currentUser = userRef.current;
    const currentAuthUid = firebaseAuthUidRef.current;

    if (currentRoom && currentUser) {
      const isHost =
        currentRoom.hostId === currentUser.id ||
        currentRoom.hostUid === currentUser.uid ||
        (Boolean(currentAuthUid) && currentRoom.hostAuthUid === currentAuthUid);
      const vacatedRoom = vacateUserFromRoomObj(
        currentRoom,
        currentUser.id,
        currentUser.uid,
        isHost
      );
      setRooms((prev) => {
        const next = normalizeRooms(
          prev.map((r) => (r.id === currentRoom.id ? vacatedRoom : r))
        );
        saveRooms(next);
        return next;
      });
      if (currentAuthUid && currentRoom.hostAuthUid) {
        void syncRoomToFirestore(vacatedRoom, currentAuthUid, { scope: 'leave' }).catch(() => {});
      }
    }

    activeSessionIdRef.current = null;
    claimingSessionRef.current = null;
    sessionClaimPromiseRef.current = null;
    clearLocalDeviceSessionId();
    clearUserSession();
    userRef.current = null;
    firebaseAuthUidRef.current = null;
    setFirebaseAuthUid(null);
    setKickedOutNotice(null);
    setWalletUnlocked(false);
    setActiveRoomId(null);
    setIsRoomMinimized(false);
    setActiveTab('home');
    setAuthLoading(true);
    setUser(null);

    try {
      await waitForPendingUserSync(350).catch(() => {});
      if (
        authSessionGenRef.current === logoutGen &&
        !loginInProgressRef.current &&
        !userRef.current
      ) {
        await Promise.race([
          signOutFirebase().catch(() => {}),
          new Promise<void>((resolve) => window.setTimeout(resolve, 900)),
        ]);
      }
    } finally {
      if (authSessionGenRef.current === logoutGen && !userRef.current) {
        setAuthLoading(false);
      }
    }
  };

  const handleOpenRoom = (room: VoiceRoom) => {
    if (!requireNetOnline('Net off hai! Internet on karein tab room join hoga.')) return;
    if (user?.isBanned || user?.isBlocked || user?.isSuspended) {
      showOfflineNotice(
        user.isSuspended
          ? `Account suspended${user.suspendUntil ? ` (${user.suspendUntil})` : ''}.`
          : 'Your account is currently restricted by moderation.'
      );
      return;
    }
    markTaskProgress('room');
    if (activeRoomId === room.id) {
      setIsRoomMinimized(false);
      return;
    }
    const isHostOpening =
      (Boolean(user) && (room.hostUid === user?.uid || room.hostId === user?.id)) ||
      (Boolean(firebaseAuthUid) && room.hostAuthUid === firebaseAuthUid);

    setActiveRoomId(room.id);
    setIsRoomMinimized(false);
    setRecentRoomIds((prev) => [room.id, ...prev.filter((id) => id !== room.id)].slice(0, 12));
    setCoinTreeState((prev) => {
      const base = normalizeCoinTreeState(prev);
      if (!base.visitedRoomsToday.includes(room.id)) {
        newRoomVisitRef.current.add(room.id);
        return {
          ...base,
          visitedRoomsToday: [room.id, ...base.visitedRoomsToday].slice(0, 100),
        };
      }
      return base;
    });
    setRooms((prev) => {
      const next = normalizeRooms(
        prev.map((r) => {
          if (r.id === room.id) {
            return { ...r, isLive: true, listenersCount: r.listenersCount + 1 };
          }
          const sameHost =
            (room.hostUid && r.hostUid === room.hostUid) ||
            r.hostId === room.hostId;
          if (sameHost && r.isLive) {
            return { ...r, isLive: false };
          }
          return r;
        })
      );
      if (firebaseAuthUid) {
        const opened = next.find((r) => r.id === room.id);
        if (opened) {
          void syncRoomToFirestore(opened, firebaseAuthUid, {
            scope: isHostOpening ? 'host_live' : 'listeners',
          }).catch(() => {});
        }
      }
      return next;
    });
  };

  const handleLeaveRoom = () => {
    setIsRoomMinimized(false);
    if (!activeRoomId || !user) {
      setActiveRoomId(null);
      return;
    }

    const leavingRoomId = activeRoomId;
    setRooms((prev) => {
      const next = prev.map((room) =>
        room.id === leavingRoomId
          ? vacateUserFromRoomObj(room, user.id, user.uid, false)
          : room
      );
      if (firebaseAuthUid) {
        const left = next.find((r) => r.id === leavingRoomId);
        if (left && left.hostAuthUid) {
          void syncRoomToFirestore(left, firebaseAuthUid, { scope: 'leave' }).catch(() => {});
        }
      }
      return next;
    });
    setActiveRoomId(null);
  };

  const handleCloseRoom = (roomId: string) => {
    setRooms((prev) => {
      const next = normalizeRooms(
        prev.map((room) => (room.id === roomId ? { ...room, isLive: false } : room))
      );
      if (firebaseAuthUid) {
        const closed = next.find((r) => r.id === roomId);
        if (closed && closed.hostAuthUid === firebaseAuthUid) {
          void syncRoomToFirestore(closed, firebaseAuthUid, { scope: 'host_live' }).catch(() => {});
        }
      }
      return next;
    });
    if (activeRoomId === roomId) {
      setActiveRoomId(null);
      setIsRoomMinimized(false);
    }
  };

  const handleToggleRoomLive = (roomId: string) => {
    const targetRoom = rooms.find((r) => r.id === roomId);
    if (!targetRoom) return;
    const nextLive = !targetRoom.isLive;

    setRooms((prev) => {
      const next = normalizeRooms(
        prev.map((room) => {
          if (room.id === roomId) {
            return { ...room, isLive: nextLive };
          }
          if (nextLive && room.isLive) {
            const sameHost =
              (targetRoom.hostUid && room.hostUid === targetRoom.hostUid) ||
              room.hostId === targetRoom.hostId;
            if (sameHost) {
              return { ...room, isLive: false };
            }
          }
          return room;
        })
      );
      if (firebaseAuthUid) {
        const toggled = next.find((r) => r.id === roomId);
        if (toggled && toggled.hostAuthUid === firebaseAuthUid) {
          void syncRoomToFirestore(toggled, firebaseAuthUid, { scope: 'host_live' }).catch(() => {});
        }
      }
      return next;
    });

    if (!nextLive && activeRoomId === roomId) {
      setActiveRoomId(null);
      setIsRoomMinimized(false);
    }
  };

  const handleJoinMic = (roomId: string, preferredSeat?: number) => {
    if (!user) return;
    if (!requireNetOnline('Net off hai! Internet on karein tab mic seat join hogi.')) return;
    markTaskProgress('room');

    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const existingSeat = room.seats.find((s) => s.occupantId === user.id);
        if (existingSeat && !preferredSeat) return room;
        if (existingSeat && existingSeat.seatNumber === preferredSeat) return room;

        const targetSeat =
          (preferredSeat
            ? room.seats.find(
                (s) =>
                  s.seatNumber === preferredSeat &&
                  !s.occupantId &&
                  !s.isLocked &&
                  (!s.isHost || room.hostId === user.id)
              )
            : undefined) ||
          room.seats.find((s) => !s.isHost && !s.occupantId && !s.isLocked);

        if (!targetSeat) return room;

        const directGiftCharmFallback = room.messages.reduce((sum, msg) => {
          if (msg.type === 'gift' && msg.gift && msg.gift.recipientName === user.name) {
            return sum + msg.gift.coins;
          }
          return sum;
        }, 0);
        const carriedCharm = Math.max(
          existingSeat?.charm ?? 0,
          room.participantCharms?.[user.id] ?? 0,
          directGiftCharmFallback
        );
        const nextParticipantCharms: Record<string, number> = {
          ...(room.participantCharms ?? {}),
          [user.id]: carriedCharm,
        };

        const updatedSeats = room.seats.map((s) => {
          if (existingSeat && s.seatNumber === existingSeat.seatNumber) {
            return {
              ...s,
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
          }
          if (s.seatNumber === targetSeat.seatNumber) {
            return {
              ...s,
              occupantId: user.id,
              occupantUid: user.uid,
              occupantName: user.name,
              occupantAvatar: user.avatar,
              occupantVipLevel:
                user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
              occupantFamilyName: user.familyName,
              occupantFamilyColor: user.familyColor,
              charm: carriedCharm,
              isAdmin: room.adminIds.includes(user.id),
              isMuted: false,
              isSpeaking: true,
            };
          }
          return s;
        });

        const updatedRoom: VoiceRoom = {
          ...room,
          participantCharms: nextParticipantCharms,
          raisedHandUids: (room.raisedHandUids ?? []).filter((u) => u !== user.uid),
          seats: updatedSeats,
          messages: [
            ...room.messages,
            {
              id: `sys-${Date.now()}`,
              senderId: 'system',
              senderName: 'System',
              senderAvatar: user.avatar,
              text: existingSeat
                ? `${user.name} moved to Mic #${targetSeat.seatNumber}`
                : `${user.name} joined Mic #${targetSeat.seatNumber}`,
              timestamp: formatTimeNow(),
              type: 'system',
            },
          ],
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleLeaveMic = (roomId: string) => {
    if (!user) return;
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const mySeat = room.seats.find((s) => s.occupantId === user.id);
        if (!mySeat || mySeat.isHost) return room;

        const preservedCharm = Math.max(
          room.participantCharms?.[user.id] ?? 0,
          mySeat.charm ?? 0
        );
        const nextParticipantCharms: Record<string, number> = {
          ...(room.participantCharms ?? {}),
          [user.id]: preservedCharm,
        };

        const updatedRoom: VoiceRoom = {
          ...room,
          participantCharms: nextParticipantCharms,
          seats: room.seats.map((s) =>
            s.occupantId === user.id
              ? {
                  ...s,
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
                }
              : s
          ),
          messages: [
            ...room.messages,
            {
              id: `sys-${Date.now()}`,
              senderId: 'system',
              senderName: 'System',
              senderAvatar: user.avatar,
              text: `${user.name} stepped down from the mic`,
              timestamp: formatTimeNow(),
              type: 'system',
            },
          ],
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleToggleMute = (roomId: string) => {
    if (!user) return;
    if (user.isMuted) {
      showOfflineNotice('Your account is muted by moderation.');
      return;
    }
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const updatedRoom: VoiceRoom = {
          ...room,
          seats: room.seats.map((s) =>
            s.occupantId === user.id
              ? { ...s, isMuted: !s.isMuted, isSpeaking: s.isMuted }
              : s
          ),
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleToggleAdmin = (roomId: string, participantId: string) => {
    if (!user) return;
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const exists = room.adminIds.includes(participantId);
        const participant = room.participants.find((p) => p.id === participantId);
        const nextAdmins = exists
          ? room.adminIds.filter((id) => id !== participantId)
          : [...room.adminIds, participantId];
        const nextAdminAuthUids = Array.from(
          new Set(
            nextAdmins
              .map((admId) => {
                const p = room.participants.find((part) => part.id === admId);
                const dir = uidDirectory.find(
                  (d) => d.uid === (p?.uid || admId.replace(/^usr-/, ''))
                );
                return dir?.authUid;
              })
              .filter((v): v is string => Boolean(v))
          )
        );

        const updatedRoom: VoiceRoom = {
          ...room,
          adminIds: nextAdmins,
          adminAuthUids: nextAdminAuthUids,
          seats: room.seats.map((s) =>
            s.occupantId === participantId ? { ...s, isAdmin: !exists } : s
          ),
          messages: participant
            ? [
                ...room.messages,
                {
                  id: `adm-${Date.now()}`,
                  senderId: 'system',
                  senderName: 'System',
                  senderAvatar: user.avatar,
                  text: exists
                    ? `${participant.name} removed from Room Admin`
                    : `${participant.name} is now a Room Admin`,
                  timestamp: formatTimeNow(),
                  type: 'system',
                },
              ]
            : room.messages,
        };
        if (firebaseAuthUid && updatedRoom.hostAuthUid === firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'full' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleAdminSeatParticipant = (
    roomId: string,
    participantId: string,
    preferredSeat?: number
  ) => {
    if (!user) return;
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const participant = room.participants.find((p) => p.id === participantId);
        if (!participant) return room;
        const openSeat =
          (preferredSeat
            ? room.seats.find((s) => s.seatNumber === preferredSeat && !s.occupantId && !s.isLocked)
            : undefined) || room.seats.find((s) => !s.occupantId && !s.isLocked);
        if (!openSeat) return room;

        const existingParticipantSeat = room.seats.find(
          (s) => s.occupantId === participant.id
        );
        const directGiftCharmFallback = room.messages.reduce((sum, msg) => {
          if (msg.type === 'gift' && msg.gift && msg.gift.recipientName === participant.name) {
            return sum + msg.gift.coins;
          }
          return sum;
        }, 0);
        const carriedCharm = Math.max(
          existingParticipantSeat?.charm ?? 0,
          room.participantCharms?.[participant.id] ?? 0,
          directGiftCharmFallback
        );
        const nextParticipantCharms: Record<string, number> = {
          ...(room.participantCharms ?? {}),
          [participant.id]: carriedCharm,
        };

        const updatedRoom: VoiceRoom = {
          ...room,
          participantCharms: nextParticipantCharms,
          raisedHandUids: (room.raisedHandUids ?? []).filter((u) => u !== participant.uid),
          seats: room.seats.map((s) => {
            if (existingParticipantSeat && s.seatNumber === existingParticipantSeat.seatNumber) {
              return {
                ...s,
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
            }
            if (s.seatNumber === openSeat.seatNumber) {
              return {
                ...s,
                occupantId: participant.id,
                occupantUid: participant.uid,
                occupantName: participant.name,
                occupantAvatar: participant.avatar,
                occupantVipLevel: participant.vipLevel ?? 0,
                charm: carriedCharm,
                isAdmin: room.adminIds.includes(participant.id),
                isMuted: false,
                isSpeaking: true,
              };
            }
            return s;
          }),
          messages: [
            ...room.messages,
            {
              id: `inv-${Date.now()}`,
              senderId: 'system',
              senderName: 'System',
              senderAvatar: user.avatar,
              text: `${participant.name} invited to Mic #${openSeat.seatNumber}`,
              timestamp: formatTimeNow(),
              type: 'system',
            },
          ],
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleAdminMuteSeat = (roomId: string, seatNumber: number) => {
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const updatedRoom: VoiceRoom = {
          ...room,
          seats: room.seats.map((s) =>
            s.seatNumber === seatNumber
              ? { ...s, isMuted: !s.isMuted, isSpeaking: s.isMuted }
              : s
          ),
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleAdminKickSeat = (roomId: string, seatNumber: number) => {
    if (!user) return;
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const seat = room.seats.find((s) => s.seatNumber === seatNumber);
        if (!seat || seat.isHost || !seat.occupantName) return room;
        const nextParticipantCharms: Record<string, number> = {
          ...(room.participantCharms ?? {}),
        };
        if (seat.occupantId && (seat.charm ?? 0) > 0) {
          nextParticipantCharms[seat.occupantId] = Math.max(
            nextParticipantCharms[seat.occupantId] ?? 0,
            seat.charm ?? 0
          );
        }
        const updatedRoom: VoiceRoom = {
          ...room,
          participantCharms: nextParticipantCharms,
          seats: room.seats.map((s) =>
            s.seatNumber === seatNumber
              ? {
                  ...s,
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
                }
              : s
          ),
          messages: [
            ...room.messages,
            {
              id: `kick-${Date.now()}`,
              senderId: 'system',
              senderName: 'System',
              senderAvatar: user.avatar,
              text: `${seat.occupantName} removed from Mic #${seatNumber}`,
              timestamp: formatTimeNow(),
              type: 'system',
            },
          ],
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleAdminToggleLockSeat = (roomId: string, seatNumber: number) => {
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const updatedRoom: VoiceRoom = {
          ...room,
          seats: room.seats.map((s) =>
            s.seatNumber === seatNumber && !s.isHost
              ? { ...s, isLocked: !s.isLocked }
              : s
          ),
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleToggleBossMode = (roomId: string) => {
    setRooms((prev) => {
      const next = prev.map((room) =>
        room.id === roomId ? { ...room, bossMode: !room.bossMode } : room
      );
      if (firebaseAuthUid) {
        const updated = next.find((r) => r.id === roomId);
        if (updated) {
          void syncRoomToFirestore(updated, firebaseAuthUid, { scope: 'admin_settings' }).catch(() => {});
        }
      }
      return next;
    });
  };

  const handleUpdateAnnouncement = (roomId: string, text: string) => {
    setRooms((prev) => {
      const next = prev.map((room) =>
        room.id === roomId ? { ...room, announcement: text || undefined } : room
      );
      if (firebaseAuthUid) {
        const updated = next.find((r) => r.id === roomId);
        if (updated) {
          void syncRoomToFirestore(updated, firebaseAuthUid, { scope: 'admin_settings' }).catch(() => {});
        }
      }
      return next;
    });
  };

  const handleToggleRaiseHand = (roomId: string) => {
    if (!user) return;
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const current = room.raisedHandUids ?? [];
        const hasRaised = current.includes(user.uid);
        const nextRaised = hasRaised
          ? current.filter((u) => u !== user.uid)
          : [...current, user.uid].slice(-50);
        const updatedRoom: VoiceRoom = {
          ...room,
          raisedHandUids: nextRaised,
          messages: !hasRaised
            ? [
                ...room.messages,
                {
                  id: `hand-${Date.now()}`,
                  senderId: 'system',
                  senderName: 'System',
                  senderAvatar: user.avatar,
                  text: `✋ ${user.name} raised hand to request a stage seat`,
                  timestamp: formatTimeNow(),
                  type: 'system',
                },
              ]
            : room.messages,
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'listeners' }).catch(
            () => {}
          );
        }
        return updatedRoom;
      })
    );
  };

  const recordAdminAction = (
    action: string,
    target: string,
    category: AdminActivityEntry['category']
  ) => {
    if (!user) return;
    const entry: AdminActivityEntry = {
      id: `adm-act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      adminUid: user.uid,
      adminName: user.name,
      action,
      target,
      category,
      createdAt: formatIsoTimestampNow(),
    };
    setAdminActivities((prev) => [entry, ...prev].slice(0, 150));
  };

  const handleToggleCoinSeller = (targetUid: string) => {
    setUidDirectory((prev) => {
      const next = prev.map((entry) =>
        entry.uid === targetUid ? { ...entry, isCoinSeller: !entry.isCoinSeller } : entry
      );
      saveUidDirectory(next);
      return next;
    });
    if (user && user.uid === targetUid) {
      setUser((prev) => (prev ? { ...prev, isCoinSeller: !prev.isCoinSeller } : prev));
    }
    recordAdminAction('Toggled Coin Seller Status', `UID ${targetUid}`, 'user');
  };

  const handleToggleVerifyUser = (targetUid: string) => {
    setUidDirectory((prev) => {
      const next = prev.map((entry) =>
        entry.uid === targetUid ? { ...entry, isVerified: !entry.isVerified } : entry
      );
      saveUidDirectory(next);
      return next;
    });
    if (user && user.uid === targetUid) {
      setUser((prev) => (prev ? { ...prev, isVerified: !prev.isVerified } : prev));
    }
    recordAdminAction('Toggled User Verification', `UID ${targetUid}`, 'user');
  };

  const handleToggleBlockUser = (targetUid: string, reason = 'Moderation block') => {
    const dirTarget = uidDirectory.find((u) => u.uid === targetUid);
    const nextBlocked = !dirTarget?.isBlocked;
    setUidDirectory((prev) => {
      const next = prev.map((entry) =>
        entry.uid === targetUid ? { ...entry, isBlocked: nextBlocked } : entry
      );
      saveUidDirectory(next);
      return next;
    });
    if (user && user.uid === targetUid) {
      setUser((prev) => (prev ? { ...prev, isBlocked: nextBlocked } : prev));
    }
    setBanHistory((prev) => [
      {
        id: `bh-${Date.now()}`,
        targetUid,
        targetName: dirTarget?.name || `UID ${targetUid}`,
        action: nextBlocked ? 'block' : 'unblock',
        reason,
        adminUid: user?.uid || OFFICIAL_RECHARGE_UID,
        adminName: user?.name || 'Admin',
        createdAt: formatIsoTimestampNow(),
      },
      ...prev,
    ]);
    recordAdminAction(nextBlocked ? 'Blocked User' : 'Unblocked User', `UID ${targetUid}`, 'security');
  };

  const handleToggleBanUser = (targetUid: string, reason = 'Policy violation') => {
    const dirTarget = uidDirectory.find((u) => u.uid === targetUid);
    const nextBanned = !dirTarget?.isBanned;
    setUidDirectory((prev) => {
      const next = prev.map((entry) =>
        entry.uid === targetUid
          ? { ...entry, isBanned: nextBanned, banReason: nextBanned ? reason : undefined }
          : entry
      );
      saveUidDirectory(next);
      return next;
    });
    if (user && user.uid === targetUid) {
      setUser((prev) =>
        prev ? { ...prev, isBanned: nextBanned, banReason: nextBanned ? reason : undefined } : prev
      );
    }
    setBanHistory((prev) => [
      {
        id: `bh-${Date.now()}`,
        targetUid,
        targetName: dirTarget?.name || `UID ${targetUid}`,
        action: nextBanned ? 'ban' : 'unban',
        reason,
        adminUid: user?.uid || OFFICIAL_RECHARGE_UID,
        adminName: user?.name || 'Admin',
        createdAt: formatIsoTimestampNow(),
      },
      ...prev,
    ]);
    recordAdminAction(nextBanned ? 'Banned User' : 'Unbanned User', `UID ${targetUid}`, 'security');
  };

  const handleToggleMuteUser = (
    targetUid: string,
    reason = 'Moderation mute',
    duration = '24 Hours'
  ) => {
    const dirTarget = uidDirectory.find((u) => u.uid === targetUid);
    const nextMuted = !dirTarget?.isMuted;
    setUidDirectory((prev) => {
      const next = prev.map((entry) =>
        entry.uid === targetUid ? { ...entry, isMuted: nextMuted } : entry
      );
      saveUidDirectory(next);
      return next;
    });
    if (user && user.uid === targetUid) {
      setUser((prev) => (prev ? { ...prev, isMuted: nextMuted } : prev));
    }
    if (nextMuted) {
      setRooms((prev) =>
        prev.map((room) => {
          const hasSeated = room.seats.some(
            (s) => s.occupantUid === targetUid || s.occupantId === `usr-${targetUid}`
          );
          if (!hasSeated) return room;
          const updatedRoom: VoiceRoom = {
            ...room,
            seats: room.seats.map((s) =>
              s.occupantUid === targetUid || s.occupantId === `usr-${targetUid}`
                ? { ...s, isMuted: true, isSpeaking: false }
                : s
            ),
          };
          if (firebaseAuthUid) {
            void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
          }
          return updatedRoom;
        })
      );
    }
    setBanHistory((prev) => [
      {
        id: `bh-${Date.now()}`,
        targetUid,
        targetName: dirTarget?.name || `UID ${targetUid}`,
        action: nextMuted ? 'mute' : 'unmute',
        reason,
        duration: nextMuted ? duration : undefined,
        adminUid: user?.uid || OFFICIAL_RECHARGE_UID,
        adminName: user?.name || 'Admin',
        createdAt: formatIsoTimestampNow(),
      },
      ...prev,
    ]);
    recordAdminAction(nextMuted ? 'Muted User' : 'Unmuted User', `UID ${targetUid}`, 'security');
  };

  const handleToggleSuspendUser = (
    targetUid: string,
    reason = 'Suspended by moderation',
    duration = '7 Days'
  ) => {
    const dirTarget = uidDirectory.find((u) => u.uid === targetUid);
    const nextSuspended = !dirTarget?.isSuspended;
    setUidDirectory((prev) => {
      const next = prev.map((entry) =>
        entry.uid === targetUid
          ? {
              ...entry,
              isSuspended: nextSuspended,
              suspendReason: nextSuspended ? reason : undefined,
              suspendUntil: nextSuspended ? duration : undefined,
            }
          : entry
      );
      saveUidDirectory(next);
      return next;
    });
    if (user && user.uid === targetUid) {
      setUser((prev) =>
        prev
          ? {
              ...prev,
              isSuspended: nextSuspended,
              suspendReason: nextSuspended ? reason : undefined,
              suspendUntil: nextSuspended ? duration : undefined,
            }
          : prev
      );
    }
    if (nextSuspended) {
      setRooms((prev) =>
        prev.map((room) => {
          const isOccupied = room.seats.some(
            (s) => !s.isHost && (s.occupantUid === targetUid || s.occupantId === `usr-${targetUid}`)
          );
          const inParticipants = room.participants.some((p) => p.uid === targetUid);
          if (!isOccupied && !inParticipants) return room;
          const updatedRoom: VoiceRoom = {
            ...room,
            participants: room.participants.filter((p) => p.uid !== targetUid),
            seats: room.seats.map((s) =>
              !s.isHost && (s.occupantUid === targetUid || s.occupantId === `usr-${targetUid}`)
                ? {
                    ...s,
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
                  }
                : s
            ),
          };
          if (firebaseAuthUid) {
            void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
          }
          return updatedRoom;
        })
      );
    }
    setBanHistory((prev) => [
      {
        id: `bh-${Date.now()}`,
        targetUid,
        targetName: dirTarget?.name || `UID ${targetUid}`,
        action: nextSuspended ? 'suspend' : 'unsuspend',
        reason,
        duration: nextSuspended ? duration : undefined,
        adminUid: user?.uid || OFFICIAL_RECHARGE_UID,
        adminName: user?.name || 'Admin',
        createdAt: formatIsoTimestampNow(),
      },
      ...prev,
    ]);
    recordAdminAction(
      nextSuspended ? `Suspended Account (${duration})` : 'Unsuspended Account',
      `UID ${targetUid}`,
      'security'
    );
  };

  const handleAdminKickUserEverywhere = (
    targetUid: string,
    roomId?: string,
    reason = 'Kicked from voice room'
  ) => {
    const dirTarget = uidDirectory.find((u) => u.uid === targetUid);
    const targetName = dirTarget?.name || `UID ${targetUid}`;
    setRooms((prev) =>
      prev.map((room) => {
        if (roomId && room.id !== roomId) return room;
        const onSeat = room.seats.some(
          (s) => !s.isHost && (s.occupantUid === targetUid || s.occupantId === `usr-${targetUid}`)
        );
        const inParticipants = room.participants.some((p) => p.uid === targetUid);
        if (!onSeat && !inParticipants && !roomId) return room;
        const updatedRoom: VoiceRoom = {
          ...room,
          participants: room.participants.filter((p) => p.uid !== targetUid),
          listenersCount: Math.max(0, room.listenersCount - (inParticipants ? 1 : 0)),
          seats: room.seats.map((s) =>
            !s.isHost && (s.occupantUid === targetUid || s.occupantId === `usr-${targetUid}`)
              ? {
                  ...s,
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
                }
              : s
          ),
          messages: [
            ...room.messages,
            {
              id: `adm-kick-${Date.now()}`,
              senderId: 'system',
              senderName: 'System',
              senderAvatar: user?.avatar || 'gold-crown',
              text: `${targetName} was kicked from the room by Admin`,
              timestamp: formatTimeNow(),
              type: 'system',
            },
          ],
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'seats' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
    if (user && user.uid === targetUid && activeRoomId && (!roomId || activeRoomId === roomId)) {
      setActiveRoomId(null);
      setIsRoomMinimized(false);
    }
    setBanHistory((prev) => [
      {
        id: `bh-${Date.now()}`,
        targetUid,
        targetName,
        action: 'kick',
        reason,
        adminUid: user?.uid || OFFICIAL_RECHARGE_UID,
        adminName: user?.name || 'Admin',
        createdAt: formatIsoTimestampNow(),
      },
      ...prev,
    ]);
    recordAdminAction('Kicked User from Room', `${targetName} (UID ${targetUid})`, 'room');
  };

  const handleAdminToggleRoomModerator = (
    roomId: string,
    targetUid: string,
    targetName?: string
  ) => {
    const cleanUid = targetUid.trim().replace(/^usr-/, '');
    if (!cleanUid) return;
    const participantId = `usr-${cleanUid}`;
    const dirTarget = uidDirectory.find((u) => u.uid === cleanUid);
    const displayName = targetName || dirTarget?.name || `UID ${cleanUid}`;

    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const exists = room.adminIds.includes(participantId);
        const nextAdmins = exists
          ? room.adminIds.filter((id) => id !== participantId)
          : [...room.adminIds, participantId];
        const nextAdminAuthUids = Array.from(
          new Set(
            nextAdmins
              .map((admId) => {
                const rawUid = admId.replace(/^usr-/, '');
                const dir = uidDirectory.find((d) => d.uid === rawUid);
                return dir?.authUid;
              })
              .filter((v): v is string => Boolean(v))
          )
        );
        const updatedRoom: VoiceRoom = {
          ...room,
          adminIds: nextAdmins,
          adminAuthUids: nextAdminAuthUids,
          seats: room.seats.map((s) =>
            s.occupantUid === cleanUid || s.occupantId === participantId
              ? { ...s, isAdmin: !exists }
              : s
          ),
          messages: [
            ...room.messages,
            {
              id: `adm-mod-${Date.now()}`,
              senderId: 'system',
              senderName: 'System',
              senderAvatar: user?.avatar || 'gold-crown',
              text: exists
                ? `${displayName} removed from Room Moderators`
                : `${displayName} assigned as Room Moderator`,
              timestamp: formatTimeNow(),
              type: 'system',
            },
          ],
        };
        if (firebaseAuthUid && updatedRoom.hostAuthUid === firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'full' }).catch(() => {});
        }
        return updatedRoom;
      })
    );
    recordAdminAction('Updated Room Moderator', `${displayName} (${cleanUid}) in ${roomId}`, 'room');
  };

  const handleAdminMuteRoomSeat = (roomId: string, seatNumber: number) => {
    handleAdminMuteSeat(roomId, seatNumber);
    const room = rooms.find((r) => r.id === roomId);
    const seat = room?.seats.find((s) => s.seatNumber === seatNumber);
    recordAdminAction(
      seat?.isMuted ? 'Unmuted Room Mic' : 'Muted Room Mic',
      `${seat?.occupantName || `Mic #${seatNumber}`} in ${room?.name || roomId}`,
      'room'
    );
  };

  const handleAdminKickRoomSeat = (roomId: string, seatNumber: number) => {
    const room = rooms.find((r) => r.id === roomId);
    const seat = room?.seats.find((s) => s.seatNumber === seatNumber);
    handleAdminKickSeat(roomId, seatNumber);
    if (seat?.occupantUid) {
      setBanHistory((prev) => [
        {
          id: `bh-${Date.now()}`,
          targetUid: seat.occupantUid as string,
          targetName: seat.occupantName || `UID ${seat.occupantUid}`,
          action: 'kick',
          reason: `Kicked from Mic #${seatNumber} in ${room?.name || roomId}`,
          adminUid: user?.uid || OFFICIAL_RECHARGE_UID,
          adminName: user?.name || 'Admin',
          createdAt: formatIsoTimestampNow(),
        },
        ...prev,
      ]);
      recordAdminAction(
        'Kicked User Off Mic',
        `${seat.occupantName || seat.occupantUid} in ${room?.name || roomId}`,
        'room'
      );
    }
  };

  const handleAdjustUserBalance = (
    targetUid: string,
    deltaCoins: number,
    deltaDiamonds: number,
    note: string
  ) => {
    setUidDirectory((prev) => {
      const exists = prev.some((u) => u.uid === targetUid);
      const next = exists
        ? prev.map((entry) =>
            entry.uid === targetUid
              ? {
                  ...entry,
                  coins: Math.max(0, (entry.coins || 0) + deltaCoins),
                  diamonds: Math.max(0, (entry.diamonds || 0) + deltaDiamonds),
                }
              : entry
          )
        : prev;
      saveUidDirectory(next);
      return next;
    });
    if (user && user.uid === targetUid) {
      setUser((prev) =>
        prev
          ? {
              ...prev,
              coins: Math.max(0, prev.coins + deltaCoins),
              diamonds: Math.max(0, prev.diamonds + deltaDiamonds),
            }
          : prev
      );
    }
    if (deltaCoins !== 0 || deltaDiamonds !== 0) {
      const dirMatch = uidDirectory.find((u) => u.uid === targetUid);
      const tx: RechargeRecord = {
        id: `adm-adj-${Date.now()}`,
        fromUid: user?.uid || OFFICIAL_RECHARGE_UID,
        toUid: targetUid,
        toName: dirMatch?.name || `UID ${targetUid}`,
        amount: Math.abs(deltaCoins || deltaDiamonds),
        creditType: deltaDiamonds !== 0 && deltaCoins === 0 ? 'diamonds' : 'recharge',
        time: formatTimeNow(),
      };
      setRechargeHistory((prev) => [tx, ...prev].slice(0, 200));
    }
    recordAdminAction(
      `Adjusted Balance (${deltaCoins >= 0 ? '+' : ''}${deltaCoins} coins, ${
        deltaDiamonds >= 0 ? '+' : ''
      }${deltaDiamonds} 💎)`,
      `UID ${targetUid} (${note})`,
      'finance'
    );
  };

  const handleAddAdmin = (payload: {
    uid: string;
    name: string;
    role: AdminRole;
    permissions: AdminPermission[];
  }): { ok: boolean; message: string } => {
    if (user?.uid !== OFFICIAL_RECHARGE_UID) {
      return { ok: false, message: `Only Super Admin (${OFFICIAL_RECHARGE_UID}) can add admins.` };
    }
    if (adminRecords.some((a) => a.uid === payload.uid)) {
      return { ok: false, message: `UID ${payload.uid} is already an admin.` };
    }
    const safeRole: AdminRole =
      payload.role === 'Super Admin' && payload.uid !== OFFICIAL_RECHARGE_UID
        ? 'Moderator'
        : payload.role;
    const dirMatch = uidDirectory.find((u) => u.uid === payload.uid);
    const nextAdmin: AdminRecord = {
      uid: payload.uid,
      name: payload.name,
      avatar: dirMatch?.avatar || 'gold-crown',
      role: safeRole,
      permissions: payload.permissions,
      addedByUid: user?.uid || OFFICIAL_RECHARGE_UID,
      createdAt: formatIsoTimestampNow(),
    };
    setAdminRecords((prev) => [nextAdmin, ...prev]);
    recordAdminAction(`Added ${safeRole}`, `${payload.name} (${payload.uid})`, 'admin');
    return { ok: true, message: `Added ${payload.name} as ${safeRole}.` };
  };

  const handleRemoveAdmin = (targetUid: string): { ok: boolean; message: string } => {
    if (targetUid === OFFICIAL_RECHARGE_UID) {
      return { ok: false, message: 'Cannot remove Official Root Super Admin.' };
    }
    setAdminRecords((prev) => prev.filter((a) => a.uid !== targetUid));
    recordAdminAction('Removed Admin', `UID ${targetUid}`, 'admin');
    return { ok: true, message: `Removed admin UID ${targetUid}.` };
  };

  const handleUpdateAdminPermissions = (targetUid: string, permissions: AdminPermission[]) => {
    setAdminRecords((prev) =>
      prev.map((a) => (a.uid === targetUid ? { ...a, permissions } : a))
    );
    recordAdminAction('Updated Admin Permissions', `UID ${targetUid}`, 'admin');
  };

  const handleSavePackage = (pkg: RechargePackageItem) => {
    setRechargePackages((prev) => {
      const exists = prev.some((p) => p.id === pkg.id);
      return exists ? prev.map((p) => (p.id === pkg.id ? pkg : p)) : [pkg, ...prev];
    });
    recordAdminAction('Saved Recharge Package', `${pkg.name} ($${pkg.priceUsd})`, 'finance');
  };

  const handleTogglePackageActive = (pkgId: string) => {
    setRechargePackages((prev) =>
      prev.map((p) => (p.id === pkgId ? { ...p, active: !p.active } : p))
    );
    recordAdminAction('Toggled Package Availability', pkgId, 'finance');
  };

  const handleProcessHostSalary = (salaryId: string, nextStatus: 'approved' | 'paid') => {
    const existing = hostSalaries.find((s) => s.id === salaryId);
    const hostUidFromId = salaryId.startsWith('sal-') ? salaryId.slice(4) : '';
    const matchedRoom = rooms.find((r) => r.hostUid === hostUidFromId);
    const targetRecord: HostSalaryRecord = existing || {
      id: salaryId,
      hostUid: hostUidFromId,
      hostName: matchedRoom?.hostName || `Host ${hostUidFromId}`,
      avatar: matchedRoom?.hostAvatar || 'gold-crown',
      period: 'Current Cycle',
      charmEarned: 250_000,
      liveMinutes: 120,
      salaryCoins: 500_000,
      salaryUsd: 5,
      status: 'pending',
    };
    const updated: HostSalaryRecord = {
      ...targetRecord,
      status: nextStatus,
      paidAt: nextStatus === 'paid' ? formatIsoTimestampNow() : targetRecord.paidAt,
    };
    setHostSalaries((prev) => {
      const has = prev.some((s) => s.id === salaryId);
      return has ? prev.map((s) => (s.id === salaryId ? updated : s)) : [updated, ...prev];
    });
    if (nextStatus === 'paid' && targetRecord.hostUid) {
      handleAdjustUserBalance(
        targetRecord.hostUid,
        targetRecord.salaryCoins,
        0,
        'Host Salary Payout'
      );
    }
    recordAdminAction(
      nextStatus === 'paid' ? 'Paid Host Salary' : 'Approved Host Salary',
      `${updated.hostName} (${updated.hostUid})`,
      'finance'
    );
  };

  const handleAddGift = (giftPayload: Omit<GiftItem, 'id'>) => {
    const newGift: GiftItem = {
      ...giftPayload,
      id: `gift-${Date.now()}`,
      isActive: true,
    };
    setManagedGifts((prev) => [newGift, ...prev]);
    recordAdminAction('Added Virtual Gift', `${newGift.name} (${newGift.coins} Coins)`, 'gift');
  };

  const handleUpdateGift = (updatedGift: GiftItem) => {
    setManagedGifts((prev) => prev.map((g) => (g.id === updatedGift.id ? updatedGift : g)));
    recordAdminAction('Updated Virtual Gift', `${updatedGift.name} (${updatedGift.coins} Coins)`, 'gift');
  };

  const handleDeleteGift = (giftId: string) => {
    const found = managedGifts.find((g) => g.id === giftId);
    setManagedGifts((prev) => prev.filter((g) => g.id !== giftId));
    recordAdminAction('Deleted Virtual Gift', found?.name || giftId, 'gift');
  };

  const handleSubmitReport = (payload: {
    targetType: 'user' | 'room';
    targetId: string;
    targetName: string;
    reason: string;
  }) => {
    if (!user) return;
    const nextReport: ModerationReport = {
      id: `rep-${Date.now()}`,
      reporterUid: user.uid,
      reporterName: user.name,
      targetType: payload.targetType,
      targetId: payload.targetId,
      targetName: payload.targetName,
      reason: payload.reason,
      createdAt: formatTimeNow(),
      status: 'open',
    };
    setReports((prev) => [nextReport, ...prev]);
  };

  const handleResolveReport = (
    reportId: string,
    action:
      | 'resolve'
      | 'block'
      | 'ban'
      | 'mute'
      | 'kick'
      | 'suspend'
      | 'close_room'
      | 'delete_room' = 'resolve'
  ) => {
    const targetRep = reports.find((r) => r.id === reportId);
    setReports((prev) =>
      prev.map((rep) => (rep.id === reportId ? { ...rep, status: 'resolved' } : rep))
    );
    if (targetRep) {
      if (action === 'block' && targetRep.targetType === 'user') {
        handleToggleBlockUser(targetRep.targetId, targetRep.reason);
      } else if (action === 'ban' && targetRep.targetType === 'user') {
        handleToggleBanUser(targetRep.targetId, targetRep.reason);
      } else if (action === 'mute' && targetRep.targetType === 'user') {
        handleToggleMuteUser(targetRep.targetId, targetRep.reason);
      } else if (action === 'kick' && targetRep.targetType === 'user') {
        handleAdminKickUserEverywhere(targetRep.targetId, targetRep.roomId, targetRep.reason);
      } else if (action === 'suspend' && targetRep.targetType === 'user') {
        handleToggleSuspendUser(targetRep.targetId, targetRep.reason, '7 Days');
      } else if (action === 'close_room' && targetRep.targetType === 'room') {
        handleCloseRoom(targetRep.targetId);
      } else if (action === 'delete_room' && targetRep.targetType === 'room') {
        handleDeleteRoom(targetRep.targetId);
      }
      recordAdminAction(`Report ${action}`, `${targetRep.targetName} (${targetRep.targetId})`, 'security');
    }
  };

  const handleHandleFraudAlert = (
    alert: FraudAlertItem,
    action: 'dismiss' | 'ban' | 'mute' | 'kick' | 'suspend'
  ) => {
    if (action === 'dismiss') {
      setDismissedFraudIds((prev) => Array.from(new Set([...prev, alert.id])));
      recordAdminAction('Dismissed Alert', `${alert.ruleTitle} (${alert.uid})`, 'security');
      return;
    }
    if (action === 'mute') {
      handleToggleMuteUser(alert.uid, alert.ruleTitle);
    } else if (action === 'kick') {
      handleAdminKickUserEverywhere(alert.uid, alert.roomId, alert.ruleTitle);
    } else if (action === 'suspend') {
      handleToggleSuspendUser(alert.uid, alert.ruleTitle, '7 Days');
    } else {
      handleToggleBanUser(alert.uid, alert.ruleTitle);
    }
    setDismissedFraudIds((prev) => Array.from(new Set([...prev, alert.id])));
  };

  const handleUnblockUid = (targetUid: string) => {
    if (!user) return;
    handleUpdateProfile({
      blockedUids: (user.blockedUids ?? []).filter((u) => u !== targetUid),
    });
  };

  const handleDeleteAccount = async () => {
    if (firebaseAuthUid && user) {
      await deleteUserAccountFromFirestore(firebaseAuthUid, user.uid).catch(() => {});
    }
    setShowSettingsModal(false);
    setShowAdminModal(false);
    await handleLogout();
  };

  const handleSendRoomMessage = (roomId: string, text: string) => {
    if (!user) return;
    if (user.isMuted || user.isSuspended || user.isBanned) {
      showOfflineNotice('Your account is muted by moderation and cannot send chat messages.');
      return;
    }
    markTaskProgress('gift');
    const targetRoom = rooms.find((r) => r.id === roomId);
    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: user.id,
      senderUid: user.uid,
      senderName: user.name,
      senderAvatar: user.avatar,
      senderVipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
      senderFamilyName: user.familyName,
      senderFamilyColor: user.familyColor,
      text,
      timestamp: formatTimeNow(),
      type: 'chat',
    };
    setRooms((prev) =>
      prev.map((room) =>
        room.id === roomId ? { ...room, messages: [...room.messages, newMsg] } : room
      )
    );
    if (firebaseAuthUid && targetRoom?.hostAuthUid) {
      void sendRoomMessageToFirestore(roomId, newMsg, firebaseAuthUid).catch(() => {});
    }
  };

  const handleClearRoomChat = (roomId: string) => {
    if (!user) return;
    clearedRoomChatAtRef.current[roomId] = Date.now();
    const targetRoom = rooms.find((r) => r.id === roomId);
    const canDeleteInCloud =
      targetRoom &&
      (targetRoom.hostId === user.id ||
        targetRoom.hostUid === user.uid ||
        targetRoom.adminIds.includes(user.id));

    setRooms((prev) =>
      prev.map((room) => (room.id === roomId ? { ...room, messages: [] } : room))
    );

    if (firebaseAuthUid && canDeleteInCloud) {
      void clearRoomMessagesInFirestore(roomId).catch(() => {});
    }
  };

  const handleClearDirectThread = (threadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, messages: [] } : t))
    );
  };

  const handleSendGift = (
    roomId: string,
    gift: GiftItem,
    recipientName: string,
    quantity = 1
  ): { ok: boolean; luckyMultiplier?: number; luckyWinCoins?: number } => {
    const qty = Math.max(1, quantity);
    const totalCost = gift.coins * qty;
    if (!requireNetOnline('Net off hai! Internet on karein tab gift aur coins send honge.')) {
      return { ok: false };
    }
    if (!user || user.coins < totalCost) return { ok: false };
    markTaskProgress('gift');

    let bestMultiplier = 0;
    let luckyWinCoins = 0;
    const isLuckyGift =
      gift.category === 'lucky' ||
      Boolean(gift.isLuckyRebate) ||
      Boolean(gift.maxMultiplier) ||
      gift.id === 'lucky-package';
    if (isLuckyGift) {
      for (let i = 0; i < qty; i++) {
        const r = Math.random();
        let mult = 0;
        if (r < 0.945) {
          mult = 0;
        } else if (r < 0.978) {
          mult = 10;
        } else if (r < 0.991) {
          mult = 20;
        } else if (r < 0.9965) {
          mult = 50;
        } else if (r < 0.9992) {
          mult = 100;
        } else {
          mult = gift.maxMultiplier || 700;
        }
        if (mult > bestMultiplier) bestMultiplier = mult;
        if (mult > 0) luckyWinCoins += gift.coins * mult;
      }
    }

    const diamondGain = totalCost;
    const charmGain = totalCost;
    const nextTotalSent = (user.totalSentCoins ?? 0) + totalCost;
    const levelProgress = computeSenderLevelProgress(nextTotalSent);
    const newlyUnlocked = getNewlyUnlockedLevelRewards(
      levelProgress.level,
      user.claimedLevelRewards ?? []
    );
    const levelBonusCoins = newlyUnlocked.reduce((sum, b) => sum + b.rewardCoins, 0);
    const nextClaimedRewards = Array.from(
      new Set([...(user.claimedLevelRewards ?? []), ...newlyUnlocked.map((b) => b.toLevel)])
    );

    const targetRoom = rooms.find((r) => r.id === roomId);
    const isAllMode = recipientName === 'All';

    const resolveTargetMeta = (targetName: string) => {
      const seat = targetRoom?.seats.find((s) => s.occupantName === targetName);
      const participant = targetRoom?.participants.find((p) => p.name === targetName);
      const seatDerivedUid =
        seat?.occupantUid ||
        (seat?.occupantId?.startsWith('usr-') ? seat.occupantId.slice(4) : undefined);
      const dirByName = uidDirectory.find((entry) => entry.name === targetName);
      const resolvedUid =
        seatDerivedUid ||
        participant?.uid ||
        (targetRoom?.hostName === targetName ? targetRoom.hostUid : undefined) ||
        dirByName?.uid;
      const dirEntry = uidDirectory.find(
        (entry) => (resolvedUid && entry.uid === resolvedUid) || entry.name === targetName
      );
      const resolvedAuthUid =
        dirEntry?.authUid ||
        (targetRoom?.hostName === targetName || (resolvedUid && resolvedUid === targetRoom?.hostUid)
          ? targetRoom?.hostAuthUid
          : undefined);
      return {
        name: targetName,
        uid: resolvedUid,
        authUid: resolvedAuthUid,
      };
    };

    const seatedNames =
      targetRoom?.seats
        .filter((s) => Boolean(s.occupantName))
        .map((s) => s.occupantName as string) || [];
    const recipientTargets = isAllMode
      ? Array.from(new Set(seatedNames.length > 0 ? seatedNames : [targetRoom?.hostName || user.name]))
      : [recipientName];
    const resolvedTargets = recipientTargets.map((name) => resolveTargetMeta(name));
    const perRecipientCharm = Math.max(1, Math.floor(charmGain / Math.max(1, resolvedTargets.length)));
    const perRecipientDiamond = Math.max(1, Math.floor(diamondGain / Math.max(1, resolvedTargets.length)));

    const activeCycleKey = getCurrent30DayCycleKey();
    setUser((prev) => {
      if (!prev) return prev;
      const includesSelf = resolvedTargets.some(
        (t) => (t.uid && t.uid === prev.uid) || t.name === prev.name
      );
      return {
        ...prev,
        coins: Math.max(0, prev.coins - totalCost + luckyWinCoins + levelBonusCoins),
        diamonds: includesSelf ? (prev.diamonds ?? 0) + perRecipientDiamond : prev.diamonds ?? 0,
        charm: includesSelf ? (prev.charm ?? 0) + perRecipientCharm : prev.charm ?? 0,
        totalSentCoins: (prev.totalSentCoins ?? 0) + totalCost,
        level: levelProgress.level,
        xp: levelProgress.xpPercent,
        claimedLevelRewards: nextClaimedRewards,
        sendingCycleKey: activeCycleKey,
      };
    });

    if (newlyUnlocked.length > 0) {
      const topUnlock = newlyUnlocked[newlyUnlocked.length - 1];
      setLevelRewardToast({ level: topUnlock.toLevel, rewardCoins: levelBonusCoins });
      setTimeout(() => setLevelRewardToast(null), 5000);
    }

    const primaryMeta = resolvedTargets[0];
    const resolvedRecipientUid = primaryMeta?.uid;

    setUidDirectory((prev) =>
      prev.map((entry) => {
        const matched = resolvedTargets.some(
          (t) => (t.uid && t.uid === entry.uid) || t.name === entry.name
        );
        return matched
          ? {
              ...entry,
              diamonds: (entry.diamonds ?? 0) + perRecipientDiamond,
              charm: (entry.charm ?? 0) + perRecipientCharm,
            }
          : entry;
      })
    );

    if (firebaseAuthUid) {
      resolvedTargets.forEach((target) => {
        const isSelfTarget =
          (target.uid && target.uid === user.uid) ||
          target.name === user.name ||
          (target.authUid && target.authUid === firebaseAuthUid);
        if (isSelfTarget || !target.uid) return;
        const targetUid = target.uid;
        void (async () => {
          try {
            let targetAuthUid = target.authUid;
            if (!targetAuthUid) {
              const remotePublic = await fetchPublicUserByYamiUid(targetUid);
              targetAuthUid = remotePublic?.authUid;
            }
            if (!targetAuthUid || targetAuthUid === firebaseAuthUid) return;
            const giftCreditId = `gift_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
            await sendRechargeToFirestore({
              id: giftCreditId,
              fromUid: user.uid,
              fromAuthUid: firebaseAuthUid,
              toUid: targetUid,
              toAuthUid: targetAuthUid,
              toName: target.name,
              amount: perRecipientDiamond,
              creditType: 'diamonds',
              time: formatTimeNow(),
            });
          } catch (err) {
            console.warn('Remote gift diamond credit warning:', err);
          }
        })();
      });
    }

    setWalletTransactions((prev) => [
      ...newlyUnlocked.map((b) => ({
        id: `wtx-lvl-${b.toLevel}-${Date.now()}`,
        title: `Level ${b.toLevel} Milestone Reward`,
        detail: `Unlocked Lv.${b.toLevel} (${formatMillionLabel(b.bracketSendRequired)} sent)`,
        deltaLabel: `+${b.rewardCoins.toLocaleString()} Coins`,
        time: formatTimeNow(),
      })),
      {
        id: `wtx-gift-${Date.now()}`,
        title: `Sent ${qty > 1 ? `${qty}x ` : ''}${gift.name}`,
        detail: `To ${isAllMode ? 'All Speakers' : recipientName} (+${diamondGain.toLocaleString()} 💎)`,
        deltaLabel: `-${totalCost.toLocaleString()} Coins`,
        time: formatTimeNow(),
      },
      ...prev,
    ]);

    awardFamilyHonorPoints(Math.max(100, Math.floor(totalCost / 10)));
    recordRoomContribution(roomId, totalCost);

    const treeBonusCoins = Math.max(1, Math.floor(totalCost * 0.05));
    const recipientKeysForTree = isAllMode
      ? Array.from(new Set(recipientTargets.filter(Boolean)))
      : [resolvedRecipientUid || recipientName];
    setCoinTreeState((prev) => {
      const base = normalizeCoinTreeState(prev);
      const newlyGifted = recipientKeysForTree.filter(
        (key) => key && !base.giftedRecipientsToday.includes(key)
      );
      const updatedRecipients = Array.from(
        new Set([...base.giftedRecipientsToday, ...newlyGifted])
      ).slice(0, 100);
      return {
        ...base,
        giftedRecipientsToday: updatedRecipients,
        progress: {
          ...base.progress,
          gifts_users: updatedRecipients.length,
          gifts_new_users: base.progress.gifts_new_users + newlyGifted.length,
          gift_coins: base.progress.gift_coins + totalCost,
        },
      };
    });

    const giftMsg: ChatMessage = {
      id: `gift-${Date.now()}`,
      senderId: user.id,
      senderUid: user.uid,
      senderName: user.name,
      senderAvatar: user.avatar,
      senderVipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
      senderFamilyName: user.familyName,
      senderFamilyColor: user.familyColor,
      text: `sent ${qty > 1 ? `${qty}x ` : ''}${gift.name} to ${isAllMode ? 'All Speakers' : recipientName}`,
      timestamp: formatTimeNow(),
      type: 'gift',
      gift: {
        id: gift.id,
        name: gift.name,
        emoji: gift.emoji,
        image: gift.image,
        coins: totalCost,
        quantity: qty,
        recipientName: isAllMode ? 'All' : recipientName,
        isLucky: isLuckyGift,
        luckyMultiplier: isLuckyGift ? bestMultiplier : undefined,
        luckyWinCoins: isLuckyGift ? luckyWinCoins : undefined,
      },
    };

    const thresholds = [100_000, 500_000, 1_500_000, 5_000_000];
    let rocketLaunchMsg: ChatMessage | null = null;

    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const prevLevel = room.rocketLevel ?? 1;
        let nextLevel = prevLevel;
        let nextProgress = (room.rocketProgress ?? 0) + totalCost;

        while (nextLevel < 5) {
          const target = thresholds[Math.min(nextLevel - 1, thresholds.length - 1)];
          if (nextProgress >= target) {
            nextProgress -= target;
            nextLevel += 1;
          } else {
            break;
          }
        }

        const extraMessages: ChatMessage[] = [giftMsg];
        if (nextLevel > prevLevel) {
          rocketLaunchMsg = {
            id: `rocket-${Date.now() + 1}`,
            senderId: 'system',
            senderName: 'System',
            senderAvatar: room.hostAvatar,
            text: `🚀 Rocket Lv.${nextLevel} launched! Fueled by ${user.name}!`,
            timestamp: formatTimeNow(),
            type: 'system',
          };
          extraMessages.push(rocketLaunchMsg);
        }

        const nextParticipantCharms: Record<string, number> = {
          ...(room.participantCharms ?? {}),
        };
        recipientTargets.forEach((targetName) => {
          const matchedSeat = room.seats.find((s) => s.occupantName === targetName);
          const matchedPart = room.participants.find((p) => p.name === targetName);
          const targetKey =
            matchedSeat?.occupantId ||
            matchedPart?.id ||
            (room.hostName === targetName ? room.hostId : undefined);
          if (targetKey) {
            const currentVal = Math.max(
              nextParticipantCharms[targetKey] ?? 0,
              matchedSeat?.charm ?? 0
            );
            nextParticipantCharms[targetKey] = currentVal + perRecipientCharm;
          }
        });

        const updatedSeats = room.seats.map((seat) =>
          seat.occupantName && recipientTargets.includes(seat.occupantName)
            ? {
                ...seat,
                charm: Math.max(
                  (seat.charm ?? 0) + perRecipientCharm,
                  seat.occupantId ? nextParticipantCharms[seat.occupantId] ?? 0 : 0
                ),
              }
            : seat
        );

        const updatedRoom: VoiceRoom = {
          ...room,
          rocketLevel: nextLevel,
          rocketProgress: nextProgress,
          coinTreeCoins: Math.max(0, Math.floor(room.coinTreeCoins ?? 0)) + treeBonusCoins,
          participantCharms: nextParticipantCharms,
          seats: updatedSeats,
          messages: [...room.messages, ...extraMessages],
        };

        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, { scope: 'gift' }).catch(() => {});
        }
        return updatedRoom;
      })
    );

    if (firebaseAuthUid) {
      void sendRoomMessageToFirestore(roomId, giftMsg, firebaseAuthUid).catch(() => {});
      if (rocketLaunchMsg) {
        void sendRoomMessageToFirestore(roomId, rocketLaunchMsg, firebaseAuthUid).catch(() => {});
      }
    }

    return {
      ok: true,
      luckyMultiplier: isLuckyGift ? bestMultiplier : undefined,
      luckyWinCoins: isLuckyGift ? luckyWinCoins : undefined,
    };
  };

  const handleCreateRoom = (payload: {
    name: string;
    topic: ExcludeAllCategory;
    country?: string;
    language?: string;
    isPrivate: boolean;
    password?: string;
    coverImage?: string;
  }) => {
    if (!user) return;
    if (!requireNetOnline('Net off hai! Internet on karein tab room create/join hoga.')) return;
    markTaskProgress('room');

    const resolvedRoomName = payload.name.trim();
    const nextRoomId = `room-${Date.now()}`;

    const initialSeats = buildInitialSeats(user.id, user.name, user.avatar).map((seat) =>
      seat.seatNumber === 1
        ? {
            ...seat,
            occupantUid: user.uid,
            occupantVipLevel:
              user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
            occupantFamilyName: user.familyName,
            occupantFamilyColor: user.familyColor,
          }
        : seat
    );

    const newRoom: VoiceRoom = {
      id: nextRoomId,
      name: resolvedRoomName,
      topic: payload.topic,
      country: payload.country || user.country || 'Global',
      language: payload.language || user.language || 'English',
      raisedHandUids: [],
      subtitle: `${payload.topic} Lounge hosted by ${user.name}`,
      bossMode: false,
      rocketLevel: 1,
      rocketProgress: 0,
      coinTreeCoins: 0,
      hostId: user.id,
      hostUid: user.uid,
      hostAuthUid: firebaseAuthUid || undefined,
      hostName: user.name,
      hostAvatar: user.avatar,
      hostVipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
      hostFamilyName: user.familyName,
      hostFamilyColor: user.familyColor,
      adminIds: [],
      adminAuthUids: [],
      participants: DEFAULT_ROOM_PARTICIPANTS,
      coverImage: payload.coverImage || TOPIC_COVER_MAP[payload.topic],
      listenersCount: 1 + DEFAULT_ROOM_PARTICIPANTS.length,
      isLive: true,
      isPrivate: payload.isPrivate,
      password: payload.password,
      createdByUser: true,
      seats: initialSeats,
      messages: [
        {
          id: `welcome-${Date.now()}`,
          senderId: 'system',
          senderName: 'System',
          senderAvatar: user.avatar,
          text: `${resolvedRoomName} is now live (16 seats)! Host can assign Admins or invite raised hands from the Admin panel.`,
          timestamp: formatTimeNow(),
          type: 'system',
        },
      ],
    };

    recentlyCreatedRoomTimestampsRef.current.set(nextRoomId, Date.now());
    if (firebaseAuthUid) {
      void syncRoomToFirestore(newRoom, firebaseAuthUid, { scope: 'full' }).catch(() => {});
    }

    setRooms((prev) => {
      const updatedOthers = prev.map((r) => {
        const sameHost = r.hostUid === user.uid || r.hostId === user.id;
        return sameHost && r.isLive ? { ...r, isLive: false } : r;
      });

      return normalizeRooms([newRoom, ...updatedOthers]);
    });

    setRecentRoomIds((prev) => [nextRoomId, ...prev.filter((id) => id !== nextRoomId)].slice(0, 12));
    setShowCreateModal(false);
    setActiveTab('home');
    setActiveRoomId(nextRoomId);
  };

  const handleUpdateRoomCover = (roomId: string, nextCoverImage: string) => {
    if (!user || !nextCoverImage.trim()) return;
    if (!requireNetOnline('Net off hai! Internet on karein tab Room DP update hogi.')) return;
    const cleanCover = nextCoverImage.trim().slice(0, 50000);
    setRooms((prev) =>
      normalizeRooms(
        prev.map((room) => {
          if (room.id !== roomId) return room;
          const isRoomOwner =
            room.hostId === user.id ||
            room.hostUid === user.uid ||
            (Boolean(firebaseAuthUid) && room.hostAuthUid === firebaseAuthUid);
          if (!isRoomOwner) return room;
          const updatedRoom: VoiceRoom = {
            ...room,
            coverImage: cleanCover,
          };
          if (firebaseAuthUid) {
            void syncRoomToFirestore(updatedRoom, firebaseAuthUid, {
              scope: 'cover_image',
            }).catch(() => {});
          }
          return updatedRoom;
        })
      )
    );
  };

  const handleDeleteRoom = (roomId: string) => {
    if (firebaseAuthUid) {
      void deleteRoomFromFirestore(roomId);
    }
    setRooms((prev) => prev.filter((r) => r.id !== roomId));
    if (activeRoomId === roomId) {
      setActiveRoomId(null);
    }
  };

  const handleUpdateProfile = (updates: Partial<UserProfile>) => {
    if (!user) return;
    const nextUser = { ...user, ...updates };
    setUser(nextUser);

    setRooms((prev) =>
      prev.map((room) => {
        const hostMatch = room.hostId === user.id || room.hostUid === user.uid;
        const seatMatch = room.seats.some(
          (seat) => seat.occupantId === user.id || seat.occupantUid === user.uid
        );
        if (!hostMatch && !seatMatch) return room;
        const updatedRoom: VoiceRoom = {
          ...room,
          hostName: hostMatch ? nextUser.name : room.hostName,
          hostAvatar: hostMatch ? nextUser.avatar : room.hostAvatar,
          seats: room.seats.map((seat) =>
            seat.occupantId === user.id || seat.occupantUid === user.uid
              ? { ...seat, occupantName: nextUser.name, occupantAvatar: nextUser.avatar }
              : seat
          ),
        };
        if (firebaseAuthUid) {
          void syncRoomToFirestore(updatedRoom, firebaseAuthUid, {
            scope: hostMatch && room.hostAuthUid === firebaseAuthUid ? 'full' : 'seats',
          }).catch(() => {});
        }
        return updatedRoom;
      })
    );
  };

  const handleUpdateWalletPassword = (nextWalletPassword: string | undefined) => {
    if (!user) return;
    setUser((prev) => (prev ? { ...prev, walletPassword: nextWalletPassword } : prev));
    if (!nextWalletPassword) {
      setWalletUnlocked(false);
    }
  };

  const syncUserFamilyToRooms = (
    targetUid: string,
    targetUserId: string,
    familyName?: string,
    familyColor?: FamilyNameColor
  ) => {
    setRooms((prev) =>
      normalizeRooms(
        prev.map((room) => {
          const hostMatch = room.hostUid === targetUid || room.hostId === targetUserId;
          const seatMatch = room.seats.some(
            (seat) => seat.occupantId === targetUserId || seat.occupantUid === targetUid
          );
          if (!hostMatch && !seatMatch) return room;
          const updatedRoom: VoiceRoom = {
            ...room,
            hostFamilyName: hostMatch ? familyName : room.hostFamilyName,
            hostFamilyColor: hostMatch ? familyColor : room.hostFamilyColor,
            seats: room.seats.map((seat) =>
              seat.occupantId === targetUserId || seat.occupantUid === targetUid
                ? {
                    ...seat,
                    occupantFamilyName: familyName,
                    occupantFamilyColor: familyColor,
                  }
                : seat
            ),
          };
          if (firebaseAuthUid) {
            void syncRoomToFirestore(updatedRoom, firebaseAuthUid, {
              scope: hostMatch && room.hostAuthUid === firebaseAuthUid ? 'full' : 'seats',
            }).catch(() => {});
          }
          return updatedRoom;
        })
      )
    );
  };

  const handleJoinFamily = (familyId: string): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active user session.' };
    const targetFamily = families.find((f) => f.id === familyId);
    if (!targetFamily) {
      return { ok: false, message: 'Family not found.' };
    }
    const ledOtherFamily = families.find(
      (f) => f.id !== familyId && f.leaderUid === user.uid && f.members.length > 1
    );
    if (ledOtherFamily) {
      return {
        ok: false,
        message: `You are currently Leader of ${ledOtherFamily.name}.`,
      };
    }

    const updatedFamilies = normalizeFamilies(
      families
        .filter((f) => !(f.leaderUid === user.uid && f.id !== familyId && f.members.length <= 1))
        .map((f) => {
          const withoutUser = f.members.filter((m) => m.uid !== user.uid);
          if (f.id === familyId) {
            return {
              ...f,
              members: [
                ...withoutUser,
                {
                  uid: user.uid,
                  name: user.name,
                  avatar: user.avatar,
                  role: 'Member' as const,
                  vipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
                  contribution: user.totalRecharged ?? 0,
                  joinedAt: formatTimeNow(),
                },
              ],
            };
          }
          return { ...f, members: withoutUser };
        })
    );

    setFamilies(updatedFamilies);
    if (firebaseAuthUid) {
      const joinedFam = updatedFamilies.find((f) => f.id === familyId);
      if (joinedFam) {
        void syncFamilyToFirestore(joinedFam, firebaseAuthUid).catch(() => {});
      }
    }
    setUser((prev) =>
      prev
        ? {
            ...prev,
            familyId: targetFamily.id,
            familyName: targetFamily.name,
            familyColor: targetFamily.nameColor,
          }
        : prev
    );
    syncUserFamilyToRooms(user.uid, user.id, targetFamily.name, targetFamily.nameColor);
    return { ok: true, message: `Joined ${targetFamily.name} family!` };
  };

  const handleLeaveFamily = (): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active user session.' };
    const currentFamily = families.find(
      (f) => f.id === user.familyId || f.members.some((m) => m.uid === user.uid)
    );
    if (!currentFamily) {
      return { ok: false, message: 'You are not in a family.' };
    }
    if (currentFamily.leaderUid === user.uid && currentFamily.members.length > 1) {
      return { ok: false, message: 'Leader cannot leave while other members are active.' };
    }

    const updatedFamilies = normalizeFamilies(
      families
        .filter((f) => !(f.id === currentFamily.id && f.leaderUid === user.uid))
        .map((f) => ({
          ...f,
          members: f.members.filter((m) => m.uid !== user.uid),
        }))
    );

    setFamilies(updatedFamilies);
    if (firebaseAuthUid) {
      const updatedCurrent = updatedFamilies.find((f) => f.id === currentFamily.id);
      if (updatedCurrent) {
        void syncFamilyToFirestore(updatedCurrent, firebaseAuthUid).catch(() => {});
      }
    }
    setUser((prev) =>
      prev
        ? {
            ...prev,
            familyId: undefined,
            familyName: undefined,
            familyColor: undefined,
          }
        : prev
    );
    syncUserFamilyToRooms(user.uid, user.id, undefined, undefined);
    return { ok: true, message: `Left ${currentFamily.name} family.` };
  };

  const handleCreateFamily = (payload: {
    name: string;
    tag: string;
    slogan: string;
    nameColor: FamilyNameColor;
  }): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active user session.' };
    if (payload.name.length < 2) {
      return { ok: false, message: 'Family name must be at least 2 characters.' };
    }
    if (payload.tag.length < 2) {
      return { ok: false, message: 'Family tag must be 2–5 characters.' };
    }
    const duplicate = families.some(
      (f) =>
        f.name.toLowerCase() === payload.name.toLowerCase() ||
        f.tag.toLowerCase() === payload.tag.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, message: 'A family with this name or tag already exists.' };
    }

    const newFamily: FamilyGroup = {
      id: `fam-${Date.now()}`,
      name: payload.name,
      tag: payload.tag,
      slogan: payload.slogan || `Welcome to ${payload.name}!`,
      leaderUid: user.uid,
      leaderAuthUid: firebaseAuthUid || undefined,
      nameColor: payload.nameColor,
      level: 1,
      points: Math.max(1000, user.totalRecharged ?? 1000),
      members: [
        {
          uid: user.uid,
          name: user.name,
          avatar: user.avatar,
          role: 'Leader',
          vipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
          contribution: user.totalRecharged ?? 0,
          joinedAt: formatTimeNow(),
        },
      ],
      messages: [],
      lastCheckInByUid: {},
      createdAt: formatTimeNow(),
    };

    const cleaned = families
      .filter((f) => !(f.leaderUid === user.uid && f.members.length <= 1))
      .map((f) => ({
        ...f,
        members: f.members.filter((m) => m.uid !== user.uid),
      }));

    const nextFamilies = normalizeFamilies([...cleaned, newFamily]);
    setFamilies(nextFamilies);
    if (firebaseAuthUid) {
      const createdFam = nextFamilies.find((f) => f.id === newFamily.id);
      if (createdFam) void syncFamilyToFirestore(createdFam, firebaseAuthUid).catch(() => {});
    }
    setUser((prev) =>
      prev
        ? {
            ...prev,
            familyId: newFamily.id,
            familyName: newFamily.name,
            familyColor: newFamily.nameColor,
          }
        : prev
    );
    syncUserFamilyToRooms(user.uid, user.id, newFamily.name, newFamily.nameColor);
    return { ok: true, message: `${newFamily.name} family created!` };
  };

  const handleFamilyCheckIn = (familyId: string): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active session.' };
    if (!requireNetOnline('Net off hai! Internet on karein tab family check-in reward milega.')) {
      return { ok: false, message: 'No internet connection. Coins cannot change while offline.' };
    }
    const fam = families.find((f) => f.id === familyId);
    if (!fam) return { ok: false, message: 'Family not found.' };
    const todayKey = getLocalDateKey(0);
    if (fam.lastCheckInByUid?.[user.uid] === todayKey) {
      return { ok: false, message: 'Aaj ka Family Check-In pehle hi claim ho chuka hai.' };
    }

    const BONUS_COINS = 25_000;
    const HONOR_PTS = 50_000;
    const nextFamilies = normalizeFamilies(
      families.map((f) => {
        if (f.id !== familyId) return f;
        const nextPoints = f.points + HONOR_PTS;
        return {
          ...f,
          points: nextPoints,
          level: computeFamilyLevel(nextPoints),
          lastCheckInByUid: { ...(f.lastCheckInByUid || {}), [user.uid]: todayKey },
          members: f.members.map((m) =>
            m.uid === user.uid ? { ...m, contribution: (m.contribution ?? 0) + HONOR_PTS } : m
          ),
        };
      })
    );

    setFamilies(nextFamilies);
    const updatedFam = nextFamilies.find((f) => f.id === familyId);
    if (updatedFam && firebaseAuthUid) {
      void syncFamilyToFirestore(updatedFam, firebaseAuthUid).catch(() => {});
    }
    setUser((prev) => (prev ? { ...prev, coins: prev.coins + BONUS_COINS } : prev));
    return {
      ok: true,
      message: `Family Check-In done! +25K Coins & +50K Honor Points added!`,
    };
  };

  const handleSendFamilyMessage = (familyId: string, text: string) => {
    if (!user || !text.trim()) return;
    const msg = {
      id: `fmsg-${Date.now()}`,
      senderUid: user.uid,
      senderName: user.name,
      senderAvatar: user.avatar,
      senderVipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
      text: text.trim(),
      time: formatTimeNow(),
    };
    const nextFamilies = normalizeFamilies(
      families.map((f) =>
        f.id === familyId ? { ...f, messages: [...(f.messages || []), msg].slice(-60) } : f
      )
    );
    setFamilies(nextFamilies);
    const updatedFam = nextFamilies.find((f) => f.id === familyId);
    if (updatedFam && firebaseAuthUid) {
      void syncFamilyToFirestore(updatedFam, firebaseAuthUid).catch(() => {});
    }
  };

  const handleToggleCoLeader = (
    familyId: string,
    memberUid: string
  ): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active session.' };
    const fam = families.find((f) => f.id === familyId);
    if (!fam) return { ok: false, message: 'Family not found.' };
    if (fam.leaderUid !== user.uid) {
      return { ok: false, message: 'Only the Family Leader can manage Co-Leaders.' };
    }
    const target = fam.members.find((m) => m.uid === memberUid);
    if (!target || target.role === 'Leader') {
      return { ok: false, message: 'Cannot change Leader role.' };
    }
    const nextRole = target.role === 'Co-Leader' ? ('Member' as const) : ('Co-Leader' as const);
    const nextFamilies = normalizeFamilies(
      families.map((f) =>
        f.id === familyId
          ? {
              ...f,
              members: f.members.map((m) =>
                m.uid === memberUid ? { ...m, role: nextRole } : m
              ),
            }
          : f
      )
    );
    setFamilies(nextFamilies);
    const updatedFam = nextFamilies.find((f) => f.id === familyId);
    if (updatedFam && firebaseAuthUid) {
      void syncFamilyToFirestore(updatedFam, firebaseAuthUid).catch(() => {});
    }
    return {
      ok: true,
      message: `${target.name} is now ${nextRole}.`,
    };
  };

  const handleKickMember = (
    familyId: string,
    memberUid: string
  ): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active session.' };
    const fam = families.find((f) => f.id === familyId);
    if (!fam) return { ok: false, message: 'Family not found.' };
    const myMember = fam.members.find((m) => m.uid === user.uid);
    const target = fam.members.find((m) => m.uid === memberUid);
    if (!myMember || !target) return { ok: false, message: 'Member not found.' };
    if (target.role === 'Leader') return { ok: false, message: 'Cannot remove Leader.' };
    if (myMember.role !== 'Leader' && !(myMember.role === 'Co-Leader' && target.role === 'Member')) {
      return { ok: false, message: 'Only Leader or Co-Leader can remove this member.' };
    }

    const nextFamilies = normalizeFamilies(
      families.map((f) =>
        f.id === familyId
          ? { ...f, members: f.members.filter((m) => m.uid !== memberUid) }
          : f
      )
    );
    setFamilies(nextFamilies);
    const updatedFam = nextFamilies.find((f) => f.id === familyId);
    if (updatedFam && firebaseAuthUid) {
      void syncFamilyToFirestore(updatedFam, firebaseAuthUid).catch(() => {});
    }
    setUidDirectory((prev) =>
      prev.map((e) =>
        e.uid === memberUid
          ? { ...e, familyId: undefined, familyName: undefined, familyColor: undefined }
          : e
      )
    );
    syncUserFamilyToRooms(memberUid, `usr-${memberUid}`, undefined, undefined);
    return { ok: true, message: `${target.name} removed from ${fam.name}.` };
  };

  const handleAddMemberByUid = (
    familyId: string,
    targetUidInput: string
  ): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active session.' };
    const cleanUid = targetUidInput.replace(/^uid\s*:?\s*/i, '').trim();
    if (!cleanUid) return { ok: false, message: 'Enter a valid UID.' };
    const fam = families.find((f) => f.id === familyId);
    if (!fam) return { ok: false, message: 'Family not found.' };
    if (fam.members.some((m) => m.uid === cleanUid)) {
      return { ok: false, message: `UID ${cleanUid} is already in ${fam.name}.` };
    }
    const dirUser = uidDirectory.find((d) => d.uid === cleanUid);
    if (!dirUser) {
      return { ok: false, message: `UID ${cleanUid} not found in directory.` };
    }
    const leadsAnother = families.some(
      (f) => f.id !== familyId && f.leaderUid === cleanUid && f.members.length > 1
    );
    if (leadsAnother) {
      return { ok: false, message: `${dirUser.name} already leads another active family.` };
    }

    const nextFamilies = normalizeFamilies(
      families.map((f) => {
        const cleanedMembers = f.members.filter((m) => m.uid !== cleanUid);
        if (f.id === familyId) {
          return {
            ...f,
            members: [
              ...cleanedMembers,
              {
                uid: dirUser.uid,
                name: dirUser.name,
                avatar: dirUser.avatar,
                role: 'Member' as const,
                vipLevel: dirUser.vipLevel ?? calculateVipLevel(dirUser.totalRecharged ?? 0, dirUser.uid),
                contribution: dirUser.totalRecharged ?? 0,
                joinedAt: formatTimeNow(),
              },
            ],
          };
        }
        return { ...f, members: cleanedMembers };
      })
    );
    setFamilies(nextFamilies);
    const updatedFam = nextFamilies.find((f) => f.id === familyId);
    if (updatedFam && firebaseAuthUid) {
      void syncFamilyToFirestore(updatedFam, firebaseAuthUid).catch(() => {});
    }
    setUidDirectory((prev) =>
      prev.map((e) =>
        e.uid === cleanUid
          ? { ...e, familyId: fam.id, familyName: fam.name, familyColor: fam.nameColor }
          : e
      )
    );
    syncUserFamilyToRooms(cleanUid, `usr-${cleanUid}`, fam.name, fam.nameColor);
    return { ok: true, message: `${dirUser.name} (UID: ${cleanUid}) added to ${fam.name}!` };
  };

  const handleEditFamilySlogan = (
    familyId: string,
    nextSlogan: string
  ): { ok: boolean; message: string } => {
    if (!user) return { ok: false, message: 'No active session.' };
    const fam = families.find((f) => f.id === familyId);
    if (!fam) return { ok: false, message: 'Family not found.' };
    const myMember = fam.members.find((m) => m.uid === user.uid);
    if (!myMember || (myMember.role !== 'Leader' && myMember.role !== 'Co-Leader')) {
      return { ok: false, message: 'Only Leader or Co-Leader can edit slogan.' };
    }
    const nextFamilies = normalizeFamilies(
      families.map((f) =>
        f.id === familyId ? { ...f, slogan: nextSlogan || f.slogan } : f
      )
    );
    setFamilies(nextFamilies);
    const updatedFam = nextFamilies.find((f) => f.id === familyId);
    if (updatedFam && firebaseAuthUid) {
      void syncFamilyToFirestore(updatedFam, firebaseAuthUid).catch(() => {});
    }
    return { ok: true, message: 'Family slogan updated!' };
  };

  const handleSelectThread = (threadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unread: 0 } : t))
    );
  };

  const handleSendDirectMessage = (threadId: string, text: string) => {
    const msgId = `dm-${Date.now()}`;
    const time = formatTimeNow();
    const targetThread = threads.find((t) => t.id === threadId);
    const targetUid = targetThread?.peerId.replace(/^uid-/, '');
    const peerDir = targetUid ? uidDirectory.find((d) => d.uid === targetUid) : undefined;

    if (user && firebaseAuthUid && peerDir?.authUid && targetUid) {
      void sendDirectMessageToFirestore({
        id: msgId,
        fromUid: user.uid,
        fromAuthUid: firebaseAuthUid,
        fromName: user.name,
        fromAvatar: user.avatar,
        toUid: targetUid,
        toAuthUid: peerDir.authUid,
        text,
        time,
      }).catch(() => {});
    }

    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              unread: 0,
              messages: [
                ...t.messages,
                {
                  id: msgId,
                  fromMe: true,
                  text,
                  time,
                },
              ],
            }
          : t
      )
    );
  };

  const handleStartChatByUid = (
    targetUidInput: string
  ): { ok: boolean; threadId?: string; message: string } => {
    if (!user) return { ok: false, message: 'No active user session.' };
    const cleanUid = targetUidInput.replace(/^uid\s*:?\s*/i, '').trim();
    if (!cleanUid) {
      return { ok: false, message: 'Please enter a valid UID.' };
    }
    if (cleanUid === user.uid) {
      return { ok: false, message: 'Enter another user UID to start a chat.' };
    }

    const existingThread = threads.find(
      (t) => t.peerId === `uid-${cleanUid}` || t.peerId === cleanUid
    );
    if (existingThread) {
      handleSelectThread(existingThread.id);
      return {
        ok: true,
        threadId: existingThread.id,
        message: `Opened chat with ${existingThread.peerName}`,
      };
    }

    const dirEntry = uidDirectory.find((d) => d.uid === cleanUid);
    const peerName = dirEntry ? dirEntry.name : `User ${cleanUid}`;
    const peerAvatar = dirEntry ? dirEntry.avatar : 'indigo-cyan';
    const initMsgId = `dm-init-${Date.now()}`;
    const initText = `Assalam-o-Alaikum! Added UID ${cleanUid} to friends.`;
    const initTime = formatTimeNow();

    if (firebaseAuthUid) {
      const friendEntry: FriendEntry = {
        id: makeFriendshipDocId(firebaseAuthUid, cleanUid),
        ownerUid: user.uid,
        friendUid: cleanUid,
        friendAuthUid: dirEntry?.authUid,
        friendName: peerName,
        friendAvatar: peerAvatar,
        friendVipLevel: dirEntry?.vipLevel ?? 0,
        status: 'accepted',
      };
      setFriends((prev) =>
        prev.some((f) => f.friendUid === cleanUid) ? prev : [friendEntry, ...prev]
      );
      void upsertFriendInFirestore(friendEntry, firebaseAuthUid).catch(() => {});

      if (dirEntry?.authUid) {
        void sendDirectMessageToFirestore({
          id: initMsgId,
          fromUid: user.uid,
          fromAuthUid: firebaseAuthUid,
          fromName: user.name,
          fromAvatar: user.avatar,
          toUid: cleanUid,
          toAuthUid: dirEntry.authUid,
          text: initText,
          time: initTime,
        }).catch(() => {});
      }
    }

    const newThread: DirectThread = {
      id: `thread-uid-${cleanUid}-${Date.now()}`,
      peerId: `uid-${cleanUid}`,
      peerName,
      peerAvatar,
      peerStatus: dirEntry ? 'Online · Active UID' : 'Active UID',
      unread: 0,
      messages: [
        {
          id: initMsgId,
          fromMe: true,
          text: initText,
          time: initTime,
        },
      ],
    };

    setThreads((prev) => [newThread, ...prev]);
    return {
      ok: true,
      threadId: newThread.id,
      message: `Chat opened with ${peerName} (UID: ${cleanUid})`,
    };
  };

  const openCreateRoomModal = () => {
    if (!requireNetOnline('Net off hai! Internet on karein tab room create/join hoga.')) return;
    setShowCreateModal(true);
  };

  const openGamesModal = (game: GameId = 'hub') => {
    if (!requireNetOnline('Net off hai! Internet on karein tab games open honge.')) return;
    setGamesModalState({ open: true, game });
  };

  if (!user && authLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-0 flex flex-col items-center justify-center overflow-hidden bg-[#09090C] text-white"
      >
        <img
          src={yamiStarLoginBg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover opacity-20 blur-sm"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#09090C]/80 via-[#12100B]/85 to-[#09090C]/95"
        />
        <div className="glass-surface surface-4k-dark relative z-10 flex flex-col items-center gap-3 rounded-3xl border border-amber-400/25 px-9 py-7">
          <Loader2 className="h-9 w-9 animate-spin text-[#F5CF74]" />
          <p className="aurevo-gold-text font-display text-base font-black tracking-wider">AUREVO</p>
          <p className="text-xs font-medium text-amber-200/75">The World in One Room.</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onLogin={handleLogin}
        logoutNotice={kickedOutNotice}
        onAuthBusyChange={(busy) => {
          loginInProgressRef.current = busy;
          if (busy) {
            authSessionGenRef.current += 1;
          }
        }}
      />
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-[#09090C] text-[#F7F4EC]">
      {!isNetOnline && (
        <div
          role="status"
          aria-live="polite"
          className="z-[75] flex shrink-0 items-center justify-center gap-2 border-b border-rose-400/40 bg-gradient-to-r from-rose-900/95 via-rose-800/95 to-amber-900/95 px-3 py-1.5 text-center text-[11px] font-bold text-white shadow-lg"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>
            Net Off Hai — Room join, Game open aur Coins increase/decrease band hain
          </span>
        </div>
      )}
      {(!activeRoom || isRoomMinimized) && (
        <>
          <div
            ref={scrollContainerRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain"
          >
            {activeTab === 'home' && (
              <HomeView
                user={user}
                rooms={rooms}
                recentRoomIds={recentRoomIds}
                families={families}
                gameRanking={gameRanking}
                dailyCheckin={dailyCheckin}
                dailyTasks={dailyTasks}
                shareReward={shareReward}
                onClaimDailyCheckin={handleClaimDailyCheckin}
                onOpenRoom={handleOpenRoom}
                onCreateRoomClick={openCreateRoomModal}
                onOpenWallet={() => setShowWalletModal(true)}
                onOpenRecharge={() => setShowRechargeModal(true)}
                onOpenFamily={() => setShowFamilyModal(true)}
                onOpenVip={() => setShowVipModal(true)}
                onOpenPartyList={(kind) => setPartyListsState({ open: true, kind })}
                onOpenRoomPolicy={() => setShowRoomPolicyModal(true)}
                onClaimTask={handleClaimTask}
                onShareInvite={handleShareInvite}
              />
            )}

            {activeTab === 'explore' && (
              <ExploreView
                user={user}
                rooms={rooms}
                directory={uidDirectory}
                families={families}
                gameRanking={gameRanking}
                roomContributions={roomContributions}
                onOpenRoom={handleOpenRoom}
                onCreateRoomClick={openCreateRoomModal}
                onOpenFamily={() => setShowFamilyModal(true)}
                onOpenVip={() => setShowVipModal(true)}
              />
            )}

            {activeTab === 'party' && (
              <PartyHubView
                rooms={rooms}
                activeRoom={activeRoom}
                onOpenRoom={handleOpenRoom}
                onCreateRoom={openCreateRoomModal}
                onRestoreActiveRoom={() => setIsRoomMinimized(false)}
              />
            )}

            {activeTab === 'messages' && (
              <MessagesView
                threads={threads}
                rooms={rooms}
                directory={uidDirectory}
                friends={friends}
                presenceByUid={presenceByUid}
                onSelectThread={handleSelectThread}
                onSendDirectMessage={handleSendDirectMessage}
                onClearThread={handleClearDirectThread}
                onStartChatByUid={handleStartChatByUid}
                onOpenRoom={handleOpenRoom}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                user={user}
                rooms={rooms}
                recentRoomIds={recentRoomIds}
                directory={uidDirectory}
                isFirebaseConnected={Boolean(firebaseAuthUid)}
                dailyTasks={dailyTasks}
                shareReward={shareReward}
                onUpdateProfile={handleUpdateProfile}
                onUpdateWalletPassword={handleUpdateWalletPassword}
                onConnectGoogleSync={handleConnectGoogleSync}
                onSetCpPartner={handleSetCpPartner}
                onBoostCpIntimacy={handleBoostCpIntimacy}
                onOpenRoom={handleOpenRoom}
                onToggleRoomLive={handleToggleRoomLive}
                onUpdateRoomCover={handleUpdateRoomCover}
                onDeleteRoom={handleDeleteRoom}
                onCreateRoomClick={openCreateRoomModal}
                onOpenWallet={() => setShowWalletModal(true)}
                onOpenRecharge={() => setShowRechargeModal(true)}
                onOpenFamily={() => setShowFamilyModal(true)}
                onClaimTask={handleClaimTask}
                onShareInvite={handleShareInvite}
                onClaimLevelReward={handleClaimLevelReward}
                onUpgradeVip={handleUpgradeVip}
                onOpenSettings={() => setShowSettingsModal(true)}
                onOpenAdminDashboard={() => setShowAdminModal(true)}
                isAdminUser={adminRecords.some((a) => a.uid === user.uid)}
                onLogout={handleLogout}
              />
            )}
          </div>

          <BottomNav
            activeTab={activeTab}
            unreadCount={unreadCount}
            onSelectTab={setActiveTab}
            onCreateRoom={openCreateRoomModal}
          />
        </>
      )}

      {activeRoom && (
        <div
          className={
            isRoomMinimized
              ? 'pointer-events-none contents'
              : 'min-h-0 flex-1 overflow-y-auto overscroll-y-contain'
          }
        >
          <RoomView
            room={activeRoom}
            allRooms={rooms}
            roomContributions={roomContributions}
            user={user}
            firebaseAuthUid={firebaseAuthUid}
            isNetOnline={isNetOnline}
            unreadCount={unreadCount}
            isMinimized={isRoomMinimized}
            onMinimizeRoom={() => setIsRoomMinimized(true)}
            onRestoreRoom={() => setIsRoomMinimized(false)}
            onConnectGoogleSync={handleConnectGoogleSync}
            onLeaveRoom={handleLeaveRoom}
            onCloseRoom={handleCloseRoom}
            onJoinMic={handleJoinMic}
            onLeaveMic={handleLeaveMic}
            onToggleMute={handleToggleMute}
            onToggleRaiseHand={handleToggleRaiseHand}
            onSendMessage={handleSendRoomMessage}
            onClearChat={handleClearRoomChat}
            onSendGift={handleSendGift}
            onSendDirectCoins={handleSendDirectCoinsInRoom}
            onOpenGames={() => openGamesModal('hub')}
            onOpenMessages={() => {
              setIsRoomMinimized(true);
              setActiveTab('messages');
            }}
            onOpenWallet={() => setShowWalletModal(true)}
            onOpenRecharge={() => setShowRechargeModal(true)}
            onToggleAdmin={handleToggleAdmin}
            onAdminSeatParticipant={handleAdminSeatParticipant}
            onAdminMuteSeat={handleAdminMuteSeat}
            onAdminKickSeat={handleAdminKickSeat}
            onAdminToggleLockSeat={handleAdminToggleLockSeat}
            onToggleBossMode={handleToggleBossMode}
            onUpdateAnnouncement={handleUpdateAnnouncement}
            onUpdateRoomCover={handleUpdateRoomCover}
            dailyTasks={dailyTasks}
            onClaimTask={handleClaimTask}
            coinTreeState={coinTreeState}
            onClaimCoinTreePool={handleClaimCoinTreePool}
            onClaimCoinTreeTask={handleClaimCoinTreeTask}
            onCompleteRoomOwnerTreeAction={handleCompleteRoomOwnerTreeAction}
            giftsCatalog={managedGifts}
          />
        </div>
      )}

      <CreateRoomModal
        isOpen={showCreateModal}
        existingLiveRoom={userLiveRoom}
        onEnterExistingRoom={(room) => {
          setShowCreateModal(false);
          handleOpenRoom(room);
        }}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateRoom}
      />

      <WalletModal
        isOpen={showWalletModal}
        user={user}
        transactions={walletTransactions}
        isUnlocked={walletUnlocked}
        onUnlock={() => setWalletUnlocked(true)}
        onLock={() => setWalletUnlocked(false)}
        onUpdateWalletPassword={handleUpdateWalletPassword}
        onClose={() => {
          setShowWalletModal(false);
          setWalletUnlocked(false);
        }}
        onConvert={handleConvertWallet}
        onConvertGems={handleExchangeGemsToCoins}
        onOpenRecharge={() => {
          setShowWalletModal(false);
          setShowRechargeModal(true);
        }}
      />

      <RechargeModal
        isOpen={showRechargeModal}
        user={user}
        directory={uidDirectory.filter((entry) => entry.uid !== user.uid)}
        history={rechargeHistory}
        isWalletUnlocked={walletUnlocked}
        onUnlockWallet={() => setWalletUnlocked(true)}
        onUpdateWalletPassword={handleUpdateWalletPassword}
        onClose={() => {
          setShowRechargeModal(false);
          setWalletUnlocked(false);
        }}
        onRechargeUid={handleRechargeUid}
        packages={rechargePackages}
      />

      <FamilyModal
        isOpen={showFamilyModal}
        user={user}
        families={families}
        directory={uidDirectory}
        onClose={() => setShowFamilyModal(false)}
        onJoinFamily={handleJoinFamily}
        onLeaveFamily={handleLeaveFamily}
        onCreateFamily={handleCreateFamily}
        onFamilyCheckIn={handleFamilyCheckIn}
        onSendFamilyMessage={handleSendFamilyMessage}
        onToggleCoLeader={handleToggleCoLeader}
        onKickMember={handleKickMember}
        onAddMemberByUid={handleAddMemberByUid}
        onEditFamilySlogan={handleEditFamilySlogan}
        onOpenFamilyRanking={() => {
          setShowFamilyModal(false);
          setPartyListsState({ open: true, kind: 'family' });
        }}
      />

      <PartyListsModal
        isOpen={partyListsState.open}
        initialList={partyListsState.kind}
        user={user}
        rooms={rooms}
        roomContributions={roomContributions}
        families={families}
        directory={uidDirectory}
        onClose={() => setPartyListsState((prev) => ({ ...prev, open: false }))}
        onOpenRoom={(room) => {
          setPartyListsState((prev) => ({ ...prev, open: false }));
          handleOpenRoom(room);
        }}
        onOpenFamilyManage={() => {
          setPartyListsState((prev) => ({ ...prev, open: false }));
          setShowFamilyModal(true);
        }}
        onJoinFamily={handleJoinFamily}
        onSetCpPartner={handleSetCpPartner}
        onBoostCpIntimacy={handleBoostCpIntimacy}
      />

      <RoomPolicyModal
        isOpen={showRoomPolicyModal}
        user={user}
        rooms={rooms}
        roomContributions={roomContributions}
        onClose={() => setShowRoomPolicyModal(false)}
        onOpenRoom={(room) => {
          setShowRoomPolicyModal(false);
          handleOpenRoom(room);
        }}
        onClaimPolicyReward={handleClaimRoomPolicyReward}
      />

      <VipCenterModal
        isOpen={showVipModal}
        user={user}
        onClose={() => setShowVipModal(false)}
        onUpgradeVip={handleUpgradeVip}
        onOpenWallet={() => setShowWalletModal(true)}
        onOpenRecharge={() => setShowRechargeModal(true)}
      />

      <SettingsModal
        isOpen={showSettingsModal}
        user={user}
        onClose={() => setShowSettingsModal(false)}
        onUpdateProfile={handleUpdateProfile}
        onOpenSecurityPasswords={() => {
          setShowSettingsModal(false);
          setShowWalletModal(true);
        }}
        onSubmitReport={handleSubmitReport}
        onUnblockUid={handleUnblockUid}
        onDeleteAccount={handleDeleteAccount}
      />

      <AdminDashboardModal
        isOpen={showAdminModal}
        user={user}
        directory={uidDirectory}
        rooms={rooms}
        presenceByUid={presenceByUid}
        rechargeHistory={rechargeHistory}
        reports={reports}
        adminRecords={adminRecords}
        adminActivities={adminActivities}
        rechargePackages={rechargePackages}
        hostSalaries={hostSalaries}
        managedGifts={managedGifts}
        banHistory={banHistory}
        loginActivity={loginActivity}
        dismissedFraudIds={dismissedFraudIds}
        onClose={() => setShowAdminModal(false)}
        onToggleCoinSeller={handleToggleCoinSeller}
        onToggleVerifyUser={handleToggleVerifyUser}
        onToggleBlockUser={handleToggleBlockUser}
        onToggleBanUser={handleToggleBanUser}
        onToggleMuteUser={handleToggleMuteUser}
        onToggleSuspendUser={handleToggleSuspendUser}
        onKickUser={handleAdminKickUserEverywhere}
        onAdjustUserBalance={handleAdjustUserBalance}
        onAddAdmin={handleAddAdmin}
        onRemoveAdmin={handleRemoveAdmin}
        onUpdateAdminPermissions={handleUpdateAdminPermissions}
        onCloseRoom={handleCloseRoom}
        onDeleteRoom={handleDeleteRoom}
        onToggleRoomModerator={handleAdminToggleRoomModerator}
        onMuteRoomSeat={handleAdminMuteRoomSeat}
        onKickRoomSeat={handleAdminKickRoomSeat}
        onSavePackage={handleSavePackage}
        onTogglePackageActive={handleTogglePackageActive}
        onProcessHostSalary={handleProcessHostSalary}
        onAddGift={handleAddGift}
        onUpdateGift={handleUpdateGift}
        onDeleteGift={handleDeleteGift}
        onResolveReport={handleResolveReport}
        onHandleFraudAlert={handleHandleFraudAlert}
      />

      <PartyGamesModal
        isOpen={gamesModalState.open}
        initialGame={gamesModalState.game}
        isOnline={isNetOnline}
        coins={user.coins}
        diamonds={user.diamonds}
        gems={user.gems ?? 0}
        userLevel={user.level}
        userUid={user.uid}
        userName={user.name}
        userAvatar={user.avatar}
        ranking={gameRanking}
        gameHistory={gameHistory}
        onClose={() => setGamesModalState((prev) => ({ ...prev, open: false }))}
        onBalanceDelta={handleGameBalanceDelta}
        onExchangeGems={handleExchangeGemsToCoins}
        onGamePlayed={() => markTaskProgress('game')}
        onRecordWin={handleRecordGameWin}
        onOpenWallet={() => {
          setGamesModalState((prev) => ({ ...prev, open: false }));
          setShowWalletModal(true);
        }}
      />

      {offlineNotice && (
        <div
          role="alert"
          aria-live="assertive"
          className="pointer-events-none fixed left-1/2 top-12 z-[85] w-[92%] max-w-sm -translate-x-1/2"
        >
          <div className="flex items-center gap-2.5 rounded-2xl border border-rose-400/60 bg-gradient-to-r from-[#3D0D1E]/95 via-[#2C0918]/95 to-[#1E0814]/95 px-4 py-3 text-white shadow-2xl shadow-rose-500/30 backdrop-blur-xl">
            <WifiOff className="h-5 w-5 shrink-0 text-amber-300" />
            <p className="text-xs font-bold leading-snug text-rose-50">{offlineNotice}</p>
          </div>
        </div>
      )}

      {levelRewardToast && (
        <div className="pointer-events-none fixed left-1/2 top-4 z-[80] w-[92%] max-w-sm -translate-x-1/2">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300/50 bg-gradient-to-r from-[#28124D]/95 via-[#3B176D]/95 to-[#1E0C3D]/95 px-4 py-3 text-white shadow-2xl shadow-amber-500/25 backdrop-blur-xl">
            <div>
              <p className="font-display text-sm font-extrabold text-amber-300">
                🎉 Level {levelRewardToast.level} Unlocked!
              </p>
              <p className="text-xs text-slate-200">
                Milestone Reward credited to your wallet
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-amber-400 px-3 py-1 font-mono text-xs font-black text-amber-950">
              +{formatMillionLabel(levelRewardToast.rewardCoins)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
