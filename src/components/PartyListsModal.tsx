import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronLeft,
  Coins,
  Crown,
  Flame,
  Gift,
  Heart,
  HelpCircle,
  Plus,
  Radio,
  Search,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import cpBackdropImg from '../assets/images/cp_sakura_sky_bg_1795004519873.jpg';
import familyBackdropImg from '../assets/images/family_palace_hall_bg_1795004521616.jpg';
import roomBackdropImg from '../assets/images/room_ranking_hall_bg_1795004520839.jpg';
import {
  CpPartner,
  FamilyGroup,
  RoomContributionEntry,
  UidDirectoryEntry,
  UserProfile,
  VoiceRoom,
} from '../types';
import {
  format30DayResetCountdown,
  getCurrent30DayCycleKey,
  getLocalDateKey,
  getLocalMonthKey,
  getLocalWeekKey,
} from '../utils/storage';
import {
  calculateVipLevel,
  formatMillionLabel,
  getFamilyBadgeClass,
  getFamilyNameColorClass,
  getVipBadgeClass,
} from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';

export type PartyListKind = 'room' | 'cp' | 'family';

interface PartyListsModalProps {
  isOpen: boolean;
  initialList: PartyListKind;
  user: UserProfile;
  rooms: VoiceRoom[];
  roomContributions: RoomContributionEntry[];
  families: FamilyGroup[];
  directory: UidDirectoryEntry[];
  onClose: () => void;
  onOpenRoom: (room: VoiceRoom) => void;
  onOpenFamilyManage: () => void;
  onJoinFamily: (familyId: string) => { ok: boolean; message: string };
  onSetCpPartner: (partner: CpPartner | null) => void;
  onBoostCpIntimacy: () => void;
}

type RoomListCategory = 'room' | 'gift' | 'charm';
type PeriodFilter = 'daily' | 'weekly' | 'monthly';
type CpTypeFilter = 'CP' | 'Best Friend';
type CpSectionTab = 'rank' | 'adventure' | 'reward';
type CpRankSubTab = 'rank' | 'square';
type FamilyPeriodTab = 'month' | 'week' | 'level';
type FamilySubTab = 'rankings' | 'reward';

interface CpLeaderboardEntry {
  pairKey: string;
  relation: 'CP' | 'Best Friend';
  leftUid: string;
  leftName: string;
  leftAvatar: string;
  rightUid: string;
  rightName: string;
  rightAvatar: string;
  level: number;
  intimacy: number;
  pairedAt: string;
  involvesMe: boolean;
}

function formatCountdown(targetPeriod: 'daily' | 'weekly' | 'monthly', nowMs: number): string {
  const now = new Date(nowMs);
  let target: Date;
  if (targetPeriod === 'daily') {
    target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  } else if (targetPeriod === 'weekly') {
    const day = now.getDay();
    const daysUntilMonday = day === 0 ? 1 : 8 - day;
    target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilMonday, 0, 0, 0);
  } else {
    target = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0);
  }
  const diffSec = Math.max(0, Math.floor((target.getTime() - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (targetPeriod === 'daily') {
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${days} days ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

function OrnateWingsSvg({
  variant = 'gold',
  className = '',
}: {
  variant?: 'gold' | 'silver' | 'bronze' | 'pink';
  className?: string;
}) {
  const colors =
    variant === 'silver'
      ? { primary: '#CBD5E1', secondary: '#7DD3FC', edge: '#E2E8F0' }
      : variant === 'bronze'
        ? { primary: '#FB923C', secondary: '#FDBA74', edge: '#FED7AA' }
        : variant === 'pink'
          ? { primary: '#FCD34D', secondary: '#F9A8D4', edge: '#FEF08A' }
          : { primary: '#FBBF24', secondary: '#F59E0B', edge: '#FEF3C7' };

  return (
    <svg
      viewBox="0 0 220 96"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <linearGradient id={`wing-${variant}-l`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={colors.edge} />
          <stop offset="55%" stopColor={colors.primary} />
          <stop offset="100%" stopColor={colors.secondary} />
        </linearGradient>
      </defs>
      {/* Left Wing Feathers */}
      <path
        d="M66 54C42 46 18 28 8 10C22 14 40 22 58 34C38 28 20 30 10 38C26 42 44 46 62 49C42 50 26 54 18 62C34 62 50 60 66 57Z"
        fill={`url(#wing-${variant}-l)`}
        opacity="0.94"
      />
      <path
        d="M68 62C46 62 32 68 24 76C40 76 54 72 68 66Z"
        fill={`url(#wing-${variant}-l)`}
        opacity="0.78"
      />
      {/* Right Wing Feathers */}
      <path
        d="M154 54C178 46 202 28 212 10C198 14 180 22 162 34C182 28 200 30 210 38C194 42 176 46 158 49C178 50 194 54 202 62C186 62 170 60 154 57Z"
        fill={`url(#wing-${variant}-l)`}
        opacity="0.94"
      />
      <path
        d="M152 62C174 62 188 68 196 76C180 76 166 72 152 66Z"
        fill={`url(#wing-${variant}-l)`}
        opacity="0.78"
      />
    </svg>
  );
}

function getContributionByPeriod(
  entry: RoomContributionEntry,
  period: PeriodFilter,
  currentCycleKey = getCurrent30DayCycleKey()
): number {
  if (entry.cycleKey !== currentCycleKey) return 0;
  if (period === 'daily') {
    return entry.dailyKey === getLocalDateKey(0) ? entry.dailyTotal : 0;
  }
  if (period === 'weekly') {
    return entry.weeklyKey === getLocalWeekKey() ? entry.weeklyTotal : 0;
  }
  return entry.monthlyKey === getLocalMonthKey() ? entry.monthlyTotal : 0;
}

export function PartyListsModal({
  isOpen,
  initialList,
  user,
  rooms,
  roomContributions,
  families,
  directory,
  onClose,
  onOpenRoom,
  onOpenFamilyManage,
  onJoinFamily,
  onSetCpPartner,
  onBoostCpIntimacy,
}: PartyListsModalProps) {
  const [activeList, setActiveList] = useState<PartyListKind>(initialList);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Room List States
  const [roomCategory, setRoomCategory] = useState<RoomListCategory>('room');
  const [roomPeriod, setRoomPeriod] = useState<PeriodFilter>('daily');
  const [regionScope, setRegionScope] = useState<'Local' | 'Global'>('Local');
  const [showRewardInfo, setShowRewardInfo] = useState(false);

  // CP List States
  const [cpTypeFilter, setCpTypeFilter] = useState<CpTypeFilter>('CP');
  const [cpSection, setCpSection] = useState<CpSectionTab>('rank');
  const [cpRankSubTab, setCpRankSubTab] = useState<CpRankSubTab>('rank');
  const [showBindModal, setShowBindModal] = useState(false);
  const [bindUidInput, setBindUidInput] = useState('');
  const [bindRelation, setBindRelation] = useState<'CP' | 'Best Friend'>('CP');
  const [bindError, setBindError] = useState('');

  // Family List States
  const [familyPeriod, setFamilyPeriod] = useState<FamilyPeriodTab>('month');
  const [familySubTab, setFamilySubTab] = useState<FamilySubTab>('rankings');
  const [showFamilySearch, setShowFamilySearch] = useState(false);
  const [familySearchQuery, setFamilySearchQuery] = useState('');
  const [familyActionToast, setFamilyActionToast] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveList(initialList);
      setShowRewardInfo(false);
      setShowBindModal(false);
    }
  }, [isOpen, initialList]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  // 1. ROOM / GIFT / CHARM LEADERBOARD DATA (100% REAL)
  const roomRows = useMemo(() => {
    const currentCycleKey = getCurrent30DayCycleKey();
    const scoreByRoom = new Map<string, number>();
    roomContributions.forEach((entry) => {
      const amt = getContributionByPeriod(entry, roomPeriod, currentCycleKey);
      if (amt > 0) {
        scoreByRoom.set(entry.roomId, (scoreByRoom.get(entry.roomId) ?? 0) + amt);
      }
    });

    return [...rooms]
      .filter((r) => (regionScope === 'Local' ? true : r.isLive || (scoreByRoom.get(r.id) ?? 0) > 0))
      .map((room) => {
        const contribScore = scoreByRoom.get(room.id) ?? 0;
        const seatCharm = room.seats.reduce((sum, s) => sum + (s.charm ?? 0), 0);
        const fallbackScore = contribScore > 0 ? contribScore : seatCharm;
        return {
          id: room.id,
          room,
          title: room.name,
          subtitle: room.hostName,
          avatar: room.hostAvatar,
          uid: room.hostUid,
          vipLevel: room.hostVipLevel ?? 0,
          familyName: room.hostFamilyName,
          familyColor: room.hostFamilyColor,
          score: fallbackScore,
          listeners: room.listenersCount,
          isLive: room.isLive,
        };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
        return b.listeners - a.listeners;
      });
  }, [rooms, roomContributions, roomPeriod, regionScope]);

  const giftRankRows = useMemo(() => {
    const byUid = new Map<
      string,
      {
        uid: string;
        name: string;
        avatar: string;
        vipLevel: number;
        familyName?: string;
        familyColor?: 'red' | 'gold' | 'pink';
        score: number;
      }
    >();

    const currentCycleKey = getCurrent30DayCycleKey();
    roomContributions.forEach((entry) => {
      const amt = getContributionByPeriod(entry, roomPeriod, currentCycleKey);
      if (amt <= 0) return;
      const dir = directory.find((d) => d.uid === entry.yamiUid);
      const existing = byUid.get(entry.yamiUid);
      const score = (existing?.score ?? 0) + amt;
      const resolvedVip =
        entry.yamiUid === user.uid
          ? user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid)
          : dir?.vipLevel ?? calculateVipLevel(dir?.totalRecharged ?? 0, entry.yamiUid);
      byUid.set(entry.yamiUid, {
        uid: entry.yamiUid,
        name: entry.yamiUid === user.uid ? user.name : dir?.name || entry.name,
        avatar: entry.yamiUid === user.uid ? user.avatar : dir?.avatar || entry.avatar,
        vipLevel: resolvedVip,
        familyName:
          dir?.familyName || (entry.yamiUid === user.uid ? user.familyName : undefined),
        familyColor:
          dir?.familyColor || (entry.yamiUid === user.uid ? user.familyColor : undefined),
        score,
      });
    });

    // Ensure active user appears if no contributions exist yet
    if (!byUid.has(user.uid)) {
      byUid.set(user.uid, {
        uid: user.uid,
        name: user.name,
        avatar: user.avatar,
        vipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
        familyName: user.familyName,
        familyColor: user.familyColor,
        score: 0,
      });
    }

    return Array.from(byUid.values())
      .filter((r) => r.score > 0 || r.uid === user.uid)
      .sort((a, b) => b.score - a.score);
  }, [roomContributions, roomPeriod, directory, user]);

  const charmRankRows = useMemo(() => {
    const map = new Map<
      string,
      {
        uid: string;
        name: string;
        avatar: string;
        vipLevel: number;
        familyName?: string;
        familyColor?: 'red' | 'gold' | 'pink';
        score: number;
      }
    >();

    const currentCycleKey = getCurrent30DayCycleKey();
    directory.forEach((d) => {
      const isCurrentCycle = d.sendingCycleKey === currentCycleKey;
      map.set(d.uid, {
        uid: d.uid,
        name: d.name,
        avatar: d.avatar,
        vipLevel: d.vipLevel ?? calculateVipLevel(d.totalRecharged ?? 0, d.uid),
        familyName: d.familyName,
        familyColor: d.familyColor,
        score: isCurrentCycle ? d.charm ?? 0 : 0,
      });
    });

    const userCurrentCycle =
      !user.sendingCycleKey || user.sendingCycleKey === currentCycleKey;
    map.set(user.uid, {
      uid: user.uid,
      name: user.name,
      avatar: user.avatar,
      vipLevel: user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid),
      familyName: user.familyName,
      familyColor: user.familyColor,
      score: Math.max(userCurrentCycle ? user.charm ?? 0 : 0, map.get(user.uid)?.score ?? 0),
    });

    return Array.from(map.values()).sort((a, b) => b.score - a.score);
  }, [directory, user]);

  const activeRoomDisplayRows = useMemo(() => {
    if (roomCategory === 'room') {
      return roomRows.map((r) => ({
        id: r.id,
        uid: r.uid,
        name: r.title,
        subLabel: r.subtitle,
        avatar: r.avatar,
        vipLevel: r.vipLevel,
        familyName: r.familyName,
        familyColor: r.familyColor,
        score: r.score,
        room: r.room,
      }));
    }
    const source = roomCategory === 'gift' ? giftRankRows : charmRankRows;
    return source.map((item) => ({
      id: item.uid,
      uid: item.uid,
      name: item.name,
      subLabel: item.familyName || `ID:${item.uid}`,
      avatar: item.avatar,
      vipLevel: item.vipLevel,
      familyName: item.familyName,
      familyColor: item.familyColor,
      score: item.score,
      room: rooms.find((rm) => rm.hostUid === item.uid && rm.isLive),
    }));
  }, [roomCategory, roomRows, giftRankRows, charmRankRows, rooms]);

  const myRoomRankInfo = useMemo(() => {
    if (roomCategory === 'room') {
      const idx = activeRoomDisplayRows.findIndex((r) => r.uid === user.uid);
      if (idx >= 0) {
        return {
          rank: idx + 1,
          name: activeRoomDisplayRows[idx].name,
          avatar: activeRoomDisplayRows[idx].avatar,
          score: activeRoomDisplayRows[idx].score,
        };
      }
      return { rank: null as number | null, name: user.name, avatar: user.avatar, score: 0 };
    }
    const idx = activeRoomDisplayRows.findIndex((r) => r.uid === user.uid);
    return {
      rank: idx >= 0 && activeRoomDisplayRows[idx].score > 0 ? idx + 1 : null,
      name: user.name,
      avatar: user.avatar,
      score: idx >= 0 ? activeRoomDisplayRows[idx].score : 0,
    };
  }, [activeRoomDisplayRows, roomCategory, user.uid, user.name, user.avatar]);

  // 2. CP & BEST FRIEND LEADERBOARD DATA (100% REAL)
  const cpLeaderboardEntries = useMemo<CpLeaderboardEntry[]>(() => {
    const pairMap = new Map<string, CpLeaderboardEntry>();

    const registerPair = (
      aUid: string,
      aName: string,
      aAvatar: string,
      partner: CpPartner | null | undefined
    ) => {
      if (!partner || !partner.uid) return;
      const sortedUids = [aUid, partner.uid].sort();
      const pairKey = `${sortedUids[0]}__${sortedUids[1]}__${partner.relation}`;
      const existing = pairMap.get(pairKey);
      const involvesMe = aUid === user.uid || partner.uid === user.uid;
      if (!existing || partner.intimacy >= existing.intimacy) {
        pairMap.set(pairKey, {
          pairKey,
          relation: partner.relation,
          leftUid: aUid,
          leftName: aName,
          leftAvatar: aAvatar,
          rightUid: partner.uid,
          rightName: partner.name,
          rightAvatar: partner.avatar,
          level: partner.level,
          intimacy: partner.intimacy,
          pairedAt: partner.pairedAt,
          involvesMe,
        });
      }
    };

    directory.forEach((d) => {
      registerPair(d.uid, d.name, d.avatar, d.cpPartner);
    });
    if (user.cpPartner) {
      registerPair(user.uid, user.name, user.avatar, user.cpPartner);
    }

    return Array.from(pairMap.values())
      .filter((entry) => entry.relation === cpTypeFilter)
      .sort((a, b) => b.intimacy - a.intimacy || b.level - a.level);
  }, [directory, user, cpTypeFilter]);

  const myCpRank = useMemo(() => {
    const idx = cpLeaderboardEntries.findIndex((e) => e.involvesMe);
    return idx >= 0 ? idx + 1 : null;
  }, [cpLeaderboardEntries]);

  // 3. FAMILY LEADERBOARD DATA (100% REAL)
  const sortedFamilies = useMemo(() => {
    const q = familySearchQuery.trim().toLowerCase();
    const list = families.filter(
      (f) =>
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.tag.toLowerCase().includes(q) ||
        f.slogan.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      if (familyPeriod === 'level') {
        if (b.level !== a.level) return b.level - a.level;
        return b.points - a.points;
      }
      if (familyPeriod === 'week') {
        const aWeek = a.members.reduce((s, m) => s + (m.contribution ?? 0), 0) || a.points;
        const bWeek = b.members.reduce((s, m) => s + (m.contribution ?? 0), 0) || b.points;
        return bWeek - aWeek;
      }
      return b.points - a.points;
    });
  }, [families, familyPeriod, familySearchQuery]);

  const myFamily = useMemo(
    () =>
      families.find(
        (f) => f.id === user.familyId || f.members.some((m) => m.uid === user.uid)
      ) || null,
    [families, user.familyId, user.uid]
  );

  const myFamilyRank = useMemo(() => {
    if (!myFamily) return null;
    const idx = sortedFamilies.findIndex((f) => f.id === myFamily.id);
    return idx >= 0 ? idx + 1 : null;
  }, [sortedFamilies, myFamily]);

  const cpBindCandidates = useMemo(
    () => directory.filter((d) => d.uid !== user.uid),
    [directory, user.uid]
  );

  const handleBindSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanUid = bindUidInput.replace(/^uid\s*:?\s*/i, '').trim();
    if (!cleanUid) {
      setBindError('Please enter a valid UID.');
      return;
    }
    if (cleanUid === user.uid) {
      setBindError('You cannot pair with your own UID.');
      return;
    }
    const found = directory.find((d) => d.uid === cleanUid);
    onSetCpPartner({
      uid: cleanUid,
      name: found ? found.name : `User ${cleanUid}`,
      avatar: found ? found.avatar : 'rose-gold',
      relation: bindRelation,
      level: 1,
      intimacy: 100,
      pairedAt: 'Just now',
    });
    setCpTypeFilter(bindRelation);
    setBindUidInput('');
    setBindError('');
    setShowBindModal(false);
  };

  const handleFamilyJoinClick = (family: FamilyGroup) => {
    const res = onJoinFamily(family.id);
    setFamilyActionToast(res.message);
    window.setTimeout(() => setFamilyActionToast(null), 3000);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#080316]"
      >
        {/* Fullscreen Immersive Theme Backdrop */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={
              activeList === 'room'
                ? roomBackdropImg
                : activeList === 'cp'
                  ? cpBackdropImg
                  : familyBackdropImg
            }
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-top"
          />
          {activeList === 'room' && (
            <div className="absolute inset-0 bg-gradient-to-b from-[#070B1E]/55 via-[#09122E]/35 to-[#0D0A0B]/95" />
          )}
          {activeList === 'cp' && (
            <div className="absolute inset-0 bg-gradient-to-b from-[#9D8CF0]/25 via-[#E4C2F8]/30 to-[#F9D6EA]/85" />
          )}
          {activeList === 'family' && (
            <div className="absolute inset-0 bg-gradient-to-b from-[#1F1205]/65 via-[#241606]/35 to-[#120C05]/95" />
          )}
        </div>

        {/* Main Shell (Mobile-First, Expands Cleanly on Desktop) */}
        <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col">
          {/* Quick Switcher Pill Strip at Very Top (Switch Between Room List / CP List / Family List) */}
          <div className="flex items-center justify-center gap-1.5 px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
            {(
              [
                { id: 'room', label: 'Room List' },
                { id: 'cp', label: 'CP List' },
                { id: 'family', label: 'Family List' },
              ] as const
            ).map((tab) => {
              const isSelected = activeList === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveList(tab.id)}
                  className={`min-h-[28px] whitespace-nowrap rounded-full px-3 text-[11px] font-bold transition-all ${
                    isSelected
                      ? activeList === 'cp'
                        ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow'
                        : 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow'
                      : activeList === 'cp'
                        ? 'bg-white/60 text-slate-700 hover:bg-white/85'
                        : 'bg-black/40 text-slate-300 hover:bg-black/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* ================================================================= */}
          {/* VIEW 1: ROOM / GIFT / CHARM RANKING (Screenshot 1)                */}
          {/* ================================================================= */}
          {activeList === 'room' && (
            <>
              {/* Top Nav Bar */}
              <header className="flex shrink-0 items-center justify-between px-3 py-2 text-white">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>

                <div className="flex items-center gap-6">
                  {(
                    [
                      { id: 'room', label: 'Room' },
                      { id: 'gift', label: 'Gift' },
                      { id: 'charm', label: 'Charm' },
                    ] as const
                  ).map((t) => {
                    const active = roomCategory === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setRoomCategory(t.id)}
                        className={`relative pb-1.5 font-display text-base transition-colors ${
                          active ? 'font-extrabold text-amber-300' : 'font-semibold text-slate-300 hover:text-white'
                        }`}
                      >
                        <span>{t.label}</span>
                        {active && (
                          <span className="absolute bottom-0 left-1/2 h-0.5 w-5 -translate-x-1/2 rounded-full bg-amber-400" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowRewardInfo((prev) => !prev)}
                  aria-label="Ranking Rewards"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-amber-300 hover:bg-white/10"
                >
                  <Gift className="h-5 w-5" />
                </button>
              </header>

              {/* Period Segmented Capsule: Daily | Weekly | Monthly */}
              <div className="px-4">
                <div className="mx-auto grid max-w-sm grid-cols-3 rounded-full border border-amber-400/70 bg-black/50 p-0.5 backdrop-blur-md">
                  {(
                    [
                      { id: 'daily', label: 'Daily' },
                      { id: 'weekly', label: 'Weekly' },
                      { id: 'monthly', label: 'Monthly' },
                    ] as const
                  ).map((p) => {
                    const active = roomPeriod === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setRoomPeriod(p.id)}
                        className={`min-h-[34px] rounded-full text-xs font-bold transition-all ${
                          active
                            ? 'bg-gradient-to-r from-[#1D3E9E] to-[#3B62D6] text-white ring-1 ring-amber-300/70 shadow'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                {/* Countdown + Local Selector */}
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-medium text-amber-100/90">
                  <span className="font-mono text-amber-300/95 tabular-nums">
                    30d Reset: {format30DayResetCountdown(nowMs)}
                  </span>
                  <span className="font-mono tabular-nums">
                    countdown(UTC+5): {formatCountdown(roomPeriod, nowMs)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRegionScope((prev) => (prev === 'Local' ? 'Global' : 'Local'))}
                    className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-lg bg-white/15 px-2.5 text-[11px] font-semibold text-white backdrop-blur-sm"
                  >
                    <span>{regionScope}</span>
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="min-h-0 flex-1 overflow-y-auto pt-3">
                {showRewardInfo && (
                  <div className="mx-4 mb-3 rounded-2xl border border-amber-400/40 bg-[#121629]/90 p-3.5 text-xs text-slate-200 backdrop-blur-md">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-amber-300">
                        {roomCategory.toUpperCase()} {roomPeriod.toUpperCase()} REWARDS
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRewardInfo(false)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Top 1 gets Royal Winged Avatar Frame + Official Spotlight Pin; Top 2–3 unlock Silver &amp; Bronze Honor Frames. Scores update live with real gifts &amp; room contributions!
                    </p>
                  </div>
                )}

                {/* Top 1-3 Winged Royal Podium */}
                <div className="relative px-3 pb-4 pt-2">
                  {/* Top #1 Center Elevated */}
                  {(() => {
                    const top1 = activeRoomDisplayRows[0];
                    const top2 = activeRoomDisplayRows[1];
                    const top3 = activeRoomDisplayRows[2];
                    return (
                      <div className="space-y-3">
                        <div className="flex flex-col items-center text-center">
                          {top1 ? (
                            <button
                              type="button"
                              onClick={() => top1.room && onOpenRoom(top1.room)}
                              className="group relative flex flex-col items-center focus-visible:outline-none"
                            >
                              <div className="relative flex items-center justify-center">
                                <OrnateWingsSvg variant="gold" className="h-24 w-56" />
                                <div className="absolute flex h-[74px] w-[74px] items-center justify-center rounded-full border-2 border-amber-300 bg-gradient-to-b from-amber-500/30 to-rose-600/30 p-0.5 shadow-lg shadow-amber-500/40">
                                  <AvatarBadge
                                    name={top1.name}
                                    avatarId={top1.avatar}
                                    size="md"
                                    vipLevel={top1.vipLevel}
                                  />
                                </div>
                                <span className="absolute -top-2 flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-300 to-orange-500 px-2 py-0.5 text-[9px] font-black text-slate-950 shadow">
                                  <Crown className="h-3 w-3" />
                                  <span>#1</span>
                                </span>
                              </div>
                              <p className="mt-1 max-w-[200px] truncate font-display text-sm font-black text-white drop-shadow">
                                {top1.name}
                              </p>
                              <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                                {top1.vipLevel > 0 && (
                                  <span
                                    className={`rounded px-1.5 py-0 font-mono font-black ${getVipBadgeClass(
                                      top1.vipLevel
                                    )}`}
                                  >
                                    VIP {top1.vipLevel}
                                  </span>
                                )}
                                {top1.familyName && (
                                  <span
                                    className={`rounded border px-1.5 py-0 font-bold ${getFamilyBadgeClass(
                                      top1.familyColor,
                                      top1.familyName
                                    )}`}
                                  >
                                    {top1.familyName}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex items-center gap-1 font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                                <Coins className="h-3.5 w-3.5 text-amber-400" />
                                <span>{formatMillionLabel(top1.score)}</span>
                              </div>
                            </button>
                          ) : (
                            <div className="py-6 text-xs text-slate-300">No entries yet</div>
                          )}
                        </div>

                        {/* #2 Left & #3 Right */}
                        <div className="grid grid-cols-2 gap-3 px-2">
                          {[
                            { item: top2, rank: 2, variant: 'silver' as const },
                            { item: top3, rank: 3, variant: 'bronze' as const },
                          ].map(({ item, rank, variant }) => (
                            <div key={rank} className="flex flex-col items-center text-center">
                              {item ? (
                                <button
                                  type="button"
                                  onClick={() => item.room && onOpenRoom(item.room)}
                                  className="flex flex-col items-center focus-visible:outline-none"
                                >
                                  <div className="relative flex items-center justify-center">
                                    <OrnateWingsSvg variant={variant} className="h-16 w-36" />
                                    <div
                                      className={`absolute flex h-14 w-14 items-center justify-center rounded-full border-2 p-0.5 shadow-md ${
                                        rank === 2
                                          ? 'border-sky-300 bg-sky-500/20'
                                          : 'border-orange-300 bg-orange-500/20'
                                      }`}
                                    >
                                      <AvatarBadge
                                        name={item.name}
                                        avatarId={item.avatar}
                                        size="sm"
                                        vipLevel={item.vipLevel}
                                      />
                                    </div>
                                    <span
                                      className={`absolute -bottom-1 rounded-full px-1.5 py-0 font-mono text-[9px] font-black ${
                                        rank === 2
                                          ? 'bg-sky-300 text-slate-950'
                                          : 'bg-orange-300 text-slate-950'
                                      }`}
                                    >
                                      #{rank}
                                    </span>
                                  </div>
                                  <p className="mt-1.5 max-w-[140px] truncate text-xs font-extrabold text-white">
                                    {item.name}
                                  </p>
                                  <div className="mt-0.5 flex items-center gap-1 text-[9px]">
                                    {item.vipLevel > 0 && (
                                      <span
                                        className={`rounded px-1 font-mono font-black ${getVipBadgeClass(
                                          item.vipLevel
                                        )}`}
                                      >
                                        VIP {item.vipLevel}
                                      </span>
                                    )}
                                    {item.familyName && (
                                      <span
                                        className={`rounded border px-1 font-bold ${getFamilyBadgeClass(
                                          item.familyColor,
                                          item.familyName
                                        )}`}
                                      >
                                        {item.familyName}
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-1 flex items-center gap-1 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                                    <Coins className="h-3 w-3 text-amber-400" />
                                    <span>{formatMillionLabel(item.score)}</span>
                                  </div>
                                </button>
                              ) : (
                                <div className="flex flex-col items-center opacity-70">
                                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-white/30 bg-black/30 font-mono text-xs font-bold text-slate-300">
                                    #{rank}
                                  </div>
                                  <span className="mt-1.5 text-[11px] text-slate-400">Open Slot</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Golden Divider Crest */}
                <div className="relative z-10 -mb-2 flex justify-center">
                  <div className="flex items-center gap-2 rounded-full border border-amber-400/60 bg-[#1B150E] px-4 py-0.5 shadow">
                    <span className="h-2 w-2 rotate-45 bg-sky-400" />
                    <span className="text-[10px] font-bold tracking-wider text-amber-300">
                      LIVE RANKINGS
                    </span>
                    <span className="h-2 w-2 rotate-45 bg-sky-400" />
                  </div>
                </div>

                {/* #4+ Dark Luxury List Container */}
                <div className="min-h-[220px] rounded-t-3xl border-t border-amber-400/50 bg-[#120E0C]/95 px-4 pb-6 pt-5">
                  {activeRoomDisplayRows.slice(3).length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-xs font-medium text-slate-400">
                        {activeRoomDisplayRows.length <= 1
                          ? 'Real users aur rooms jaise hi gift bhejenge ya live aayenge, yahan #2, #3, #4+ ranks show honge.'
                          : 'Top ranks upar podium par highlight kiye gaye hain.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeRoomDisplayRows.slice(3).map((row, i) => {
                        const rankNum = i + 4;
                        return (
                          <button
                            key={row.id}
                            type="button"
                            onClick={() => row.room && onOpenRoom(row.room)}
                            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/5 bg-white/[0.03] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.08]"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="w-5 text-center font-mono text-sm font-bold text-slate-300 tabular-nums">
                                {rankNum}
                              </span>
                              <AvatarBadge
                                name={row.name}
                                avatarId={row.avatar}
                                size="sm"
                                vipLevel={row.vipLevel}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-sm font-bold text-white">
                                    {row.name}
                                  </p>
                                  {row.vipLevel > 0 && (
                                    <span
                                      className={`shrink-0 rounded px-1.5 py-0 font-mono text-[9px] font-black ${getVipBadgeClass(
                                        row.vipLevel
                                      )}`}
                                    >
                                      VIP {row.vipLevel}
                                    </span>
                                  )}
                                  {row.room?.isLive && (
                                    <Radio className="h-3 w-3 shrink-0 text-emerald-400" />
                                  )}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                                  <span>{row.subLabel}</span>
                                </div>
                              </div>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                              <Coins className="h-3.5 w-3.5 text-amber-400" />
                              {formatMillionLabel(row.score)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Bottom Bar: My Rank */}
              <div className="shrink-0 border-t border-amber-500/30 bg-[#1B140E]/95 px-4 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] text-white backdrop-blur-md">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-7 text-center font-mono text-xs font-black text-amber-300 tabular-nums">
                      {myRoomRankInfo.rank ? `#${myRoomRankInfo.rank}` : '- -'}
                    </span>
                    <AvatarBadge
                      name={myRoomRankInfo.name}
                      avatarId={myRoomRankInfo.avatar}
                      size="sm"
                      vipLevel={user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid)}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-white">{myRoomRankInfo.name}</p>
                        {(user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid)) > 0 && (
                          <span
                            className={`shrink-0 rounded px-1.5 py-0 font-mono text-[9px] font-black ${getVipBadgeClass(
                              user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid)
                            )}`}
                          >
                            VIP {user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid)}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        UID {user.uid}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                    <Coins className="h-4 w-4 text-amber-400" />
                    <span>{formatMillionLabel(myRoomRankInfo.score)}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ================================================================= */}
          {/* VIEW 2: CP & BESTFRIEND RANKING (Screenshot 2)                    */}
          {/* ================================================================= */}
          {activeList === 'cp' && (
            <>
              {/* Top Nav + CP | BestFriend Switch */}
              <header className="flex shrink-0 items-center justify-between px-3 py-2 text-slate-900">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/50 text-slate-800 backdrop-blur-sm hover:bg-white/80"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>

                <div className="flex items-center rounded-full bg-white/55 p-1 shadow-sm backdrop-blur-md">
                  {(['CP', 'Best Friend'] as const).map((rel) => {
                    const active = cpTypeFilter === rel;
                    return (
                      <button
                        key={rel}
                        type="button"
                        onClick={() => setCpTypeFilter(rel)}
                        className={`min-h-[34px] rounded-full px-4 text-xs font-extrabold transition-all ${
                          active
                            ? 'bg-gradient-to-r from-[#FF7FB1] to-[#F43F8E] text-white shadow'
                            : 'text-slate-700 hover:text-slate-950'
                        }`}
                      >
                        {rel === 'Best Friend' ? 'BestFriend' : 'CP'}
                      </button>
                    );
                  })}
                </div>

                <div className="w-11" />
              </header>

              {/* 3 Gem Action Buttons: Rank | Heartbeat Adventure | Reward */}
              <div className="grid grid-cols-3 gap-2 px-4">
                {(
                  [
                    { id: 'rank', label: 'Rank' },
                    { id: 'adventure', label: 'Heartbeat Adventure' },
                    { id: 'reward', label: 'Reward' },
                  ] as const
                ).map((item) => {
                  const active = cpSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCpSection(item.id)}
                      className={`min-h-[42px] rounded-2xl border px-2 text-center text-[11px] font-extrabold leading-tight shadow-sm transition-all ${
                        active
                          ? 'border-amber-400 bg-gradient-to-b from-[#FFE68A] via-[#FFC55C] to-[#F59E0B] text-amber-950 ring-2 ring-amber-200/80'
                          : 'border-pink-300/70 bg-white/75 text-rose-900 backdrop-blur-sm hover:bg-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable CP Content */}
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3">
                {cpSection === 'rank' && (
                  <>
                    {/* Rank | Square Sub-toggle */}
                    <div className="mx-auto grid max-w-xs grid-cols-2 rounded-full border-2 border-amber-300/90 bg-white/70 p-0.5 shadow-sm backdrop-blur-md">
                      {(
                        [
                          { id: 'rank', label: 'Rank' },
                          { id: 'square', label: 'Square' },
                        ] as const
                      ).map((st) => {
                        const active = cpRankSubTab === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setCpRankSubTab(st.id)}
                            className={`min-h-[32px] rounded-full text-xs font-extrabold transition-all ${
                              active
                                ? 'bg-gradient-to-r from-[#FF6EA9] to-[#F43F8E] text-white shadow'
                                : 'text-rose-800'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>

                    {cpRankSubTab === 'rank' ? (
                      <div className="mt-3 space-y-4">
                        {/* Gold Crest Pill */}
                        <div className="flex justify-center">
                          <div className="rounded-full border border-amber-200 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-5 py-1 text-[11px] font-black text-amber-950 shadow-md">
                            Live {cpTypeFilter} TOP 1–3
                          </div>
                        </div>

                        {/* TOP 1 Winged Heart Podium */}
                        {cpLeaderboardEntries.length === 0 ? (
                          <div className="rounded-3xl border border-pink-200/80 bg-white/80 p-6 text-center shadow-lg backdrop-blur-md">
                            <Heart className="mx-auto h-10 w-10 fill-pink-500 text-pink-500" />
                            <h3 className="mt-2 font-display text-base font-extrabold text-slate-900">
                              Abhi Koi {cpTypeFilter} Pair List Mein Nahi Hai
                            </h3>
                            <p className="mt-1 text-xs text-slate-600">
                              Neeche &ldquo;Bind with ...&rdquo; par tap karke apna {cpTypeFilter} bind karein aur TOP 1 ban jayein!
                            </p>
                          </div>
                        ) : (
                          <>
                            {(() => {
                              const top1 = cpLeaderboardEntries[0];
                              return (
                                <div className="flex flex-col items-center text-center">
                                  <span className="font-display text-2xl font-black italic tracking-tight text-amber-500 drop-shadow-[0_2px_0_rgba(120,53,15,0.6)]">
                                    TOP 1
                                  </span>

                                  <div className="relative mt-1 flex items-center justify-center">
                                    <OrnateWingsSvg variant="pink" className="h-28 w-72" />
                                    <div className="absolute flex items-center justify-center gap-1">
                                      <div className="rounded-full border-2 border-amber-300 bg-white p-0.5 shadow-lg">
                                        <AvatarBadge
                                          name={top1.leftName}
                                          avatarId={top1.leftAvatar}
                                          size="md"
                                        />
                                      </div>
                                      <div className="z-10 -mx-2 flex h-7 w-7 items-center justify-center rounded-full border border-amber-200 bg-gradient-to-br from-pink-400 to-rose-600 text-white shadow">
                                        <Heart className="h-3.5 w-3.5 fill-white" />
                                      </div>
                                      <div className="rounded-full border-2 border-amber-300 bg-white p-0.5 shadow-lg">
                                        <AvatarBadge
                                          name={top1.rightName}
                                          avatarId={top1.rightAvatar}
                                          size="md"
                                        />
                                      </div>
                                    </div>
                                  </div>

                                  <div className="mt-1 flex items-center gap-2 text-xs font-extrabold text-slate-900">
                                    <span className="rounded-md bg-white/85 px-2 py-0.5 shadow-xs">
                                      {top1.leftName}
                                    </span>
                                    <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                                    <span className="rounded-md bg-white/85 px-2 py-0.5 shadow-xs">
                                      {top1.rightName}
                                    </span>
                                  </div>
                                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-gradient-to-r from-amber-100 to-pink-100 px-3 py-0.5 font-mono text-xs font-black text-rose-700 shadow-xs tabular-nums">
                                    <Heart className="h-3 w-3 fill-rose-500 text-rose-500" />
                                    {top1.intimacy.toLocaleString()} · Lv.{top1.level}
                                  </span>
                                </div>
                              );
                            })()}

                            {/* TOP 2 & TOP 3 Duo Cards */}
                            {cpLeaderboardEntries.length > 1 && (
                              <div className="grid grid-cols-2 gap-2.5">
                                {cpLeaderboardEntries.slice(1, 3).map((cp, idx) => (
                                  <div
                                    key={cp.pairKey}
                                    className="flex flex-col items-center rounded-2xl border border-amber-300/80 bg-white/80 p-3 text-center shadow-sm backdrop-blur-md"
                                  >
                                    <span className="font-display text-base font-black italic text-amber-500">
                                      TOP {idx + 2}
                                    </span>
                                    <div className="mt-1 flex items-center -space-x-2">
                                      <div className="rounded-full ring-2 ring-amber-300">
                                        <AvatarBadge name={cp.leftName} avatarId={cp.leftAvatar} size="sm" />
                                      </div>
                                      <div className="rounded-full ring-2 ring-amber-300">
                                        <AvatarBadge name={cp.rightName} avatarId={cp.rightAvatar} size="sm" />
                                      </div>
                                    </div>
                                    <p className="mt-1.5 truncate text-xs font-extrabold text-slate-900">
                                      {cp.leftName} &amp; {cp.rightName}
                                    </p>
                                    <span className="mt-0.5 font-mono text-[11px] font-bold text-rose-600 tabular-nums">
                                      ♥ {cp.intimacy.toLocaleString()} · Lv.{cp.level}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Rows #4+ */}
                            {cpLeaderboardEntries.slice(3).length > 0 && (
                              <div className="space-y-2">
                                {cpLeaderboardEntries.slice(3).map((cp, idx) => (
                                  <div
                                    key={cp.pairKey}
                                    className="flex items-center justify-between rounded-2xl border border-pink-200 bg-white/85 px-3.5 py-2.5 shadow-xs backdrop-blur-sm"
                                  >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      <span className="w-5 font-mono text-xs font-black text-rose-500">
                                        #{idx + 4}
                                      </span>
                                      <div className="flex items-center -space-x-2">
                                        <AvatarBadge name={cp.leftName} avatarId={cp.leftAvatar} size="xs" />
                                        <AvatarBadge name={cp.rightName} avatarId={cp.rightAvatar} size="xs" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="truncate text-xs font-bold text-slate-900">
                                          {cp.leftName} ❤️ {cp.rightName}
                                        </p>
                                        <p className="text-[10px] text-slate-500">
                                          {cp.relation} · Lv.{cp.level}
                                        </p>
                                      </div>
                                    </div>
                                    <span className="font-mono text-xs font-extrabold text-rose-600 tabular-nums">
                                      ♥ {cp.intimacy.toLocaleString()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ) : (
                      /* Square Sub-Tab: Active CP Pair Showcase */
                      <div className="mt-3 space-y-2.5">
                        {cpLeaderboardEntries.length === 0 ? (
                          <div className="rounded-3xl border border-pink-200 bg-white/80 p-6 text-center text-xs text-slate-600">
                            CP Square par abhi koi pair active nahi hai.
                          </div>
                        ) : (
                          cpLeaderboardEntries.map((cp) => (
                            <div
                              key={cp.pairKey}
                              className="flex items-center justify-between gap-3 rounded-2xl border border-pink-200 bg-white/85 p-3.5 shadow-sm backdrop-blur-md"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex items-center -space-x-2">
                                  <AvatarBadge name={cp.leftName} avatarId={cp.leftAvatar} size="sm" />
                                  <AvatarBadge name={cp.rightName} avatarId={cp.rightAvatar} size="sm" />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-extrabold text-slate-900">
                                    {cp.leftName} ❤️ {cp.rightName}
                                  </p>
                                  <p className="text-[11px] text-rose-600">
                                    {cp.relation} Lv.{cp.level} · Paired {cp.pairedAt}
                                  </p>
                                </div>
                              </div>
                              {cp.involvesMe && (
                                <button
                                  type="button"
                                  onClick={onBoostCpIntimacy}
                                  className="min-h-[34px] shrink-0 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 px-3 text-[11px] font-bold text-white shadow"
                                >
                                  +100 ♥
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </>
                )}

                {cpSection === 'adventure' && (
                  <div className="rounded-3xl border border-pink-200 bg-white/90 p-4 text-slate-900 shadow-lg backdrop-blur-md">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Heart className="h-5 w-5 fill-rose-500 text-rose-500" />
                        <h3 className="font-display text-base font-extrabold">Heartbeat Adventure</h3>
                      </div>
                      {user.cpPartner && (
                        <span className="font-mono text-xs font-extrabold text-rose-600 tabular-nums">
                          Lv.{user.cpPartner.level} · {user.cpPartner.intimacy} ♥
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Apne {cpTypeFilter} partner ke sath Intimacy badha kar Heartbeat stages unlock karein!
                    </p>

                    <div className="mt-3 space-y-2">
                      {[
                        { lv: 1, req: 100, title: 'First Heartbeat Badge' },
                        { lv: 3, req: 1000, title: 'Sakura Couple Frame' },
                        { lv: 5, req: 2000, title: 'Winged Pearl Crest' },
                        { lv: 10, req: 4500, title: 'Royal Eternal Wings' },
                      ].map((step) => {
                        const unlocked = (user.cpPartner?.intimacy ?? 0) >= step.req;
                        return (
                          <div
                            key={step.lv}
                            className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs ${
                              unlocked
                                ? 'border-rose-300 bg-rose-50 text-rose-900'
                                : 'border-slate-200 bg-slate-50 text-slate-500'
                            }`}
                          >
                            <span className="font-bold">
                              Stage Lv.{step.lv} · {step.title}
                            </span>
                            <span className="font-mono font-bold tabular-nums">
                              {unlocked ? 'Unlocked ✓' : `${step.req} ♥`}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {user.cpPartner ? (
                      <button
                        type="button"
                        onClick={onBoostCpIntimacy}
                        className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF6EA9] to-[#F43F8E] text-xs font-extrabold text-white shadow-md"
                      >
                        <Heart className="h-4 w-4 fill-white" />
                        <span>Send Heartbeat (+100 Intimacy)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowBindModal(true)}
                        className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF6EA9] to-[#F43F8E] text-xs font-extrabold text-white shadow-md"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Bind a {cpTypeFilter} Now</span>
                      </button>
                    )}
                  </div>
                )}

                {cpSection === 'reward' && (
                  <div className="rounded-3xl border border-pink-200 bg-white/90 p-4 text-slate-900 shadow-lg backdrop-blur-md">
                    <h3 className="font-display text-base font-extrabold text-rose-900">
                      {cpTypeFilter} Ranking Rewards
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {[
                        { rank: 'TOP 1', reward: 'Golden Angel Wings Frame + Eternal Love Crest' },
                        { rank: 'TOP 2', reward: 'Sakura Pearl Duo Frame + 500 Intimacy Boost' },
                        { rank: 'TOP 3', reward: 'Crystal Heart Badge + 250 Intimacy Boost' },
                      ].map((r) => (
                        <div
                          key={r.rank}
                          className="flex items-center justify-between rounded-2xl border border-pink-200 bg-pink-50/70 px-3.5 py-3 text-xs"
                        >
                          <span className="font-display font-black text-amber-600">{r.rank}</span>
                          <span className="font-semibold text-slate-800">{r.reward}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Bottom Bar: My CP Status + Bind Button */}
              <div className="shrink-0 border-t border-amber-300 bg-gradient-to-r from-[#F9CC6D] via-[#F7BE59] to-[#F5AE46] px-4 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] text-slate-950 shadow-lg">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-12 text-[10px] font-black leading-tight text-amber-950">
                      {myCpRank ? `Rank #${myCpRank}` : 'Not on the list'}
                    </span>
                    <div className="rounded-full border-2 border-white shadow">
                      <AvatarBadge name={user.name} avatarId={user.avatar} size="sm" />
                    </div>
                    <span className="max-w-[72px] truncate text-xs font-extrabold">{user.name}</span>
                  </div>

                  {/* Center Winged Heart Score */}
                  <div className="flex flex-col items-center">
                    <div className="flex items-center gap-1 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-3 py-1 text-white shadow">
                      <Heart className="h-3.5 w-3.5 fill-white" />
                      <span className="font-mono text-xs font-black tabular-nums">
                        {user.cpPartner ? user.cpPartner.intimacy.toLocaleString() : 0}
                      </span>
                    </div>
                  </div>

                  {/* Right Partner Avatar or Bind With ... */}
                  {user.cpPartner ? (
                    <button
                      type="button"
                      onClick={() => setShowBindModal(true)}
                      className="flex flex-col items-center"
                    >
                      <div className="rounded-full border-2 border-white shadow">
                        <AvatarBadge
                          name={user.cpPartner.name}
                          avatarId={user.cpPartner.avatar}
                          size="sm"
                        />
                      </div>
                      <span className="max-w-[70px] truncate text-[10px] font-bold">
                        {user.cpPartner.name}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setBindRelation(cpTypeFilter);
                        setShowBindModal(true);
                      }}
                      className="flex flex-col items-center focus-visible:outline-none"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-black/25 text-white shadow">
                        <Plus className="h-5 w-5" />
                      </span>
                      <span className="text-[10px] font-extrabold text-amber-950">
                        Bind with ...
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ================================================================= */}
          {/* VIEW 3: FAMILY MONTHLY / WEEKLY / LEVEL RANKING (Screenshot 3)    */}
          {/* ================================================================= */}
          {activeList === 'family' && (
            <>
              {/* Top Bar: Back | Month · Week · Level | Search · Info */}
              <header className="flex shrink-0 items-center justify-between px-3 py-2 text-white">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>

                <div className="flex items-center gap-6">
                  {(
                    [
                      { id: 'month', label: 'Month' },
                      { id: 'week', label: 'Week' },
                      { id: 'level', label: 'Level' },
                    ] as const
                  ).map((t) => {
                    const active = familyPeriod === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setFamilyPeriod(t.id)}
                        className={`relative pb-1.5 font-display text-base transition-colors ${
                          active ? 'font-extrabold text-white' : 'font-semibold text-slate-300 hover:text-white'
                        }`}
                      >
                        <span>{t.label}</span>
                        {active && (
                          <span className="absolute bottom-0 left-1/2 h-0.5 w-5 -translate-x-1/2 rounded-full bg-white" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowFamilySearch((prev) => !prev)}
                    aria-label="Search families"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/10"
                  >
                    <Search className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFamilySubTab((prev) => (prev === 'reward' ? 'rankings' : 'reward'))}
                    aria-label="Family ranking info"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/10"
                  >
                    <HelpCircle className="h-5 w-5" />
                  </button>
                </div>
              </header>

              {showFamilySearch && (
                <div className="px-4 pb-2">
                  <input
                    type="search"
                    value={familySearchQuery}
                    onChange={(e) => setFamilySearchQuery(e.target.value)}
                    placeholder="Search family name or tag..."
                    className="min-h-[40px] w-full rounded-xl border border-amber-400/50 bg-black/55 px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-amber-300 focus:outline-none"
                  />
                </div>
              )}

              {/* Scrollable Family Content */}
              <div className="min-h-0 flex-1 overflow-y-auto pt-1">
                {/* Ornate Crimson & Gold Title Crest */}
                <div className="px-4 text-center">
                  <div className="mx-auto inline-block rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-[#991B1B] via-[#7F1D1D] to-[#450A0A] px-6 py-2.5 shadow-xl shadow-amber-500/25">
                    <h2 className="bg-gradient-to-b from-amber-100 via-amber-300 to-orange-400 bg-clip-text font-display text-lg font-black leading-tight text-transparent sm:text-xl">
                      {familyPeriod === 'month'
                        ? 'Family Monthly Ranking'
                        : familyPeriod === 'week'
                          ? 'Family Weekly Ranking'
                          : 'Family Level Ranking'}
                    </h2>
                  </div>

                  {/* Countdown + Local */}
                  <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-amber-100">
                    <span className="mx-auto pl-10 font-mono tabular-nums">
                      Countdown {formatCountdown(familyPeriod === 'week' ? 'weekly' : 'monthly', nowMs)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRegionScope((prev) => (prev === 'Local' ? 'Global' : 'Local'))}
                      className="inline-flex min-h-[26px] shrink-0 items-center gap-1 rounded-lg bg-white/15 px-2.5 text-[11px] font-semibold text-white"
                    >
                      <span>{regionScope}</span>
                      <ChevronDown className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Rankings | Reward Capsule + Manage Button */}
                  <div className="mt-2.5 flex items-center justify-center gap-2">
                    <div className="grid w-60 grid-cols-2 rounded-full border border-amber-400/70 bg-black/55 p-0.5">
                      {(
                        [
                          { id: 'rankings', label: 'Rankings' },
                          { id: 'reward', label: 'Reward' },
                        ] as const
                      ).map((st) => {
                        const active = familySubTab === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setFamilySubTab(st.id)}
                            className={`min-h-[32px] rounded-full text-xs font-extrabold transition-all ${
                              active
                                ? 'bg-gradient-to-r from-[#FCD34D] to-[#F59E0B] text-amber-950 shadow'
                                : 'text-amber-100/80 hover:text-white'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={onOpenFamilyManage}
                      className="min-h-[34px] rounded-full border border-amber-300/60 bg-amber-500/20 px-3 text-[11px] font-extrabold text-amber-200 hover:bg-amber-500/35"
                    >
                      Manage
                    </button>
                  </div>
                </div>

                {familyActionToast && (
                  <div className="mx-4 mt-2 rounded-xl border border-amber-400/40 bg-black/75 px-3 py-2 text-center text-xs font-semibold text-amber-200">
                    {familyActionToast}
                  </div>
                )}

                {familySubTab === 'rankings' ? (
                  <>
                    {/* NO.2 | NO.1 | NO.3 Shield-Banner Podium */}
                    <div className="mt-4 grid grid-cols-3 items-end gap-2 px-3 pb-4">
                      {[
                        { idx: 1, rankLabel: 'NO.2', theme: 'blue' as const },
                        { idx: 0, rankLabel: 'NO.1', theme: 'red' as const },
                        { idx: 2, rankLabel: 'NO.3', theme: 'rose' as const },
                      ].map(({ idx, rankLabel, theme }) => {
                        const fam = sortedFamilies[idx];
                        const isFirst = idx === 0;
                        const leader = fam?.members.find((m) => m.role === 'Leader') || fam?.members[0];
                        return (
                          <div
                            key={rankLabel}
                            className={`relative flex flex-col items-center rounded-b-3xl rounded-t-2xl border px-2 pb-3 pt-4 text-center shadow-xl ${
                              isFirst ? '-mt-3 min-h-[188px]' : 'min-h-[164px]'
                            } ${
                              theme === 'red'
                                ? 'border-amber-300 bg-gradient-to-b from-[#DC2626] via-[#991B1B] to-[#450A0A]'
                                : theme === 'blue'
                                  ? 'border-sky-300 bg-gradient-to-b from-[#2563EB] via-[#1E3A8A] to-[#0F172A]'
                                  : 'border-rose-300 bg-gradient-to-b from-[#E11D48] via-[#881337] to-[#2B0914]'
                            }`}
                          >
                            {fam ? (
                              <>
                                <div className="relative">
                                  <div
                                    className={`flex items-center justify-center rounded-xl border-2 p-0.5 shadow ${
                                      isFirst ? 'h-14 w-14 border-amber-300' : 'h-12 w-12 border-white/80'
                                    } bg-black/35`}
                                  >
                                    {leader ? (
                                      <AvatarBadge
                                        name={leader.name}
                                        avatarId={leader.avatar}
                                        size={isFirst ? 'md' : 'sm'}
                                      />
                                    ) : (
                                      <Shield className="h-6 w-6 text-amber-300" />
                                    )}
                                  </div>
                                  <span
                                    className={`-mt-2 inline-block rounded-full px-2 py-0.5 font-mono text-[9px] font-black shadow ${
                                      theme === 'red'
                                        ? 'bg-amber-300 text-amber-950'
                                        : theme === 'blue'
                                          ? 'bg-sky-200 text-slate-950'
                                          : 'bg-rose-200 text-rose-950'
                                    }`}
                                  >
                                    {rankLabel}
                                  </span>
                                </div>

                                <h3
                                  className={`mt-1.5 max-w-full truncate font-display text-xs font-extrabold sm:text-sm ${getFamilyNameColorClass(
                                    fam.nameColor,
                                    fam.name
                                  )} text-white`}
                                >
                                  {fam.name}
                                </h3>
                                <p className="mt-0.5 font-mono text-[10px] font-bold text-amber-200 tabular-nums">
                                  EXP {formatMillionLabel(fam.points)}
                                </p>
                                <span
                                  className={`mt-1.5 rounded border px-1.5 py-0.5 font-mono text-[9px] font-black ${getFamilyBadgeClass(
                                    fam.nameColor,
                                    fam.name
                                  )}`}
                                >
                                  {fam.tag}
                                </span>
                              </>
                            ) : (
                              <div className="flex flex-1 flex-col items-center justify-center opacity-70">
                                <span className="font-mono text-xs font-black text-amber-200">
                                  {rankLabel}
                                </span>
                                <span className="mt-1 text-[10px] text-white/70">Open Slot</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Rows #4+ Dark Royal Floor Container */}
                    <div className="min-h-[210px] rounded-t-3xl border-t border-amber-400/50 bg-[#140F08]/95 px-4 pb-6 pt-4">
                      {sortedFamilies.slice(3).length === 0 ? (
                        <div className="py-6 text-center">
                          <p className="text-xs text-slate-400">
                            Abhi sirf listed families active hain. Nayi family create karne par woh yahan rankings mein show hogi!
                          </p>
                          <button
                            type="button"
                            onClick={onOpenFamilyManage}
                            className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 text-xs font-extrabold text-amber-950"
                          >
                            <Users className="h-3.5 w-3.5" />
                            <span>Open Family Hub</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {sortedFamilies.slice(3).map((fam, idx) => {
                            const leader = fam.members.find((m) => m.role === 'Leader') || fam.members[0];
                            const isMember =
                              myFamily?.id === fam.id || fam.members.some((m) => m.uid === user.uid);
                            return (
                              <div
                                key={fam.id}
                                className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/15 bg-white/[0.04] px-3 py-2.5"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="w-5 text-center font-mono text-sm font-bold text-slate-300 tabular-nums">
                                    {idx + 4}
                                  </span>
                                  {leader ? (
                                    <AvatarBadge name={leader.name} avatarId={leader.avatar} size="sm" />
                                  ) : (
                                    <Shield className="h-8 w-8 text-amber-300" />
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <p
                                        className={`truncate font-display text-sm font-extrabold ${getFamilyNameColorClass(
                                          fam.nameColor,
                                          fam.name
                                        )}`}
                                      >
                                        {fam.name}
                                      </p>
                                      <span
                                        className={`rounded border px-1.5 py-0 font-mono text-[9px] font-black ${getFamilyBadgeClass(
                                          fam.nameColor,
                                          fam.name
                                        )}`}
                                      >
                                        {fam.tag}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-400">
                                      Lv.{fam.level} · {fam.members.length} Members
                                    </p>
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                  <span className="font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                                    EXP {formatMillionLabel(fam.points)}
                                  </span>
                                  {!isMember && (
                                    <button
                                      type="button"
                                      onClick={() => handleFamilyJoinClick(fam)}
                                      className="rounded-lg bg-amber-400 px-2.5 py-1 text-[10px] font-black text-amber-950"
                                    >
                                      Join
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  /* Reward Sub-tab */
                  <div className="mx-4 mt-4 rounded-3xl border border-amber-400/40 bg-[#1B1207]/90 p-4 text-white backdrop-blur-md">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-5 w-5 text-amber-300" />
                      <h3 className="font-display text-base font-extrabold text-amber-200">
                        Family Monthly Ranking Rewards
                      </h3>
                    </div>
                    <div className="mt-3 space-y-2.5 text-xs">
                      {[
                        { rank: 'NO.1 Family', reward: 'Crimson Royal Shield Crest + Official Top Pin' },
                        { rank: 'NO.2 Family', reward: 'Sapphire Crown Banner + +1M Honor Boost' },
                        { rank: 'NO.3 Family', reward: 'Rose Gold Family Emblem + +500K Honor Boost' },
                      ].map((row) => (
                        <div
                          key={row.rank}
                          className="flex items-center justify-between rounded-2xl border border-amber-400/20 bg-white/5 px-3.5 py-3"
                        >
                          <span className="font-bold text-amber-300">{row.rank}</span>
                          <span className="text-slate-200">{row.reward}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Bottom Bar: My Family Rank */}
              <div className="shrink-0 border-t border-amber-400/40 bg-[#2C1A0B]/95 px-4 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] text-white backdrop-blur-md">
                {myFamily ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-6 text-center font-mono text-sm font-black text-amber-300 tabular-nums">
                        {myFamilyRank ?? '- -'}
                      </span>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/60 bg-amber-500/20 text-amber-300">
                        <Crown className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p
                            className={`truncate font-display text-sm font-extrabold ${getFamilyNameColorClass(
                              myFamily.nameColor,
                              myFamily.name
                            )}`}
                          >
                            {myFamily.name}
                          </p>
                          <span
                            className={`rounded border px-1.5 py-0 font-mono text-[9px] font-black ${getFamilyBadgeClass(
                              myFamily.nameColor,
                              myFamily.name
                            )}`}
                          >
                            {myFamily.tag}
                          </span>
                        </div>
                        <p className="text-[10px] text-amber-100/70">
                          Lv.{myFamily.level} · {myFamily.members.length} Members
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                      EXP {formatMillionLabel(myFamily.points)}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-amber-100/80">Not in a Family yet</span>
                    <button
                      type="button"
                      onClick={onOpenFamilyManage}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3.5 text-xs font-black text-amber-950"
                    >
                      <Flame className="h-3.5 w-3.5" />
                      <span>Join or Create Family</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Inline Bind CP / BestFriend Sheet */}
        <AnimatePresence>
          {showBindModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowBindModal(false)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
            >
              <motion.div
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 30, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-t-3xl bg-[#13092D] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-pink-400" />
                    <h3 className="font-display text-base font-extrabold">
                      Bind CP / Best Friend
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBindModal(false)}
                    aria-label="Close bind modal"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleBindSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {(['CP', 'Best Friend'] as const).map((rel) => (
                      <button
                        key={rel}
                        type="button"
                        onClick={() => setBindRelation(rel)}
                        className={`min-h-[38px] rounded-xl border text-xs font-bold ${
                          bindRelation === rel
                            ? 'border-pink-400 bg-pink-500/20 text-pink-200'
                            : 'border-white/10 bg-white/5 text-slate-300'
                        }`}
                      >
                        {rel}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label htmlFor="cp-bind-uid" className="mb-1 block text-xs text-slate-300">
                      Partner UID
                    </label>
                    <input
                      id="cp-bind-uid"
                      type="text"
                      value={bindUidInput}
                      onChange={(e) => {
                        setBindUidInput(e.target.value);
                        setBindError('');
                      }}
                      placeholder="Enter UID (e.g. 2481930)"
                      className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0D0620] px-3 font-mono text-sm text-white focus:border-pink-400 focus:outline-none"
                    />
                    {bindError && <p className="mt-1 text-xs text-rose-400">{bindError}</p>}
                  </div>

                  {cpBindCandidates.length > 0 && (
                    <div className="max-h-36 space-y-1.5 overflow-y-auto">
                      {cpBindCandidates.slice(0, 5).map((cand) => (
                        <button
                          key={cand.uid}
                          type="button"
                          onClick={() => setBindUidInput(cand.uid)}
                          className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-xs hover:bg-white/10"
                        >
                          <div className="flex items-center gap-2">
                            <AvatarBadge name={cand.name} avatarId={cand.avatar} size="xs" />
                            <span className="font-bold text-white">{cand.name}</span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400">UID {cand.uid}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-xs font-extrabold text-white shadow-lg"
                  >
                    <Heart className="h-4 w-4 fill-white" />
                    <span>Bind as {bindRelation}</span>
                  </button>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}
