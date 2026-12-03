import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AudioLines,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Coins,
  Crown,
  Edit3,
  Gamepad2,
  Gem,
  Gift,
  Hand,
  Headphones,
  Heart,
  Home,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  Maximize2,
  Megaphone,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  Music,
  Power,
  Radio,
  Rocket,
  RotateCcw,
  Send,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Sparkles,
  Star,
  Trash2,
  Trees,
  Trophy,
  Unlock,
  Upload,
  UserMinus,
  UserPlus,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import roomRoyalStageBg from '../assets/images/room_royal_stage_bg_1795252674936.jpg';
import { GIFT_CATALOG, QUICK_EMOJIS } from '../data/seedData';
import { useFirebaseRoomVoice } from '../services/firebaseVoice';
import { processRoomCoverFile } from '../utils/imageUpload';
import { ROOM_COVER_PRESETS, TOPIC_COVER_MAP } from '../utils/roomCovers';
import {
  getVoiceEffectPreset,
  VOICE_EFFECT_PRESETS,
  VoiceEffectId,
} from '../services/voiceEffects';
import {
  CoinTreeState,
  DailyTaskItem,
  GiftItem,
  MicSeat,
  RoomContributionEntry,
  UserProfile,
  VoiceRoom,
} from '../types';
import { getClaimableCoinTreeMilestonesCount } from '../utils/coinTreeConfig';
import {
  createDefaultCoinTreeState,
  format30DayResetCountdown,
  getCurrent30DayCycleKey,
  getLocalDateKey,
  getLocalMonthKey,
  getLocalWeekKey,
} from '../utils/storage';
import {
  formatMillionLabel,
  getFamilyBadgeClass,
  getNameColorClass,
  getVipBadgeClass,
} from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';
import { CoinTreeModal } from './CoinTreeModal';
import { SafeImage } from './SafeImage';
import { PreviewProfileTarget, UserProfilePreviewModal } from './UserProfilePreviewModal';

interface RoomViewProps {
  room: VoiceRoom;
  allRooms?: VoiceRoom[];
  roomContributions?: RoomContributionEntry[];
  user: UserProfile;
  firebaseAuthUid?: string | null;
  isNetOnline?: boolean;
  unreadCount?: number;
  isMinimized?: boolean;
  onMinimizeRoom?: () => void;
  onRestoreRoom?: () => void;
  onConnectGoogleSync?: () => Promise<{ ok: boolean; message: string }>;
  onLeaveRoom: () => void;
  onCloseRoom: (roomId: string) => void;
  onJoinMic: (roomId: string, preferredSeat?: number) => void;
  onLeaveMic: (roomId: string) => void;
  onToggleMute: (roomId: string) => void;
  onToggleRaiseHand?: (roomId: string) => void;
  onSendMessage: (roomId: string, text: string) => void;
  onClearChat?: (roomId: string) => void;
  onSendGift: (
    roomId: string,
    gift: GiftItem,
    recipientName: string,
    quantity?: number
  ) => { ok: boolean; luckyMultiplier?: number; luckyWinCoins?: number };
  onSendDirectCoins?: (
    targetUid: string,
    amount: number
  ) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  onOpenGames: () => void;
  onOpenMessages?: () => void;
  onOpenWallet?: () => void;
  onOpenRecharge?: () => void;
  onToggleAdmin: (roomId: string, participantId: string) => void;
  onAdminSeatParticipant: (roomId: string, participantId: string, preferredSeat?: number) => void;
  onAdminMuteSeat: (roomId: string, seatNumber: number) => void;
  onAdminKickSeat: (roomId: string, seatNumber: number) => void;
  onAdminToggleLockSeat: (roomId: string, seatNumber: number) => void;
  onToggleBossMode: (roomId: string) => void;
  onUpdateAnnouncement: (roomId: string, text: string) => void;
  dailyTasks?: DailyTaskItem[];
  onClaimTask?: (taskId: DailyTaskItem['id']) => void;
  coinTreeState?: CoinTreeState;
  onClaimCoinTreePool?: (roomId: string) => void;
  onClaimCoinTreeTask?: (milestoneKey: string) => void;
  onCompleteRoomOwnerTreeAction?: (roomId: string, kind: 'convene' | 'activity') => void;
  onUpdateRoomCover?: (roomId: string, coverImage: string) => void;
  giftsCatalog?: GiftItem[];
}

const GIFT_QUANTITIES = [1, 10, 99, 520, 1314] as const;
const ROCKET_LEVEL_THRESHOLDS = [100_000, 500_000, 1_500_000, 5_000_000];

export function RoomView({
  room,
  allRooms = [],
  roomContributions = [],
  user,
  firebaseAuthUid = null,
  isNetOnline = true,
  unreadCount = 0,
  isMinimized = false,
  onMinimizeRoom,
  onRestoreRoom,
  onConnectGoogleSync,
  onLeaveRoom,
  onCloseRoom,
  onJoinMic,
  onLeaveMic,
  onToggleMute,
  onToggleRaiseHand,
  onSendMessage,
  onClearChat,
  onSendGift,
  onSendDirectCoins,
  onOpenGames,
  onOpenMessages,
  onOpenWallet,
  onOpenRecharge,
  onToggleAdmin,
  onAdminSeatParticipant,
  onAdminMuteSeat,
  onAdminKickSeat,
  onAdminToggleLockSeat,
  onToggleBossMode,
  onUpdateAnnouncement,
  dailyTasks = [],
  onClaimTask,
  coinTreeState,
  onClaimCoinTreePool,
  onClaimCoinTreeTask,
  onCompleteRoomOwnerTreeAction,
  onUpdateRoomCover,
  giftsCatalog,
}: RoomViewProps) {
  const activeGiftsCatalog = (giftsCatalog && giftsCatalog.length > 0 ? giftsCatalog : GIFT_CATALOG).filter(
    (g) => g.isActive !== false
  );
  const [messageText, setMessageText] = useState('');
  const [chatFilter, setChatFilter] = useState<'all' | 'chat'>('all');
  const [showChatComposer, setShowChatComposer] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [showGiftPanel, setShowGiftPanel] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showToolsSheet, setShowToolsSheet] = useState(false);
  const [showRocketModal, setShowRocketModal] = useState(false);
  const [showCoinTreeModal, setShowCoinTreeModal] = useState(false);
  const [showTasksModal, setShowTasksModal] = useState(false);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [showMicPermissionModal, setShowMicPermissionModal] = useState(false);
  const [showVoiceChangerModal, setShowVoiceChangerModal] = useState(false);
  const [showRoomDpModal, setShowRoomDpModal] = useState(false);
  const [isUploadingRoomDp, setIsUploadingRoomDp] = useState(false);
  const [roomDpError, setRoomDpError] = useState('');
  const [showContributionModal, setShowContributionModal] = useState(false);
  const [contribTab, setContribTab] = useState<'room_contributors' | 'room_leaderboard'>(
    'room_contributors'
  );
  const [contribPeriod, setContribPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [roomSpeakerMuted, setRoomSpeakerMuted] = useState(false);
  const [shareToast, setShareToast] = useState('');
  const [taskClaimToast, setTaskClaimToast] = useState('');
  const [announcementDraft, setAnnouncementDraft] = useState(room.announcement || '');
  const [giftRecipient, setGiftRecipient] = useState<string>('All');
  const [giftTab, setGiftTab] = useState<'recent' | 'normal' | 'events' | 'rebate' | 'lucky' | 'cp' | 'coins'>('normal');
  const [giftPage, setGiftPage] = useState(0);
  const [selectedGiftId, setSelectedGiftId] = useState<string>('cat-claw-cup');
  const [showQtyMenu, setShowQtyMenu] = useState(false);
  const [recentGiftIds, setRecentGiftIds] = useState<GiftItem['id'][]>([]);
  const [giftQty, setGiftQty] = useState<(typeof GIFT_QUANTITIES)[number]>(1);
  const [directCoinAmount, setDirectCoinAmount] = useState('10000');
  const [directCoinFeedback, setDirectCoinFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [firebaseConnecting, setFirebaseConnecting] = useState(false);
  const [previewProfile, setPreviewProfile] = useState<PreviewProfileTarget | null>(null);
  const [coinWarning, setCoinWarning] = useState('');
  const prefersReducedMotion = useReducedMotion();
  const [floatingGift, setFloatingGift] = useState<{
    id: string;
    emoji: string;
    image?: string;
    name: string;
    accentGradient: string;
    coins: number;
    quantity: number;
    comboCount?: number;
    sender: string;
    recipient: string;
    luckyMultiplier?: number;
    luckyWinCoins?: number;
  } | null>(null);
  const lastRemoteGiftIdRef = useRef<string | null>(
    [...room.messages].reverse().find((m) => m.type === 'gift')?.id ?? null
  );
  const lastLocalGiftAtRef = useRef<number>(0);
  const [giftCombo, setGiftCombo] = useState<{
    gift: GiftItem;
    recipient: string;
    quantity: number;
    comboCount: number;
    totalItems: number;
    expiresAt: number;
    progressPct: number;
  } | null>(null);
  const floatingGiftTimerRef = useRef<number | null>(null);
  const proWinTimerRef = useRef<number | null>(null);
  const [proWinBanner, setProWinBanner] = useState<{
    sender: string;
    winCoins: number;
    multiplier: number;
    giftEmoji: string;
  } | null>(null);
  const [inviteSeatNumber, setInviteSeatNumber] = useState<number | null>(null);
  const [seatActionTarget, setSeatActionTarget] = useState<MicSeat | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const mySeat = room.seats.find((s) => s.occupantId === user.id);
  const isSeated = Boolean(mySeat);
  const isMuted = mySeat ? mySeat.isMuted : false;
  const isHost = room.hostId === user.id;
  const isAdmin = isHost || room.adminIds.includes(user.id);

  const [micNoticeDismissed, setMicNoticeDismissed] = useState(false);

  const {
    micStatus,
    micPermissionState,
    micError,
    isEmbeddedIframe,
    micLevel,
    isSpeakingLocally,
    remotePeers,
    connectedAudioCount,
    speakingPeerUids,
    voiceEffect,
    setVoiceEffect,
    monitorSelf,
    setMonitorSelf,
    enableMic,
    clearMicError,
  } = useFirebaseRoomVoice({
    room,
    user,
    firebaseAuthUid,
    isSeated,
    seatNumber: mySeat?.seatNumber ?? 0,
    isMuted,
    speakerMuted: roomSpeakerMuted,
  });

  const activeVoicePreset = getVoiceEffectPreset(voiceEffect);

  const requestAndEnableMic = async (forceShowModal = false) => {
    const ok = await enableMic();
    if (!ok) {
      if (forceShowModal || !micNoticeDismissed) {
        setShowMicPermissionModal(true);
      }
    } else {
      setMicNoticeDismissed(false);
      setShowMicPermissionModal(false);
    }
    return ok;
  };

  const handleMicButtonPress = () => {
    if (!isSeated) {
      onJoinMic(room.id);
      void requestAndEnableMic();
      return;
    }
    if (micStatus !== 'active') {
      if (micStatus === 'denied' && micNoticeDismissed) {
        onToggleMute(room.id);
        return;
      }
      void requestAndEnableMic();
      if (isMuted) {
        onToggleMute(room.id);
      }
      return;
    }
    onToggleMute(room.id);
  };

  const handleConnectFirebaseVoice = async () => {
    if (!onConnectGoogleSync || firebaseConnecting) return;
    setFirebaseConnecting(true);
    try {
      const res = await onConnectGoogleSync();
      setShareToast(res.message);
      setTimeout(() => setShareToast(''), 2500);
    } finally {
      setFirebaseConnecting(false);
    }
  };

  const handleRoomDpFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateRoomCover) return;
    setRoomDpError('');
    setIsUploadingRoomDp(true);
    try {
      const dataUrl = await processRoomCoverFile(file);
      onUpdateRoomCover(room.id, dataUrl);
      setShareToast('Room DP updated!');
      window.setTimeout(() => setShareToast(''), 2200);
      setShowRoomDpModal(false);
    } catch (err) {
      setRoomDpError(err instanceof Error ? err.message : 'Could not load image');
    } finally {
      setIsUploadingRoomDp(false);
    }
  };

  const hostSeat = room.seats.find((s) => s.isHost) || room.seats[0];
  const guestSeats = room.seats.filter((s) => !s.isHost);

  const rocketLevel = room.rocketLevel ?? 1;
  const rocketTarget =
    ROCKET_LEVEL_THRESHOLDS[Math.min(rocketLevel - 1, ROCKET_LEVEL_THRESHOLDS.length - 1)];
  const rocketProgress = room.rocketProgress ?? 0;
  const rocketPct = Math.min(100, Math.round((rocketProgress / rocketTarget) * 100));

  const claimedTasksCount = dailyTasks.filter((t) => t.claimed).length;
  const claimableTasksCount = dailyTasks.filter((t) => t.progress >= t.target && !t.claimed).length;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.messages.length]);

  useEffect(() => {
    if (showChatComposer) {
      chatInputRef.current?.focus();
    }
  }, [showChatComposer]);

  const formatCompactCoins = (amount: number) => {
    if (amount >= 1_000_000) {
      const m = amount / 1_000_000;
      return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
    }
    if (amount >= 1_000) {
      const k = amount / 1_000;
      return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
    }
    return amount.toLocaleString();
  };

  const todayKey = getLocalDateKey(0);
  const weekKey = getLocalWeekKey();
  const monthKey = getLocalMonthKey();

  const currentCycleKey = getCurrent30DayCycleKey();

  const getContributionAmount = (
    entry: RoomContributionEntry,
    period: 'daily' | 'weekly' | 'monthly'
  ) => {
    if (entry.cycleKey !== currentCycleKey) return 0;
    if (period === 'daily') return entry.dailyKey === todayKey ? entry.dailyTotal : 0;
    if (period === 'weekly') return entry.weeklyKey === weekKey ? entry.weeklyTotal : 0;
    return entry.monthlyKey === monthKey ? entry.monthlyTotal : 0;
  };

  const thisRoomContributors = roomContributions
    .filter((c) => c.roomId === room.id && c.cycleKey === currentCycleKey)
    .map((c) => ({ entry: c, amount: getContributionAmount(c, contribPeriod) }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const thisRoomDailyTotal = roomContributions
    .filter(
      (c) => c.roomId === room.id && c.cycleKey === currentCycleKey && c.dailyKey === todayKey
    )
    .reduce((sum, c) => sum + c.dailyTotal, 0);

  const myRoomContribIdx = thisRoomContributors.findIndex(
    (item) => item.entry.yamiUid === user.uid
  );
  const myRoomContribRank = myRoomContribIdx >= 0 ? myRoomContribIdx + 1 : null;
  const myRoomContribAmount =
    myRoomContribIdx >= 0 ? thisRoomContributors[myRoomContribIdx].amount : 0;

  const roomsPool = allRooms.length > 0 ? allRooms : [room];
  const roomLeaderboardRows = roomsPool
    .map((r) => {
      const total = roomContributions
        .filter((c) => c.roomId === r.id)
        .reduce((sum, c) => sum + getContributionAmount(c, contribPeriod), 0);
      return { room: r, total };
    })
    .filter((row) => row.total > 0 || row.room.id === room.id)
    .sort((a, b) => b.total - a.total);
  const myCurrentRoomRankIdx = roomLeaderboardRows.findIndex((r) => r.room.id === room.id);
  const myCurrentRoomRank = myCurrentRoomRankIdx >= 0 ? myCurrentRoomRankIdx + 1 : null;
  const myCurrentRoomTotal =
    myCurrentRoomRankIdx >= 0 ? roomLeaderboardRows[myCurrentRoomRankIdx].total : 0;

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    onSendMessage(room.id, messageText.trim());
    setMessageText('');
    setShowEmojis(false);
  };

  const handleSaveAnnouncement = (e: FormEvent) => {
    e.preventDefault();
    onUpdateAnnouncement(room.id, announcementDraft.trim());
    setShowNoticeModal(false);
  };

  const handleShareRoom = () => {
    const shareText = `Join "${room.name}" (ID: ${room.hostUid}) on AUREVO Live!`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    setShareToast('Room link & ID copied!');
    setTimeout(() => setShareToast(''), 2200);
  };

  useEffect(() => {
    if (!giftCombo) return;
    const intervalId = window.setInterval(() => {
      const remaining = giftCombo.expiresAt - Date.now();
      if (remaining <= 0) {
        setGiftCombo(null);
      } else {
        setGiftCombo((prev) =>
          prev ? { ...prev, progressPct: Math.max(0, Math.min(100, (remaining / 5000) * 100)) } : null
        );
      }
    }, 60);
    return () => window.clearInterval(intervalId);
  }, [giftCombo?.expiresAt]);

  useEffect(() => {
    return () => {
      if (floatingGiftTimerRef.current) window.clearTimeout(floatingGiftTimerRef.current);
      if (proWinTimerRef.current) window.clearTimeout(proWinTimerRef.current);
    };
  }, []);

  const triggerGiftCelebration = (params: {
    gift: GiftItem;
    recipient: string;
    quantity: number;
    comboCount: number;
    luckyMultiplier?: number;
    luckyWinCoins?: number;
  }) => {
    const { gift, recipient, quantity, comboCount, luckyMultiplier, luckyWinCoins } = params;
    lastLocalGiftAtRef.current = Date.now();
    const hasLuckyWin = Boolean(luckyWinCoins && luckyWinCoins > 0 && (luckyMultiplier ?? 0) >= 2);
    setFloatingGift({
      id: `${Date.now()}-${comboCount}`,
      emoji: gift.emoji,
      image: gift.image,
      name: gift.name,
      accentGradient: gift.accentGradient,
      coins: gift.coins * quantity,
      quantity,
      comboCount,
      sender: user.name,
      recipient,
      luckyMultiplier,
      luckyWinCoins,
    });
    if (floatingGiftTimerRef.current) window.clearTimeout(floatingGiftTimerRef.current);
    floatingGiftTimerRef.current = window.setTimeout(
      () => {
        setFloatingGift(null);
      },
      hasLuckyWin ? 4200 : 3400
    );

    if (hasLuckyWin) {
      setProWinBanner({
        sender: user.name,
        winCoins: luckyWinCoins!,
        multiplier: luckyMultiplier ?? 10,
        giftEmoji: gift.emoji,
      });
      if (proWinTimerRef.current) window.clearTimeout(proWinTimerRef.current);
      proWinTimerRef.current = window.setTimeout(() => setProWinBanner(null), 5000);
    }
  };

  useEffect(() => {
    const latestGiftMsg = [...room.messages].reverse().find((m) => m.type === 'gift' && m.gift);
    if (!latestGiftMsg || !latestGiftMsg.gift) return;
    if (latestGiftMsg.id === lastRemoteGiftIdRef.current) return;
    lastRemoteGiftIdRef.current = latestGiftMsg.id;

    // Avoid duplicating the animation we just launched locally
    if (
      latestGiftMsg.senderId === user.id &&
      Date.now() - lastLocalGiftAtRef.current < 1500
    ) {
      return;
    }

    const catalogMatch = activeGiftsCatalog.find((g) => g.id === latestGiftMsg.gift!.id);
    const hasLuckyWin = Boolean(
      latestGiftMsg.gift.luckyWinCoins &&
        latestGiftMsg.gift.luckyWinCoins > 0 &&
        (latestGiftMsg.gift.luckyMultiplier ?? 0) >= 2
    );
    setFloatingGift({
      id: `${latestGiftMsg.id}-remote`,
      emoji: latestGiftMsg.gift.emoji,
      image: latestGiftMsg.gift.image || catalogMatch?.image,
      name: latestGiftMsg.gift.name,
      accentGradient: catalogMatch?.accentGradient || 'from-pink-500 via-purple-500 to-amber-400',
      coins: latestGiftMsg.gift.coins,
      quantity: latestGiftMsg.gift.quantity ?? 1,
      sender: latestGiftMsg.senderName,
      recipient: latestGiftMsg.gift.recipientName,
      luckyMultiplier: latestGiftMsg.gift.luckyMultiplier,
      luckyWinCoins: latestGiftMsg.gift.luckyWinCoins,
    });
    if (floatingGiftTimerRef.current) window.clearTimeout(floatingGiftTimerRef.current);
    floatingGiftTimerRef.current = window.setTimeout(
      () => {
        setFloatingGift(null);
      },
      hasLuckyWin ? 4200 : 3400
    );
  }, [room.messages, user.id]);

  const handleGiftSend = (gift: GiftItem) => {
    const totalCost = gift.coins * giftQty;
    if (user.coins < totalCost) {
      setCoinWarning(
        `Need ${(totalCost - user.coins).toLocaleString()} more coins for ${giftQty}x ${gift.name}.`
      );
      return;
    }
    const res = onSendGift(room.id, gift, giftRecipient, giftQty);
    if (res.ok) {
      setCoinWarning('');
      setRecentGiftIds((prev) => [gift.id, ...prev.filter((id) => id !== gift.id)].slice(0, 8));
      setShowGiftPanel(false);
      const isContinuingSameCombo =
        giftCombo &&
        giftCombo.gift.id === gift.id &&
        giftCombo.recipient === giftRecipient &&
        giftCombo.quantity === giftQty;
      const nextComboCount = isContinuingSameCombo ? giftCombo.comboCount + 1 : 1;
      const nextTotalItems = isContinuingSameCombo
        ? giftCombo.totalItems + giftQty
        : giftQty;

      setGiftCombo({
        gift,
        recipient: giftRecipient,
        quantity: giftQty,
        comboCount: nextComboCount,
        totalItems: nextTotalItems,
        expiresAt: Date.now() + 5000,
        progressPct: 100,
      });

      triggerGiftCelebration({
        gift,
        recipient: giftRecipient,
        quantity: giftQty,
        comboCount: nextComboCount,
        luckyMultiplier: res.luckyMultiplier,
        luckyWinCoins: res.luckyWinCoins,
      });
    } else if (!isNetOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      setCoinWarning('Net off hai! Internet on karein tab gift aur coins send honge.');
    }
  };

  const handleComboTap = () => {
    if (!giftCombo) return;
    if (!isNetOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      setShareToast('Net off hai! Internet on karein tab gift send hoga.');
      window.setTimeout(() => setShareToast(''), 2400);
      return;
    }
    const { gift, recipient, quantity, comboCount, totalItems } = giftCombo;
    const totalCost = gift.coins * quantity;
    if (user.coins < totalCost) {
      setShareToast(`Need ${(totalCost - user.coins).toLocaleString()} more coins for combo!`);
      window.setTimeout(() => setShareToast(''), 2200);
      return;
    }
    const res = onSendGift(room.id, gift, recipient, quantity);
    if (res.ok) {
      const nextComboCount = comboCount + 1;
      setGiftCombo({
        gift,
        recipient,
        quantity,
        comboCount: nextComboCount,
        totalItems: totalItems + quantity,
        expiresAt: Date.now() + 5000,
        progressPct: 100,
      });
      triggerGiftCelebration({
        gift,
        recipient,
        quantity,
        comboCount: nextComboCount,
        luckyMultiplier: res.luckyMultiplier,
        luckyWinCoins: res.luckyWinCoins,
      });
    } else {
      setShareToast('Net off hai! Internet on karein tab gift send hoga.');
      window.setTimeout(() => setShareToast(''), 2400);
    }
  };

  const openHostProfilePreview = () => {
    const isSelfHost = room.hostUid === user.uid;
    setPreviewProfile({
      id: room.hostId,
      uid: room.hostUid,
      name: room.hostName,
      avatar: room.hostAvatar,
      vipLevel: isSelfHost
        ? user.vipLevel ?? 0
        : room.hostVipLevel ?? hostSeat?.occupantVipLevel ?? 0,
      familyName: room.hostFamilyName,
      familyColor: room.hostFamilyColor,
      roleLabel: 'Room Host',
      isAdmin: true,
      bio: room.subtitle || room.announcement,
      charm: hostSeat?.charm ?? (isSelfHost ? user.charm ?? 0 : 0),
      level: isSelfHost ? user.level : 0,
      followersCount: isSelfHost ? user.followers : 73,
      followingCount: isSelfHost ? user.following : 49,
      canGift: !isSelfHost,
    });
  };

  const openSelfProfilePreview = () => {
    setPreviewProfile({
      id: user.id,
      uid: user.uid,
      name: user.name,
      avatar: user.avatar,
      vipLevel: user.vipLevel ?? 0,
      familyName: user.familyName,
      familyColor: user.familyColor,
      roleLabel: isHost ? 'Room Host' : isAdmin ? 'Room Admin' : isSeated ? `Mic #${mySeat?.seatNumber}` : 'Member',
      isAdmin,
      isSelf: true,
      bio: user.bio,
      level: user.level,
      followingCount: user.following,
      followersCount: user.followers,
      charm: mySeat?.charm ?? user.charm ?? 0,
      cpPartnerName: user.cpPartner?.name,
      canGift: false,
    });
  };

  const handleSeatClick = (seat: MicSeat) => {
    if (!seat.occupantId) {
      if (seat.isHost && room.hostId !== user.id) {
        openHostProfilePreview();
        return;
      }
      if (seat.isLocked && !isAdmin) {
        setShareToast('This mic is locked');
        window.setTimeout(() => setShareToast(''), 2200);
        return;
      }
      setSeatActionTarget(seat);
      return;
    }
    if (seat.occupantId === user.id) {
      openSelfProfilePreview();
    } else if (seat.occupantName && seat.occupantAvatar) {
      const occupantIsHost = seat.isHost;
      const occupantIsAdmin = occupantIsHost || room.adminIds.includes(seat.occupantId);
      const matchedParticipant = room.participants.find((p) => p.id === seat.occupantId);
      const occupantUid = occupantIsHost ? room.hostUid : seat.occupantUid || matchedParticipant?.uid;

      setPreviewProfile({
        id: seat.occupantId,
        uid: occupantUid,
        name: seat.occupantName,
        avatar: seat.occupantAvatar,
        vipLevel: occupantIsHost
          ? room.hostVipLevel ?? seat.occupantVipLevel ?? 0
          : seat.occupantVipLevel ?? 0,
        familyName: occupantIsHost ? room.hostFamilyName : seat.occupantFamilyName,
        familyColor: occupantIsHost ? room.hostFamilyColor : seat.occupantFamilyColor,
        roleLabel: occupantIsHost ? 'Room Host' : occupantIsAdmin ? 'Room Admin' : 'Speaker',
        isAdmin: occupantIsAdmin,
        bio: occupantIsHost ? room.subtitle : `Active on Mic #${seat.seatNumber} in ${room.name}`,
        charm: seat.charm ?? 0,
        canGift: true,
      });
    }
  };

  const seatedRecipients = Array.from(
    new Set(room.seats.filter((s) => s.occupantName).map((s) => s.occupantName as string))
  );

  const visibleMessages =
    chatFilter === 'chat' ? room.messages.filter((m) => m.type === 'chat') : room.messages;

  const latestLuckyMsg = [...room.messages]
    .reverse()
    .find((m) => m.type === 'gift' && m.gift?.isLucky && (m.gift?.luckyMultiplier ?? 0) >= 2);

  const dismissMicPermissionModal = () => {
    setMicNoticeDismissed(true);
    clearMicError();
    setShowMicPermissionModal(false);
  };

  const micPermissionModal = (
    <AnimatePresence>
      {showMicPermissionModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismissMicPermissionModal}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="surface-4k-dark w-full max-w-sm rounded-3xl border border-white/15 bg-[#1B0B33] p-5 text-white shadow-2xl"
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-pink-500/20 text-pink-300">
                  <ShieldAlert className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    Microphone Access
                  </h2>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                    Status:{' '}
                    <span
                      className={
                        micPermissionState === 'granted'
                          ? 'text-emerald-300'
                          : micPermissionState === 'denied' || micPermissionState === 'unsupported'
                            ? 'text-amber-300'
                            : 'text-amber-300'
                      }
                    >
                      {micPermissionState === 'granted'
                        ? 'Allowed'
                        : micPermissionState === 'denied'
                          ? 'Needs Browser Allow'
                          : micPermissionState === 'unsupported'
                            ? 'Unavailable'
                            : 'Prompt Required'}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissMicPermissionModal}
                aria-label="Close microphone permission dialog"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="rounded-2xl border border-white/10 bg-black/30 p-3 text-xs leading-relaxed text-slate-200">
              {micError ||
                'Allow microphone access so your voice transmits live to everyone seated and listening in this room.'}
            </p>

            {(micPermissionState === 'denied' || micStatus === 'denied') && (
              <div className="mt-2.5 space-y-1.5 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
                <p className="font-bold text-amber-200">Easy 2-Step Mic Unblock:</p>
                <p>
                  1. Browser address bar mein <span className="font-bold text-white">Lock 🔒 / Settings</span> icon par tap karein aur{' '}
                  <span className="font-bold text-white">Microphone → Allow</span> kar dein.
                </p>
                <p>
                  2. Phir neeche <span className="font-bold text-white">Allow Microphone</span> dabain (ya agar preview frame mein hain to Full Tab mein kholen).
                </p>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void requestAndEnableMic(true)}
                disabled={micStatus === 'requesting'}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#7C3AED] px-4 text-sm font-bold text-white shadow-lg shadow-pink-500/25 disabled:opacity-60"
              >
                <Mic className="h-4 w-4" />
                <span>
                  {micStatus === 'requesting' ? 'Requesting Permission...' : 'Allow Microphone'}
                </span>
              </button>

              {isEmbeddedIframe && (
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl border border-amber-300/40 bg-amber-400/15 px-4 text-xs font-bold text-amber-100 hover:bg-amber-400/25"
                >
                  <span>Open Fullscreen Tab to Allow Mic ↗</span>
                </a>
              )}

              <button
                type="button"
                onClick={dismissMicPermissionModal}
                className="min-h-[40px] w-full rounded-2xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                {isSeated ? 'Continue on Mic Seat' : 'Continue Listening Only'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (isMinimized) {
    return (
      <>
        <motion.div
          initial={{ y: 24, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          className="pointer-events-auto fixed inset-x-3 bottom-[78px] z-40 mx-auto max-w-md sm:left-auto sm:right-4 sm:mx-0 sm:w-[356px]"
        >
          <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-pink-400/35 bg-[#1B0834]/95 p-2 shadow-2xl shadow-purple-950/60 backdrop-blur-xl">
            <button
              type="button"
              onClick={onRestoreRoom}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              aria-label={`Restore ${room.name}`}
            >
              <div className="relative shrink-0">
                <AvatarBadge
                  name={room.hostName}
                  avatarId={room.hostAvatar}
                  size="sm"
                  vipLevel={room.hostVipLevel ?? 0}
                  isSpeaking={
                    (isSeated && !isMuted && isSpeakingLocally) ||
                    speakingPeerUids.size > 0
                  }
                />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-400 ring-2 ring-[#1B0834]">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-extrabold text-white">{room.name}</p>
                <p className="truncate text-[10px] font-semibold text-pink-200/90">
                  {isSeated
                    ? isMuted
                      ? 'Mic OFF · Room active'
                      : micStatus === 'active'
                        ? `Mic ON${voiceEffect !== 'normal' ? ` · ${activeVoicePreset.emoji} ${activeVoicePreset.name}` : ''} · ${remotePeers.length} live`
                        : 'Mic permission needed'
                    : `Listening · ${room.listenersCount} online`}
                </p>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleMicButtonPress}
                aria-label={
                  !isSeated
                    ? 'Take Mic & Speak'
                    : isMuted
                      ? 'Unmute Mic'
                      : 'Mute Mic'
                }
                title={
                  !isSeated
                    ? 'Take Mic'
                    : isMuted
                      ? 'Unmute Mic'
                      : 'Mute Mic'
                }
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                  isSeated && !isMuted && micStatus === 'active'
                    ? 'border-emerald-300/70 bg-emerald-500 text-white'
                    : isSeated && isMuted
                      ? 'border-amber-300/60 bg-amber-500/25 text-amber-200'
                      : 'border-pink-400/40 bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {isSeated && isMuted ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={onRestoreRoom}
                aria-label="Expand Room"
                title="Expand Room"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <Maximize2 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onLeaveRoom}
                aria-label="Leave Room"
                title="Leave Room"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-400/30 bg-rose-500/20 text-rose-200 transition-colors hover:bg-rose-500/35"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.div>
        {micPermissionModal}
      </>
    );
  }

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden bg-[#09090C] text-[#F7F4EC]">
      {/* Obsidian & Gold Royal Concert Stage Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={roomRoyalStageBg}
          alt=""
          referrerPolicy="no-referrer"
          decoding="async"
          className="h-full w-full object-cover object-top opacity-45"
        />
        <SafeImage
          src={room.coverImage}
          alt=""
          className="absolute inset-x-0 top-0 h-80 w-full scale-105 object-cover opacity-20 mix-blend-screen blur-xl"
        />
        {/* Balanced Obsidian Gold Contrast Scrim */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#09090C]/70 via-[#110E0B]/70 to-[#09090C]/98" />

        {/* Stage Top Gold Spotlights */}
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-500/18 blur-3xl" />
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="absolute left-1/2 top-16 h-56 w-72 -translate-x-1/2 rounded-full bg-yellow-500/10 blur-3xl" />
      </div>

      {/* Share / Copy Toast */}
      <AnimatePresence>
        {shareToast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-bold text-white shadow-lg"
          >
            {shareToast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Room Header Capsule + Actions */}
      <header className="sticky top-0 z-30 bg-gradient-to-b from-[#09090C]/90 to-transparent px-3 pt-2.5 pb-1.5 backdrop-blur-md sm:px-5">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          {/* Room Capsule */}
          <button
            type="button"
            onClick={openHostProfilePreview}
            className="flex min-w-0 items-center gap-2 rounded-full border border-white/15 bg-black/35 py-1 pl-1 pr-2.5 text-left backdrop-blur-md transition-colors hover:bg-black/50"
          >
            {room.coverImage ? (
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-amber-300/45 bg-[#1B1136]">
                <SafeImage
                  src={room.coverImage}
                  alt={room.name}
                  className="h-full w-full object-cover"
                  fallbackTitle={room.name}
                />
              </div>
            ) : (
              <AvatarBadge
                name={room.hostName}
                avatarId={room.hostAvatar}
                size="sm"
                vipLevel={room.hostVipLevel ?? 0}
              />
            )}
            <div className="min-w-0">
              <p className="max-w-[140px] truncate text-xs font-extrabold text-white sm:max-w-[220px] sm:text-sm">
                {room.name}
              </p>
              <div className="flex items-center gap-1 text-[10px] text-slate-200">
                <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 text-[8px] font-black text-[#1A052E]">
                  ★
                </span>
                <span className="font-mono font-semibold tabular-nums">ID:{room.hostUid}</span>
                {(room.hostVipLevel ?? 0) > 0 && (
                  <span
                    className={`rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                      room.hostVipLevel ?? 0
                    )}`}
                  >
                    VIP {room.hostVipLevel}
                  </span>
                )}
              </div>
            </div>
            <span
              aria-hidden="true"
              className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-pink-500 to-fuchsia-400 text-xs shadow-md shadow-pink-500/40"
            >
              💗
            </span>
          </button>

          {/* Top Right Action Icons: Megaphone, Share, Minimize, Power */}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => {
                setAnnouncementDraft(room.announcement || '');
                setShowNoticeModal(true);
              }}
              aria-label="Room Announcement"
              title="Room Announcement"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 sm:h-11 sm:w-11"
            >
              <Megaphone className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handleShareRoom}
              aria-label="Share Room"
              title="Share Room"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 sm:h-11 sm:w-11"
            >
              <Share2 className="h-5 w-5" />
            </button>

            {onMinimizeRoom && (
              <button
                type="button"
                onClick={onMinimizeRoom}
                aria-label="Minimize Room"
                title="Minimize Room"
                className="flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 sm:h-11 sm:w-11"
              >
                <Minimize2 className="h-5 w-5" />
              </button>
            )}

            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="Leave Room"
              title="Leave Room"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-rose-500/20 hover:text-rose-200 sm:h-11 sm:w-11"
            >
              <Power className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Second Row: Speaker Mute + Heat Flame + BOSS Switch + Admin */}
        <div className="mx-auto mt-1.5 flex max-w-4xl items-center justify-between px-1">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRoomSpeakerMuted((prev) => !prev)}
                aria-label={roomSpeakerMuted ? 'Unmute room sound' : 'Mute room sound'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white/90 hover:bg-black/50"
              >
                {roomSpeakerMuted ? (
                  <VolumeX className="h-4 w-4 text-rose-300" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>

              <div className="inline-flex h-8 items-center gap-1 rounded-full bg-black/35 px-2.5 text-xs font-bold text-white">
                <span>🔥</span>
                <span className="font-mono tabular-nums">{room.listenersCount}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setContribTab('room_contributors');
                  setContribPeriod('daily');
                  setShowContributionModal(true);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-amber-400/35 bg-black/40 px-2.5 text-xs font-bold text-amber-200 backdrop-blur-md transition-colors hover:border-amber-300/60 hover:bg-black/55"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                <span>Daily</span>
                <span className="font-mono text-white tabular-nums">
                  {formatCompactCoins(thisRoomDailyTotal)}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black tracking-wide text-slate-200">BOSS</span>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(room.bossMode)}
                onClick={() => {
                  if (isAdmin) {
                    onToggleBossMode(room.id);
                  } else {
                    setShareToast('Only Host or Room Admin can toggle BOSS seat');
                    setTimeout(() => setShareToast(''), 2000);
                  }
                }}
                aria-label="Toggle BOSS seat"
                className={`relative h-5 w-10 rounded-full transition-colors ${
                  room.bossMode ? 'bg-amber-400' : 'bg-white/30'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    room.bossMode ? 'left-5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAdminPanel(true)}
                className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-violet-300/35 bg-violet-600/35 px-3 text-xs font-bold text-white backdrop-blur-md hover:bg-violet-600/50"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                <span>Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isSeated) {
                  onLeaveMic(room.id);
                } else {
                  onJoinMic(room.id);
                  void requestAndEnableMic();
                }
              }}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-bold backdrop-blur-md transition-colors ${
                isSeated
                  ? 'border-pink-400/50 bg-pink-500/25 text-pink-100'
                  : 'border-white/20 bg-black/35 text-white hover:bg-white/15'
              }`}
            >
              {isSeated && isMuted ? (
                <MicOff className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <Mic className="h-3.5 w-3.5 text-pink-300" />
              )}
              <span>{isSeated ? (mySeat?.isHost ? 'On Host' : 'On Mic') : 'Take Mic'}</span>
            </button>
          </div>
        </div>

        {/* Live Mic & Firebase WebRTC Voice Status Strip */}
        {(isSeated || remotePeers.length > 0 || (micError && !micNoticeDismissed)) && (
          <div className="mx-auto mt-1.5 flex max-w-4xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-3 py-1.5 text-[11px] backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-2 w-2 rounded-full ${
                  micStatus === 'active' && !isMuted
                    ? 'animate-pulse bg-emerald-400'
                    : micStatus === 'denied'
                      ? 'bg-amber-400'
                      : 'bg-amber-300'
                }`}
              />
              <span className="font-bold text-white/95">
                {micError && !micNoticeDismissed
                  ? micError
                  : !isSeated
                    ? `Listening · ${remotePeers.length} live on voice`
                    : isMuted
                      ? 'Mic Muted — tap Mic next to Gift to speak'
                      : micStatus === 'active'
                        ? firebaseAuthUid
                          ? `Mic ON · Firebase Voice Live (${connectedAudioCount}/${remotePeers.length})`
                          : 'Mic ON (Local)'
                        : micStatus === 'requesting'
                          ? 'Connecting microphone...'
                          : micStatus === 'denied'
                            ? 'Seated on Mic · Tap Allow Mic anytime'
                            : 'Tap Mic to enable voice'}
              </span>
              {isSeated && !isMuted && micStatus === 'active' && (
                <span className="inline-flex h-3 items-end gap-0.5" aria-hidden="true">
                  {[0.35, 0.7, 1, 0.6].map((scale, idx) => (
                    <span
                      key={idx}
                      className="w-0.5 rounded-full bg-emerald-400 transition-all duration-100"
                      style={{
                        height: `${Math.max(3, Math.round((micLevel / 100) * 12 * scale))}px`,
                      }}
                    />
                  ))}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {isSeated && (
                <button
                  type="button"
                  onClick={() => setShowVoiceChangerModal(true)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition-colors ${
                    voiceEffect !== 'normal'
                      ? 'border-pink-400/60 bg-pink-500/25 text-pink-100'
                      : 'border-white/20 bg-white/10 text-white/90 hover:bg-white/20'
                  }`}
                >
                  <Wand2 className="h-3 w-3 text-pink-300" />
                  <span>
                    {voiceEffect !== 'normal'
                      ? `${activeVoicePreset.emoji} ${activeVoicePreset.name}`
                      : 'Voice FX'}
                  </span>
                </button>
              )}
              {(micStatus === 'denied' ||
                (isSeated && micStatus !== 'active' && micStatus !== 'requesting')) && (
                <button
                  type="button"
                  onClick={() => void requestAndEnableMic(true)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white ${
                    micStatus === 'denied'
                      ? 'bg-gradient-to-r from-amber-500 to-pink-500'
                      : 'bg-pink-500'
                  }`}
                >
                  {micStatus === 'denied' ? 'Allow Mic' : 'Enable Mic'}
                </button>
              )}
              {micError && !micNoticeDismissed && (
                <button
                  type="button"
                  onClick={() => {
                    setMicNoticeDismissed(true);
                    clearMicError();
                  }}
                  aria-label="Dismiss microphone notice"
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
              {!firebaseAuthUid && onConnectGoogleSync && (
                <button
                  type="button"
                  onClick={() => void handleConnectFirebaseVoice()}
                  disabled={firebaseConnecting}
                  className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs"
                >
                  <Radio className="h-3 w-3" />
                  <span>{firebaseConnecting ? 'Connecting...' : 'Connect Firebase Voice'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Stage + Chat Area */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col px-3 pb-20 pt-1 sm:px-6">
        {/* Center-Stage 4K Gift Animation Showcase */}
        <AnimatePresence mode="wait">
          {floatingGift && (() => {
            const luckyMult = floatingGift.luckyMultiplier ?? 0;
            const hasLuckyWin = Boolean(floatingGift.luckyWinCoins && floatingGift.luckyWinCoins > 0);
            const isJackpot = luckyMult >= 100;
            const sparkOffsets = [
              { x: -110, y: -70, delay: 0.02, symbol: '✨' },
              { x: 112, y: -64, delay: 0.06, symbol: '⭐' },
              { x: -125, y: 18, delay: 0.1, symbol: '💫' },
              { x: 125, y: 24, delay: 0.12, symbol: '✨' },
              { x: -78, y: -115, delay: 0.08, symbol: '🌟' },
              { x: 82, y: -110, delay: 0.14, symbol: '💖' },
              { x: -85, y: 88, delay: 0.16, symbol: '✨' },
              { x: 90, y: 85, delay: 0.18, symbol: '🔥' },
            ];

            return (
              <motion.div
                key={floatingGift.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.25 }}
                className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center px-4"
              >
                {/* Radial Stage Spotlight Glow */}
                <div
                  className={`absolute h-72 w-72 rounded-full blur-3xl ${
                    isJackpot
                      ? 'bg-gradient-to-tr from-amber-400/55 via-rose-500/45 to-cyan-400/50'
                      : hasLuckyWin
                        ? 'bg-gradient-to-tr from-amber-400/45 via-fuchsia-500/35 to-yellow-300/40'
                        : 'bg-gradient-to-tr from-fuchsia-500/35 via-purple-600/30 to-amber-400/25'
                  }`}
                />

                <div className="relative flex flex-col items-center">
                  {/* Expanding Shockwave Halo Rings */}
                  {!prefersReducedMotion && (
                    <>
                      <motion.div
                        initial={{ scale: 0.4, opacity: 0.9 }}
                        animate={{ scale: 2.25, opacity: 0 }}
                        transition={{ duration: 1.05, ease: 'easeOut' }}
                        className={`absolute top-1/2 h-36 w-36 -translate-y-1/2 rounded-full border-2 ${
                          hasLuckyWin ? 'border-amber-300' : 'border-fuchsia-400'
                        }`}
                      />
                      <motion.div
                        initial={{ scale: 0.55, opacity: 0.75 }}
                        animate={{ scale: 1.85, opacity: 0 }}
                        transition={{ duration: 0.9, delay: 0.12, ease: 'easeOut' }}
                        className="absolute top-1/2 h-36 w-36 -translate-y-1/2 rounded-full border border-white/60"
                      />
                    </>
                  )}

                  {/* Bursting Radial Sparkles */}
                  {!prefersReducedMotion &&
                    sparkOffsets.map((sp, idx) => (
                      <motion.span
                        key={idx}
                        initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
                        animate={{
                          x: sp.x,
                          y: sp.y,
                          scale: [0.3, 1.35, 0.75],
                          opacity: [0, 1, 0],
                        }}
                        transition={{ duration: 1.25, delay: sp.delay, ease: 'easeOut' }}
                        className="absolute top-12 text-xl drop-shadow-[0_0_10px_rgba(255,255,255,0.85)]"
                      >
                        {sp.symbol}
                      </motion.span>
                    ))}

                  {/* Hero 4K Gift Artwork / Giant 3D Emoji */}
                  <motion.div
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0, scale: 0.95 }
                        : { opacity: 0, scale: 0.3, y: 55, rotate: -10 }
                    }
                    animate={
                      prefersReducedMotion
                        ? { opacity: 1, scale: 1 }
                        : {
                            opacity: 1,
                            scale: [0.3, 1.16, 1],
                            y: [55, -8, 0],
                            rotate: [-10, 4, 0],
                          }
                    }
                    exit={{ opacity: 0, scale: 1.12, y: -28 }}
                    transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                    className="relative"
                  >
                    {floatingGift.image ? (
                      <div
                        className={`relative h-32 w-32 overflow-hidden rounded-3xl p-[3px] shadow-[0_0_50px_rgba(232,56,245,0.65)] sm:h-40 sm:w-40 ${
                          hasLuckyWin
                            ? 'bg-gradient-to-br from-amber-300 via-pink-500 to-cyan-400'
                            : 'bg-gradient-to-br from-fuchsia-400 via-purple-500 to-amber-300'
                        }`}
                      >
                        <img
                          src={floatingGift.image}
                          alt={floatingGift.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full rounded-[21px] object-cover"
                        />
                      </div>
                    ) : (
                      <div
                        className={`flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/40 bg-gradient-to-br ${floatingGift.accentGradient} shadow-[0_0_50px_rgba(232,56,245,0.6)] sm:h-36 sm:w-36`}
                      >
                        <span className="text-6xl drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)] sm:text-7xl">
                          {floatingGift.emoji}
                        </span>
                      </div>
                    )}

                    {(floatingGift.comboCount ?? 0) > 1 && (
                      <motion.span
                        initial={{ scale: 0.6 }}
                        animate={{ scale: [0.8, 1.2, 1] }}
                        transition={{ duration: 0.3 }}
                        className="absolute -right-3 -top-2 rounded-full border border-white/40 bg-gradient-to-r from-amber-400 via-orange-500 to-pink-500 px-3 py-1 font-mono text-xs font-black italic text-white shadow-xl"
                      >
                        COMBO x{floatingGift.comboCount}
                      </motion.span>
                    )}
                  </motion.div>

                  {/* Gift Details & Recipient Ribbon */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: 0.12 }}
                    className="mt-3 flex flex-col items-center rounded-3xl border border-white/20 bg-[#140728]/90 px-5 py-2.5 text-center shadow-2xl backdrop-blur-xl"
                  >
                    <p className="font-display text-sm font-extrabold tracking-tight text-white sm:text-base">
                      <span className="text-amber-300">{floatingGift.sender}</span> sent{' '}
                      {floatingGift.quantity > 1 ? (
                        <span className="font-mono text-pink-300">{floatingGift.quantity}x </span>
                      ) : null}
                      <span>{floatingGift.name}</span>
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-pink-200">
                      To {floatingGift.recipient} ·{' '}
                      <span className="font-mono text-amber-300">
                        {formatCompactCoins(floatingGift.coins)} Coins
                      </span>
                    </p>
                  </motion.div>

                  {/* Lucky Multiplier Explosion Banner (10x / 20x / 50x / 100x / 700x) */}
                  {hasLuckyWin && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.5, y: 10 }}
                      animate={{ opacity: 1, scale: [0.7, 1.12, 1], y: 0 }}
                      transition={{ duration: 0.45, delay: 0.16 }}
                      className={`mt-2.5 flex items-center gap-2.5 rounded-full border-2 px-5 py-2 shadow-2xl ${
                        isJackpot
                          ? 'border-yellow-200 bg-gradient-to-r from-amber-400 via-rose-500 to-purple-600 shadow-amber-400/60'
                          : 'border-amber-200/80 bg-gradient-to-r from-amber-500 via-orange-500 to-pink-600 shadow-amber-500/50'
                      }`}
                    >
                      <span className="font-mono text-lg font-black tracking-tight text-yellow-100 drop-shadow sm:text-xl">
                        {luckyMult >= 700 ? '👑 700x MEGA JACKPOT!' : `⚡ ${luckyMult}x LUCKY WIN!`}
                      </span>
                      <span className="rounded-full bg-black/35 px-2.5 py-0.5 font-mono text-xs font-extrabold text-amber-200 tabular-nums">
                        +{floatingGift.luckyWinCoins?.toLocaleString()} 🪙
                      </span>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            );
          })()}
        </AnimatePresence>

        {/* Center Host King Throne on Concert Stage */}
        <div className="mb-3 flex flex-col items-center">
          <button
            type="button"
            onClick={() =>
              hostSeat ? handleSeatClick(hostSeat) : openHostProfilePreview()
            }
            className="group flex flex-col items-center gap-1 focus-visible:outline-none"
          >
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300/85 bg-gradient-to-b from-amber-400/30 to-rose-900/60 p-[2px] shadow-[0_0_25px_rgba(251,191,36,0.45)] transition-transform group-active:scale-95">
              <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-b from-rose-700 via-red-900 to-[#3B0617]">
                {hostSeat?.occupantId && hostSeat.occupantName && hostSeat.occupantAvatar ? (
                  <AvatarBadge
                    name={hostSeat.occupantName}
                    avatarId={hostSeat.occupantAvatar}
                    size="lg"
                    vipLevel={hostSeat.occupantVipLevel ?? room.hostVipLevel ?? 0}
                    isSpeaking={
                      !hostSeat.isMuted &&
                      ((hostSeat.occupantId === user.id && isSpeakingLocally) ||
                        Boolean(hostSeat.occupantUid && speakingPeerUids.has(hostSeat.occupantUid)) ||
                        hostSeat.isSpeaking)
                    }
                    isMuted={hostSeat.isMuted}
                  />
                ) : (
                  <Crown className="h-7 w-7 fill-amber-300 text-amber-300" />
                )}
              </div>
              <span className="absolute -top-2.5 flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 px-1.5 py-0.5 font-mono text-[8px] font-black tracking-wider text-[#1A052E] shadow-md">
                <Crown className="h-2.5 w-2.5 fill-[#1A052E]" />
                <span>KING</span>
              </span>
            </div>

            {(() => {
              const hostVip = hostSeat?.occupantVipLevel ?? room.hostVipLevel ?? 0;
              const hostNameCls = getNameColorClass(
                hostVip,
                hostSeat?.occupantUid || room.hostUid,
                'text-slate-100'
              );
              return (
                <div className="flex max-w-[180px] items-center justify-center gap-1">
                  {hostVip > 0 && (
                    <span
                      className={`shrink-0 rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                        hostVip
                      )}`}
                    >
                      VIP {hostVip}
                    </span>
                  )}
                  <span className={`truncate text-xs font-extrabold ${hostNameCls}`}>
                    {hostSeat?.occupantName || 'Host King'}
                  </span>
                </div>
              );
            })()}
            <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-pink-200 tabular-nums">
              <Heart className="h-2.5 w-2.5 fill-pink-500 text-pink-500" />
              <span>{formatCompactCoins(hostSeat?.charm ?? 0)}</span>
            </span>
          </button>
        </div>

        {/* 16-Seat Royal Stage Grid (1 Host Throne + 15 Guest Seats in 3x5 Grid) */}
        <section aria-label="16-seat stage grid" className="mb-2.5">
          <div className="grid grid-cols-5 gap-x-1.5 gap-y-2 sm:gap-x-3 sm:gap-y-2.5">
            {guestSeats.slice(0, 15).map((seat) => {
              const idx = seat.seatNumber - 2;
              const occupied = Boolean(seat.occupantId);
              const isMe = seat.occupantId === user.id;
              const isBossSeat = Boolean(room.bossMode && seat.seatNumber === room.seats.length);
              const seatIsAdmin = Boolean(
                seat.occupantId && room.adminIds.includes(seat.occupantId)
              );

              return (
                <button
                  key={seat.seatNumber}
                  type="button"
                  onClick={() => handleSeatClick(seat)}
                  className="group flex flex-col items-center gap-0.5 rounded-xl p-0.5 text-center transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  {occupied && seat.occupantName && seat.occupantAvatar ? (
                    <div
                      className={`relative rounded-full p-[1.5px] ${
                        isBossSeat
                          ? 'bg-gradient-to-b from-amber-300 via-yellow-500 to-orange-600 shadow-[0_0_16px_rgba(251,191,36,0.55)]'
                          : 'bg-gradient-to-b from-amber-200/75 via-amber-400/45 to-amber-700/60 shadow-[0_0_10px_rgba(251,191,36,0.25)]'
                      }`}
                    >
                      <AvatarBadge
                        name={seat.occupantName}
                        avatarId={seat.occupantAvatar}
                        size="md"
                        vipLevel={seat.occupantVipLevel ?? 0}
                        isSpeaking={
                          !seat.isMuted &&
                          ((isMe && isSpeakingLocally) ||
                            Boolean(
                              seat.occupantUid && speakingPeerUids.has(seat.occupantUid)
                            ) ||
                            seat.isSpeaking)
                        }
                        isMuted={seat.isMuted}
                      />
                      {isBossSeat ? (
                        <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-200 via-amber-400 to-orange-500 px-1 py-0.2 font-mono text-[7px] font-black text-[#120422] shadow">
                          BOSS
                        </span>
                      ) : seatIsAdmin ? (
                        <span className="absolute -top-1 left-1/2 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full bg-amber-400 text-[#171104] shadow">
                          <Shield className="h-2.5 w-2.5" />
                        </span>
                      ) : (
                        <span className="absolute -top-1 left-1/2 flex h-3.5 w-3.5 -translate-x-1/2 items-center justify-center rounded-full bg-gradient-to-b from-amber-200 to-amber-500 text-[#1A052E] shadow">
                          <Crown className="h-2 w-2 fill-[#1A052E]" />
                        </span>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`relative flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-sm transition-colors sm:h-12 sm:w-12 ${
                        isBossSeat
                          ? 'border-amber-300 bg-gradient-to-b from-amber-400/35 to-orange-600/35 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                          : seat.isLocked
                            ? 'border-amber-400/30 bg-[#1A1610]/80 text-amber-300/70'
                            : 'border-amber-400/40 bg-gradient-to-b from-amber-500/15 via-[#181510]/70 to-black/50 text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.16)] group-hover:border-amber-300 group-hover:bg-amber-400/25'
                      }`}
                    >
                      {seat.isLocked ? (
                        <Lock className="h-4 w-4 text-amber-200/80" />
                      ) : (
                        <Crown
                          className={`h-4 w-4 ${
                            isBossSeat ? 'fill-amber-300 text-amber-200' : 'text-amber-300'
                          }`}
                        />
                      )}
                      <span className="absolute -bottom-1 rounded-full border border-amber-400/30 bg-[#131217] px-1 py-0.2 font-mono text-[7px] font-black text-amber-200">
                        {seat.seatNumber}
                      </span>
                    </div>
                  )}

                  <span
                    className={`flex w-full items-center justify-center gap-0.5 text-[10px] font-bold ${
                      occupied
                        ? getNameColorClass(
                            seat.occupantVipLevel ?? 0,
                            seat.occupantUid || undefined,
                            isMe ? 'text-[#F5CF74]' : 'text-white'
                          )
                        : isBossSeat
                          ? 'text-amber-200'
                          : 'text-amber-100/80 group-hover:text-white'
                    }`}
                  >
                    {occupied && (seat.occupantVipLevel ?? 0) > 0 && (
                      <span
                        className={`shrink-0 rounded px-1 py-0.2 font-mono text-[7px] font-black ${getVipBadgeClass(
                          seat.occupantVipLevel ?? 0
                        )}`}
                      >
                        V{seat.occupantVipLevel}
                      </span>
                    )}
                    <span className="truncate">
                      {occupied
                        ? isMe
                          ? `${seat.occupantName} (You)`
                          : seat.occupantName
                        : isBossSeat
                          ? 'BOSS'
                          : seat.isLocked
                            ? 'Locked'
                            : `Seat ${idx + 2}`}
                    </span>
                  </span>

                  <span className="inline-flex items-center gap-0.5 font-mono text-[9px] text-amber-200/85 tabular-nums">
                    <Heart className="h-2.5 w-2.5 fill-rose-500 text-rose-500" />
                    <span>{formatCompactCoins(seat.charm ?? 0)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Drag Bar Indicator */}
        <div className="mb-1.5 flex justify-center">
          <div className="h-1 w-10 rounded-full bg-white/60" />
        </div>

        {/* Chat + Floating Right-Rail Widgets */}
        <section aria-label="Room chat and notices" className="relative flex flex-1 flex-col">
          {/* All | Chat Filter Bar + Clear Chat */}
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setChatFilter('all')}
                className={`min-h-[32px] text-sm font-extrabold transition-colors ${
                  chatFilter === 'all' ? 'text-white' : 'text-white/55 hover:text-white/85'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setChatFilter('chat')}
                className={`min-h-[32px] text-sm font-extrabold transition-colors ${
                  chatFilter === 'chat' ? 'text-white' : 'text-white/55 hover:text-white/85'
                }`}
              >
                Chat
              </button>
            </div>

            {onClearChat && room.messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearChat(room.id);
                  setShareToast('Room chat cleared');
                  window.setTimeout(() => setShareToast(''), 2000);
                }}
                aria-label="Clear room chat"
                className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 text-[11px] font-bold text-slate-200 hover:bg-rose-500/25 hover:text-white"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear Chat</span>
              </button>
            )}
          </div>

          {/* Chat Feed + Floating Right Rail */}
          <div className="relative flex-1">
            <div className="max-h-[280px] min-h-[180px] space-y-2 overflow-y-auto pr-20">
              {/* Official Notice Card */}
              <div className="rounded-xl border border-amber-400/20 bg-[#1B1712]/80 px-3 py-2 text-[11px] leading-relaxed text-amber-100/90 backdrop-blur-sm">
                Official announcement: AUREVO advocates civilized chatting and making real friends worldwide. Keep
                all rooms welcoming and respectful 24 hours a day.
              </div>

              {/* Room Announcement Bubble */}
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#4B346E]/55 px-3 py-1.5 text-[11px] text-sky-200 backdrop-blur-sm">
                <span className="truncate">
                  Room announcement: {room.announcement || `${room.name} — come and enjoy this party!`}
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setAnnouncementDraft(room.announcement || '');
                      setShowNoticeModal(true);
                    }}
                    aria-label="Edit room announcement"
                    className="shrink-0 rounded p-1 text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    <Edit3 className="h-3 w-3" />
                  </button>
                )}
              </div>

              {visibleMessages.map((msg) => {
                if (msg.type === 'system') {
                  return (
                    <div
                      key={msg.id}
                      className="inline-block rounded-xl bg-[#4B346E]/55 px-3 py-1.5 text-[11px] font-medium text-sky-200 backdrop-blur-sm"
                    >
                      {msg.text}
                    </div>
                  );
                }

                if (msg.type === 'gift' && msg.gift) {
                  return (
                    <div
                      key={msg.id}
                      className="flex items-center gap-2.5 rounded-xl border border-pink-400/35 bg-gradient-to-r from-violet-600/45 to-pink-600/40 px-3 py-2 backdrop-blur-sm"
                    >
                      <span className="text-xl">{msg.gift.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white">
                          {msg.senderName} sent{' '}
                          {msg.gift.quantity && msg.gift.quantity > 1
                            ? `${msg.gift.quantity}x `
                            : ''}
                          {msg.gift.name} to {msg.gift.recipientName}
                        </p>
                        {msg.gift.isLucky && msg.gift.luckyWinCoins && msg.gift.luckyWinCoins > 0 ? (
                          <p className="font-mono text-[10px] font-extrabold text-amber-300 tabular-nums">
                            Lucky Win x{msg.gift.luckyMultiplier} (+
                            {msg.gift.luckyWinCoins.toLocaleString()} Coins!)
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                }

                const senderUidResolved = msg.senderId === user.id ? user.uid : msg.senderUid;
                const senderVipLevel =
                  msg.senderId === user.id ? user.vipLevel ?? 0 : msg.senderVipLevel ?? 0;
                const senderNameCls = getNameColorClass(
                  senderVipLevel,
                  senderUidResolved,
                  'text-pink-200'
                );
                const senderIsHost =
                  msg.senderId === room.hostId ||
                  (senderUidResolved && senderUidResolved === room.hostUid);

                const openSenderProfile = () => {
                  if (msg.senderId === user.id) {
                    openSelfProfilePreview();
                    return;
                  }
                  const senderIsAdmin = Boolean(
                    senderIsHost || room.adminIds.includes(msg.senderId)
                  );
                  setPreviewProfile({
                    id: msg.senderId,
                    uid: senderUidResolved,
                    name: msg.senderName,
                    avatar: msg.senderAvatar,
                    vipLevel: senderVipLevel,
                    familyName: msg.senderFamilyName,
                    familyColor: msg.senderFamilyColor,
                    roleLabel: senderIsHost
                      ? 'Room Host'
                      : senderIsAdmin
                        ? 'Room Admin'
                        : 'Listener',
                    isAdmin: senderIsAdmin,
                    bio: `Chatting live in ${room.name}`,
                    canGift: true,
                  });
                };

                return (
                  <div
                    key={msg.id}
                    className="flex items-start gap-2 rounded-xl bg-[#3D265D]/60 px-2.5 py-1.5 backdrop-blur-sm"
                  >
                    <button
                      type="button"
                      onClick={openSenderProfile}
                      aria-label={`View ${msg.senderName} profile`}
                      className="shrink-0 rounded-full transition-transform active:scale-95"
                    >
                      <AvatarBadge
                        name={msg.senderName}
                        avatarId={msg.senderAvatar}
                        size="xs"
                        vipLevel={senderVipLevel}
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1">
                        {senderIsHost && (
                          <Crown className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                        )}
                        {senderVipLevel > 0 && (
                          <span
                            className={`rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                              senderVipLevel
                            )}`}
                          >
                            VIP {senderVipLevel}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={openSenderProfile}
                          className={`text-left text-xs font-bold hover:underline ${senderNameCls}`}
                        >
                          {msg.senderName}
                        </button>
                        {msg.senderFamilyName && (
                          <span
                            className={`rounded border px-1 text-[8px] font-extrabold ${getFamilyBadgeClass(
                              msg.senderFamilyColor,
                              msg.senderFamilyName
                            )}`}
                          >
                            {msg.senderFamilyName}
                          </span>
                        )}
                      </div>
                      <p className="break-words text-xs text-slate-100">{msg.text}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Right-Rail Floating Widgets: Rocket + Daily Task + Coin Tree */}
            <div className="pointer-events-auto absolute bottom-2 right-0 z-20 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRocketModal(true)}
                title="Room Rocket"
                className="flex w-14 flex-col items-center gap-0.5 rounded-2xl bg-black/30 px-1.5 py-1.5 backdrop-blur-md transition-transform active:scale-95"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-tr from-sky-500 to-amber-400 text-[#120422] shadow">
                  <Rocket className="h-4 w-4" />
                </div>
                <span className="rounded-full border border-amber-300/60 bg-black/60 px-2 py-0.2 font-mono text-[9px] font-black text-amber-300 tabular-nums">
                  {rocketPct}%
                </span>
              </button>

              {dailyTasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowTasksModal(true)}
                  title="Daily Tasks"
                  aria-label="Open Room Daily Tasks"
                  className="relative flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-1 text-[10px] font-black text-amber-300 backdrop-blur-md transition-transform active:scale-95 hover:bg-black/50"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-amber-300" />
                  <span className="font-mono tabular-nums">
                    {claimableTasksCount > 0 ? claimableTasksCount : `${claimedTasksCount}/${dailyTasks.length}`}
                  </span>
                </button>
              )}

              {(() => {
                const isRoomOwner =
                  room.hostId === user.id ||
                  room.hostUid === user.uid ||
                  (Boolean(firebaseAuthUid) && room.hostAuthUid === firebaseAuthUid);
                const treePoolCoins = Math.max(0, Math.floor(room.coinTreeCoins ?? 0));
                const effectiveTreeState = coinTreeState ?? createDefaultCoinTreeState();
                const claimableTreeCount = getClaimableCoinTreeMilestonesCount(
                  effectiveTreeState.progress,
                  effectiveTreeState.claimedMilestones,
                  isRoomOwner
                );
                const hasTreeAlert = (isRoomOwner && treePoolCoins > 0) || claimableTreeCount > 0;
                return (
                  <button
                    type="button"
                    onClick={() => setShowCoinTreeModal(true)}
                    title="Coin Tree"
                    aria-label="Open Room Coin Tree"
                    className="relative flex w-14 flex-col items-center gap-0.5 rounded-2xl transition-transform active:scale-95"
                  >
                    <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/70 bg-gradient-to-b from-amber-300/35 to-amber-600/35 shadow-lg shadow-amber-500/25">
                      <Trees className="h-6 w-6 text-amber-300" />
                      {hasTreeAlert && (
                        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white shadow">
                          {claimableTreeCount > 0 ? claimableTreeCount : '!'}
                        </span>
                      )}
                    </div>
                    <span className="rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 px-2 py-0.2 font-mono text-[9px] font-black text-[#1A052E] shadow tabular-nums">
                      {treePoolCoins > 0 ? formatCompactCoins(treePoolCoins) : 'Tree'}
                    </span>
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Golden Lucky Gift / Highlight Banner */}
          {(proWinBanner || latestLuckyMsg?.gift) && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-amber-300/65 bg-gradient-to-r from-amber-600/80 via-yellow-500/75 to-amber-700/80 px-3 py-2 shadow-lg shadow-amber-500/20">
              <div className="flex min-w-0 items-center gap-2">
                <AvatarBadge
                  name={proWinBanner ? proWinBanner.sender : latestLuckyMsg!.senderName}
                  avatarId={
                    proWinBanner ? user.avatar : latestLuckyMsg!.senderAvatar
                  }
                  size="xs"
                  vipLevel={
                    proWinBanner
                      ? user.vipLevel ?? 0
                      : latestLuckyMsg?.senderVipLevel ?? 0
                  }
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-white">
                    {proWinBanner ? proWinBanner.sender : latestLuckyMsg!.senderName}{' '}
                    <span className="font-semibold text-amber-100">
                      Won {formatCompactCoins(proWinBanner ? proWinBanner.winCoins : latestLuckyMsg!.gift!.luckyWinCoins || 0)} coins
                    </span>
                  </p>
                  <p className="text-[10px] font-bold text-amber-100">
                    {proWinBanner ? proWinBanner.giftEmoji : latestLuckyMsg!.gift!.emoji} Lucky Pro Win
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <span className="block font-mono text-base font-black leading-none text-yellow-200 drop-shadow">
                  x{proWinBanner ? proWinBanner.multiplier : latestLuckyMsg!.gift!.luckyMultiplier}
                </span>
                <span className="mt-0.5 inline-block rounded-md bg-rose-700/90 px-1.5 py-0.2 text-[9px] font-black text-amber-200">
                  Highest
                </span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Expandable Inline Chat Input + Emoji Picker (when chat bubble tapped) */}
      <AnimatePresence>
        {showChatComposer && (
          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            className="fixed inset-x-0 bottom-16 z-40 mx-auto max-w-4xl px-3"
          >
            <div className="rounded-2xl border border-white/15 bg-[#1B0933]/95 p-2 shadow-2xl backdrop-blur-xl">
              {showEmojis && (
                <div className="mb-2 flex flex-wrap gap-1 border-b border-white/10 pb-2">
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setMessageText((prev) => `${prev}${emoji}`)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-lg hover:bg-white/10"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
              <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowEmojis((prev) => !prev)}
                  aria-label="Toggle emoji picker"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:text-white"
                >
                  <Smile className="h-5 w-5" />
                </button>
                <input
                  ref={chatInputRef}
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Say something in the room..."
                  className="min-h-[40px] flex-1 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-white placeholder:text-slate-400 focus:border-pink-400 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white"
                >
                  <Send className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowChatComposer(false);
                    setShowEmojis(false);
                  }}
                  aria-label="Close chat box"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick-Tap Floating Gift Combo Button */}
      <AnimatePresence>
        {giftCombo && !showGiftPanel && (
          <motion.div
            initial={{ opacity: 0, scale: 0.7, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.75, y: 12 }}
            className="fixed bottom-20 right-4 z-40 flex flex-col items-center gap-1"
          >
            <motion.button
              key={giftCombo.comboCount}
              type="button"
              whileTap={{ scale: 0.88 }}
              initial={{ scale: 1.14 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.16 }}
              onClick={handleComboTap}
              aria-label={`Send combo ${giftCombo.gift.name}`}
              className="relative flex h-[74px] w-[74px] flex-col items-center justify-center rounded-full bg-gradient-to-b from-amber-300 via-orange-500 to-rose-600 text-white shadow-[0_0_28px_rgba(249,115,22,0.75)] ring-2 ring-amber-200/80"
            >
              {/* Animated SVG Countdown Ring */}
              <svg
                viewBox="0 0 80 80"
                className="pointer-events-none absolute -inset-1 h-[82px] w-[82px] -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="40"
                  cy="40"
                  r="36"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="4"
                />
                <circle
                  cx="40"
                  cy="40"
                  r="36"
                  fill="none"
                  stroke="#FDE047"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={226.2}
                  strokeDashoffset={226.2 * (1 - giftCombo.progressPct / 100)}
                />
              </svg>

              <span className="text-xl leading-none drop-shadow">{giftCombo.gift.emoji}</span>
              <span className="mt-0.5 font-display text-[11px] font-black uppercase tracking-wider text-white drop-shadow">
                COMBO
              </span>
              <span className="font-mono text-[11px] font-black leading-none text-amber-100">
                x{giftCombo.comboCount}
              </span>
            </motion.button>

            <span className="rounded-full border border-amber-300/40 bg-[#1B0933]/90 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200 shadow">
              {formatCompactCoins(giftCombo.gift.coins * giftCombo.quantity)} · {giftCombo.recipient}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Room Action Dock (Mic directly next to Gift + Raise Hand) */}
      <footer className="sticky bottom-0 z-30 border-t border-amber-400/15 bg-[#09090C]/95 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-1.5">
          {/* 1. Chat Trigger */}
          <button
            type="button"
            onClick={() => setShowChatComposer((prev) => !prev)}
            aria-label="Open chat input"
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              showChatComposer
                ? 'bg-[#F5CF74] text-[#171104]'
                : 'bg-white/10 text-white/90 hover:bg-white/20'
            }`}
          >
            <MessageCircle className="h-5 w-5" />
          </button>

          {/* 2. Mic & 3. Gift (plus Raise Hand for unseated listeners) */}
          <div className="flex items-center gap-2">
            {!isSeated && onToggleRaiseHand && (() => {
              const hasRaisedHand = Boolean(room.raisedHandUids?.includes(user.uid));
              return (
                <button
                  type="button"
                  onClick={() => onToggleRaiseHand(room.id)}
                  aria-label={hasRaisedHand ? 'Lower Hand' : 'Raise Hand to Speak'}
                  title={hasRaisedHand ? 'Hand Raised (tap to lower)' : 'Raise Hand to Request Stage'}
                  className={`flex h-11 items-center gap-1 rounded-full border px-3 text-xs font-extrabold transition active:scale-95 ${
                    hasRaisedHand
                      ? 'border-amber-300 bg-gradient-to-r from-[#F7D77E] to-[#C8942B] text-[#171104] shadow-[0_0_16px_rgba(245,207,116,0.45)]'
                      : 'border-amber-400/35 bg-white/10 text-amber-200 hover:bg-amber-400/15'
                  }`}
                >
                  <Hand className="h-4 w-4" />
                  <span className="hidden sm:inline">{hasRaisedHand ? 'Raised' : 'Raise'}</span>
                </button>
              );
            })()}

            <button
              type="button"
              onClick={handleMicButtonPress}
              aria-label={
                !isSeated
                  ? 'Join Mic & Speak'
                  : isMuted
                    ? 'Unmute Mic'
                    : 'Mute Mic'
              }
              title={
                !isSeated
                  ? 'Take Mic & Turn On Voice'
                  : isMuted
                    ? 'Tap to Unmute Mic'
                    : 'Mic ON (Tap to Mute)'
              }
              className={`relative flex h-12 w-12 items-center justify-center rounded-full border transition-all active:scale-95 ${
                isSeated && !isMuted
                  ? 'border-emerald-300/70 bg-gradient-to-b from-emerald-400 to-teal-600 text-white shadow-[0_0_20px_rgba(16,185,129,0.55)]'
                  : isSeated && isMuted
                    ? 'border-amber-300/60 bg-amber-500/25 text-amber-200'
                    : 'border-amber-400/45 bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {isSeated && !isMuted && isSpeakingLocally && (
                <span className="pointer-events-none absolute -inset-1 animate-ping rounded-full bg-emerald-400/35" />
              )}
              {isSeated && isMuted ? (
                <MicOff className="h-5 w-5" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
              {isSeated && (
                <span
                  className={`absolute -bottom-1 rounded-full px-1.5 text-[8px] font-black uppercase tracking-tight shadow ${
                    isMuted
                      ? 'bg-amber-400 text-[#120422]'
                      : 'bg-emerald-300 text-[#04241A]'
                  }`}
                >
                  {isMuted ? 'OFF' : 'ON'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setCoinWarning('');
                setDirectCoinFeedback(null);
                setShowGiftPanel(true);
              }}
              aria-label="Open gift panel"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#F7D77E] via-[#D4A037] to-[#9E6B14] text-[#171104] shadow-[0_0_24px_rgba(245,207,116,0.55)] transition-transform active:scale-95 hover:brightness-110"
            >
              <Gift className="h-6 w-6" />
            </button>
          </div>

          {/* 4. Golden Games Controller */}
          <button
            type="button"
            onClick={() => {
              if (!isNetOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
                setShareToast('Net off hai! Internet on karein tab game open hoga.');
                window.setTimeout(() => setShareToast(''), 2400);
                return;
              }
              onOpenGames();
            }}
            aria-label="Open Game Center"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-b from-amber-300 to-orange-500 text-[#2A0E02] shadow-md shadow-amber-500/30 transition-transform active:scale-95 hover:brightness-110"
          >
            <Gamepad2 className="h-5 w-5" />
          </button>

          {/* 5. Messages with Unread Badge */}
          <button
            type="button"
            onClick={() => (onOpenMessages ? onOpenMessages() : setShowChatComposer(true))}
            aria-label="Open Messages"
            className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white/90 hover:bg-white/20"
          >
            <Mail className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-black text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* 6. 4-Dot Grid Room Tools Menu */}
          <button
            type="button"
            onClick={() => setShowToolsSheet(true)}
            aria-label="Room tools and mic controls"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white/90 hover:bg-white/20"
          >
            <LayoutGrid className="h-5 w-5" />
          </button>
        </div>
      </footer>

      {/* Room Tools Drawer (Mic / Mute / Admin / Notice / Close Room) */}
      <AnimatePresence>
        {showToolsSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowToolsSheet(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#1B0B33] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white">Room Tools</h2>
                <button
                  type="button"
                  onClick={() => setShowToolsSheet(false)}
                  aria-label="Close room tools"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsSheet(false);
                    if (isSeated && !mySeat?.isHost) {
                      onLeaveMic(room.id);
                    } else if (!isSeated) {
                      onJoinMic(room.id);
                      void requestAndEnableMic();
                    }
                  }}
                  className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  {isSeated && !mySeat?.isHost ? (
                    <>
                      <MicOff className="h-5 w-5 text-rose-300" />
                      <span>Leave Mic</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-5 w-5 text-pink-300" />
                      <span>{mySeat?.isHost ? 'Host Seat' : 'Join Mic'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!isSeated) {
                      onJoinMic(room.id);
                      void requestAndEnableMic();
                    } else {
                      if (micStatus !== 'active') void requestAndEnableMic();
                      onToggleMute(room.id);
                    }
                    setShowToolsSheet(false);
                  }}
                  className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  {isSeated && isMuted ? (
                    <>
                      <Mic className="h-5 w-5 text-emerald-300" />
                      <span>Unmute Mic</span>
                    </>
                  ) : (
                    <>
                      <MicOff className="h-5 w-5 text-amber-300" />
                      <span>Mute Mic</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowToolsSheet(false);
                    setShowVoiceChangerModal(true);
                  }}
                  className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 text-xs font-semibold text-white transition-colors ${
                    voiceEffect !== 'normal'
                      ? 'border-pink-400/50 bg-pink-500/20 hover:bg-pink-500/30'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <Wand2 className="h-5 w-5 text-pink-300" />
                  <span>Voice FX</span>
                  {voiceEffect !== 'normal' && (
                    <span className="rounded-full bg-pink-500/30 px-1.5 py-0.2 text-[9px] font-bold text-pink-100">
                      {activeVoicePreset.emoji} {activeVoicePreset.name}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowToolsSheet(false);
                    if (!isNetOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
                      setShareToast('Net off hai! Internet on karein tab game open hoga.');
                      window.setTimeout(() => setShareToast(''), 2400);
                      return;
                    }
                    onOpenGames();
                  }}
                  className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <Gamepad2 className="h-5 w-5 text-amber-300" />
                  <span>Games</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowToolsSheet(false);
                    setShowCoinTreeModal(true);
                  }}
                  className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
                >
                  <Trees className="h-5 w-5 text-amber-300" />
                  <span>Coin Tree</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowToolsSheet(false);
                    if (onOpenWallet) onOpenWallet();
                  }}
                  className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <Coins className="h-5 w-5 text-amber-300" />
                  <span>Wallet</span>
                </button>

                {isHost && onUpdateRoomCover && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowToolsSheet(false);
                      setRoomDpError('');
                      setShowRoomDpModal(true);
                    }}
                    className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-pink-400/35 bg-pink-500/15 p-2 text-xs font-semibold text-pink-200 hover:bg-pink-500/25"
                  >
                    <Camera className="h-5 w-5 text-pink-300" />
                    <span>Room DP</span>
                  </button>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowToolsSheet(false);
                      setShowAdminPanel(true);
                    }}
                    className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-violet-400/35 bg-violet-500/15 p-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
                  >
                    <ShieldCheck className="h-5 w-5" />
                    <span>Admin</span>
                  </button>
                )}

                {onClearChat && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowToolsSheet(false);
                      onClearChat(room.id);
                      setShareToast('Room chat cleared');
                      window.setTimeout(() => setShareToast(''), 2000);
                    }}
                    className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-2 text-xs font-semibold text-white hover:bg-white/10"
                  >
                    <Trash2 className="h-5 w-5 text-sky-300" />
                    <span>Clear Chat</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowToolsSheet(false);
                    onLeaveRoom();
                  }}
                  className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-rose-400/30 bg-rose-500/15 p-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  <LogOut className="h-5 w-5" />
                  <span>Leave</span>
                </button>
              </div>

              {isHost && (
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsSheet(false);
                    onCloseRoom(room.id);
                  }}
                  className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/20 text-xs font-bold text-rose-200 hover:bg-rose-500/30"
                >
                  <Power className="h-4 w-4" />
                  <span>Close Room</span>
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Room Notice Modal */}
      <AnimatePresence>
        {showNoticeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowNoticeModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#1B0B33] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-5 w-5 text-amber-300" />
                  <h2 className="font-display text-base font-bold text-white">Room Notice</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNoticeModal(false)}
                  aria-label="Close notice modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {isAdmin ? (
                <form onSubmit={handleSaveAnnouncement} className="space-y-3">
                  <textarea
                    rows={3}
                    maxLength={140}
                    value={announcementDraft}
                    onChange={(e) => setAnnouncementDraft(e.target.value)}
                    placeholder="Write room announcement..."
                    className="w-full rounded-2xl border border-white/15 bg-black/40 p-3 text-sm text-white focus:border-pink-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] w-full rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-sm font-bold text-white"
                  >
                    Save Notice
                  </button>
                </form>
              ) : (
                <p className="rounded-2xl border border-amber-400/20 bg-black/40 p-3.5 text-sm text-slate-200">
                  {room.announcement || 'Welcome to AUREVO Live! Come on mic, chat & enjoy.'}
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Room Rocket Rewards Modal */}
      <AnimatePresence>
        {showRocketModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRocketModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-elevated w-full max-w-md rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pb-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-sky-500 to-amber-400 text-[#0F0A1E]">
                    <Rocket className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">Room Rocket</h2>
                    <p className="text-xs text-slate-300">
                      Send gifts in this room to launch Rocket!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRocketModal(false)}
                  aria-label="Close rocket modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mb-4 grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((lv) => (
                  <div
                    key={lv}
                    className={`rounded-2xl border p-2.5 text-center ${
                      rocketLevel >= lv
                        ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                        : 'border-white/10 bg-[#140E28] text-slate-400'
                    }`}
                  >
                    <Rocket className="mx-auto h-5 w-5" />
                    <p className="mt-1 font-mono text-xs font-extrabold">Lv.{lv}</p>
                    <p className="text-[10px]">
                      {formatMillionLabel(ROCKET_LEVEL_THRESHOLDS[lv - 1])}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mb-4 rounded-2xl border border-white/10 bg-[#140E28] p-3.5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-white">Current Progress (Lv.{rocketLevel})</span>
                  <span className="font-mono font-bold text-amber-300 tabular-nums">
                    {formatMillionLabel(rocketProgress)} / {formatMillionLabel(rocketTarget)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-pink-500 to-amber-400"
                    style={{ width: `${rocketPct}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowRocketModal(false);
                  setShowGiftPanel(true);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-sm font-bold text-white"
              >
                <Sparkles className="h-4 w-4" />
                <span>Send Gifts to Boost Rocket</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact In-Room Daily Tasks Modal */}
      <AnimatePresence>
        {showTasksModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowTasksModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-elevated w-full max-w-sm rounded-t-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pb-4"
            >
              <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-white/20 sm:hidden" />
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#EC4899] text-white">
                    <ClipboardCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-white">Room Daily Tasks</h2>
                    <p className="text-[11px] text-slate-300">
                      {claimedTasksCount}/{dailyTasks.length} completed · Win Coins!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTasksModal(false)}
                  aria-label="Close daily tasks"
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2">
                {dailyTasks.map((task) => {
                  const isReady = task.progress >= task.target && !task.claimed;
                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#140E28] px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-white">{task.title}</p>
                        <p className="truncate text-[10px] text-slate-400">{task.subtitle}</p>
                      </div>

                      {task.claimed ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Done</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (onClaimTask) {
                              onClaimTask(task.id);
                              setTaskClaimToast(`+${task.reward.toLocaleString()} Coins claimed!`);
                              setTimeout(() => setTaskClaimToast(''), 2400);
                            }
                          }}
                          className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-xl px-2.5 font-mono text-[11px] font-extrabold tabular-nums transition-transform active:scale-95 ${
                            isReady
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#0F0A1E] shadow'
                              : 'border border-amber-400/35 bg-amber-400/15 text-amber-300 hover:bg-amber-400/25'
                          }`}
                        >
                          <Coins className="h-3 w-3" />
                          <span>+{formatCompactCoins(task.reward)}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {taskClaimToast && (
                <p className="mt-2.5 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-center text-xs font-bold text-emerald-300">
                  {taskClaimToast}
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Host & Admin Management Panel */}
      <AnimatePresence>
        {showAdminPanel && isAdmin && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="glass-elevated max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pb-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-violet-300" />
                  <h2 className="font-display text-lg font-bold text-white">
                    Host &amp; Admin Controls
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdminPanel(false)}
                  aria-label="Close admin panel"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mb-5">
                <h3 className="mb-2 text-xs font-semibold text-slate-300">Mic Seat Controls</h3>
                <div className="space-y-2">
                  {room.seats
                    .filter((s) => !s.isHost)
                    .map((seat) => {
                      return (
                        <div
                          key={seat.seatNumber}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#140E28] px-3 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-bold text-white">
                                Seat #{seat.seatNumber} · {seat.occupantName || 'Empty'}
                              </p>
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {seat.isLocked ? 'Locked' : seat.occupantId ? 'Active' : 'Open'}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {seat.occupantId && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onAdminMuteSeat(room.id, seat.seatNumber)}
                                  aria-label="Mute or unmute seat"
                                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/15"
                                >
                                  {seat.isMuted ? (
                                    <MicOff className="h-4 w-4 text-amber-300" />
                                  ) : (
                                    <Mic className="h-4 w-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onAdminKickSeat(room.id, seat.seatNumber)}
                                  aria-label="Remove from mic"
                                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                                >
                                  <UserMinus className="h-4 w-4" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => onAdminToggleLockSeat(room.id, seat.seatNumber)}
                              aria-label="Lock or unlock seat"
                              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/15"
                            >
                              {seat.isLocked ? (
                                <Unlock className="h-4 w-4 text-amber-300" />
                              ) : (
                                <Lock className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {(room.raisedHandUids?.length ?? 0) > 0 && (
                <div className="mb-5">
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Hand className="h-3.5 w-3.5" />
                    <span>Raised Hands ({room.raisedHandUids?.length ?? 0})</span>
                  </h3>
                  <div className="space-y-2">
                    {(room.raisedHandUids ?? []).map((handUid) => {
                      const member = room.participants.find((p) => p.uid === handUid);
                      const displayName = member?.name || `UID ${handUid}`;
                      return (
                        <div
                          key={handUid}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-white">{displayName}</p>
                            <p className="font-mono text-[10px] text-amber-200/80">UID {handUid}</p>
                          </div>
                          {member && (
                            <button
                              type="button"
                              onClick={() => onAdminSeatParticipant(room.id, member.id)}
                              className="aurevo-gold-btn inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-extrabold"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              <span>Invite to Stage</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {room.participants.length > 0 && (
                <div className="mb-5">
                  <h3 className="mb-2 text-xs font-semibold text-slate-300">
                    Room Members &amp; Admins
                  </h3>
                  <div className="space-y-2">
                    {room.participants.map((member) => {
                      const memberIsAdmin = room.adminIds.includes(member.id);
                      const memberSeated = room.seats.some((s) => s.occupantId === member.id);
                      return (
                        <div
                          key={member.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#140E28] px-3 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <AvatarBadge
                              name={member.name}
                              avatarId={member.avatar}
                              size="xs"
                              vipLevel={member.vipLevel ?? 0}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p
                                  className={`truncate text-xs font-bold ${getNameColorClass(
                                    member.vipLevel ?? 0,
                                    member.uid,
                                    'text-white'
                                  )}`}
                                >
                                  {member.name}
                                </p>
                                {(member.vipLevel ?? 0) > 0 && (
                                  <span
                                    className={`shrink-0 rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                                      member.vipLevel ?? 0
                                    )}`}
                                  >
                                    VIP {member.vipLevel}
                                  </span>
                                )}
                              </div>
                              <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                                UID: {member.uid}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {!memberSeated && (
                              <button
                                type="button"
                                onClick={() => onAdminSeatParticipant(room.id, member.id)}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/15"
                              >
                                <UserPlus className="h-3.5 w-3.5" />
                                <span>Invite Mic</span>
                              </button>
                            )}
                            {isHost && (
                              <button
                                type="button"
                                onClick={() => onToggleAdmin(room.id, member.id)}
                                className={`min-h-[34px] rounded-xl px-2.5 text-[11px] font-bold transition-colors ${
                                  memberIsAdmin
                                    ? 'bg-violet-500 text-white'
                                    : 'border border-violet-400/35 bg-violet-500/15 text-violet-200'
                                }`}
                              >
                                {memberIsAdmin ? 'Admin' : 'Make Admin'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {isHost && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAdminPanel(false);
                    onCloseRoom(room.id);
                  }}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/20 px-4 py-2.5 text-sm font-bold text-rose-200 hover:bg-rose-500/30"
                >
                  <Power className="h-4 w-4" />
                  <span>Close This Room</span>
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gift Panel Drawer (Luxury 4K Dark Grid UI) */}
      <AnimatePresence>
        {showGiftPanel && (() => {
          const seatedSpeakers = room.seats.filter(
            (s): s is MicSeat & { occupantName: string; occupantAvatar: string } =>
              Boolean(s.occupantId && s.occupantName && s.occupantAvatar)
          );
          const tabGifts: GiftItem[] =
            giftTab === 'recent'
              ? recentGiftIds
                  .map((id) => activeGiftsCatalog.find((g) => g.id === id))
                  .filter((g): g is GiftItem => Boolean(g))
              : giftTab === 'coins'
                ? []
                : activeGiftsCatalog.filter((g) => g.category === giftTab);

          const pageSize = 8;
          const totalPages = Math.max(1, Math.ceil(tabGifts.length / pageSize));
          const safePage = Math.min(giftPage, totalPages - 1);
          const pagedGifts = tabGifts.slice(safePage * pageSize, safePage * pageSize + pageSize);
          const activeSelectedGift =
            tabGifts.find((g) => g.id === selectedGiftId) || pagedGifts[0] || activeGiftsCatalog[0];

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setShowQtyMenu(false);
                setShowGiftPanel(false);
              }}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
            >
              <motion.div
                initial={{ y: 48, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 48, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowQtyMenu(false);
                }}
                className="w-full max-w-lg rounded-t-[26px] border-t border-white/10 bg-[#121216]/98 px-3.5 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-3 text-white shadow-[0_-18px_50px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:rounded-3xl sm:border sm:pb-4"
              >
                {/* Row 1: Seated Mic Recipient Avatars + "All" Checkmark Button */}
                <div className="flex items-center justify-between gap-2 pb-2.5">
                  <div className="no-scrollbar flex flex-1 items-center gap-2.5 overflow-x-auto py-0.5 pl-0.5">
                    {seatedSpeakers.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => setGiftRecipient(room.hostName)}
                        className={`relative shrink-0 rounded-full p-0.5 transition-transform active:scale-95 ${
                          giftRecipient === room.hostName
                            ? 'ring-2 ring-[#E838F5]'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        <AvatarBadge name={room.hostName} avatarId={room.hostAvatar} size="sm" />
                        <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#121216] bg-[#E838F5] text-white">
                          <Home className="h-2.5 w-2.5" />
                        </span>
                      </button>
                    ) : (
                      seatedSpeakers.map((seat) => {
                        const selected = giftRecipient === seat.occupantName;
                        return (
                          <button
                            key={seat.seatNumber}
                            type="button"
                            onClick={() => setGiftRecipient(seat.occupantName)}
                            title={seat.occupantName}
                            className={`relative shrink-0 rounded-full p-0.5 transition-transform active:scale-95 ${
                              selected ? 'ring-2 ring-[#E838F5]' : 'opacity-80 hover:opacity-100'
                            }`}
                          >
                            <AvatarBadge
                              name={seat.occupantName}
                              avatarId={seat.occupantAvatar}
                              size="sm"
                              vipLevel={seat.occupantVipLevel ?? 0}
                            />
                            <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#121216] bg-[#E838F5] text-white">
                              {seat.isHost ? (
                                <Home className="h-2.5 w-2.5" />
                              ) : (
                                <span className="font-mono text-[8px] font-black">{seat.seatNumber}</span>
                              )}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Right "All" Selector Card */}
                  <button
                    type="button"
                    onClick={() => setGiftRecipient('All')}
                    className={`flex shrink-0 flex-col items-center justify-center rounded-xl border px-3 py-1 transition-colors ${
                      giftRecipient === 'All'
                        ? 'border-fuchsia-400/50 bg-[#251830]'
                        : 'border-white/10 bg-[#1B1B22] hover:border-white/20'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full transition-colors ${
                        giftRecipient === 'All'
                          ? 'bg-gradient-to-tr from-[#E838F5] to-[#A855F7] text-white'
                          : 'border border-slate-500 text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                    <span className="mt-0.5 text-[10px] font-bold text-slate-200">All</span>
                  </button>
                </div>

                {/* Row 2: Category Tabs Strip with Floating Pro Badge */}
                <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setGiftTab('recent');
                      setGiftPage(0);
                      setCoinWarning('');
                    }}
                    aria-label="Recent Gifts"
                    className={`flex h-7 shrink-0 items-center justify-center rounded-full px-3.5 transition-colors ${
                      giftTab === 'recent'
                        ? 'bg-gradient-to-r from-[#E838F5] to-[#A855F7] text-white'
                        : 'bg-[#25252C] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                  </button>

                  {(
                    [
                      { id: 'normal', label: 'gift' },
                      { id: 'events', label: 'Events' },
                      { id: 'rebate', label: 'rebate', pro: true },
                      { id: 'lucky', label: 'Lucky' },
                      { id: 'cp', label: 'CP' },
                      { id: 'coins', label: 'Coins→💎' },
                    ] as const
                  ).map((tab) => {
                    const active = giftTab === tab.id;
                    return (
                      <div key={tab.id} className="relative shrink-0">
                        {'pro' in tab && tab.pro && (
                          <span className="pointer-events-none absolute -top-2.5 right-0.5 z-10 inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-1.5 py-0 text-[9px] font-black text-[#1B0C02] shadow">
                            <Coins className="h-2.5 w-2.5" />
                            <span>Pro</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setGiftTab(tab.id);
                            setGiftPage(0);
                            setCoinWarning('');
                            setDirectCoinFeedback(null);
                          }}
                          className={`h-7 rounded-full px-4 text-xs font-semibold transition-all ${
                            active
                              ? 'bg-gradient-to-r from-[#E838F5] to-[#A855F7] font-bold text-white shadow-[0_2px_12px_rgba(232,56,245,0.45)]'
                              : 'bg-[#25252C] text-slate-300 hover:bg-[#2F2F38] hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Row 3: Gift Cards Grid OR Coins Transfer Panel */}
                {giftTab === 'coins' ? (
                  <div className="space-y-3 rounded-2xl border border-white/10 bg-[#1B1B22] p-3.5">
                    <p className="text-xs font-semibold text-slate-200">
                      Send Coins to{' '}
                      <span className="font-bold text-pink-300">
                        {giftRecipient === 'All'
                          ? seatedSpeakers.filter((s) => s.occupantUid !== user.uid).length > 0
                            ? 'All Speakers'
                            : room.hostName
                          : giftRecipient}
                      </span>{' '}
                      (they receive Diamonds 💎 &amp; Charm)
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1000, 10000, 50000, 100000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setDirectCoinAmount(String(amt))}
                          className="min-h-[34px] rounded-xl border border-white/10 bg-white/5 font-mono text-[11px] font-bold text-amber-300 hover:border-amber-400/50"
                        >
                          {formatCompactCoins(amt)}
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={1}
                      value={directCoinAmount}
                      onChange={(e) => {
                        setDirectCoinAmount(e.target.value);
                        setDirectCoinFeedback(null);
                      }}
                      placeholder="Enter coin amount"
                      className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/40 px-3 font-mono text-sm text-amber-300 focus:border-pink-400 focus:outline-none"
                    />
                    {directCoinFeedback && (
                      <p
                        className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                          directCoinFeedback.ok
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {directCoinFeedback.text}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const amt = Math.floor(Number(directCoinAmount));
                        if (!Number.isFinite(amt) || amt <= 0) {
                          setDirectCoinFeedback({ ok: false, text: 'Enter a valid coin amount.' });
                          return;
                        }
                        if (!onSendDirectCoins) return;
                        if (giftRecipient === 'All') {
                          const otherSeatedUids = Array.from(
                            new Set(
                              room.seats
                                .map((s) =>
                                  s.occupantUid ||
                                  (s.occupantId?.startsWith('usr-')
                                    ? s.occupantId.slice(4)
                                    : undefined)
                                )
                                .filter((uid): uid is string => Boolean(uid && uid !== user.uid))
                            )
                          );
                          const targets =
                            otherSeatedUids.length > 0
                              ? otherSeatedUids
                              : room.hostUid && room.hostUid !== user.uid
                                ? [room.hostUid]
                                : [];
                          if (targets.length === 0) {
                            setDirectCoinFeedback({
                              ok: false,
                              text: 'Select another seated speaker or host to send coins.',
                            });
                            return;
                          }
                          if (user.coins < amt) {
                            setDirectCoinFeedback({
                              ok: false,
                              text: 'Insufficient coins in wallet.',
                            });
                            return;
                          }
                          const perTarget = Math.floor(amt / targets.length);
                          if (perTarget <= 0) {
                            setDirectCoinFeedback({
                              ok: false,
                              text: `Enter at least ${targets.length} coins to split among ${targets.length} speakers.`,
                            });
                            return;
                          }
                          let lastRes: { ok: boolean; message: string } = {
                            ok: false,
                            message: 'Transfer failed.',
                          };
                          let sentCount = 0;
                          for (const uid of targets) {
                            const r = await onSendDirectCoins(uid, perTarget);
                            lastRes = r;
                            if (r.ok) sentCount += 1;
                          }
                          setDirectCoinFeedback({
                            ok: sentCount > 0,
                            text:
                              sentCount > 1
                                ? `Sent ${perTarget.toLocaleString()} Coins each to ${sentCount} speakers (+💎 & Charm)!`
                                : lastRes.message,
                          });
                          return;
                        }
                        const seatMatch = room.seats.find((s) => s.occupantName === giftRecipient);
                        const targetUid =
                          seatMatch?.occupantUid ||
                          (seatMatch?.occupantId?.startsWith('usr-')
                            ? seatMatch.occupantId.slice(4)
                            : undefined) ||
                          (room.hostName === giftRecipient ? room.hostUid : undefined);
                        if (!targetUid || targetUid === user.uid) {
                          setDirectCoinFeedback({
                            ok: false,
                            text: 'Select another seated speaker or host to send coins.',
                          });
                          return;
                        }
                        const res = await onSendDirectCoins(targetUid, amt);
                        setDirectCoinFeedback({ ok: res.ok, text: res.message });
                      }}
                      className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-xs font-extrabold text-[#04241A] shadow-lg"
                    >
                      <Gem className="h-4 w-4" />
                      <span>Send Coins → Recipient gets 💎 &amp; Charm</span>
                    </button>
                  </div>
                ) : pagedGifts.length === 0 ? (
                  <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#191920] text-center">
                    <Clock className="mb-2 h-7 w-7 text-slate-500" />
                    <p className="text-xs font-semibold text-slate-300">No recent gifts yet</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Send a gift from the gift tab to see it here!
                    </p>
                  </div>
                ) : (
                  <>
                    {(giftTab === 'rebate' || giftTab === 'lucky') && (
                      <div className="mb-2 flex items-center justify-between rounded-xl border border-amber-400/30 bg-gradient-to-r from-amber-500/15 via-fuchsia-500/10 to-amber-500/15 px-3 py-1.5">
                        <span className="text-[10px] font-bold text-amber-200">
                          {giftTab === 'rebate' ? 'Pro Rebate Lucky Multipliers' : 'Lucky Tiers'}
                        </span>
                        <span className="font-mono text-[10px] font-black text-amber-300">
                          10x · 20x · 50x · 100x · 700x
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">
                      {pagedGifts.map((gift) => {
                        const isSelected = activeSelectedGift?.id === gift.id;
                        const isLuckyBag = gift.id === 'lucky-package';
                        const showMultiplierBadge =
                          Boolean(gift.maxMultiplier) &&
                          (gift.category === 'lucky' || Boolean(gift.isLuckyRebate));
                        return (
                          <button
                            key={`${giftTab}-${gift.id}`}
                            type="button"
                            onClick={() => {
                              setCoinWarning('');
                              if (isSelected) {
                                handleGiftSend(gift);
                              } else {
                                setSelectedGiftId(gift.id);
                              }
                            }}
                            className="group flex flex-col items-center text-center focus-visible:outline-none"
                          >
                            {/* 4K 3D Artwork Tile */}
                            <div
                              className={`relative aspect-square w-full overflow-hidden rounded-xl bg-[#1C1C23] transition-all active:scale-95 ${
                                isSelected
                                  ? 'ring-2 ring-[#E838F5] shadow-[0_0_16px_rgba(232,56,245,0.45)]'
                                  : 'ring-1 ring-white/10 group-hover:ring-white/25'
                              }`}
                            >
                              {gift.image ? (
                                <img
                                  src={gift.image}
                                  alt={gift.name}
                                  referrerPolicy="no-referrer"
                                  decoding="async"
                                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                />
                              ) : (
                                <div
                                  className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${gift.accentGradient} bg-opacity-20`}
                                >
                                  <span className="text-3xl drop-shadow-md">{gift.emoji}</span>
                                </div>
                              )}

                              {/* Top-Right Micro Badges matching screenshot */}
                              <div className="pointer-events-none absolute right-1 top-1 flex items-center gap-0.5">
                                {(gift.badgeType === '3d' || gift.badgeType === '3d-music') && (
                                  <span className="rounded bg-gradient-to-b from-amber-200 to-amber-500 px-1 py-0 font-mono text-[8px] font-black text-[#1B0E02] shadow">
                                    3D
                                  </span>
                                )}
                                {(gift.badgeType === 'music' || gift.badgeType === '3d-music') && (
                                  <span className="flex h-4 w-4 items-center justify-center rounded-md bg-[#4F8DFD] text-white shadow">
                                    <Music className="h-2.5 w-2.5" />
                                  </span>
                                )}
                                {gift.badgeType === 'star' && (
                                  <span className="flex h-4 w-4 items-center justify-center rounded-md bg-[#6B87F5] text-white shadow">
                                    <Star className="h-2.5 w-2.5 fill-white" />
                                  </span>
                                )}
                                {showMultiplierBadge && (
                                  <span className="rounded bg-gradient-to-r from-amber-300 to-amber-500 px-1 py-0 font-mono text-[8px] font-black text-[#120422] shadow">
                                    {gift.multiplierLabel ?? `${gift.maxMultiplier}x`}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Gift Title */}
                            <span className="mt-1 w-full truncate text-[11px] font-medium text-slate-200">
                              {gift.name}
                            </span>

                            {/* Coin Price */}
                            {!isLuckyBag ? (
                              <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold text-slate-300 tabular-nums">
                                <span>{(gift.coins * giftQty).toLocaleString()}</span>
                                <span className="inline-flex h-3 w-3 items-center justify-center rounded-full bg-gradient-to-b from-yellow-200 to-amber-500 text-[7px] font-black text-[#2C1800]">
                                  ★
                                </span>
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] font-semibold text-amber-300">
                                {formatCompactCoins(gift.coins)} 🪙
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Row 4: Pagination Indicator Dots */}
                    <div className="mt-2.5 flex items-center justify-center gap-1.5">
                      {Array.from({ length: Math.max(totalPages, 2) }).map((_, dotIdx) => {
                        const isCurrent = dotIdx === safePage;
                        const clickable = dotIdx < totalPages;
                        return (
                          <button
                            key={dotIdx}
                            type="button"
                            disabled={!clickable}
                            aria-label={`Gift page ${dotIdx + 1}`}
                            onClick={() => clickable && setGiftPage(dotIdx)}
                            className={`h-1.5 w-1.5 rounded-full transition-all ${
                              isCurrent
                                ? 'w-2.5 bg-amber-400'
                                : clickable
                                  ? 'bg-white/30 hover:bg-white/55'
                                  : 'bg-white/15'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </>
                )}

                {coinWarning && (
                  <p className="mt-2.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-1.5 text-center text-[11px] font-medium text-amber-200">
                    {coinWarning}
                  </p>
                )}

                {/* Row 5: Bottom Balance + Recharge >  |  Qty ▲ + Send Pill */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-white tabular-nums">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-b from-yellow-200 to-amber-500 text-[9px] font-black text-[#2C1800] shadow">
                        ★
                      </span>
                      <span>{user.coins.toLocaleString()}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setShowGiftPanel(false);
                        if (onOpenWallet) onOpenWallet();
                        else if (onOpenRecharge) onOpenRecharge();
                      }}
                      className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-400 hover:text-amber-300"
                    >
                      <span>Recharge</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Qty + Send Pill */}
                  {giftTab !== 'coins' && activeSelectedGift && (
                    <div className="relative flex items-center rounded-full border border-fuchsia-400/50 bg-[#1B1326] p-0.5">
                      {showQtyMenu && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute bottom-full right-14 mb-2 w-24 overflow-hidden rounded-2xl border border-white/15 bg-[#1B1328] p-1 shadow-2xl"
                        >
                          {GIFT_QUANTITIES.map((qty) => (
                            <button
                              key={qty}
                              type="button"
                              onClick={() => {
                                setGiftQty(qty);
                                setShowQtyMenu(false);
                                setCoinWarning('');
                              }}
                              className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 font-mono text-xs font-bold ${
                                giftQty === qty
                                  ? 'bg-[#E838F5] text-white'
                                  : 'text-slate-200 hover:bg-white/10'
                              }`}
                            >
                              <span>x{qty}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowQtyMenu((prev) => !prev);
                        }}
                        className="flex items-center gap-1 pl-3 pr-2.5 font-mono text-xs font-bold text-white"
                      >
                        <span>{giftQty}</span>
                        <ChevronUp className="h-3 w-3 text-slate-300" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleGiftSend(activeSelectedGift)}
                        className="rounded-full bg-gradient-to-r from-[#E838F5] to-[#9333EA] px-4 py-1.5 text-xs font-bold text-white shadow-[0_0_16px_rgba(232,56,245,0.45)] transition-transform active:scale-95 hover:brightness-110"
                      >
                        Send
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      <UserProfilePreviewModal
        target={previewProfile}
        onClose={() => setPreviewProfile(null)}
        onSendGift={(recipientName) => {
          setGiftRecipient(recipientName);
          setCoinWarning('');
          setShowGiftPanel(true);
        }}
        onLeaveMic={
          isSeated && !mySeat?.isHost ? () => onLeaveMic(room.id) : undefined
        }
      />

      {/* Voice Changer Effect Modal */}
      <AnimatePresence>
        {showVoiceChangerModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowVoiceChangerModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#1B0B33] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl"
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-pink-500/30 to-violet-500/30 text-pink-300">
                    <AudioLines className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-white">Voice Changer</h2>
                    <p className="text-[11px] text-slate-300">
                      Live mic effect broadcast to the room
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVoiceChangerModal(false)}
                  aria-label="Close voice changer"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Live Mic Broadcast Status Banner */}
              <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-3 py-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      isSeated && !isMuted && micStatus === 'active'
                        ? 'animate-pulse bg-emerald-400'
                        : 'bg-amber-400'
                    }`}
                  />
                  <span className="truncate font-semibold text-slate-100">
                    {!isSeated
                      ? 'Join mic to broadcast effect'
                      : isMuted
                        ? 'Mic is muted — unmute to speak'
                        : micStatus === 'active'
                          ? `Broadcasting: ${activeVoicePreset.emoji} ${activeVoicePreset.name}`
                          : 'Enable mic to activate voice FX'}
                  </span>
                </div>

                {isSeated && !isMuted && micStatus === 'active' ? (
                  <span className="inline-flex h-4 items-end gap-0.5" aria-hidden="true">
                    {[0.35, 0.7, 1, 0.65, 0.4].map((scale, idx) => (
                      <span
                        key={idx}
                        className="w-1 rounded-full bg-pink-400 transition-all duration-100"
                        style={{
                          height: `${Math.max(4, Math.round((micLevel / 100) * 16 * scale))}px`,
                        }}
                      />
                    ))}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isSeated) {
                        onJoinMic(room.id);
                      } else if (isMuted) {
                        onToggleMute(room.id);
                      }
                      void requestAndEnableMic();
                    }}
                    className="shrink-0 rounded-full bg-gradient-to-r from-[#EC4899] to-[#7C3AED] px-3 py-1 text-[11px] font-bold text-white"
                  >
                    {!isSeated ? 'Take Mic' : isMuted ? 'Unmute' : 'Turn On Mic'}
                  </button>
                )}
              </div>

              {/* Effects Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {VOICE_EFFECT_PRESETS.map((preset) => {
                  const selected = voiceEffect === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setVoiceEffect(preset.id as VoiceEffectId);
                        setShareToast(`${preset.emoji} Voice: ${preset.name}`);
                        setTimeout(() => setShareToast(''), 1800);
                      }}
                      className={`relative flex items-center gap-2.5 rounded-2xl border bg-gradient-to-br p-3 text-left transition-all active:scale-[0.98] ${
                        selected
                          ? `${preset.accentClass} ring-2 ring-pink-400 shadow-lg shadow-pink-500/15`
                          : 'border-white/10 from-white/5 to-white/[0.02] hover:border-white/25 hover:from-white/10'
                      }`}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/35 text-xl">
                        {preset.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-white">
                            {preset.name}
                          </span>
                        </div>
                        <p className="truncate text-[10px] text-slate-300">{preset.tagline}</p>
                      </div>
                      {selected && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-pink-300" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Headphone Self-Monitor Toggle */}
              <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Headphones className="h-4 w-4 shrink-0 text-cyan-300" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">Test My Voice (Headphones)</p>
                    <p className="text-[10px] text-slate-400">
                      Hear your voice effect locally; keep off on speakers to avoid echo
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={monitorSelf}
                  aria-label="Toggle headphone self preview"
                  onClick={() => setMonitorSelf(!monitorSelf)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    monitorSelf ? 'bg-cyan-400' : 'bg-white/25'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      monitorSelf ? 'left-5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Room Daily / Weekly / Monthly Contribution & Leaderboard Bottom Sheet */}
      <AnimatePresence>
        {showContributionModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowContributionModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-violet-300/20 bg-gradient-to-b from-[#2A1154] via-[#1C0B3B] to-[#14072C] text-white shadow-2xl sm:rounded-3xl"
            >
              {/* Top Tabs: Contribution list of this room | Room leaderboard */}
              <div className="flex items-center justify-between border-b border-white/10 px-4 pt-3.5">
                <div className="flex flex-1 items-center justify-around gap-2">
                  <button
                    type="button"
                    onClick={() => setContribTab('room_contributors')}
                    className={`relative pb-2.5 text-sm font-bold transition-colors ${
                      contribTab === 'room_contributors' ? 'text-white' : 'text-slate-400 hover:text-white/80'
                    }`}
                  >
                    <span>Contribution list of this room</span>
                    {contribTab === 'room_contributors' && (
                      <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-gradient-to-r from-pink-400 to-violet-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setContribTab('room_leaderboard')}
                    className={`relative pb-2.5 text-sm font-bold transition-colors ${
                      contribTab === 'room_leaderboard' ? 'text-white' : 'text-slate-400 hover:text-white/80'
                    }`}
                  >
                    <span>Room leaderboard</span>
                    {contribTab === 'room_leaderboard' && (
                      <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-gradient-to-r from-pink-400 to-violet-400" />
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowContributionModal(false)}
                  aria-label="Close room rankings"
                  className="mb-2 ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Daily / Weekly / Monthly Sub-tabs */}
              <div className="flex items-center gap-6 px-5 pt-3">
                {(['daily', 'weekly', 'monthly'] as const).map((period) => {
                  const active = contribPeriod === period;
                  const label =
                    period === 'daily' ? 'Daily' : period === 'weekly' ? 'Weekly' : 'Monthly';
                  return (
                    <button
                      key={period}
                      type="button"
                      onClick={() => setContribPeriod(period)}
                      className={`relative pb-2 text-sm font-semibold transition-colors ${
                        active ? 'text-white' : 'text-slate-400 hover:text-white/80'
                      }`}
                    >
                      <span>{label}</span>
                      {active && (
                        <span className="absolute bottom-0 left-1/2 h-0.5 w-5 -translate-x-1/2 rounded-full bg-pink-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 px-5 pt-2 text-[11px] text-slate-400">
                <span>Note: The time zone is local time</span>
                <span className="font-mono text-amber-300/90 tabular-nums">
                  30-Day Reset: {format30DayResetCountdown()}
                </span>
              </div>

              {/* Scrollable Ranked Rows */}
              <div className="min-h-[240px] flex-1 space-y-1.5 overflow-y-auto px-4 py-3">
                {contribTab === 'room_contributors' ? (
                  thisRoomContributors.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <Trophy className="mb-2 h-9 w-9 text-amber-400/60" />
                      <p className="text-sm font-bold text-white">No sending recorded yet</p>
                      <p className="mt-1 text-xs text-slate-400">
                        Send gifts or coins in this room to appear on the {contribPeriod} list.
                      </p>
                    </div>
                  ) : (
                    thisRoomContributors.map(({ entry, amount }, index) => {
                      const rank = index + 1;
                      const senderLvl = entry.level ?? 0;
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-white/5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`w-5 shrink-0 text-center font-mono text-sm font-black tabular-nums ${
                                rank === 1
                                  ? 'text-amber-300'
                                  : rank === 2
                                    ? 'text-sky-300'
                                    : rank === 3
                                      ? 'text-orange-300'
                                      : 'text-slate-400'
                              }`}
                            >
                              {rank}
                            </span>

                            <div className="relative shrink-0">
                              <AvatarBadge
                                name={entry.name}
                                avatarId={entry.avatar}
                                size="md"
                                vipLevel={entry.vipLevel ?? 0}
                              />
                              {rank <= 3 && (
                                <span
                                  className={`absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#1C0B3B] text-[10px] shadow ${
                                    rank === 1
                                      ? 'bg-gradient-to-br from-yellow-300 to-amber-500 text-[#2B1400]'
                                      : rank === 2
                                        ? 'bg-gradient-to-br from-sky-200 to-cyan-400 text-[#052336]'
                                        : 'bg-gradient-to-br from-amber-300 to-orange-500 text-[#2B1200]'
                                  }`}
                                >
                                  <Crown className="h-3 w-3" />
                                </span>
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p
                                  className={`truncate text-sm font-bold ${getNameColorClass(
                                    entry.vipLevel ?? 0,
                                    entry.yamiUid,
                                    'text-white'
                                  )}`}
                                >
                                  {entry.name}
                                </p>
                                {(entry.vipLevel ?? 0) > 0 && (
                                  <span
                                    className={`shrink-0 rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                                      entry.vipLevel ?? 0
                                    )}`}
                                  >
                                    VIP {entry.vipLevel}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center rounded-full bg-gradient-to-r from-amber-500/80 to-pink-500/80 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                                  ID:{entry.yamiUid}
                                </span>
                                {senderLvl > 0 && (
                                  <span className="inline-flex items-center rounded-full bg-violet-500/35 px-1.5 py-0.5 font-mono text-[9px] font-bold text-violet-200">
                                    Lv.{senderLvl}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5 font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950">
                              ★
                            </span>
                            <span>{formatCompactCoins(amount)}</span>
                          </div>
                        </div>
                      );
                    })
                  )
                ) : (
                  roomLeaderboardRows.map((row, index) => {
                    const rank = index + 1;
                    const isThisRoom = row.room.id === room.id;
                    return (
                      <div
                        key={row.room.id}
                        className={`flex items-center justify-between gap-3 rounded-2xl px-2.5 py-2 ${
                          isThisRoom ? 'bg-white/10 ring-1 ring-pink-400/40' : 'hover:bg-white/5'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`w-5 shrink-0 text-center font-mono text-sm font-black tabular-nums ${
                              rank === 1
                                ? 'text-amber-300'
                                : rank === 2
                                  ? 'text-sky-300'
                                  : rank === 3
                                    ? 'text-orange-300'
                                    : 'text-slate-400'
                            }`}
                          >
                            {rank}
                          </span>

                          <div className="relative shrink-0">
                            <AvatarBadge
                              name={row.room.hostName}
                              avatarId={row.room.hostAvatar}
                              size="md"
                              vipLevel={row.room.hostVipLevel ?? 0}
                            />
                            {rank <= 3 && (
                              <span
                                className={`absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#1C0B3B] text-[10px] shadow ${
                                  rank === 1
                                    ? 'bg-gradient-to-br from-yellow-300 to-amber-500 text-[#2B1400]'
                                    : rank === 2
                                      ? 'bg-gradient-to-br from-sky-200 to-cyan-400 text-[#052336]'
                                      : 'bg-gradient-to-br from-amber-300 to-orange-500 text-[#2B1200]'
                                }`}
                              >
                                <Crown className="h-3 w-3" />
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-white">
                              {row.room.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-300">
                              Host: {row.room.hostName} · ID:{row.room.hostUid}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950">
                            ★
                          </span>
                          <span>{formatCompactCoins(row.total)}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Sticky Bottom User Summary Bar (matches Screenshot 2) */}
              <div className="flex items-center justify-between gap-3 border-t border-white/15 bg-[#36166A]/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-6 shrink-0 text-center font-mono text-sm font-extrabold text-slate-200 tabular-nums">
                    {contribTab === 'room_contributors'
                      ? (myRoomContribRank ?? '--')
                      : (myCurrentRoomRank ?? '--')}
                  </span>
                  <AvatarBadge
                    name={contribTab === 'room_contributors' ? user.name : room.name}
                    avatarId={contribTab === 'room_contributors' ? user.avatar : room.hostAvatar}
                    size="md"
                    vipLevel={
                      contribTab === 'room_contributors'
                        ? user.vipLevel ?? 0
                        : room.hostVipLevel ?? 0
                    }
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p
                        className={`truncate text-sm font-bold ${getNameColorClass(
                          contribTab === 'room_contributors'
                            ? user.vipLevel ?? 0
                            : room.hostVipLevel ?? 0,
                          contribTab === 'room_contributors' ? user.uid : room.hostUid,
                          'text-white'
                        )}`}
                      >
                        {contribTab === 'room_contributors' ? user.name : room.name}
                      </p>
                      {(contribTab === 'room_contributors'
                        ? user.vipLevel ?? 0
                        : room.hostVipLevel ?? 0) > 0 && (
                        <span
                          className={`shrink-0 rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                            contribTab === 'room_contributors'
                              ? user.vipLevel ?? 0
                              : room.hostVipLevel ?? 0
                          )}`}
                        >
                          VIP{' '}
                          {contribTab === 'room_contributors'
                            ? user.vipLevel ?? 0
                            : room.hostVipLevel ?? 0}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-violet-500/60 text-[9px]">
                        👑
                      </span>
                      <span className="font-mono text-[10px] text-slate-300">
                        Lv.{user.level}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950">
                    ★
                  </span>
                  <span>
                    {formatCompactCoins(
                      contribTab === 'room_contributors'
                        ? myRoomContribAmount
                        : myCurrentRoomTotal
                    )}
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Invite Member to Selected Seat Modal */}
      <AnimatePresence>
        {inviteSeatNumber !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInviteSeatNumber(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#1B0B33] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-pink-300" />
                  <h2 className="font-display text-base font-bold text-white">
                    Invite to Seat #{inviteSeatNumber}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInviteSeatNumber(null)}
                  aria-label="Close invite modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {(() => {
                const unseatedMembers = room.participants.filter(
                  (m) => !room.seats.some((s) => s.occupantId === m.id)
                );
                if (unseatedMembers.length === 0) {
                  return (
                    <p className="rounded-2xl border border-white/10 bg-[#140E28] px-4 py-6 text-center text-xs text-slate-300">
                      No unseated listeners in the room right now. Anyone who joins can also tap
                      a seat directly.
                    </p>
                  );
                }
                return (
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {unseatedMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#140E28] px-3 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <AvatarBadge
                            name={member.name}
                            avatarId={member.avatar}
                            size="xs"
                            vipLevel={member.vipLevel ?? 0}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p
                                className={`truncate text-xs font-bold ${getNameColorClass(
                                  member.vipLevel ?? 0,
                                  member.uid,
                                  'text-white'
                                )}`}
                              >
                                {member.name}
                              </p>
                              {(member.vipLevel ?? 0) > 0 && (
                                <span
                                  className={`shrink-0 rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                                    member.vipLevel ?? 0
                                  )}`}
                                >
                                  VIP {member.vipLevel}
                                </span>
                              )}
                            </div>
                            <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                              UID: {member.uid}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const targetSeatObj = room.seats.find(
                              (s) => s.seatNumber === inviteSeatNumber
                            );
                            if (targetSeatObj?.isLocked && isAdmin) {
                              onAdminToggleLockSeat(room.id, inviteSeatNumber);
                            }
                            onAdminSeatParticipant(room.id, member.id, inviteSeatNumber);
                            setInviteSeatNumber(null);
                          }}
                          className="min-h-[34px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-3 text-xs font-bold text-white shadow"
                        >
                          Invite
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty Seat Bottom Action Sheet (Invite / Mic Locked / Move to this seat / cancel) */}
      <AnimatePresence>
        {seatActionTarget && (() => {
          const targetSeat =
            room.seats.find((s) => s.seatNumber === seatActionTarget.seatNumber) ||
            seatActionTarget;

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSeatActionTarget(null)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 px-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-4"
            >
              <motion.div
                initial={{ y: 36, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 36, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md"
              >
                <div className="divide-y divide-black/10 overflow-hidden rounded-2xl bg-[#E6E4E9]/95 text-center shadow-2xl backdrop-blur-xl">
                  {isAdmin && !targetSeat.isHost && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const seatNum = targetSeat.seatNumber;
                          setSeatActionTarget(null);
                          setInviteSeatNumber(seatNum);
                        }}
                        className="w-full py-4 text-[17px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/5 active:bg-black/10"
                      >
                        Invite to the microphone
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const wasLocked = Boolean(targetSeat.isLocked);
                          onAdminToggleLockSeat(room.id, targetSeat.seatNumber);
                          setSeatActionTarget(null);
                          setShareToast(
                            wasLocked
                              ? `Mic #${targetSeat.seatNumber} unlocked`
                              : `Mic #${targetSeat.seatNumber} locked`
                          );
                          window.setTimeout(() => setShareToast(''), 2000);
                        }}
                        className="w-full py-4 text-[17px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/5 active:bg-black/10"
                      >
                        {targetSeat.isLocked ? 'Unlock Mic' : 'Mic Locked'}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (targetSeat.isLocked && isAdmin) {
                        onAdminToggleLockSeat(room.id, targetSeat.seatNumber);
                      }
                      onJoinMic(room.id, targetSeat.seatNumber);
                      void requestAndEnableMic();
                      setSeatActionTarget(null);
                    }}
                    className="w-full py-4 text-[17px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/5 active:bg-black/10"
                  >
                    Move to this seat
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSeatActionTarget(null)}
                  className="mt-2.5 w-full rounded-2xl bg-white py-4 text-center text-[17px] font-bold text-[#1D1D1F] shadow-2xl transition-colors hover:bg-slate-50 active:bg-slate-100"
                >
                  cancel
                </button>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {micPermissionModal}

      <CoinTreeModal
        isOpen={showCoinTreeModal}
        onClose={() => setShowCoinTreeModal(false)}
        room={room}
        isRoomOwner={
          room.hostId === user.id ||
          room.hostUid === user.uid ||
          (Boolean(firebaseAuthUid) && room.hostAuthUid === firebaseAuthUid)
        }
        coinTreeState={coinTreeState ?? createDefaultCoinTreeState()}
        onClaimPool={() => {
          const isHost =
            room.hostId === user.id ||
            room.hostUid === user.uid ||
            (Boolean(firebaseAuthUid) && room.hostAuthUid === firebaseAuthUid);
          if (!isHost || (room.coinTreeCoins ?? 0) <= 0) return;
          onClaimCoinTreePool?.(room.id);
          setShareToast('Coin Tree 5% coins claimed to wallet!');
          window.setTimeout(() => setShareToast(''), 2500);
        }}
        onClaimMilestone={(milestoneKey) => {
          onClaimCoinTreeTask?.(milestoneKey);
          setShareToast('Coin Tree task reward claimed!');
          window.setTimeout(() => setShareToast(''), 2500);
        }}
        onGoToAction={(actionType) => {
          if (actionType === 'games') {
            setShowCoinTreeModal(false);
            if (!isNetOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
              setShareToast('Net off hai! Internet on karein tab game open hoga.');
              window.setTimeout(() => setShareToast(''), 2400);
              return;
            }
            onOpenGames();
            return;
          }
          if (actionType === 'recharge') {
            setShowCoinTreeModal(false);
            onOpenWallet?.();
            return;
          }
          if (actionType === 'gift') {
            setShowCoinTreeModal(false);
            setShowGiftPanel(true);
            return;
          }
          if (actionType === 'mic') {
            setShowCoinTreeModal(false);
            if (!isSeated) {
              onJoinMic(room.id);
              void requestAndEnableMic();
            }
            return;
          }
          if (actionType === 'convene' || actionType === 'activity') {
            onCompleteRoomOwnerTreeAction?.(room.id, actionType);
            setShareToast(
              actionType === 'convene'
                ? 'Convene sent! Ab reward Receive kar sakte hain.'
                : 'Room activity posted! Ab reward Receive kar sakte hain.'
            );
            window.setTimeout(() => setShareToast(''), 2500);
            return;
          }
          setShowCoinTreeModal(false);
          setShareToast('Room mein active rahen — har minute auto count hota hai!');
          window.setTimeout(() => setShareToast(''), 2500);
        }}
      />

      {/* Custom Room DP Modal (Host Only) */}
      <AnimatePresence>
        {showRoomDpModal && isHost && onUpdateRoomCover && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRoomDpModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#1B0B33] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="h-5 w-5 text-pink-300" />
                  <h2 className="font-display text-base font-bold text-white">Custom Room DP</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRoomDpModal(false)}
                  aria-label="Close Room DP modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mb-4 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-3">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-pink-400/40 bg-[#140B29]">
                  <SafeImage
                    src={room.coverImage || TOPIC_COVER_MAP[room.topic]}
                    alt={room.name}
                    className="h-full w-full object-cover"
                    fallbackTitle={room.name}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="truncate text-xs font-bold text-white">{room.name}</p>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-3 py-1.5 text-xs font-bold text-white shadow-md">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{isUploadingRoomDp ? 'Uploading...' : 'Gallery Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleRoomDpFileChange}
                        disabled={isUploadingRoomDp}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateRoomCover(room.id, TOPIC_COVER_MAP[room.topic]);
                        setShareToast('Default room DP restored');
                        window.setTimeout(() => setShareToast(''), 2000);
                        setShowRoomDpModal(false);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>
              </div>

              {roomDpError && (
                <p className="mb-3 rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                  {roomDpError}
                </p>
              )}

              <div>
                <p className="mb-2 text-xs font-semibold text-slate-300">Theme Presets</p>
                <div className="grid grid-cols-5 gap-2">
                  {ROOM_COVER_PRESETS.map((preset) => {
                    const selected = room.coverImage === preset.src;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          onUpdateRoomCover(room.id, preset.src);
                          setShareToast(`Room DP set: ${preset.label}`);
                          window.setTimeout(() => setShareToast(''), 2000);
                          setShowRoomDpModal(false);
                        }}
                        className={`group overflow-hidden rounded-xl border transition-all ${
                          selected
                            ? 'border-pink-400 ring-2 ring-pink-400/50'
                            : 'border-white/15 hover:border-white/40'
                        }`}
                      >
                        <div className="aspect-square w-full overflow-hidden bg-[#140B29]">
                          <img
                            src={preset.src}
                            alt={preset.label}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <span className="block truncate bg-black/50 px-1 py-0.5 text-[9px] font-semibold text-slate-200">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
