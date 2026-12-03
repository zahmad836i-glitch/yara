import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRightLeft,
  AudioLines,
  CalendarCheck,
  Check,
  ChevronRight,
  Coins,
  Crown,
  Flame,
  Gift,
  Globe,
  Heart,
  History,
  Lock,
  Plus,
  Radio,
  Search,
  Share2,
  Shield,
  Sparkles,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { COUNTRY_OPTIONS, ROOM_CATEGORIES, SPOTLIGHT_HOSTS } from '../data/seedData';
import {
  DailyCheckinState,
  DailyTaskItem,
  FamilyGroup,
  GameRankEntry,
  RoomCategory,
  ShareRewardState,
  UserProfile,
  VoiceRoom,
} from '../types';
import {
  DAILY_CHECKIN_REWARDS,
  format30DayResetCountdown,
  getCurrent30DayCycleKey,
  getNextDailyCheckinInfo,
  isOfficialIdsRechargeUser,
} from '../utils/storage';
import {
  formatMillionLabel,
  getFamilyBadgeClass,
  getFamilyNameColorClass,
  getNameColorClass,
  getVipBadgeClass,
} from '../utils/vip';
import yamiStarHeroBg from '../assets/images/yami_star_hero_1795751995221.jpg';
import plentyCoinsHeroBg from '../assets/images/plenty_coins_hero_bg_1795005279162.jpg';
import { AvatarBadge } from './AvatarBadge';
import { PartyListKind } from './PartyListsModal';
import { RewardsSection } from './RewardsSection';
import { SafeImage } from './SafeImage';

interface HomeViewProps {
  user: UserProfile;
  rooms: VoiceRoom[];
  recentRoomIds: string[];
  families: FamilyGroup[];
  gameRanking: GameRankEntry[];
  dailyCheckin: DailyCheckinState;
  dailyTasks: DailyTaskItem[];
  shareReward: ShareRewardState;
  onClaimDailyCheckin: () => { ok: boolean; reward: number; dayNumber: number };
  onOpenRoom: (room: VoiceRoom) => void;
  onCreateRoomClick: () => void;
  onOpenWallet: () => void;
  onOpenRecharge: () => void;
  onOpenFamily: () => void;
  onOpenVip?: () => void;
  onOpenPartyList: (kind: PartyListKind) => void;
  onOpenRoomPolicy: () => void;
  onClaimTask: (taskId: DailyTaskItem['id']) => void;
  onShareInvite: () => void;
}

type HomeSubTab = 'party' | 'mine' | 'events';
type RoomSortMode = 'popular' | 'new';

const TOPIC_FLAG_EMOJI: Record<string, string> = {
  Music: '🎵',
  Gaming: '🎮',
  Chatting: '🇵🇰',
  Poetry: '🌙',
  Funny: '😂',
};

export function HomeView({
  user,
  rooms,
  recentRoomIds,
  families,
  gameRanking,
  dailyCheckin,
  dailyTasks,
  shareReward,
  onClaimDailyCheckin,
  onOpenRoom,
  onCreateRoomClick,
  onOpenWallet,
  onOpenRecharge,
  onOpenFamily,
  onOpenVip,
  onOpenPartyList,
  onOpenRoomPolicy,
  onClaimTask,
  onShareInvite,
}: HomeViewProps) {
  const [subTab, setSubTab] = useState<HomeSubTab>('party');
  const [roomSort, setRoomSort] = useState<RoomSortMode>('popular');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<RoomCategory>('All');
  const [selectedCountry, setSelectedCountry] = useState<string>('Global');
  const [bannerSlide, setBannerSlide] = useState<0 | 1>(0);
  const [showCheckinModal, setShowCheckinModal] = useState(false);
  const [lockedRoom, setLockedRoom] = useState<VoiceRoom | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [checkinToast, setCheckinToast] = useState('');

  const liveRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = rooms.filter((room) => {
      if (!room.isLive) return false;
      const matchesCategory = selectedCategory === 'All' || room.topic === selectedCategory;
      const matchesCountry =
        selectedCountry === 'Global' || (room.country || 'Global') === selectedCountry;
      const matchesQuery =
        !q ||
        (room.name || '').toLowerCase().includes(q) ||
        (room.hostName || '').toLowerCase().includes(q) ||
        (room.hostUid || '').toLowerCase().includes(q) ||
        (room.id || '').toLowerCase().includes(q) ||
        (room.topic || '').toLowerCase().includes(q) ||
        (room.subtitle || '').toLowerCase().includes(q);
      return matchesCategory && matchesCountry && matchesQuery;
    });

    return filtered.sort((a, b) => {
      if (roomSort === 'new') {
        return (b.createdByUser ? 1 : 0) - (a.createdByUser ? 1 : 0) || b.id.localeCompare(a.id);
      }
      return b.listenersCount - a.listenersCount;
    });
  }, [rooms, searchQuery, selectedCategory, selectedCountry, roomSort]);

  const myOwnRooms = useMemo(
    () => rooms.filter((r) => r.hostUid === user.uid || r.hostId === user.id),
    [rooms, user.uid, user.id]
  );

  const recentRooms = useMemo(() => {
    return recentRoomIds
      .map((id) => rooms.find((r) => r.id === id))
      .filter((r): r is VoiceRoom => Boolean(r));
  }, [recentRoomIds, rooms]);

  const currentCycleKey = getCurrent30DayCycleKey();
  const activeGameRanking = useMemo(
    () => gameRanking.filter((g) => g.cycleKey === currentCycleKey && g.totalWon > 0),
    [gameRanking, currentCycleKey]
  );

  const topHallAvatars = useMemo(() => {
    if (activeGameRanking.length >= 3) {
      return [...activeGameRanking]
        .sort((a, b) => b.totalWon - a.totalWon)
        .slice(0, 3)
        .map((g) => ({ name: g.name, avatar: g.avatar }));
    }
    return SPOTLIGHT_HOSTS.slice(0, 3).map((h) => ({ name: h.name, avatar: h.avatar }));
  }, [activeGameRanking]);

  const checkinInfo = getNextDailyCheckinInfo(dailyCheckin);
  const claimableTasksCount = (Array.isArray(dailyTasks) ? dailyTasks : []).filter(
    (t) => t && t.progress >= t.target && !t.claimed
  ).length;
  const hasEventAlert = checkinInfo.canClaimToday || claimableTasksCount > 0;

  const handleDailyCheckinClick = () => {
    const res = onClaimDailyCheckin();
    if (res.ok) {
      setCheckinToast(`Day ${res.dayNumber} Claimed! +${res.reward.toLocaleString()} Coins`);
      setTimeout(() => setCheckinToast(''), 3200);
    }
  };

  const handleRoomCardClick = (room: VoiceRoom) => {
    if (room.isPrivate && room.hostId !== user.id) {
      setLockedRoom(room);
      setPinInput('');
      setPinError('');
      return;
    }
    onOpenRoom(room);
  };

  const handleUnlockSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!lockedRoom) return;
    if (pinInput.trim() === (lockedRoom.password || '1234')) {
      const target = lockedRoom;
      setLockedRoom(null);
      setPinInput('');
      setPinError('');
      onOpenRoom(target);
    } else {
      setPinError('Incorrect room password. Please try again.');
    }
  };

  const renderCheckinLadder = () => (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#FFD477] to-[#FF69AC] text-[#100B24] shadow-md">
            <CalendarCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-extrabold text-white">
                Daily Check-in
              </h2>
              <span className="font-mono text-xs font-bold text-[#FFD477] tabular-nums">
                · {dailyCheckin.streak} {dailyCheckin.streak === 1 ? 'Day' : 'Days'}
              </span>
            </div>
            <p className="text-xs text-[#B9ABD9]">
              Rozana check-in karein aur barhte hue coins reward jeetein!
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={!checkinInfo.canClaimToday}
          onClick={handleDailyCheckinClick}
          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition-transform active:scale-95 ${
            checkinInfo.canClaimToday
              ? 'bg-gradient-to-r from-[#FFD477] to-[#F59E0B] text-[#100B24] shadow-md shadow-amber-500/25 hover:brightness-105'
              : 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
          }`}
        >
          {checkinInfo.canClaimToday ? (
            <>
              <Coins className="h-4 w-4" />
              <span>
                Claim Day {checkinInfo.nextDayNumber} (+{formatMillionLabel(checkinInfo.rewardCoins)})
              </span>
            </>
          ) : (
            <>
              <Check className="h-4 w-4" />
              <span>Checked In Today</span>
            </>
          )}
        </button>
      </div>

      <div className="mt-3.5 grid grid-cols-7 gap-1.5">
        {DAILY_CHECKIN_REWARDS.map((amount, idx) => {
          const dayNum = idx + 1;
          const completedCycles = checkinInfo.canClaimToday
            ? checkinInfo.nextDayNumber - 1
            : checkinInfo.nextDayNumber;
          const isClaimed = dayNum <= completedCycles;
          const isCurrent = checkinInfo.canClaimToday && dayNum === checkinInfo.nextDayNumber;
          return (
            <div
              key={dayNum}
              className={`flex flex-col items-center justify-center rounded-xl border px-1 py-2 text-center ${
                isCurrent
                  ? 'border-[#FFD477] bg-[#FFD477]/15 ring-1 ring-[#FFD477]/60'
                  : isClaimed
                    ? 'border-emerald-400/35 bg-emerald-500/15'
                    : 'border-white/10 bg-[#140E2C]'
              }`}
            >
              <span className="text-[10px] font-semibold text-[#A798CB]">D{dayNum}</span>
              <span
                className={`mt-0.5 font-mono text-[10px] font-extrabold tabular-nums sm:text-[11px] ${
                  isCurrent
                    ? 'text-[#FFD477]'
                    : isClaimed
                      ? 'text-emerald-300'
                      : 'text-white/85'
                }`}
              >
                {formatMillionLabel(amount)}
              </span>
            </div>
          );
        })}
      </div>

      {checkinToast && (
        <p className="mt-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300">
          {checkinToast}
        </p>
      )}
    </div>
  );

  return (
    <div className="min-h-full bg-[#09090C] pb-8 text-[#F7F4EC]">
      {/* Sticky AUREVO Obsidian & Gold Header */}
      <header className="sticky top-0 z-30 border-b border-amber-400/15 bg-[#09090C]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
          {/* Left Navigation Tabs: Mine | Party | Events */}
          <nav aria-label="Home sections" className="flex items-center gap-3.5 sm:gap-5">
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <Crown className="h-4 w-4 text-[#F5CF74]" />
              <span className="aurevo-gold-text font-display text-base font-black tracking-tight">
                AUREVO
              </span>
            </span>

            <button
              type="button"
              onClick={() => setSubTab('mine')}
              className={`relative flex min-h-[44px] items-center whitespace-nowrap font-display text-[15px] transition-colors sm:text-base ${
                subTab === 'mine'
                  ? 'font-extrabold text-[#F5CF74]'
                  : 'font-semibold text-[#9B95A6] hover:text-white'
              }`}
            >
              <span>Mine</span>
              {subTab === 'mine' && (
                <span className="absolute bottom-1 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#F5CF74] to-[#D4A037]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSubTab('party')}
              className={`relative flex min-h-[44px] items-center whitespace-nowrap font-display text-[16px] transition-colors sm:text-lg ${
                subTab === 'party'
                  ? 'font-extrabold text-[#F5CF74]'
                  : 'font-semibold text-[#9B95A6] hover:text-white'
              }`}
            >
              <span>Party</span>
              {subTab === 'party' && (
                <span className="absolute bottom-1 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#F5CF74] to-[#D4A037]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSubTab('events')}
              className={`relative flex min-h-[44px] items-center whitespace-nowrap font-display text-[16px] font-black italic tracking-tight transition-opacity sm:text-lg ${
                subTab === 'events' ? 'opacity-100' : 'opacity-85 hover:opacity-100'
              }`}
            >
              <span className="aurevo-gold-text">Events</span>
              {hasEventAlert && (
                <span className="ml-1 inline-block h-2 w-2 rounded-full bg-[#F5CF74]" />
              )}
              {subTab === 'events' && (
                <span className="absolute bottom-1 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full bg-[#F5CF74]" />
              )}
            </button>
          </nav>

          {/* Right Compact Icons (>= 44px touch targets) */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            {onOpenVip && (
              <button
                type="button"
                onClick={onOpenVip}
                aria-label="Open VIP Center"
                title="VIP Center"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/35 bg-[#1B160C] text-[#F5CF74] shadow-sm transition-transform active:scale-95"
              >
                <Crown className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenRecharge}
              title={isOfficialIdsRechargeUser(user.uid) ? 'Coin Seller / IDs Recharge' : 'Send Coins'}
              aria-label="Send Coins or Coin Seller"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/25 bg-[#18151E] text-[#F5CF74] transition-colors hover:border-amber-400/60"
            >
              <ArrowRightLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowCheckinModal(true)}
              aria-label="Daily Check-in"
              title="Daily Check-in"
              className="aurevo-gold-btn relative flex h-11 w-11 items-center justify-center rounded-xl transition-transform active:scale-95"
            >
              <CalendarCheck className="h-4 w-4" />
              {checkinInfo.canClaimToday && (
                <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#09090C] bg-rose-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSearchBar((prev) => !prev)}
              aria-label="Search rooms"
              title="Search rooms or UID"
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                showSearchBar
                  ? 'aurevo-gold-btn'
                  : 'text-amber-100/80 hover:bg-white/10'
              }`}
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onCreateRoomClick}
              aria-label="Create 16-Seat Room"
              title="Create 16-Seat Room"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-[#F5CF74] transition-colors hover:bg-white/10 active:scale-95"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#F5CF74]/80 bg-amber-400/10">
                <Plus className="h-4 w-4 stroke-[2.5]" />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenWallet}
              aria-label="Open Wallet"
              title="Open Wallet"
              className="hidden h-11 items-center gap-1.5 rounded-xl border border-amber-400/25 bg-[#131217] px-3 text-xs font-bold text-[#F5CF74] transition-colors hover:border-amber-400/50 sm:inline-flex"
            >
              <Wallet className="h-4 w-4" />
              <span>Wallet</span>
            </button>
          </div>
        </div>

        {/* Expandable Search Input */}
        <AnimatePresence>
          {showSearchBar && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-white/10"
            >
              <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A798CB]" />
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search room name, host or UID..."
                    className="min-h-[44px] w-full rounded-xl border border-[#AD66FF]/35 bg-[#181033] pl-10 pr-10 text-sm text-white placeholder:text-[#8E7FB5] focus:border-[#FF69AC] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#A798CB] hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-3.5 sm:space-y-6 sm:px-6 sm:pt-5">
        {subTab === 'party' && (
          <>
            {/* 1. Hero Promo Treasure Vault Banner */}
            <section aria-label="Featured Rewards Banner" className="relative">
              <div
                onClick={() => {
                  if (bannerSlide === 0) {
                    setShowCheckinModal(true);
                  } else {
                    setSubTab('events');
                  }
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    if (bannerSlide === 0) setShowCheckinModal(true);
                    else setSubTab('events');
                  }
                }}
                className="aurevo-gold-border relative flex h-40 cursor-pointer items-center justify-between overflow-hidden rounded-3xl bg-[#131217] px-5 shadow-[0_14px_38px_rgba(0,0,0,0.65)] transition-transform active:scale-[0.99] sm:h-48 sm:px-8"
              >
                <img
                  src={bannerSlide === 0 ? yamiStarHeroBg : plentyCoinsHeroBg}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-55"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#09090C]/95 via-[#141218]/85 to-transparent"
                />

                {bannerSlide === 0 ? (
                  <div className="relative z-10 max-w-[74%]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F5CF74]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>AUREVO · The World in One Room.</span>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenRoomPolicy();
                        }}
                        className="aurevo-gold-btn min-h-[30px] rounded-lg px-2.5 py-0.5 text-[11px] font-black shadow-md"
                      >
                        Room Policy →
                      </button>
                    </div>
                    <h1 className="aurevo-gold-text mt-1.5 font-display text-2xl font-black tracking-tight sm:text-3xl">
                      Global Party Vault
                    </h1>
                    <p className="mt-1 text-xs font-medium text-amber-100/80">
                      16-Seat Royal Voice Rooms · Daily Check-in &amp; Rewards
                    </p>
                  </div>
                ) : (
                  <div className="relative z-10 max-w-[74%]">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF69AC]">
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Invite Bonus</span>
                    </span>
                    <h2 className="mt-1.5 font-display text-xl font-black text-white drop-shadow sm:text-2xl">
                      1 Person Share = 1,000,000 Coins
                    </h2>
                    <p className="mt-1 text-xs font-medium text-[#F5D0FE]">
                      Tap to open Events &amp; Invite Rewards
                    </p>
                  </div>
                )}

                {/* Carousel Indicator Dots */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-2.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5"
                >
                  {[0, 1].map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Banner slide ${idx + 1}`}
                      onClick={() => setBannerSlide(idx as 0 | 1)}
                      className={`h-1.5 rounded-full transition-all ${
                        bannerSlide === idx ? 'w-5 bg-[#FFD477]' : 'w-1.5 bg-white/40'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* 2. Quick Shortcuts: Room List | CP List | Family */}
            <section aria-label="Quick shortcuts" className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
              <button
                type="button"
                onClick={() => onOpenPartyList('room')}
                className="relative flex min-h-[84px] flex-col justify-between overflow-hidden rounded-2xl border border-[#AD66FF]/35 bg-gradient-to-br from-[#3C2273] via-[#2B185A] to-[#1A1238] p-3 text-left text-white shadow-lg transition-transform active:scale-95 sm:min-h-[96px] sm:p-4"
              >
                <div className="flex items-center -space-x-2">
                  {(liveRooms.slice(0, 3).length > 0
                    ? liveRooms.slice(0, 3)
                    : SPOTLIGHT_HOSTS.slice(0, 3).map((h) => ({
                        id: h.id,
                        hostName: h.name,
                        hostAvatar: h.avatar,
                      }))
                  ).map((item) => (
                    <div key={item.id} className="rounded-full ring-2 ring-[#AD66FF]/70">
                      <AvatarBadge name={item.hostName} avatarId={item.hostAvatar} size="xs" />
                    </div>
                  ))}
                </div>
                <span className="font-display text-xs font-extrabold tracking-tight text-white sm:text-sm">
                  Room List
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenPartyList('cp')}
                className="relative flex min-h-[84px] flex-col justify-between overflow-hidden rounded-2xl border border-[#FF69AC]/35 bg-gradient-to-br from-[#6D1E55] via-[#4C1746] to-[#231032] p-3 text-left text-white shadow-lg transition-transform active:scale-95 sm:min-h-[96px] sm:p-4"
              >
                <span className="font-display text-xs font-extrabold tracking-tight text-white sm:text-sm">
                  CP List
                </span>
                <div className="flex items-end justify-between">
                  <div className="flex items-center gap-0.5 text-[#FF69AC]">
                    <Heart className="h-5 w-5 fill-[#FF69AC] text-white" />
                    <Heart className="-ml-2 h-3.5 w-3.5 fill-white/80 text-white" />
                  </div>
                  <div className="flex items-center -space-x-2">
                    <div className="rounded-full ring-2 ring-[#FF69AC]/70">
                      <AvatarBadge name={user.name} avatarId={user.avatar} size="xs" />
                    </div>
                    <div className="rounded-full ring-2 ring-[#FF69AC]/70">
                      <AvatarBadge
                        name={user.cpPartner?.name || 'Bind CP'}
                        avatarId={user.cpPartner?.avatar || 'rose-gold'}
                        size="xs"
                      />
                    </div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenPartyList('family')}
                className="relative flex min-h-[84px] flex-col justify-between overflow-hidden rounded-2xl border border-[#FFD477]/35 bg-gradient-to-br from-[#593812] via-[#3E240E] to-[#221319] p-3 text-left text-white shadow-lg transition-transform active:scale-95 sm:min-h-[96px] sm:p-4"
              >
                <span className="font-display text-xs font-extrabold tracking-tight text-[#FFD477] sm:text-sm">
                  Family
                </span>
                <div className="flex items-end justify-between">
                  <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FFD477]/20 text-[#FFD477]">
                    <Trophy className="h-4 w-4" />
                  </div>
                  <div className="flex items-center -space-x-1.5">
                    {families.slice(0, 3).map((fam) => (
                      <div
                        key={fam.id}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#FFD477]/55 bg-[#1B100A] text-[9px] font-black text-[#FFD477]"
                      >
                        {(fam.name || 'FM').slice(0, 2).toUpperCase()}
                      </div>
                    ))}
                  </div>
                </div>
              </button>
            </section>

            {/* 3. Hall of Fame Horizontal Gold Banner */}
            <button
              type="button"
              onClick={() => setSubTab('events')}
              className="relative flex min-h-[48px] w-full items-center justify-between overflow-hidden rounded-2xl border border-[#FFD477]/40 bg-gradient-to-r from-[#2D1A08] via-[#4E2F10] to-[#221308] px-4 py-2.5 text-left shadow-md transition-transform active:scale-[0.99] sm:px-5"
            >
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#FFD477]" />
                <span className="bg-gradient-to-b from-white via-[#FFD477] to-[#F59E0B] bg-clip-text font-display text-base font-black tracking-wide text-transparent sm:text-lg">
                  Hall of Fame
                </span>
                <span className="hidden font-mono text-[11px] font-semibold text-[#FFD477]/80 tabular-nums sm:inline">
                  · 30d Reset ({format30DayResetCountdown()})
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center -space-x-1.5">
                  {topHallAvatars.map((entry, idx) => (
                    <div
                      key={`${entry.name}-${idx}`}
                      className="rounded-full border-2 border-[#FFD477] bg-[#1D1105] p-0.5"
                    >
                      <AvatarBadge name={entry.name} avatarId={entry.avatar} size="xs" />
                    </div>
                  ))}
                </div>
                <ChevronRight className="h-4 w-4 text-[#FFD477]" />
              </div>
            </button>

            {/* 4. Live Voice Rooms — Find your people + Categories */}
            <section aria-label="Live Voice Rooms" className="space-y-3.5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
                    Live Voice Rooms
                  </h2>
                  <p className="text-xs font-medium text-[#B5A7D8]">Find your people</p>
                </div>

                {/* Popular / New Sort Buttons */}
                <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/15 bg-[#131217] p-1">
                  <button
                    type="button"
                    onClick={() => setRoomSort('popular')}
                    className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-bold whitespace-nowrap transition-all ${
                      roomSort === 'popular'
                        ? 'aurevo-gold-btn shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5" />
                    <span>Popular</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRoomSort('new')}
                    className={`inline-flex min-h-[36px] items-center rounded-lg px-3 text-xs font-bold whitespace-nowrap transition-all ${
                      roomSort === 'new'
                        ? 'aurevo-gold-btn shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    New
                  </button>
                </div>
              </div>

              {/* Category + Country Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Room topics"
                  className="no-scrollbar flex max-w-full items-center gap-2 overflow-x-auto pb-0.5"
                >
                  {ROOM_CATEGORIES.map((category) => {
                    const isActive = selectedCategory === category;
                    const label = category === 'All' ? 'Trending' : category;
                    return (
                      <button
                        key={category}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setSelectedCategory(category)}
                        className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-xs font-bold transition-all ${
                          isActive
                            ? 'border-[#F5CF74]/80 bg-amber-400/20 text-[#F5CF74] shadow-sm'
                            : 'border-white/10 bg-[#131217] text-slate-300 hover:border-amber-400/35 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/20 bg-[#131217] px-2.5 py-1">
                  <Globe className="h-3.5 w-3.5 text-[#F5CF74]" />
                  <select
                    aria-label="Filter by Country"
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    className="bg-transparent text-xs font-semibold text-amber-100 focus:outline-none"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code} className="bg-[#131217] text-white">
                        {c.flag} {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Responsive 2–4 Column Live Voice Room Grid */}
              {liveRooms.length === 0 ? (
                <div className="rounded-3xl border border-white/10 bg-[#1A1234]/90 px-6 py-10 text-center shadow-lg">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#AD66FF]/20 text-[#AD66FF]">
                    <Radio className="h-7 w-7" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">
                    No Live Rooms Matching Filter
                  </h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-[#B5A7D8]">
                    Create a new live room or clear your search/category filter.
                  </p>
                  <button
                    type="button"
                    onClick={onCreateRoomClick}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-[#AD66FF] to-[#FF69AC] px-5 py-2 text-xs font-bold text-white shadow-md"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Create &amp; Open Room</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {liveRooms.map((room, index) => (
                    <motion.button
                      key={room.id}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.22,
                        delay: Math.min(index * 0.025, 0.18),
                      }}
                      onClick={() => handleRoomCardClick(room)}
                      className="group flex flex-col rounded-2xl border border-amber-400/15 bg-[#131217] p-2 text-left transition-all hover:border-[#F5CF74]/60 hover:bg-[#19171E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5CF74]"
                    >
                      {/* Square Room Card Cover */}
                      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#09090C] ring-1 ring-inset ring-amber-400/15 transition-transform duration-200">
                        <SafeImage
                          src={room.coverImage}
                          alt={`${room.name} cover`}
                          fallbackTitle={room.name}
                          className="h-full w-full object-cover contrast-[1.04] saturate-[1.08] transition-transform duration-300 group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#080316]/90 via-black/15 to-black/20"
                        />

                        {/* Top-left Live + Lock indicator */}
                        <div className="absolute left-2 right-2 top-2 flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1">
                            <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow-xs">
                              <Flame className="h-2.5 w-2.5 text-[#FFD477]" />
                              <span>LIVE</span>
                            </span>
                            {(room.hostVipLevel ?? 0) > 0 && (
                              <span
                                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[9px] font-black ${getVipBadgeClass(
                                  room.hostVipLevel
                                )}`}
                              >
                                <Crown className="h-2.5 w-2.5" />
                                VIP {room.hostVipLevel}
                              </span>
                            )}
                          </div>

                          {room.isPrivate && (
                            <span
                              aria-label="Private room"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-black/60 text-[#FFD477] backdrop-blur-sm"
                            >
                              <Lock className="h-3 w-3" />
                            </span>
                          )}
                        </div>

                        {/* Bottom Overlay: Host + Listener Count */}
                        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1.5 text-white">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <AvatarBadge
                              name={room.hostName}
                              avatarId={room.hostAvatar}
                              size="xs"
                              vipLevel={room.hostVipLevel ?? 0}
                            />
                            <span
                              className={`truncate text-[11px] font-bold drop-shadow ${getNameColorClass(
                                room.hostVipLevel ?? 0,
                                room.hostUid,
                                'text-white'
                              )}`}
                            >
                              {room.hostName}
                            </span>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] font-bold text-[#FFD477] tabular-nums drop-shadow">
                            <AudioLines className="h-3 w-3 text-[#EC4899]" />
                            {room.listenersCount}
                          </span>
                        </div>
                      </div>

                      {/* Room Title & Clean Unboxed Subtitle/Topic Row */}
                      <div className="px-0.5 pt-2">
                        <div className="flex items-center gap-1.5">
                          <span className="shrink-0 text-xs leading-none">
                            {TOPIC_FLAG_EMOJI[room.topic] || '🎙️'}
                          </span>
                          <h3 className="truncate font-display text-[13px] font-bold text-white">
                            {room.name}
                          </h3>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-1.5 text-[11px] text-[#B3A4D6]">
                          <span className="truncate tabular-nums">
                            {room.subtitle || `${room.topic} · ID:${room.hostUid}`}
                          </span>
                          {room.hostFamilyName && (
                            <span
                              className={`shrink-0 rounded border px-1 py-0 text-[9px] font-extrabold ${getFamilyBadgeClass(
                                room.hostFamilyColor,
                                room.hostFamilyName
                              )}`}
                            >
                              {room.hostFamilyName}
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {subTab === 'mine' && (
          <div className="space-y-4">
            {/* My Room Card */}
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="font-display text-base font-extrabold text-white">My Room</h2>
                <button
                  type="button"
                  onClick={onCreateRoomClick}
                  className="min-h-[44px] px-2 text-xs font-bold text-[#AD66FF] hover:text-[#FF69AC]"
                >
                  + Manage Room
                </button>
              </div>

              {myOwnRooms.length === 0 ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#1A1234]/90 p-4 shadow-md">
                  <div>
                    <p className="font-display text-sm font-bold text-white">No Room Created Yet</p>
                    <p className="text-xs text-slate-400">Create your personal 16-seat voice room.</p>
                  </div>
                  <button
                    type="button"
                    onClick={onCreateRoomClick}
                    className="aurevo-gold-btn min-h-[44px] rounded-xl px-4 py-2 text-xs font-extrabold"
                  >
                    Create
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {myOwnRooms.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => handleRoomCardClick(room)}
                      className="flex min-h-[72px] items-center gap-3.5 rounded-2xl border border-white/10 bg-[#1A1234]/90 p-3 text-left shadow-md transition-colors hover:border-[#AD66FF]/60"
                    >
                      <SafeImage
                        src={room.coverImage}
                        alt={room.name}
                        fallbackTitle={room.name}
                        className="h-16 w-16 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-display text-sm font-bold text-white">
                            {room.name}
                          </h3>
                          <span
                            className={`font-mono text-[10px] font-bold ${
                              room.isLive ? 'text-emerald-400' : 'text-[#9F91C4]'
                            }`}
                          >
                            {room.isLive ? 'LIVE' : 'Closed'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#B5A7D8]">
                          {room.topic} · ID:{room.hostUid}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold text-[#FFD477] tabular-nums">
                        <AudioLines className="h-3.5 w-3.5 text-[#FF69AC]" />
                        {room.listenersCount}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Recents */}
            <section className="rounded-2xl border border-white/10 bg-[#1A1234]/90 p-4 shadow-md">
              <div className="mb-3 flex items-center gap-2">
                <History className="h-4 w-4 text-[#AD66FF]" />
                <h2 className="font-display text-sm font-extrabold text-white">Recents</h2>
              </div>
              {recentRooms.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#B5A7D8]">
                  Koi recent room visit nahi hai. Live rooms join karne par woh yahan appear honge.
                </p>
              ) : (
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                  {recentRooms.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => handleRoomCardClick(room)}
                      className="w-24 shrink-0 text-left"
                    >
                      <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-white/10 bg-[#100B24]">
                        <SafeImage
                          src={room.coverImage}
                          alt={room.name}
                          fallbackTitle={room.name}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1 left-1 inline-flex items-center gap-0.5 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFD477]">
                          <AudioLines className="h-2.5 w-2.5 text-[#FF69AC]" />
                          {room.listenersCount}
                        </span>
                      </div>
                      <p className="mt-1.5 truncate text-[11px] font-semibold text-white">
                        {room.name}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Member Live Rooms */}
            <section>
              <h2 className="mb-2.5 font-display text-base font-extrabold text-white">
                Live Member Rooms
              </h2>
              <div className="space-y-2.5">
                {liveRooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => handleRoomCardClick(room)}
                    className="flex min-h-[68px] w-full items-center gap-3 rounded-2xl border border-white/10 bg-[#1A1234]/90 p-3 text-left shadow-md transition-colors hover:border-[#AD66FF]/55"
                  >
                    <SafeImage
                      src={room.coverImage}
                      alt={room.name}
                      fallbackTitle={room.name}
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate font-display text-sm font-bold text-white">
                          {room.name}
                        </h3>
                        {room.hostFamilyName && (
                          <span className="shrink-0 font-mono text-[10px] font-bold text-[#FFD477]">
                            {room.hostFamilyName}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#B5A7D8]">
                        {room.topic} · ID:{room.hostUid}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold text-[#FFD477] tabular-nums">
                      <AudioLines className="h-3.5 w-3.5 text-[#FF69AC]" />
                      {room.listenersCount}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {subTab === 'events' && (
          <div className="space-y-5">
            {/* Room Policy — Plenty of coins Event Card */}
            <section
              aria-label="Room Policy Plenty of coins Event"
              onClick={onOpenRoomPolicy}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onOpenRoomPolicy();
              }}
              className="group relative overflow-hidden rounded-3xl border border-[#FFD477]/50 bg-[#23064F] text-white shadow-xl transition-transform active:scale-[0.99]"
            >
              <img
                src={plentyCoinsHeroBg}
                alt="Plenty of coins Room Policy"
                className="h-44 w-full object-cover object-center transition-transform duration-500 group-hover:scale-105 sm:h-52"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#1A043C]/95 via-[#2B0862]/78 to-transparent"
              />
              <div className="absolute inset-0 flex flex-col justify-between p-4 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FFD477]">
                    <Crown className="h-3.5 w-3.5 text-[#FFD477]" />
                    <span>Room Policy · 20 Reward Tiers</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="bg-gradient-to-b from-white via-[#FFD477] to-[#F59E0B] bg-clip-text font-display text-2xl font-black tracking-tight text-transparent sm:text-3xl">
                      Plenty of coins
                    </h2>
                    <p className="mt-0.5 text-xs font-medium text-[#E4D9FF]">
                      7.2M → 43,200M Rewards · Coins, 7d Themes, Event Titles &amp; Room Covers
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenRoomPolicy();
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#FFD477] via-[#F59E0B] to-[#D97706] px-4 text-xs font-black text-[#1A0D02] shadow-lg shadow-amber-500/30 transition-transform hover:brightness-105 active:scale-95"
                  >
                    <Gift className="h-4 w-4" />
                    <span>Open Rewards</span>
                  </button>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-[#FFD477]/25 bg-[#1A1234]/95 p-4 shadow-md sm:p-5">
              {renderCheckinLadder()}
            </section>

            {/* Hall of Fame & Top Families */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="rounded-3xl border border-white/10 bg-[#1A1234]/95 p-5 shadow-md">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-[#FFD477]" />
                    <h2 className="font-display text-lg font-bold text-white">Hall of Fame</h2>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#FFD477] tabular-nums">
                    30d Reset · {format30DayResetCountdown()}
                  </span>
                </div>
                {activeGameRanking.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#B5A7D8]">
                    Win room games &amp; events to climb the Hall of Fame leaderboard!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {[...activeGameRanking]
                      .sort((a, b) => b.totalWon - a.totalWon)
                      .slice(0, 5)
                      .map((entry, idx) => (
                        <div
                          key={entry.uid}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#130D28] px-3.5 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="w-5 font-mono text-xs font-black text-[#FFD477]">
                              #{idx + 1}
                            </span>
                            <AvatarBadge name={entry.name} avatarId={entry.avatar} size="xs" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-white">
                                {entry.name}
                              </p>
                              <p className="text-[10px] text-[#A798CB]">{entry.lastGame}</p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-extrabold text-[#FFD477] tabular-nums">
                            +{formatMillionLabel(entry.totalWon)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </section>

              <section className="rounded-3xl border border-white/10 bg-[#1A1234]/95 p-5 shadow-md">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flame className="h-5 w-5 text-[#FF69AC]" />
                    <h2 className="font-display text-lg font-bold text-white">Top Families</h2>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenFamily}
                    className="inline-flex min-h-[44px] items-center gap-1 px-2 text-xs font-bold text-[#AD66FF] hover:text-[#FF69AC]"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>Open Family</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {families.slice(0, 5).map((fam, idx) => (
                    <div
                      key={fam.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#130D28] px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="w-5 font-mono text-xs font-black text-[#FFD477]">
                          #{idx + 1}
                        </span>
                        <span
                          className={`truncate font-display text-sm font-extrabold ${getFamilyNameColorClass(
                            fam.nameColor,
                            fam.name
                          )}`}
                        >
                          {fam.name}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-extrabold ${getFamilyBadgeClass(
                            fam.nameColor,
                            fam.name
                          )}`}
                        >
                          {fam.tag}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#FFD477] tabular-nums">
                        Lv.{fam.level} · {formatMillionLabel(fam.points)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <div className="rounded-3xl bg-[#16102C] p-1 text-white shadow-md">
              <RewardsSection
                uid={user.uid}
                dailyTasks={dailyTasks}
                shareReward={shareReward}
                onClaimTask={onClaimTask}
                onShareInvite={onShareInvite}
              />
            </div>
          </div>
        )}
      </main>

      {/* Daily Check-in & Quick Rewards Modal */}
      <AnimatePresence>
        {showCheckinModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCheckinModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-t-3xl border border-[#AD66FF]/35 bg-gradient-to-b from-[#231440] to-[#120C27] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl sm:pb-5"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="font-display text-sm font-extrabold uppercase tracking-wider text-[#F5CF74]">
                  AUREVO Rewards
                </span>
                <button
                  type="button"
                  onClick={() => setShowCheckinModal(false)}
                  aria-label="Close check-in modal"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[#B5A7D8] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderCheckinLadder()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Private Room Password Modal */}
      <AnimatePresence>
        {lockedRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-elevated w-full max-w-sm rounded-3xl p-6 text-white shadow-2xl"
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FF69AC]/20 text-[#FF69AC]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">Private Room</h3>
                    <p className="text-xs text-slate-300">{lockedRoom.name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLockedRoom(null)}
                  aria-label="Close password modal"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleUnlockSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="room-pin-input"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Enter Room Password
                  </label>
                  <input
                    id="room-pin-input"
                    type="password"
                    autoFocus
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Enter room password"
                    className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#120C24] px-4 text-sm text-white placeholder:text-slate-500 focus:border-[#FF69AC] focus:outline-none focus:ring-2 focus:ring-[#FF69AC]/30"
                  />
                  {pinError && <p className="mt-1.5 text-xs text-rose-400">{pinError}</p>}
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLockedRoom(null)}
                    className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] flex-1 rounded-xl bg-gradient-to-r from-[#AD66FF] to-[#FF69AC] px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-pink-500/20 hover:brightness-110"
                  >
                    Unlock Room
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
