import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUp,
  Check,
  ChevronLeft,
  Coins,
  Crown,
  Flame,
  HelpCircle,
  Play,
  Radio,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import plentyCoinsHeroBg from '../assets/images/plenty_coins_hero_bg_1795005279162.jpg';
import {
  PolicyCoverStyle,
  ROOM_POLICY_TIERS,
  RoomPolicyTier,
} from '../data/roomPolicyTiers';
import { RoomContributionEntry, UserProfile, VoiceRoom } from '../types';
import { getCurrent30DayCycleKey, getLocalWeekKey } from '../utils/storage';
import { formatMillionLabel, getNameColorClass, getVipBadgeClass } from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';
import { SafeImage } from './SafeImage';

interface RoomPolicyModalProps {
  isOpen: boolean;
  user: UserProfile;
  rooms: VoiceRoom[];
  roomContributions: RoomContributionEntry[];
  onClose: () => void;
  onOpenRoom: (room: VoiceRoom) => void;
  onClaimPolicyReward: (payload: {
    claimKey: string;
    tierLabel: string;
    role: 'owner' | 'sponsor';
    coins: number;
    theme: string;
    title?: string;
    frameName?: string;
  }) => { ok: boolean; message: string };
}

type PolicyPeriodTab = 'this_period' | 'last_period' | 'reward';

interface PreviewAsset {
  kind: 'theme' | 'title' | 'frame';
  label: string;
  image?: string;
  frameStyle?: PolicyCoverStyle;
  duration: string;
  tierLabel: string;
}

function getPreviousWeekKey(referenceDate = new Date()): string {
  const prev = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - 7
  );
  return getLocalWeekKey(prev);
}

function getWeeklyCountdownParts(nowMs: number) {
  const now = new Date(nowMs);
  const day = now.getDay();
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilMonday,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((target.getTime() - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    days: pad(days),
    hours: pad(hours),
    mins: pad(mins),
    secs: pad(secs),
  };
}

function GoldStarCoinTile() {
  return (
    <div className="relative flex aspect-square w-full items-center justify-center rounded-xl border border-amber-400/25 bg-[#6E4911]/90 shadow-inner">
      <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#FFE875] via-[#F7B500] to-[#C87500] p-1 shadow-[0_3px_12px_rgba(245,158,11,0.45)] ring-2 ring-[#FFF3B0]/70 sm:h-14 sm:w-14">
        <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-b from-[#F59E0B] to-[#D97706] shadow-inner">
          <svg viewBox="0 0 24 24" className="h-7 w-7 fill-[#FFF4B8] drop-shadow">
            <path d="M12 2.4l2.85 5.78 6.38.93-4.61 4.5 1.09 6.35L12 16.96 6.29 19.96l1.09-6.35-4.61-4.5 6.38-.93L12 2.4z" />
          </svg>
        </div>
      </div>
    </div>
  );
}

function EventTitleBadge({ title }: { title: string }) {
  const isSSuper = title.includes('SSuper');
  const isSuper = !isSSuper && title.includes('Super');
  const isStar = title.includes('Star');

  const bgGradient = isSSuper
    ? 'from-[#7E22CE] via-[#EC4899] to-[#F59E0B]'
    : isSuper
      ? 'from-[#4338CA] via-[#7C3AED] to-[#38BDF8]'
      : isStar
        ? 'from-[#0284C7] via-[#10B981] to-[#6366F1]'
        : 'from-[#6D28D9] via-[#A855F7] to-[#D97706]';

  return (
    <div className="relative flex aspect-square w-full items-center justify-center rounded-xl border border-amber-400/25 bg-[#6E4911]/90 p-1.5 shadow-inner">
      <span className="absolute right-0 top-0 rounded-bl-lg rounded-tr-xl bg-gradient-to-r from-yellow-300 to-amber-400 px-1.5 py-0.5 text-[10px] font-black text-[#4A2500] shadow">
        x7d
      </span>
      <div
        className={`relative flex w-full items-center justify-center rounded-full border border-amber-200/80 bg-gradient-to-r ${bgGradient} px-1.5 py-1 shadow-[0_0_12px_rgba(251,191,36,0.4)]`}
      >
        <Crown className="mr-1 h-3 w-3 shrink-0 text-amber-200" />
        <span className="truncate text-[8.5px] font-black tracking-tight text-white drop-shadow sm:text-[9.5px]">
          {title}
        </span>
      </div>
      <span className="absolute bottom-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/55 text-white">
        <Play className="ml-0.5 h-2.5 w-2.5 fill-white" />
      </span>
    </div>
  );
}

function RoomCoverFrameTile({ style }: { style: PolicyCoverStyle }) {
  const framePalette =
    style === 'crimson'
      ? {
          outer: 'from-[#FACC15] via-[#EF4444] to-[#B91C1C]',
          inner: 'border-red-300/80',
          gem: 'bg-red-500',
        }
      : style === 'amethyst'
        ? {
            outer: 'from-[#FDE047] via-[#A855F7] to-[#7E22CE]',
            inner: 'border-fuchsia-300/80',
            gem: 'bg-purple-500',
          }
        : style === 'ice'
          ? {
              outer: 'from-[#E0F2FE] via-[#38BDF8] to-[#1D4ED8]',
              inner: 'border-cyan-200/85',
              gem: 'bg-sky-400',
            }
          : {
              outer: 'from-[#FDE047] via-[#10B981] to-[#D97706]',
              inner: 'border-emerald-300/85',
              gem: 'bg-emerald-400',
            };

  return (
    <div className="relative flex aspect-square w-full items-center justify-center rounded-xl border border-amber-400/25 bg-[#6E4911]/90 p-2 shadow-inner">
      <span className="absolute right-0 top-0 z-10 rounded-bl-lg rounded-tr-xl bg-gradient-to-r from-yellow-300 to-amber-400 px-1.5 py-0.5 text-[10px] font-black text-[#4A2500] shadow">
        x7d
      </span>
      <div
        className={`relative h-full w-full rounded-xl bg-gradient-to-br ${framePalette.outer} p-[4px] shadow-[0_0_14px_rgba(250,204,21,0.35)]`}
      >
        <div className={`h-full w-full rounded-[9px] border ${framePalette.inner} bg-[#593A0E]/90`} />
        <span
          className={`absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border border-amber-100 ${framePalette.gem}`}
        />
        <span
          className={`absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border border-amber-100 ${framePalette.gem}`}
        />
      </div>
      <span className="absolute bottom-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/55 text-white">
        <Play className="ml-0.5 h-2.5 w-2.5 fill-white" />
      </span>
    </div>
  );
}

export function RoomPolicyModal({
  isOpen,
  user,
  rooms,
  roomContributions,
  onClose,
  onOpenRoom,
  onClaimPolicyReward,
}: RoomPolicyModalProps) {
  const [periodTab, setPeriodTab] = useState<PolicyPeriodTab>('reward');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showRules, setShowRules] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<PreviewAsset | null>(null);
  const [claimFeedback, setClaimFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setClaimFeedback(null);
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  const currentWeekKey = getLocalWeekKey(new Date(nowMs));
  const previousWeekKey = getPreviousWeekKey(new Date(nowMs));
  const countdown = useMemo(() => getWeeklyCountdownParts(nowMs), [nowMs]);
  const claimedSet = useMemo(
    () => new Set(user.claimedRoomPolicyRewards ?? []),
    [user.claimedRoomPolicyRewards]
  );

  // Aggregate weekly room totals & sorted sponsor lists from REAL roomContributions
  const buildPeriodRanking = (weekKey: string) => {
    const byRoom = new Map<
      string,
      {
        roomId: string;
        room: VoiceRoom | null;
        total: number;
        sponsors: Array<{
          uid: string;
          name: string;
          avatar: string;
          vipLevel: number;
          amount: number;
        }>;
      }
    >();

    rooms.forEach((r) => {
      byRoom.set(r.id, {
        roomId: r.id,
        room: r,
        total: 0,
        sponsors: [],
      });
    });

    const currentCycleKey = getCurrent30DayCycleKey(nowMs);
    roomContributions.forEach((entry) => {
      if (entry.cycleKey !== currentCycleKey) return;
      if (entry.weeklyKey !== weekKey || entry.weeklyTotal <= 0) return;
      const room = rooms.find((r) => r.id === entry.roomId) || null;
      const existing = byRoom.get(entry.roomId) || {
        roomId: entry.roomId,
        room,
        total: 0,
        sponsors: [],
      };
      existing.total += entry.weeklyTotal;
      existing.sponsors.push({
        uid: entry.yamiUid,
        name: entry.name,
        avatar: entry.avatar,
        vipLevel: entry.vipLevel ?? 0,
        amount: entry.weeklyTotal,
      });
      byRoom.set(entry.roomId, existing);
    });

    return Array.from(byRoom.values())
      .map((item) => ({
        ...item,
        sponsors: [...item.sponsors].sort((a, b) => b.amount - a.amount),
      }))
      .filter((item) => item.total > 0 || (weekKey === currentWeekKey && item.room?.isLive))
      .sort((a, b) => b.total - a.total);
  };

  const thisPeriodRooms = useMemo(
    () => buildPeriodRanking(currentWeekKey),
    [rooms, roomContributions, currentWeekKey]
  );

  const lastPeriodRooms = useMemo(
    () => buildPeriodRanking(previousWeekKey),
    [rooms, roomContributions, previousWeekKey]
  );

  // Determine the user's highest room owner weekly flow and sponsor rank eligibility in THIS period
  const myOwnedRoomsWeekly = useMemo(
    () =>
      thisPeriodRooms.filter(
        (entry) => entry.room && (entry.room.hostUid === user.uid || entry.room.hostId === user.id)
      ),
    [thisPeriodRooms, user.uid, user.id]
  );
  const myBestOwnedRoomTotal = useMemo(
    () => myOwnedRoomsWeekly.reduce((max, r) => Math.max(max, r.total), 0),
    [myOwnedRoomsWeekly]
  );

  const handleClaim = (tier: RoomPolicyTier, role: 'owner' | 'sponsor') => {
    const coins = role === 'owner' ? tier.ownerCoins : tier.sponsorCoins;
    const title = role === 'owner' ? tier.ownerTitle : tier.sponsorTitle;
    const frameName = role === 'owner' ? tier.coverFrame?.name : undefined;
    const claimKey = `${currentWeekKey}:${tier.id}:${role}`;
    const res = onClaimPolicyReward({
      claimKey,
      tierLabel: tier.targetLabel,
      role,
      coins,
      theme: tier.theme,
      title,
      frameName,
    });
    setClaimFeedback({ ok: res.ok, text: res.message });
  };

  // Helper: check if current user qualifies as TOP 1..N sponsor on any room >= tier.targetCoins this week
  const isUserEligibleSponsorForTier = (tier: RoomPolicyTier): boolean => {
    return thisPeriodRooms.some((entry) => {
      if (entry.total < tier.targetCoins) return false;
      const rankIdx = entry.sponsors.findIndex((s) => s.uid === user.uid);
      return rankIdx >= 0 && rankIdx < tier.topUsersCount;
    });
  };

  const scrollToTop = () => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#1A0540] text-white"
        >
          {/* Sticky White Top Navigation Bar matching Screenshot */}
          <header className="relative z-20 flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-3 py-2.5 text-slate-900 shadow-xs sm:px-6">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back from Room Policy"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-800 hover:bg-slate-100"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <h1 className="font-display text-base font-extrabold tracking-tight text-slate-950 sm:text-lg">
              Room Policy
            </h1>
            <button
              type="button"
              onClick={() => setShowRules(true)}
              aria-label="Room Policy Rules"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
          </header>

          {/* Main Scrollable Purple-Gold Body */}
          <div ref={scrollRef} className="relative flex-1 overflow-y-auto overscroll-y-contain">
            <div className="mx-auto max-w-2xl pb-16">
              {/* Hero Banner: Plenty of coins */}
              <div className="relative overflow-hidden">
                <img
                  src={plentyCoinsHeroBg}
                  alt="Plenty of coins royal treasure chest"
                  className="h-72 w-full object-cover object-center sm:h-80"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-[#1E0648]/65 via-transparent to-[#20064C]"
                />

                {/* Top Help Pill */}
                <button
                  type="button"
                  onClick={() => setShowRules(true)}
                  aria-label="Help"
                  className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/70 bg-[#2C0A63]/85 text-amber-300 shadow"
                >
                  <HelpCircle className="h-4 w-4" />
                </button>

                {/* Title & Subtitle Overlay */}
                <div className="absolute inset-x-4 top-5 z-10 text-center">
                  <h2 className="bg-gradient-to-b from-[#FFFDF2] via-[#FDE68A] to-[#F59E0B] bg-clip-text font-display text-3xl font-black tracking-tight text-transparent drop-shadow-[0_3px_12px_rgba(0,0,0,0.7)] sm:text-4xl">
                    Plenty of coins
                  </h2>
                  <p className="mt-1 text-xs font-extrabold text-[#FEF3C7] drop-shadow sm:text-sm">
                    Room owner limited-time benefits
                  </p>
                </div>

                {/* 3 Gold/Violet Carved Period Buttons overlapping bottom of hero */}
                <div className="relative z-10 -mt-12 grid grid-cols-3 gap-2 px-3 sm:gap-3 sm:px-5">
                  {(
                    [
                      { id: 'this_period', label: 'This period' },
                      { id: 'last_period', label: 'Last period' },
                      { id: 'reward', label: 'Reward' },
                    ] as const
                  ).map((tab) => {
                    const active = periodTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPeriodTab(tab.id)}
                        className={`min-h-[46px] rounded-xl border-2 px-2 font-display text-xs font-extrabold transition-all active:scale-95 sm:text-sm ${
                          active
                            ? 'border-[#FFF6B3] bg-gradient-to-b from-[#FFD447] via-[#F59E0B] to-[#D97706] text-[#3B1700] shadow-[0_4px_18px_rgba(251,191,36,0.55)]'
                            : 'border-[#8D86E8]/70 bg-gradient-to-b from-[#554FA8]/90 to-[#393282]/95 text-indigo-100 hover:border-amber-200/70'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Countdown Row */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 px-3 text-xs font-bold text-indigo-100">
                <span className="mr-1 text-indigo-200">Countdown</span>
                <span className="rounded-md bg-gradient-to-b from-[#FFD54F] to-[#E59800] px-2 py-1 font-mono text-xs font-black text-[#2B1200] shadow">
                  {countdown.days}
                </span>
                <span className="text-[11px] text-indigo-200">days</span>
                <span className="rounded-md bg-gradient-to-b from-[#FFD54F] to-[#E59800] px-2 py-1 font-mono text-xs font-black text-[#2B1200] shadow">
                  {countdown.hours}
                </span>
                <span className="text-[11px] text-indigo-200">Hour</span>
                <span className="rounded-md bg-gradient-to-b from-[#FFD54F] to-[#E59800] px-2 py-1 font-mono text-xs font-black text-[#2B1200] shadow">
                  {countdown.mins}
                </span>
                <span className="text-[11px] text-indigo-200">Minute</span>
                <span className="rounded-md bg-gradient-to-b from-[#FFD54F] to-[#E59800] px-2 py-1 font-mono text-xs font-black text-[#2B1200] shadow">
                  {countdown.secs}
                </span>
                <span className="text-[11px] text-indigo-200">Second</span>
              </div>

              {claimFeedback && (
                <div
                  className={`mx-3 mt-3 rounded-2xl border px-4 py-2.5 text-center text-xs font-bold sm:mx-4 ${
                    claimFeedback.ok
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                  }`}
                >
                  {claimFeedback.text}
                </div>
              )}

              {/* TAB 1 & 2: THIS PERIOD / LAST PERIOD LIVE RANKINGS */}
              {(periodTab === 'this_period' || periodTab === 'last_period') && (
                <div className="mt-5 space-y-3 px-3 sm:px-4">
                  {/* Personal Status Summary */}
                  <div className="rounded-2xl border-2 border-[#C89B3C]/70 bg-gradient-to-b from-[#340B6E] to-[#22064E] p-4 shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          {periodTab === 'this_period'
                            ? `This Week (${currentWeekKey})`
                            : `Last Week (${previousWeekKey})`}
                        </p>
                        <h3 className="font-display text-base font-extrabold text-white">
                          Room Policy Live Standings
                        </h3>
                      </div>
                      <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 font-mono text-xs font-bold text-amber-200">
                        My Room Flow: {formatMillionLabel(myBestOwnedRoomTotal)}
                      </span>
                    </div>
                  </div>

                  {(periodTab === 'this_period' ? thisPeriodRooms : lastPeriodRooms).length ===
                  0 ? (
                    <div className="rounded-2xl border-2 border-[#C89B3C]/50 bg-[#2C0963]/90 p-8 text-center">
                      <Radio className="mx-auto mb-2 h-8 w-8 text-amber-300" />
                      <p className="font-display text-sm font-bold text-white">
                        {periodTab === 'this_period'
                          ? 'Abhi is week koi gift/coin contribution record nahi hui.'
                          : 'Pichle week ka koi Room Policy record available nahi hai.'}
                      </p>
                      <p className="mt-1 text-xs text-indigo-200">
                        Live rooms mein gifts send karein to 7.2M se 43,200M tak milestone rewards unlock honge!
                      </p>
                    </div>
                  ) : (
                    (periodTab === 'this_period' ? thisPeriodRooms : lastPeriodRooms).map(
                      (entry, idx) => {
                        const unlockedTier = [...ROOM_POLICY_TIERS]
                          .reverse()
                          .find((t) => entry.total >= t.targetCoins);
                        const nextTier = ROOM_POLICY_TIERS.find((t) => entry.total < t.targetCoins);
                        const progressPct = nextTier
                          ? Math.min(100, Math.round((entry.total / nextTier.targetCoins) * 100))
                          : 100;

                        return (
                          <div
                            key={entry.roomId}
                            className="rounded-2xl border-2 border-[#C89B3C]/65 bg-gradient-to-b from-[#350B73] to-[#230552] p-3.5 shadow-xl"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-black ${
                                    idx === 0
                                      ? 'bg-gradient-to-b from-yellow-300 to-amber-500 text-amber-950'
                                      : idx === 1
                                        ? 'bg-slate-200 text-slate-900'
                                        : idx === 2
                                          ? 'bg-amber-700 text-amber-100'
                                          : 'bg-white/10 text-indigo-200'
                                  }`}
                                >
                                  #{idx + 1}
                                </span>
                                {entry.room ? (
                                  <SafeImage
                                    src={entry.room.coverImage}
                                    alt={entry.room.name}
                                    fallbackTitle={entry.room.name}
                                    className="h-11 w-11 shrink-0 rounded-xl border border-amber-300/40 object-cover"
                                  />
                                ) : (
                                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                                    <Trophy className="h-5 w-5" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="truncate font-display text-sm font-extrabold text-white">
                                    {entry.room?.name || `Room ${entry.roomId}`}
                                  </p>
                                  <p className="truncate text-[11px] text-indigo-200">
                                    Host:{' '}
                                    <span
                                      className={`font-bold ${getNameColorClass(
                                        entry.room?.hostVipLevel ?? 0,
                                        entry.room?.hostUid,
                                        'text-amber-200'
                                      )}`}
                                    >
                                      {entry.room?.hostName || 'Owner'}
                                    </span>
                                    {(entry.room?.hostVipLevel ?? 0) > 0 && (
                                      <span
                                        className={`ml-1 inline-block rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                                          entry.room?.hostVipLevel ?? 0
                                        )}`}
                                      >
                                        VIP {entry.room?.hostVipLevel}
                                      </span>
                                    )}
                                    {unlockedTier ? ` · Reached ${unlockedTier.targetLabel}` : ''}
                                  </p>
                                </div>
                              </div>

                              <div className="shrink-0 text-right">
                                <p className="flex items-center justify-end gap-1 font-mono text-sm font-black text-amber-300 tabular-nums">
                                  <Coins className="h-3.5 w-3.5" />
                                  {formatMillionLabel(entry.total)}
                                </p>
                                {entry.room?.isLive && periodTab === 'this_period' && (
                                  <button
                                    type="button"
                                    onClick={() => entry.room && onOpenRoom(entry.room)}
                                    className="mt-1 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-0.5 text-[10px] font-black text-amber-950"
                                  >
                                    Enter Room
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Next Target Progress */}
                            {nextTier && (
                              <div className="mt-2.5">
                                <div className="mb-1 flex justify-between text-[10px] font-semibold text-indigo-200">
                                  <span>Next Tier: {nextTier.targetLabel}</span>
                                  <span>{progressPct}%</span>
                                </div>
                                <div className="h-1.5 overflow-hidden rounded-full bg-black/40">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-500"
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            {/* Top Sponsors in this Room */}
                            {entry.sponsors.length > 0 && (
                              <div className="mt-3 border-t border-white/10 pt-2.5">
                                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-200/90">
                                  Top Sponsors ({entry.sponsors.length})
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {entry.sponsors.slice(0, 5).map((sp, spIdx) => (
                                    <div
                                      key={`${entry.roomId}-${sp.uid}-${spIdx}`}
                                      className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-2 py-1 text-[10px]"
                                    >
                                      <span className="font-mono font-black text-amber-300">
                                        #{spIdx + 1}
                                      </span>
                                      <AvatarBadge
                                        name={sp.name}
                                        avatarId={sp.avatar}
                                        size="xs"
                                        vipLevel={sp.vipLevel}
                                      />
                                      {sp.vipLevel > 0 && (
                                        <span
                                          className={`rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                                            sp.vipLevel
                                          )}`}
                                        >
                                          V{sp.vipLevel}
                                        </span>
                                      )}
                                      <span
                                        className={`max-w-[76px] truncate font-bold ${getNameColorClass(
                                          sp.vipLevel,
                                          sp.uid,
                                          'text-white'
                                        )}`}
                                      >
                                        {sp.name}
                                      </span>
                                      <span className="font-mono text-amber-200">
                                        {formatMillionLabel(sp.amount)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      }
                    )
                  )}
                </div>
              )}

              {/* TAB 3: REWARD — ALL 20 MILESTONE TIERS (7.2M → 43,200M) */}
              {periodTab === 'reward' && (
                <div className="mt-6 space-y-6 px-3 sm:px-4">
                  {ROOM_POLICY_TIERS.map((tier) => {
                    const ownerClaimKey = `${currentWeekKey}:${tier.id}:owner`;
                    const sponsorClaimKey = `${currentWeekKey}:${tier.id}:sponsor`;
                    const ownerClaimed = claimedSet.has(ownerClaimKey);
                    const sponsorClaimed = claimedSet.has(sponsorClaimKey);
                    const ownerEligible = myBestOwnedRoomTotal >= tier.targetCoins;
                    const sponsorEligible = isUserEligibleSponsorForTier(tier);

                    return (
                      <section
                        key={tier.id}
                        className="relative rounded-2xl border-2 border-[#D4AF37]/85 bg-gradient-to-b from-[#3A0C7E] via-[#2F086A] to-[#260657] px-3 pb-5 pt-7 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:px-5"
                      >
                        {/* Ornate Gold Corner Sparkles */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-1.5 top-1.5 h-2.5 w-2.5 border-l-2 border-t-2 border-amber-300/80"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-1.5 top-1.5 h-2.5 w-2.5 border-r-2 border-t-2 border-amber-300/80"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-1.5 left-1.5 h-2.5 w-2.5 border-b-2 border-l-2 border-amber-300/80"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-1.5 right-1.5 h-2.5 w-2.5 border-b-2 border-r-2 border-amber-300/80"
                        />

                        {/* Gold-Winged Target Milestone Pill overlapping Top Edge */}
                        <div className="absolute -top-4 left-1/2 flex -translate-x-1/2 items-center">
                          <span className="-mr-2 h-3 w-5 rotate-[-18deg] rounded-l-full bg-gradient-to-r from-[#FDE047] to-[#D97706] shadow" />
                          <div className="relative flex min-w-[148px] items-center justify-center rounded-full border-2 border-[#FCE38A] bg-gradient-to-b from-[#3E2478] to-[#23104C] px-5 py-1 shadow-lg">
                            <span className="font-mono text-sm font-black tracking-wide text-[#FFE066]">
                              {tier.targetLabel}
                            </span>
                            <span className="absolute -bottom-1.5 h-2 w-2 rotate-45 border border-amber-200 bg-rose-500" />
                          </div>
                          <span className="-ml-2 h-3 w-5 rotate-[18deg] rounded-r-full bg-gradient-to-l from-[#FDE047] to-[#D97706] shadow" />
                        </div>

                        {/* Section 1: Room owner reward */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="w-10" />
                          <h3 className="text-center font-display text-sm font-extrabold text-[#FFE58F] sm:text-base">
                            Room owner reward
                          </h3>
                          <div className="flex w-16 justify-end">
                            {ownerClaimed ? (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                <Check className="h-3 w-3" />
                                Claimed
                              </span>
                            ) : ownerEligible ? (
                              <button
                                type="button"
                                onClick={() => handleClaim(tier, 'owner')}
                                className="rounded-full bg-gradient-to-r from-amber-300 to-orange-500 px-2.5 py-0.5 text-[10px] font-black text-amber-950 shadow active:scale-95"
                              >
                                Claim
                              </button>
                            ) : null}
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2.5">
                          {/* 1. Coins */}
                          <div className="flex flex-col items-center text-center">
                            <GoldStarCoinTile />
                            <span className="mt-1.5 text-[11px] font-semibold text-indigo-100">
                              coins
                            </span>
                            <span className="font-mono text-xs font-extrabold text-white">
                              {tier.ownerCoinsLabel}
                            </span>
                          </div>

                          {/* 2. Theme */}
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewAsset({
                                kind: 'theme',
                                label: tier.theme,
                                image: tier.themeImage,
                                duration: '7 days',
                                tierLabel: tier.targetLabel,
                              })
                            }
                            className="flex flex-col items-center text-center transition-transform active:scale-95"
                          >
                            <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-amber-400/25 bg-[#6E4911]/90 p-1.5 shadow-inner">
                              <span className="absolute right-0 top-0 z-10 rounded-bl-lg rounded-tr-xl bg-gradient-to-r from-yellow-300 to-amber-400 px-1.5 py-0.5 text-[10px] font-black text-[#4A2500] shadow">
                                x7d
                              </span>
                              <img
                                src={tier.themeImage}
                                alt={tier.theme}
                                className="mx-auto h-full w-[72%] rounded-md object-cover shadow"
                              />
                              <span className="absolute bottom-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/60 text-white">
                                <Play className="ml-0.5 h-2.5 w-2.5 fill-white" />
                              </span>
                            </div>
                            <span className="mt-1.5 text-[11px] font-semibold text-indigo-100">
                              Theme
                            </span>
                            <span className="line-clamp-1 text-[11px] font-bold text-white">
                              {tier.theme}
                            </span>
                          </button>

                          {/* 3. Owner Event Title (if unlocked at >= 154.8M) */}
                          {tier.ownerTitle && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewAsset({
                                  kind: 'title',
                                  label: tier.ownerTitle || 'Event Title',
                                  duration: '7 days',
                                  tierLabel: tier.targetLabel,
                                })
                              }
                              className="flex flex-col items-center text-center transition-transform active:scale-95"
                            >
                              <EventTitleBadge title={tier.ownerTitle} />
                              <span className="mt-1.5 text-[11px] font-semibold text-indigo-100">
                                Event Title
                              </span>
                              <span className="line-clamp-1 text-[11px] font-bold text-white">
                                {tier.ownerTitle}
                              </span>
                            </button>
                          )}

                          {/* 4. Room cover frame (centered row when >= 154.8M) */}
                          {tier.coverFrame && (
                            <div className="col-span-3 flex justify-center pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewAsset({
                                    kind: 'frame',
                                    label: tier.coverFrame!.name,
                                    frameStyle: tier.coverFrame!.style,
                                    duration: '7 days',
                                    tierLabel: tier.targetLabel,
                                  })
                                }
                                className="flex w-[31%] flex-col items-center text-center transition-transform active:scale-95"
                              >
                                <RoomCoverFrameTile style={tier.coverFrame.style} />
                                <span className="mt-1.5 text-[11px] font-semibold text-indigo-100">
                                  Room cover
                                </span>
                                <span className="line-clamp-1 text-[11px] font-bold text-white">
                                  {tier.coverFrame.name}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Section 2: TOP 1~N users will be rewarded respectively */}
                        <div className="mt-5 border-t border-white/10 pt-4">
                          <div className="flex items-center justify-between gap-2">
                            <div className="w-8" />
                            <h4 className="text-center font-display text-xs font-extrabold text-[#FFE58F] sm:text-sm">
                              TOP 1~{tier.topUsersCount} users will be rewarded respectively
                            </h4>
                            <div className="flex w-14 justify-end">
                              {sponsorClaimed ? (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                  <Check className="h-3 w-3" />
                                  Claimed
                                </span>
                              ) : sponsorEligible ? (
                                <button
                                  type="button"
                                  onClick={() => handleClaim(tier, 'sponsor')}
                                  className="rounded-full bg-gradient-to-r from-amber-300 to-orange-500 px-2.5 py-0.5 text-[10px] font-black text-amber-950 shadow active:scale-95"
                                >
                                  Claim
                                </button>
                              ) : null}
                            </div>
                          </div>

                          <div
                            className={`mt-3 grid gap-2.5 ${
                              tier.sponsorTitle ? 'grid-cols-3' : 'mx-auto max-w-[260px] grid-cols-2'
                            }`}
                          >
                            {/* Sponsor Coins */}
                            <div className="flex flex-col items-center text-center">
                              <GoldStarCoinTile />
                              <span className="mt-1.5 text-[11px] font-semibold text-indigo-100">
                                coins
                              </span>
                              <span className="font-mono text-xs font-extrabold text-white">
                                {tier.sponsorCoinsLabel}
                              </span>
                            </div>

                            {/* Sponsor Theme */}
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewAsset({
                                  kind: 'theme',
                                  label: tier.theme,
                                  image: tier.themeImage,
                                  duration: '7 days',
                                  tierLabel: tier.targetLabel,
                                })
                              }
                              className="flex flex-col items-center text-center transition-transform active:scale-95"
                            >
                              <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-amber-400/25 bg-[#6E4911]/90 p-1.5 shadow-inner">
                                <span className="absolute right-0 top-0 z-10 rounded-bl-lg rounded-tr-xl bg-gradient-to-r from-yellow-300 to-amber-400 px-1.5 py-0.5 text-[10px] font-black text-[#4A2500] shadow">
                                  x7d
                                </span>
                                <img
                                  src={tier.themeImage}
                                  alt={tier.theme}
                                  className="mx-auto h-full w-[72%] rounded-md object-cover shadow"
                                />
                                <span className="absolute bottom-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/60 text-white">
                                  <Play className="ml-0.5 h-2.5 w-2.5 fill-white" />
                                </span>
                              </div>
                              <span className="mt-1.5 text-[11px] font-semibold text-indigo-100">
                                Theme
                              </span>
                              <span className="line-clamp-1 text-[11px] font-bold text-white">
                                {tier.theme}
                              </span>
                            </button>

                            {/* Sponsor Event Title */}
                            {tier.sponsorTitle && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewAsset({
                                    kind: 'title',
                                    label: tier.sponsorTitle || 'Sponsor Title',
                                    duration: '7 days',
                                    tierLabel: tier.targetLabel,
                                  })
                                }
                                className="flex flex-col items-center text-center transition-transform active:scale-95"
                              >
                                <EventTitleBadge title={tier.sponsorTitle} />
                                <span className="mt-1.5 text-[11px] font-semibold text-indigo-100">
                                  Event Title
                                </span>
                                <span className="line-clamp-1 text-[11px] font-bold text-white">
                                  {tier.sponsorTitle}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Floating Scroll-to-Top Button matching screenshot */}
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Scroll to top"
            className="fixed bottom-5 right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#FCE38A] bg-gradient-to-b from-[#4C1D95] to-[#2E1065] text-[#FDE047] shadow-xl transition-transform active:scale-95"
          >
            <ArrowUp className="h-5 w-5 stroke-[2.6]" />
          </button>

          {/* Item Preview Modal (Theme / Title / Frame) */}
          <AnimatePresence>
            {previewAsset && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setPreviewAsset(null)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.92, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-xs rounded-3xl border border-amber-300/40 bg-gradient-to-b from-[#340C72] to-[#1E0548] p-5 text-center text-white shadow-2xl"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                      <Sparkles className="h-3 w-3" />
                      Tier {previewAsset.tierLabel} · {previewAsset.duration}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewAsset(null)}
                      aria-label="Close preview"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {previewAsset.kind === 'theme' && previewAsset.image && (
                    <img
                      src={previewAsset.image}
                      alt={previewAsset.label}
                      className="mx-auto h-64 w-48 rounded-2xl border-2 border-amber-300/60 object-cover shadow-xl"
                    />
                  )}
                  {previewAsset.kind === 'title' && (
                    <div className="mx-auto my-8 max-w-[200px]">
                      <EventTitleBadge title={previewAsset.label} />
                    </div>
                  )}
                  {previewAsset.kind === 'frame' && previewAsset.frameStyle && (
                    <div className="mx-auto my-4 w-44">
                      <RoomCoverFrameTile style={previewAsset.frameStyle} />
                    </div>
                  )}

                  <h3 className="mt-3 font-display text-base font-extrabold text-amber-200">
                    {previewAsset.label}
                  </h3>
                  <p className="mt-1 text-xs text-indigo-200">
                    Valid for {previewAsset.duration} upon claiming tier {previewAsset.tierLabel}.
                  </p>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Rules Help Modal */}
          <AnimatePresence>
            {showRules && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowRules(false)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.94, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm rounded-3xl border border-amber-300/40 bg-gradient-to-b from-[#340C72] to-[#1D0545] p-5 text-white shadow-2xl"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Flame className="h-5 w-5 text-amber-300" />
                      <h3 className="font-display text-base font-extrabold text-amber-200">
                        Room Policy Rules
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRules(false)}
                      aria-label="Close rules"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <ul className="space-y-2 text-xs leading-relaxed text-indigo-100">
                    <li>1. Har weekly period mein live rooms mein bheje gaye real gifts aur coins room ke target (7.2M se 43,200M) ko count hote hain.</li>
                    <li>2. Jab room kisi tier ka target complete karta hai, Room Owner us tier ke Coins, 7-day Room Theme, Event Title aur Room Cover Frame claim kar sakta hai.</li>
                    <li>3. Us room ke TOP 1~15 Sponsors (tier ke mutabiq TOP 2 se TOP 15) bhi apna Sponsor coin reward, Theme aur Sponsor Title claim kar sakte hain.</li>
                    <li>4. Claimed coins direct aapke wallet mein aur Firebase sync ke saath save hote hain.</li>
                  </ul>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
