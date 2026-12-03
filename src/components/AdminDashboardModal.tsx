import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  DollarSign,
  Download,
  Edit3,
  Eye,
  Gem,
  Gift,
  Hand,
  History,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Mic,
  MicOff,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  UserX,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  AdminActivityEntry,
  AdminPermission,
  AdminRecord,
  AdminRole,
  BanHistoryRecord,
  FraudAlertItem,
  GiftAnimationStyle,
  GiftItem,
  HostSalaryRecord,
  LoginActivityRecord,
  ModerationReport,
  PresenceRecord,
  RechargePackageItem,
  RechargeRecord,
  UidDirectoryEntry,
  UserProfile,
  VoiceRoom,
} from '../types';
import {
  ALL_ADMIN_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  deriveFakeAndSpamAlerts,
  deriveFraudAlerts,
  exportRowsToCsv,
} from '../utils/adminStorage';
import { OFFICIAL_RECHARGE_UID } from '../utils/storage';
import { formatMillionLabel, getVipBadgeClass } from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';
import { RevenueCharts, RevenuePeriod, RevenueSeriesPoint } from './admin/RevenueCharts';

export type AdminSection =
  | 'dashboard'
  | 'users'
  | 'admins'
  | 'rooms'
  | 'hosts'
  | 'finance'
  | 'gifts'
  | 'security';

interface AdminDashboardModalProps {
  isOpen: boolean;
  user: UserProfile;
  directory: UidDirectoryEntry[];
  rooms: VoiceRoom[];
  presenceByUid: Record<string, PresenceRecord>;
  rechargeHistory: RechargeRecord[];
  reports: ModerationReport[];
  adminRecords: AdminRecord[];
  adminActivities: AdminActivityEntry[];
  rechargePackages: RechargePackageItem[];
  hostSalaries: HostSalaryRecord[];
  managedGifts: GiftItem[];
  banHistory: BanHistoryRecord[];
  loginActivity: LoginActivityRecord[];
  dismissedFraudIds: string[];
  onClose: () => void;
  onToggleCoinSeller: (uid: string) => void;
  onToggleVerifyUser: (uid: string) => void;
  onToggleBlockUser: (uid: string, reason?: string) => void;
  onToggleBanUser: (uid: string, reason?: string) => void;
  onToggleMuteUser: (uid: string, reason?: string, duration?: string) => void;
  onToggleSuspendUser: (uid: string, reason?: string, duration?: string) => void;
  onKickUser: (uid: string, roomId?: string, reason?: string) => void;
  onAdjustUserBalance: (uid: string, deltaCoins: number, deltaDiamonds: number, note: string) => void;
  onAddAdmin: (payload: {
    uid: string;
    name: string;
    role: AdminRole;
    permissions: AdminPermission[];
  }) => { ok: boolean; message: string };
  onRemoveAdmin: (uid: string) => { ok: boolean; message: string };
  onUpdateAdminPermissions: (uid: string, permissions: AdminPermission[]) => void;
  onCloseRoom: (roomId: string) => void;
  onDeleteRoom: (roomId: string) => void;
  onToggleRoomModerator: (roomId: string, targetUid: string, targetName?: string) => void;
  onMuteRoomSeat: (roomId: string, seatNumber: number) => void;
  onKickRoomSeat: (roomId: string, seatNumber: number) => void;
  onSavePackage: (pkg: RechargePackageItem) => void;
  onTogglePackageActive: (pkgId: string) => void;
  onProcessHostSalary: (salaryId: string, nextStatus: 'approved' | 'paid') => void;
  onAddGift: (gift: Omit<GiftItem, 'id'>) => void;
  onUpdateGift: (gift: GiftItem) => void;
  onDeleteGift: (giftId: string) => void;
  onResolveReport: (
    reportId: string,
    action?: 'resolve' | 'block' | 'ban' | 'mute' | 'kick' | 'suspend' | 'close_room' | 'delete_room'
  ) => void;
  onHandleFraudAlert: (
    alert: FraudAlertItem,
    action: 'dismiss' | 'ban' | 'mute' | 'kick' | 'suspend'
  ) => void;
}

const NAV_ITEMS: {
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  requiredPerm?: AdminPermission;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'User Management', icon: Users, requiredPerm: 'manage_users' },
  { id: 'rooms', label: 'Voice Rooms', icon: Radio, requiredPerm: 'manage_rooms' },
  { id: 'hosts', label: 'Host Performance', icon: TrendingUp, requiredPerm: 'manage_rooms' },
  { id: 'security', label: 'Moderation Center', icon: ShieldAlert, requiredPerm: 'manage_security' },
  { id: 'admins', label: 'Admin Management', icon: ShieldCheck, requiredPerm: 'manage_admins' },
  { id: 'finance', label: 'Finance Management', icon: Wallet, requiredPerm: 'manage_finance' },
  { id: 'gifts', label: 'Gift Management', icon: Gift, requiredPerm: 'manage_gifts' },
];

const GIFT_CATEGORY_OPTIONS: GiftItem['category'][] = ['normal', 'events', 'rebate', 'lucky', 'cp'];
const GIFT_BADGE_OPTIONS: NonNullable<GiftItem['badgeType']>[] = ['star', '3d', 'music', '3d-music'];
const GIFT_ANIMATION_OPTIONS: { id: GiftAnimationStyle; label: string }[] = [
  { id: 'sparkles', label: 'Golden Sparkles' },
  { id: 'fireworks', label: 'Fireworks Burst' },
  { id: 'royal-entrance', label: '3D Royal Entrance' },
  { id: 'lucky-spin', label: 'Lucky Multiplier Spin' },
  { id: 'heart-burst', label: 'CP Heart Cascade' },
];

const GIFT_GRADIENT_PRESETS = [
  { label: 'Gold Obsidian', value: 'from-amber-400 via-yellow-300 to-orange-500' },
  { label: 'Royal Rose', value: 'from-pink-500 via-purple-500 to-amber-400' },
  { label: 'Emerald Cyan', value: 'from-emerald-400 via-teal-400 to-cyan-500' },
  { label: 'Crimson Crown', value: 'from-rose-500 via-red-500 to-amber-400' },
];

export function AdminDashboardModal({
  isOpen,
  user,
  directory,
  rooms,
  presenceByUid,
  rechargeHistory,
  reports,
  adminRecords,
  adminActivities,
  rechargePackages,
  hostSalaries,
  managedGifts,
  banHistory,
  loginActivity,
  dismissedFraudIds,
  onClose,
  onToggleCoinSeller,
  onToggleVerifyUser,
  onToggleBlockUser,
  onToggleBanUser,
  onToggleMuteUser,
  onToggleSuspendUser,
  onKickUser,
  onAdjustUserBalance,
  onAddAdmin,
  onRemoveAdmin,
  onUpdateAdminPermissions,
  onCloseRoom,
  onDeleteRoom,
  onToggleRoomModerator,
  onMuteRoomSeat,
  onKickRoomSeat,
  onSavePackage,
  onTogglePackageActive,
  onProcessHostSalary,
  onAddGift,
  onUpdateGift,
  onDeleteGift,
  onResolveReport,
  onHandleFraudAlert,
}: AdminDashboardModalProps) {
  const isSuperAdmin = user.uid === OFFICIAL_RECHARGE_UID;
  const currentAdminRecord = useMemo(
    () => adminRecords.find((a) => a.uid === user.uid) || null,
    [adminRecords, user.uid]
  );
  const hasPerm = (perm?: AdminPermission) => {
    if (!perm) return true;
    if (isSuperAdmin) return true;
    return Boolean(currentAdminRecord?.permissions.includes(perm));
  };
  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => hasPerm(item.requiredPerm)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSuperAdmin, currentAdminRecord]
  );

  const [section, setSection] = useState<AdminSection>('dashboard');
  const activeSection = visibleNavItems.some((i) => i.id === section) ? section : 'dashboard';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Dashboard revenue period
  const [revPeriod, setRevPeriod] = useState<RevenuePeriod>('daily');

  // Users tab state
  const [userFilter, setUserFilter] = useState<
    'all' | 'online' | 'verified' | 'muted' | 'suspended' | 'blocked' | 'banned'
  >('all');
  const [selectedUserUid, setSelectedUserUid] = useState<string | null>(null);
  const [coinAdjustInput, setCoinAdjustInput] = useState('1000000');
  const [diamondAdjustInput, setDiamondAdjustInput] = useState('0');
  const [adjustNote, setAdjustNote] = useState('Admin adjustment');
  const [banReasonInput, setBanReasonInput] = useState('Policy violation');
  const [suspendDurationInput, setSuspendDurationInput] = useState('7 Days');

  // Admins tab state
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('Moderator');
  const [newAdminPerms, setNewAdminPerms] = useState<AdminPermission[]>(
    DEFAULT_ROLE_PERMISSIONS.Moderator
  );
  const [adminFeedback, setAdminFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Rooms & Hosts tab state
  const [roomFilter, setRoomFilter] = useState<'live' | 'all'>('live');
  const [monitoredRoomId, setMonitoredRoomId] = useState<string | null>(null);
  const [newRoomModUid, setNewRoomModUid] = useState('');
  const [hostFilter, setHostFilter] = useState<'all' | 'live' | 'top'>('all');

  // Finance tab state
  const [financeTab, setFinanceTab] = useState<'packages' | 'salaries' | 'payments'>('packages');
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgLabel, setPkgLabel] = useState('');
  const [pkgCoins, setPkgCoins] = useState('10000000');
  const [pkgBonus, setPkgBonus] = useState('500000');
  const [pkgPriceUsd, setPkgPriceUsd] = useState('10');
  const [pkgPopular, setPkgPopular] = useState(false);

  // Gifts tab state
  const [giftCatFilter, setGiftCatFilter] = useState<'all' | GiftItem['category']>('all');
  const [editingGiftId, setEditingGiftId] = useState<string | null>(null);
  const [giftName, setGiftName] = useState('');
  const [giftTag, setGiftTag] = useState('VIP');
  const [giftCoins, setGiftCoins] = useState('5000');
  const [giftEmoji, setGiftEmoji] = useState('👑');
  const [giftCategory, setGiftCategory] = useState<GiftItem['category']>('normal');
  const [giftBadge, setGiftBadge] = useState<NonNullable<GiftItem['badgeType']>>('3d');
  const [giftAnim, setGiftAnim] = useState<GiftAnimationStyle>('royal-entrance');
  const [giftGradient, setGiftGradient] = useState(GIFT_GRADIENT_PRESETS[0].value);
  const [previewGift, setPreviewGift] = useState<GiftItem | null>(null);

  // Security & Moderation Center tab state
  const [securityTab, setSecurityTab] = useState<
    'restrictions' | 'user_reports' | 'room_reports' | 'spam' | 'fraud' | 'bans' | 'logins'
  >('restrictions');
  const [restrictionFilter, setRestrictionFilter] = useState<
    'all' | 'suspended' | 'banned' | 'muted' | 'blocked'
  >('all');

  const notify = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2600);
  };

  // Merged unified user directory ensuring active user is always represented
  const allUsers = useMemo(() => {
    const map = new Map<string, UidDirectoryEntry>();
    directory.forEach((entry) => map.set(entry.uid, entry));
    if (!map.has(user.uid)) {
      map.set(user.uid, {
        uid: user.uid,
        authUid: user.authUid,
        name: user.name,
        avatar: user.avatar,
        coins: user.coins,
        diamonds: user.diamonds,
        gems: user.gems,
        charm: user.charm,
        totalRecharged: user.totalRecharged,
        vipLevel: user.vipLevel,
        level: user.level,
        email: user.email,
        country: user.country,
        language: user.language,
        isCoinSeller: user.isCoinSeller,
        isVerified: user.isVerified,
        isBlocked: user.isBlocked,
        isBanned: user.isBanned,
        isMuted: user.isMuted,
        isSuspended: user.isSuspended,
        suspendReason: user.suspendReason,
        suspendUntil: user.suspendUntil,
        banReason: user.banReason,
        createdAt: user.createdAt,
      });
    }
    return Array.from(map.values());
  }, [directory, user, refreshTick]);

  const onlineUidsSet = useMemo(() => {
    const set = new Set<string>();
    set.add(user.uid);
    Object.values(presenceByUid).forEach((p) => {
      if (p.online) set.add(p.uid);
    });
    rooms.forEach((r) => {
      if (r.isLive) {
        if (r.hostUid) set.add(r.hostUid);
        r.seats.forEach((s) => {
          if (s.occupantUid) set.add(s.occupantUid);
        });
      }
    });
    return set;
  }, [presenceByUid, rooms, user.uid]);

  const activeUsersCount = useMemo(() => {
    return allUsers.filter(
      (u) => !u.isBanned && !u.isSuspended && ((u.totalRecharged ?? 0) > 0 || (u.charm ?? 0) > 0 || onlineUidsSet.has(u.uid))
    ).length;
  }, [allUsers, onlineUidsSet]);

  const liveRooms = useMemo(() => rooms.filter((r) => r.isLive), [rooms]);

  const activeHostsCount = useMemo(() => {
    const hosts = new Set<string>();
    liveRooms.forEach((r) => {
      hosts.add(r.hostUid || r.hostId);
    });
    return hosts.size;
  }, [liveRooms]);

  const restrictedCounts = useMemo(() => {
    return {
      suspended: allUsers.filter((u) => u.isSuspended).length,
      banned: allUsers.filter((u) => u.isBanned).length,
      muted: allUsers.filter((u) => u.isMuted).length,
      blocked: allUsers.filter((u) => u.isBlocked).length,
    };
  }, [allUsers]);

  const registrationStats = useMemo(() => {
    const now = Date.now();
    const dayMs = 86_400_000;
    let today = 0;
    let week = 0;
    let month = 0;
    allUsers.forEach((u) => {
      if (!u.createdAt) {
        month += 1;
        return;
      }
      const parsed = Date.parse(u.createdAt);
      if (Number.isNaN(parsed)) {
        month += 1;
        return;
      }
      const diff = now - parsed;
      if (diff <= dayMs) today += 1;
      if (diff <= 7 * dayMs) week += 1;
      if (diff <= 30 * dayMs) month += 1;
    });
    return { today, week, month, total: allUsers.length };
  }, [allUsers]);

  const hostPerformanceList = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    const rows = rooms.map((r) => {
      const occupiedMics = r.seats.filter((s) => Boolean(s.occupantId)).length;
      const roomCharm = Object.values(r.participantCharms ?? {}).reduce((a, b) => a + b, 0);
      const seatCharm = r.seats.reduce((a, s) => a + (s.charm ?? 0), 0);
      const dirUser = allUsers.find((u) => u.uid === r.hostUid);
      const charmEarned = Math.max(dirUser?.charm ?? 0, roomCharm + seatCharm);
      const giftsCount = r.messages.filter((m) => m.type === 'gift').length;
      return {
        roomId: r.id,
        roomName: r.name,
        topic: r.topic,
        country: r.country || 'Global',
        hostUid: r.hostUid,
        hostName: r.hostName,
        hostAvatar: r.hostAvatar,
        hostVipLevel: r.hostVipLevel ?? 0,
        isLive: r.isLive,
        occupiedMics,
        listenersCount: r.listenersCount,
        messagesCount: r.messages.length,
        giftsCount,
        charmEarned,
        modCount: r.adminIds.length,
        isSuspended: Boolean(dirUser?.isSuspended),
        isMuted: Boolean(dirUser?.isMuted),
      };
    });
    return rows
      .filter((row) => {
        if (hostFilter === 'live' && !row.isLive) return false;
        if (hostFilter === 'top' && row.charmEarned <= 0 && row.listenersCount <= 1) return false;
        if (!q) return true;
        return (
          row.hostName.toLowerCase().includes(q) ||
          row.hostUid.toLowerCase().includes(q) ||
          row.roomName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.isLive) - Number(a.isLive) || b.charmEarned - a.charmEarned || b.listenersCount - a.listenersCount);
  }, [rooms, allUsers, hostFilter, globalSearch]);

  const totalCoinsCirculation = useMemo(
    () => allUsers.reduce((acc, u) => acc + (u.coins || 0), 0),
    [allUsers]
  );
  const totalDiamondsCirculation = useMemo(
    () => allUsers.reduce((acc, u) => acc + (u.diamonds || 0), 0),
    [allUsers]
  );

  const totalRechargeCoins = useMemo(
    () => rechargeHistory.reduce((acc, r) => acc + (r.amount || 0), 0),
    [rechargeHistory]
  );

  // Earnings strictly start at 0 and only reflect real recharge/income transactions
  const totalIncomeUsd = useMemo(() => {
    if (totalRechargeCoins <= 0) return 0;
    return Math.round(totalRechargeCoins / 1_000_000);
  }, [totalRechargeCoins]);

  const revenueSeries = useMemo<RevenueSeriesPoint[]>(() => {
    const labels =
      revPeriod === 'daily'
        ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today']
        : revPeriod === 'weekly'
          ? ['W-5', 'W-4', 'W-3', 'W-2', 'W-1', 'Current']
          : ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];

    return labels.map((label, idx) => {
      const isCurrentBucket = idx === labels.length - 1;
      const coinsVolume = isCurrentBucket ? totalRechargeCoins : 0;
      const usdEstimate = isCurrentBucket ? totalIncomeUsd : 0;
      const transactions = isCurrentBucket ? rechargeHistory.length : 0;
      return {
        label,
        coinsVolume,
        usdEstimate,
        transactions,
      };
    });
  }, [revPeriod, rechargeHistory.length, totalRechargeCoins, totalIncomeUsd]);

  const fraudAlerts = useMemo(
    () =>
      deriveFraudAlerts({
        directory: allUsers,
        rechargeHistory,
        loginActivity,
        dismissedIds: dismissedFraudIds,
      }),
    [allUsers, rechargeHistory, loginActivity, dismissedFraudIds]
  );

  const fakeAndSpamAlerts = useMemo(
    () =>
      deriveFakeAndSpamAlerts({
        directory: allUsers,
        rooms,
        dismissedIds: dismissedFraudIds,
      }),
    [allUsers, rooms, dismissedFraudIds]
  );

  const openReportsCount = reports.filter((r) => r.status === 'open').length;
  const openFraudCount = fraudAlerts.filter((f) => f.status === 'open').length;
  const openSpamCount = fakeAndSpamAlerts.filter((f) => f.status === 'open').length;

  // Filtered users
  const filteredUsers = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (userFilter === 'online' && !onlineUidsSet.has(u.uid)) return false;
      if (userFilter === 'verified' && !u.isVerified) return false;
      if (userFilter === 'muted' && !u.isMuted) return false;
      if (userFilter === 'suspended' && !u.isSuspended) return false;
      if (userFilter === 'blocked' && !u.isBlocked) return false;
      if (userFilter === 'banned' && !u.isBanned) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, userFilter, globalSearch, onlineUidsSet]);

  const selectedUser = useMemo(
    () => allUsers.find((u) => u.uid === selectedUserUid) || null,
    [allUsers, selectedUserUid]
  );

  // Filtered rooms
  const filteredRooms = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      if (roomFilter === 'live' && !r.isLive) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.hostName.toLowerCase().includes(q) ||
        r.hostUid.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
  }, [rooms, roomFilter, globalSearch]);

  const monitoredRoom = useMemo(
    () => rooms.find((r) => r.id === monitoredRoomId) || null,
    [rooms, monitoredRoomId]
  );

  // Computed Host Salaries merged with hosts who have earned real charm
  const mergedHostSalaries = useMemo(() => {
    const map = new Map<string, HostSalaryRecord>();
    hostSalaries.forEach((s) => map.set(s.hostUid, s));
    rooms.forEach((r) => {
      if (!r.hostUid) return;
      const roomCharm = Object.values(r.participantCharms ?? {}).reduce((a, b) => a + b, 0);
      const seatCharm = r.seats.reduce((a, s) => a + (s.charm ?? 0), 0);
      const dirUser = allUsers.find((u) => u.uid === r.hostUid);
      const totalCharm = Math.max(dirUser?.charm ?? 0, roomCharm + seatCharm, 0);
      if (totalCharm > 0 && !map.has(r.hostUid)) {
        const salaryCoins = Math.round(totalCharm * 0.15);
        map.set(r.hostUid, {
          id: `sal-${r.hostUid}`,
          hostUid: r.hostUid,
          hostName: r.hostName,
          avatar: r.hostAvatar,
          period: 'Current Cycle',
          charmEarned: totalCharm,
          liveMinutes: r.isLive ? 60 : 0,
          salaryCoins,
          salaryUsd: Math.round(salaryCoins / 100_000),
          status: 'pending',
        });
      }
    });
    return Array.from(map.values());
  }, [hostSalaries, rooms, allUsers]);

  const filteredGifts = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return managedGifts.filter((g) => {
      if (giftCatFilter !== 'all' && g.category !== giftCatFilter) return false;
      if (!q) return true;
      return g.name.toLowerCase().includes(q) || g.urduTag.toLowerCase().includes(q);
    });
  }, [managedGifts, giftCatFilter, globalSearch]);

  const userReports = useMemo(
    () => reports.filter((r) => r.targetType === 'user'),
    [reports]
  );
  const roomReports = useMemo(
    () => reports.filter((r) => r.targetType === 'room'),
    [reports]
  );

  const handleExportCurrentCsv = () => {
    if (activeSection === 'users') {
      exportRowsToCsv(
        'aurevo-users.csv',
        ['UID', 'Name', 'Email', 'Coins', 'Diamonds', 'VIP', 'Verified', 'Muted', 'Suspended', 'Blocked', 'Banned'],
        filteredUsers.map((u) => [
          u.uid,
          u.name,
          u.email || '',
          u.coins,
          u.diamonds || 0,
          u.vipLevel || 0,
          Boolean(u.isVerified),
          Boolean(u.isMuted),
          Boolean(u.isSuspended),
          Boolean(u.isBlocked),
          Boolean(u.isBanned),
        ])
      );
      notify('Exported Users CSV');
      return;
    }
    if (activeSection === 'rooms' || activeSection === 'hosts') {
      exportRowsToCsv(
        'aurevo-rooms.csv',
        ['RoomID', 'Name', 'HostName', 'HostUID', 'Live', 'Listeners', 'Moderators', 'Country'],
        filteredRooms.map((r) => [
          r.id,
          r.name,
          r.hostName,
          r.hostUid,
          r.isLive,
          r.listenersCount,
          (r.adminIds || []).length,
          r.country || 'Global',
        ])
      );
      notify(activeSection === 'hosts' ? 'Exported Host Rooms CSV' : 'Exported Rooms CSV');
      return;
    }
    if (activeSection === 'security') {
      exportRowsToCsv(
        'aurevo-moderation-history.csv',
        ['ID', 'TargetUID', 'TargetName', 'Action', 'Reason', 'Duration', 'AdminUID', 'Time'],
        banHistory.map((b) => [
          b.id,
          b.targetUid,
          b.targetName,
          b.action,
          b.reason,
          b.duration || '',
          b.adminUid,
          b.createdAt,
        ])
      );
      notify('Exported Moderation History CSV');
      return;
    }
    if (hasPerm('manage_finance')) {
      exportRowsToCsv(
        'aurevo-finance-payments.csv',
        ['ID', 'FromUID', 'ToUID', 'ToName', 'Amount', 'Type', 'Time'],
        rechargeHistory.map((r) => [
          r.id,
          r.fromUid,
          r.toUid,
          r.toName,
          r.amount,
          r.creditType || 'recharge',
          r.time,
        ])
      );
      notify('Exported Financial Report CSV');
      return;
    }
    exportRowsToCsv(
      'aurevo-users-summary.csv',
      ['UID', 'Name', 'Verified', 'Muted', 'Suspended', 'Blocked', 'Banned'],
      filteredUsers.map((u) => [
        u.uid,
        u.name,
        Boolean(u.isVerified),
        Boolean(u.isMuted),
        Boolean(u.isSuspended),
        Boolean(u.isBlocked),
        Boolean(u.isBanned),
      ])
    );
    notify('Exported Users Summary CSV');
  };

  const handleCreateAdminSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanUid = newAdminUid.trim();
    if (!cleanUid) {
      setAdminFeedback({ ok: false, text: 'Enter or select a valid UID.' });
      return;
    }
    const dirMatch = allUsers.find((u) => u.uid === cleanUid);
    const res = onAddAdmin({
      uid: cleanUid,
      name: newAdminName.trim() || dirMatch?.name || `Admin ${cleanUid}`,
      role: newAdminRole,
      permissions: newAdminPerms,
    });
    setAdminFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setNewAdminUid('');
      setNewAdminName('');
      notify(res.message);
    }
  };

  const handlePackageFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    const coins = Math.max(100_000, Math.floor(Number(pkgCoins) || 0));
    const bonusCoins = Math.max(0, Math.floor(Number(pkgBonus) || 0));
    const priceUsd = Math.max(1, Number(pkgPriceUsd) || 1);
    const pkg: RechargePackageItem = {
      id: editingPkgId || `pkg-${Date.now()}`,
      name: pkgName.trim() || `${formatMillionLabel(coins)} Pack`,
      label: pkgLabel.trim() || formatMillionLabel(coins),
      coins,
      bonusCoins,
      priceUsd,
      popular: pkgPopular,
      active: true,
    };
    onSavePackage(pkg);
    setEditingPkgId(null);
    setPkgName('');
    setPkgLabel('');
    setPkgCoins('10000000');
    setPkgBonus('500000');
    setPkgPriceUsd('10');
    setPkgPopular(false);
    notify(editingPkgId ? 'Package updated' : 'Recharge package added');
  };

  const handleGiftFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    const coins = Math.max(1, Math.floor(Number(giftCoins) || 100));
    if (editingGiftId) {
      const existing = managedGifts.find((g) => g.id === editingGiftId);
      if (existing) {
        onUpdateGift({
          ...existing,
          name: giftName.trim() || existing.name,
          urduTag: giftTag.trim() || existing.urduTag,
          coins,
          emoji: giftEmoji.trim() || existing.emoji,
          category: giftCategory,
          badgeType: giftBadge,
          animationStyle: giftAnim,
          accentGradient: giftGradient,
        });
        notify(`Updated gift: ${giftName || existing.name}`);
      }
      setEditingGiftId(null);
    } else {
      onAddGift({
        name: giftName.trim() || 'Royal Aurevo Gift',
        urduTag: giftTag.trim() || 'VIP',
        coins,
        emoji: giftEmoji.trim() || '👑',
        category: giftCategory,
        badgeType: giftBadge,
        animationStyle: giftAnim,
        accentGradient: giftGradient,
        isActive: true,
      });
      notify(`Added gift: ${giftName || 'Royal Aurevo Gift'}`);
    }
    setGiftName('');
    setGiftTag('VIP');
    setGiftCoins('5000');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex bg-[#0B0C10] text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#101218] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/[0.08] px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#F5CF74] to-[#C8942B] text-[#151003]">
            <Crown className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-extrabold tracking-wide text-white">
              AUREVO <span className="text-[#F5CF74]">ADMIN</span>
            </p>
            <p className="truncate text-[11px] text-slate-400">
              {isSuperAdmin ? 'Super Admin · Root' : `${currentAdminRecord?.role || 'Moderator'} Panel`}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const badge =
              item.id === 'security' && openReportsCount + openFraudCount + openSpamCount > 0
                ? openReportsCount + openFraudCount + openSpamCount
                : item.id === 'rooms' && liveRooms.length > 0
                  ? liveRooms.length
                  : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#F5CF74]/15 text-[#F5CF74]'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {badge !== null && (
                  <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-200 tabular-nums">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/[0.08] p-4">
          <div className="flex items-center gap-2.5">
            <AvatarBadge name={user.name} avatarId={user.avatar} size="xs" vipLevel={user.vipLevel ?? 0} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{user.name}</p>
              <p className="font-mono text-[10px] text-slate-400">
                UID {user.uid} · {isSuperAdmin ? 'Super Admin' : currentAdminRecord?.role || 'Admin'}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-50 bg-black/70 lg:hidden"
          >
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-64 flex-col border-r border-white/10 bg-[#101218]"
            >
              <div className="flex h-14 items-center justify-between border-b border-white/[0.08] px-4">
                <span className="font-display text-sm font-extrabold text-[#F5CF74]">
                  AUREVO ADMIN
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 p-3">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-xs font-semibold ${
                        active
                          ? 'bg-[#F5CF74]/15 text-[#F5CF74]'
                          : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#101218] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold text-white sm:text-lg">
                {visibleNavItems.find((i) => i.id === activeSection)?.label || 'Dashboard'}
              </h1>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                {allUsers.length} registered users · {liveRooms.length} live rooms · {openReportsCount + openSpamCount} open alerts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search UID, room, gift..."
                className="h-9 w-56 rounded-lg border border-white/10 bg-[#0B0C10] pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#F5CF74] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setRefreshTick((t) => t + 1);
                notify('Dashboard metrics refreshed');
              }}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportCurrentCsv}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 text-xs font-semibold text-[#F5CF74] hover:bg-amber-400/20"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Console"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-rose-500/20 hover:text-rose-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Body */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-7xl space-y-6">
            {/* Mobile Quick Search */}
            <div className="relative md:hidden">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search UID, room, gift..."
                className="h-10 w-full rounded-lg border border-white/10 bg-[#13151C] pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#F5CF74] focus:outline-none"
              />
            </div>

            {toastMsg && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
                <span>{toastMsg}</span>
                <button type="button" onClick={() => setToastMsg(null)} className="text-emerald-200">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* ==================== 1. DASHBOARD ==================== */}
            {activeSection === 'dashboard' && (
              <div className="space-y-6">
                {/* Core KPI Cards */}
                <div
                  className={`grid grid-cols-2 gap-3 sm:grid-cols-4 ${
                    hasPerm('manage_finance') ? 'xl:grid-cols-6' : 'xl:grid-cols-4'
                  }`}
                >
                  {[
                    {
                      label: 'Online Users',
                      value: onlineUidsSet.size.toLocaleString(),
                      sub: 'Active right now',
                      icon: Activity,
                      tone: 'text-emerald-400',
                    },
                    {
                      label: 'Active Users',
                      value: activeUsersCount.toLocaleString(),
                      sub: `${allUsers.filter((u) => !u.isVerified).length} unverified`,
                      icon: UserCheck,
                      tone: 'text-sky-400',
                    },
                    {
                      label: 'Registered Users',
                      value: allUsers.length.toLocaleString(),
                      sub: `${allUsers.filter((u) => u.isVerified).length} verified`,
                      icon: Users,
                      tone: 'text-white',
                    },
                    {
                      label: 'Active Voice Rooms',
                      value: liveRooms.length.toLocaleString(),
                      sub: `${rooms.length} total · ${activeHostsCount} hosts`,
                      icon: Radio,
                      tone: 'text-[#F5CF74]',
                    },
                    ...(hasPerm('manage_finance')
                      ? [
                          {
                            label: 'Active Hosts',
                            value: activeHostsCount.toLocaleString(),
                            sub: 'Hosting live stages',
                            icon: Mic,
                            tone: 'text-[#F5CF74]',
                          },
                          {
                            label: 'Total Income',
                            value: `$${totalIncomeUsd.toLocaleString()}`,
                            sub: `${formatMillionLabel(totalRechargeCoins)} volume`,
                            icon: DollarSign,
                            tone: 'text-emerald-400',
                          },
                        ]
                      : []),
                  ].map((kpi) => {
                    const Icon = kpi.icon;
                    return (
                      <div
                        key={kpi.label}
                        className="rounded-xl border border-white/[0.08] bg-[#13151C] p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-slate-400">{kpi.label}</span>
                          <Icon className="h-4 w-4 text-slate-500" />
                        </div>
                        <p className={`mt-2 font-mono text-2xl font-bold tabular-nums ${kpi.tone}`}>
                          {kpi.value}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">{kpi.sub}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Registrations Breakdown + Restrictions Summary (Moderation Overview) */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">New Registrations</h3>
                      {hasPerm('manage_users') && (
                        <button
                          type="button"
                          onClick={() => setSection('users')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5CF74] hover:underline"
                        >
                          <span>All Users</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-white/[0.06] text-xs">
                      {[
                        { label: 'Today', val: registrationStats.today, color: 'text-emerald-400' },
                        { label: 'This Week', val: registrationStats.week, color: 'text-sky-400' },
                        { label: 'This Month', val: registrationStats.month, color: 'text-[#F5CF74]' },
                        { label: 'Total Registered', val: registrationStats.total, color: 'text-white' },
                      ].map((row) => (
                        <div key={row.label} className="flex items-center justify-between py-2.5">
                          <span className="text-slate-300">{row.label}</span>
                          <span className={`font-mono font-bold tabular-nums ${row.color}`}>
                            {row.val.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">Restrictions Summary</h3>
                      {hasPerm('manage_security') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSection('security');
                            setSecurityTab('restrictions');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5CF74] hover:underline"
                        >
                          <span>Moderation Center</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-white/[0.06] text-xs">
                      {[
                        {
                          label: 'Suspended Accounts',
                          val: restrictedCounts.suspended,
                          color: 'text-rose-400',
                          filter: 'suspended' as const,
                        },
                        {
                          label: 'Banned Accounts',
                          val: restrictedCounts.banned,
                          color: 'text-rose-300',
                          filter: 'banned' as const,
                        },
                        {
                          label: 'Muted / Gagged Users',
                          val: restrictedCounts.muted,
                          color: 'text-amber-300',
                          filter: 'muted' as const,
                        },
                        {
                          label: 'Blocked Accounts',
                          val: restrictedCounts.blocked,
                          color: 'text-slate-300',
                          filter: 'blocked' as const,
                        },
                      ].map((row) => (
                        <button
                          key={row.label}
                          type="button"
                          onClick={() => {
                            if (hasPerm('manage_security')) {
                              setSection('security');
                              setSecurityTab('restrictions');
                              setRestrictionFilter(row.filter);
                            }
                          }}
                          className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:bg-white/[0.02]"
                        >
                          <span className="text-slate-300">{row.label}</span>
                          <span className={`font-mono font-bold tabular-nums ${row.color}`}>
                            {row.val}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Active Voice Rooms (Live) — Horizontal Occupancy Bars */}
                <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-white">Active Voice Rooms (Live)</h3>
                      <p className="text-[11px] text-slate-400">
                        Real-time room listener &amp; mic occupancy — click any room to monitor
                      </p>
                    </div>
                    {hasPerm('manage_rooms') && (
                      <button
                        type="button"
                        onClick={() => setSection('rooms')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5CF74] hover:underline"
                      >
                        <span>Manage Rooms</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {liveRooms.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">
                      No voice rooms are live right now.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {(() => {
                        const maxOccupancy = Math.max(
                          ...liveRooms.map((r) => Math.max(r.listenersCount, r.seats.filter((s) => s.occupantId).length)),
                          1
                        );
                        return liveRooms.slice(0, 8).map((r) => {
                          const occupied = r.seats.filter((s) => Boolean(s.occupantId)).length;
                          const loadVal = Math.max(r.listenersCount, occupied);
                          const pct = Math.max(6, Math.round((loadVal / maxOccupancy) * 100));
                          return (
                            <div
                              key={r.id}
                              onClick={() => {
                                if (hasPerm('manage_rooms')) {
                                  setSection('rooms');
                                  setMonitoredRoomId(r.id);
                                }
                              }}
                              className="group cursor-pointer space-y-1.5 rounded-lg border border-white/[0.05] bg-[#0B0C10]/70 p-2.5 transition-colors hover:border-[#F5CF74]/40"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="inline-flex h-5 min-w-[24px] items-center justify-center rounded bg-sky-500/20 px-1.5 font-mono text-[10px] font-bold text-sky-300 tabular-nums">
                                    {loadVal}
                                  </span>
                                  <span className="truncate font-semibold text-white group-hover:text-[#F5CF74]">
                                    #{r.name}
                                  </span>
                                  <span className="hidden text-[11px] text-slate-400 sm:inline">
                                    · Host {r.hostName} ({occupied}/16 mics)
                                  </span>
                                </div>
                                <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                                  {loadVal} users
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-sky-500 via-[#F5CF74] to-amber-400 transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  )}
                </div>

                {/* Financial Revenue Analytics Chart (Only visible with manage_finance) */}
                {hasPerm('manage_finance') && (
                  <>
                    <RevenueCharts
                      period={revPeriod}
                      onChangePeriod={setRevPeriod}
                      series={revenueSeries}
                      totalRevenueUsd={totalIncomeUsd}
                      totalVolumeCoins={totalRechargeCoins}
                      activeHostsCount={activeHostsCount}
                      onlineUsersCount={onlineUidsSet.size}
                    />

                    <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-white">Recent Income &amp; Transfers</h3>
                        <button
                          type="button"
                          onClick={() => setSection('finance')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5CF74] hover:underline"
                        >
                          <span>Finance Ledger</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {rechargeHistory.length === 0 ? (
                        <p className="py-8 text-center text-xs text-slate-500">
                          No coin transfers or recharges recorded yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-white/[0.06]">
                          {rechargeHistory.slice(0, 5).map((rec) => (
                            <div key={rec.id} className="flex items-center justify-between gap-3 py-2.5">
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-white">
                                  {rec.toName} <span className="font-mono text-slate-400">({rec.toUid})</span>
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  From UID {rec.fromUid} · {rec.time}
                                </p>
                              </div>
                              <span className="shrink-0 font-mono text-xs font-bold text-emerald-400 tabular-nums">
                                +{formatMillionLabel(rec.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ==================== 2. USER MANAGEMENT ==================== */}
            {activeSection === 'users' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `All (${allUsers.length})` },
                        { id: 'online', label: `Online (${allUsers.filter((u) => onlineUidsSet.has(u.uid)).length})` },
                        { id: 'verified', label: `Verified (${allUsers.filter((u) => u.isVerified).length})` },
                        { id: 'muted', label: `Muted (${restrictedCounts.muted})` },
                        { id: 'suspended', label: `Suspended (${restrictedCounts.suspended})` },
                        { id: 'blocked', label: `Blocked (${restrictedCounts.blocked})` },
                        { id: 'banned', label: `Banned (${restrictedCounts.banned})` },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setUserFilter(f.id)}
                        className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          userFilter === f.id
                            ? 'bg-[#F5CF74] text-[#140F04]'
                            : 'border border-white/10 bg-[#13151C] text-slate-300 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <p className="font-mono text-xs text-slate-400 tabular-nums">
                    Showing {filteredUsers.length} of {allUsers.length} users
                  </p>
                </div>

                {/* Dense Executive Users Table */}
                <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#13151C]">
                  <table className="w-full min-w-[840px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3">User</th>
                        <th className="px-4 py-3">Role &amp; VIP</th>
                        <th className="px-4 py-3">Coins &amp; Diamonds</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Moderation Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500">
                            No users match your search or filter.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((entry) => {
                          const isOnline = onlineUidsSet.has(entry.uid);
                          const isAdmin = adminRecords.some((a) => a.uid === entry.uid);
                          return (
                            <tr
                              key={entry.uid}
                              className="transition-colors hover:bg-white/[0.02]"
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <AvatarBadge
                                    name={entry.name}
                                    avatarId={entry.avatar}
                                    size="xs"
                                    vipLevel={entry.vipLevel ?? 0}
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate font-semibold text-white">
                                        {entry.name}
                                      </span>
                                      {entry.isVerified && (
                                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                                      )}
                                    </div>
                                    <p className="font-mono text-[11px] text-slate-400">
                                      UID {entry.uid}
                                      {entry.email ? ` · ${entry.email}` : ''}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                                    {isAdmin ? 'Admin' : entry.isCoinSeller ? 'Coin Seller' : 'User'}
                                  </span>
                                  {(entry.vipLevel ?? 0) > 0 && (
                                    <span
                                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${getVipBadgeClass(
                                        entry.vipLevel ?? 0
                                      )}`}
                                    >
                                      VIP {entry.vipLevel}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                <p className="font-bold text-[#F5CF74]">
                                  {formatMillionLabel(entry.coins)} Coins
                                </p>
                                <p className="text-[11px] text-cyan-300">
                                  {(entry.diamonds ?? 0).toLocaleString()} 💎
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-1">
                                  {entry.isSuspended && (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                      Suspended{entry.suspendUntil ? ` (${entry.suspendUntil})` : ''}
                                    </span>
                                  )}
                                  {entry.isBanned && (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                      Banned
                                    </span>
                                  )}
                                  {entry.isMuted && (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                      Muted
                                    </span>
                                  )}
                                  {entry.isBlocked && !entry.isBanned && !entry.isSuspended && (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                      Blocked
                                    </span>
                                  )}
                                  {!entry.isSuspended && !entry.isBanned && !entry.isMuted && !entry.isBlocked && (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                                        isOnline
                                          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                          : 'border-white/10 bg-white/[0.04] text-slate-400'
                                      }`}
                                    >
                                      {isOnline ? 'Online' : 'Offline'}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    title="Inspect Profile & Controls"
                                    onClick={() => setSelectedUserUid(entry.uid)}
                                    className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-slate-200 hover:border-[#F5CF74] hover:text-[#F5CF74]"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title={entry.isVerified ? 'Remove Verification' : 'Verify Account'}
                                    onClick={() => {
                                      onToggleVerifyUser(entry.uid);
                                      notify(entry.isVerified ? `Unverified ${entry.name}` : `Verified ${entry.name}`);
                                    }}
                                    className={`rounded-lg border p-2 ${
                                      entry.isVerified
                                        ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-sky-300'
                                    }`}
                                  >
                                    <BadgeCheck className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title={entry.isMuted ? 'Unmute User' : 'Mute User (Mic & Chat)'}
                                    onClick={() => {
                                      onToggleMuteUser(entry.uid, banReasonInput, '24 Hours');
                                      notify(entry.isMuted ? `Unmuted ${entry.name}` : `Muted ${entry.name}`);
                                    }}
                                    className={`rounded-lg border p-2 ${
                                      entry.isMuted
                                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-amber-300'
                                    }`}
                                  >
                                    <VolumeX className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Kick from Voice Rooms"
                                    onClick={() => {
                                      onKickUser(entry.uid, undefined, 'Kicked by Admin');
                                      notify(`Kicked ${entry.name} from live rooms`);
                                    }}
                                    className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-slate-300 hover:border-amber-400 hover:text-amber-300"
                                  >
                                    <LogOut className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title={entry.isSuspended ? 'Unsuspend Account' : 'Suspend Account'}
                                    onClick={() => {
                                      onToggleSuspendUser(entry.uid, banReasonInput, suspendDurationInput);
                                      notify(entry.isSuspended ? `Unsuspended ${entry.name}` : `Suspended ${entry.name}`);
                                    }}
                                    className={`rounded-lg border p-2 ${
                                      entry.isSuspended
                                        ? 'border-rose-500/40 bg-rose-500/20 text-rose-300'
                                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-rose-300'
                                    }`}
                                  >
                                    <Clock className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title={entry.isBanned ? 'Unban User' : 'Ban User'}
                                    onClick={() => {
                                      onToggleBanUser(entry.uid, banReasonInput);
                                      notify(entry.isBanned ? `Unbanned ${entry.name}` : `Banned ${entry.name}`);
                                    }}
                                    className={`rounded-lg border p-2 ${
                                      entry.isBanned
                                        ? 'border-rose-500/40 bg-rose-500/20 text-rose-300'
                                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-rose-400'
                                    }`}
                                  >
                                    <Ban className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ==================== 3. ADMIN MANAGEMENT ==================== */}
            {activeSection === 'admins' && (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                {/* Create New Admin + Roster */}
                <div className="space-y-4 xl:col-span-7">
                  <form
                    onSubmit={handleCreateAdminSubmit}
                    className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-white">Create New Admin</h3>
                        <p className="text-xs text-slate-400">
                          Assign administrative roles and granular module permissions
                        </p>
                      </div>
                      <UserPlus className="h-4 w-4 text-[#F5CF74]" />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={newAdminUid}
                        onChange={(e) => setNewAdminUid(e.target.value)}
                        placeholder="Target UID (e.g. 2049102)"
                        className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 font-mono text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={newAdminName}
                        onChange={(e) => setNewAdminName(e.target.value)}
                        placeholder="Admin Name (optional)"
                        className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                      />
                      <select
                        value={newAdminRole}
                        onChange={(e) => {
                          const role = e.target.value as AdminRole;
                          setNewAdminRole(role);
                          setNewAdminPerms([...DEFAULT_ROLE_PERMISSIONS[role]]);
                        }}
                        className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                      >
                        <option value="Moderator">Moderator</option>
                        <option value="Finance Admin">Finance Admin</option>
                        <option value="Room Admin">Room Admin</option>
                      </select>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {ALL_ADMIN_PERMISSIONS.map((perm) => {
                        const checked = newAdminPerms.includes(perm.id);
                        return (
                          <label
                            key={perm.id}
                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-medium transition-colors ${
                              checked
                                ? 'border-[#F5CF74]/50 bg-[#F5CF74]/10 text-[#F5CF74]'
                                : 'border-white/10 bg-[#0B0C10] text-slate-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setNewAdminPerms((prev) =>
                                  prev.includes(perm.id)
                                    ? prev.filter((p) => p !== perm.id)
                                    : [...prev, perm.id]
                                )
                              }
                              className="accent-[#F5CF74]"
                            />
                            <span className="truncate">{perm.label}</span>
                          </label>
                        );
                      })}
                    </div>

                    {adminFeedback && (
                      <p
                        className={`mt-3 rounded-lg px-3 py-2 text-xs font-semibold ${
                          adminFeedback.ok
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {adminFeedback.text}
                      </p>
                    )}

                    <div className="mt-4 flex justify-end">
                      <button
                        type="submit"
                        className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#F5CF74] px-4 text-xs font-bold text-[#140F04] hover:brightness-105"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Admin</span>
                      </button>
                    </div>
                  </form>

                  {/* Admin Roster Table */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5">
                    <h3 className="mb-3 text-sm font-bold text-white">
                      Active Administrators ({adminRecords.length})
                    </h3>
                    <div className="space-y-3">
                      {adminRecords.map((adm) => (
                        <div
                          key={adm.uid}
                          className="rounded-lg border border-white/[0.08] bg-[#0B0C10] p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <AvatarBadge name={adm.name} avatarId={adm.avatar} size="xs" vipLevel={7} />
                              <div>
                                <p className="text-xs font-bold text-white">
                                  {adm.name}{' '}
                                  <span className="font-mono text-[11px] font-normal text-slate-400">
                                    · UID {adm.uid}
                                  </span>
                                </p>
                                <p className="text-[11px] text-[#F5CF74]">
                                  {adm.role} · Added {adm.createdAt}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const res = onRemoveAdmin(adm.uid);
                                notify(res.message);
                              }}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Remove</span>
                            </button>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {ALL_ADMIN_PERMISSIONS.map((perm) => {
                              const has = adm.permissions.includes(perm.id);
                              return (
                                <button
                                  key={perm.id}
                                  type="button"
                                  onClick={() => {
                                    const next = has
                                      ? adm.permissions.filter((p) => p !== perm.id)
                                      : [...adm.permissions, perm.id];
                                    onUpdateAdminPermissions(adm.uid, next);
                                    notify(`Updated permissions for ${adm.name}`);
                                  }}
                                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-[10px] font-semibold ${
                                    has
                                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                                      : 'border-white/10 bg-white/[0.02] text-slate-500'
                                  }`}
                                >
                                  {has && <Check className="h-2.5 w-2.5" />}
                                  <span>{perm.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Admin Activity History */}
                <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5 xl:col-span-5">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-white">Admin Activity History</h3>
                      <p className="text-xs text-slate-400">Real-time administrative audit trail</p>
                    </div>
                    <History className="h-4 w-4 text-slate-400" />
                  </div>
                  {adminActivities.length === 0 ? (
                    <p className="py-12 text-center text-xs text-slate-500">
                      Administrative actions performed here will appear chronologically.
                    </p>
                  ) : (
                    <div className="max-h-[540px] divide-y divide-white/[0.06] overflow-y-auto pr-1">
                      {adminActivities.map((act) => (
                        <div key={act.id} className="py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white">{act.action}</span>
                            <span className="font-mono text-[10px] text-slate-500">{act.createdAt}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            By {act.adminName} ({act.adminUid}) · Target: {act.target}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== 4. ROOM MANAGEMENT ==================== */}
            {activeSection === 'rooms' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRoomFilter('live')}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        roomFilter === 'live'
                          ? 'bg-[#F5CF74] text-[#140F04]'
                          : 'border border-white/10 bg-[#13151C] text-slate-300'
                      }`}
                    >
                      Live Rooms ({liveRooms.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomFilter('all')}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        roomFilter === 'all'
                          ? 'bg-[#F5CF74] text-[#140F04]'
                          : 'border border-white/10 bg-[#13151C] text-slate-300'
                      }`}
                    >
                      All Rooms ({rooms.length})
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#13151C]">
                  <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3">Voice Room</th>
                        <th className="px-4 py-3">Room Owner</th>
                        <th className="px-4 py-3">Occupancy &amp; Mods</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredRooms.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500">
                            No voice rooms found matching your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredRooms.map((room) => {
                          const occupiedSeats = room.seats.filter((s) => Boolean(s.occupantId)).length;
                          return (
                            <tr key={room.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-white">{room.name}</p>
                                <p className="font-mono text-[11px] text-slate-400">
                                  {room.id} · {room.topic} · {room.country || 'Global'}
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <AvatarBadge
                                    name={room.hostName}
                                    avatarId={room.hostAvatar}
                                    size="xs"
                                    vipLevel={room.hostVipLevel ?? 0}
                                  />
                                  <div>
                                    <p className="font-semibold text-white">{room.hostName}</p>
                                    <p className="font-mono text-[11px] text-slate-400">
                                      UID {room.hostUid}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                <p className="font-semibold text-white">
                                  {occupiedSeats} / 16 Mics · {room.adminIds.length} Mods
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {room.listenersCount} listeners · {room.messages.length} msgs
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                {room.isLive ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                    Live
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                                    Closed
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setMonitoredRoomId(room.id)}
                                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-[#F5CF74] hover:text-[#F5CF74]"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>Monitor / Mods</span>
                                  </button>
                                  {room.isLive && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onCloseRoom(room.id);
                                        notify(`Closed room ${room.name}`);
                                      }}
                                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20"
                                    >
                                      <Power className="h-3.5 w-3.5" />
                                      <span>Close</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteRoom(room.id);
                                      notify(`Removed room ${room.name}`);
                                    }}
                                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Remove</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ==================== 4B. HOST PERFORMANCE ==================== */}
            {activeSection === 'hosts' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: 'all', label: `All Hosts (${rooms.length})` },
                        { id: 'live', label: `Live On Stage (${liveRooms.length})` },
                        { id: 'top', label: 'Active Performers' },
                      ] as const
                    ).map((hf) => (
                      <button
                        key={hf.id}
                        type="button"
                        onClick={() => setHostFilter(hf.id)}
                        className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          hostFilter === hf.id
                            ? 'bg-[#F5CF74] text-[#140F04]'
                            : 'border border-white/10 bg-[#13151C] text-slate-300 hover:text-white'
                        }`}
                      >
                        {hf.label}
                      </button>
                    ))}
                  </div>
                  <p className="font-mono text-xs text-slate-400 tabular-nums">
                    Showing {hostPerformanceList.length} hosts
                  </p>
                </div>

                <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#13151C]">
                  <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3">Host</th>
                        <th className="px-4 py-3">Voice Room</th>
                        <th className="px-4 py-3">Mics &amp; Listeners</th>
                        <th className="px-4 py-3">Chat &amp; Gifts</th>
                        <th className="px-4 py-3">Charm Performance</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {hostPerformanceList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-500">
                            No hosts match the current filter.
                          </td>
                        </tr>
                      ) : (
                        hostPerformanceList.map((hp) => (
                          <tr key={hp.roomId} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <AvatarBadge
                                  name={hp.hostName}
                                  avatarId={hp.hostAvatar}
                                  size="xs"
                                  vipLevel={hp.hostVipLevel}
                                />
                                <div>
                                  <p className="font-semibold text-white">{hp.hostName}</p>
                                  <p className="font-mono text-[11px] text-slate-400">
                                    UID {hp.hostUid}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-white">{hp.roomName}</p>
                              <p className="text-[11px] text-slate-400">
                                {hp.topic} · {hp.modCount} room mods ·{' '}
                                <span className={hp.isLive ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                                  {hp.isLive ? 'Live' : 'Offline'}
                                </span>
                              </p>
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums">
                              <p className="font-semibold text-white">{hp.occupiedMics} / 16 Mics</p>
                              <p className="text-[11px] text-sky-300">{hp.listenersCount} listeners</p>
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums">
                              <p className="text-slate-200">{hp.messagesCount} msgs</p>
                              <p className="text-[11px] text-amber-300">{hp.giftsCount} gifts sent</p>
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums">
                              <p className="font-bold text-[#F5CF74]">
                                {formatMillionLabel(hp.charmEarned)} Charm
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {hp.charmEarned >= 500_000
                                  ? 'Top Performer'
                                  : hp.isLive
                                    ? 'Active Stage'
                                    : 'Standby'}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setMonitoredRoomId(hp.roomId)}
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-[#F5CF74]"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Monitor</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onToggleSuspendUser(hp.hostUid, 'Host performance / compliance review', '7 Days');
                                    notify(
                                      hp.isSuspended
                                        ? `Unsuspended host ${hp.hostName}`
                                        : `Suspended host ${hp.hostName}`
                                    );
                                  }}
                                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                                    hp.isSuspended
                                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                                      : 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                                  }`}
                                >
                                  <UserX className="h-3.5 w-3.5" />
                                  <span>{hp.isSuspended ? 'Unsuspend' : 'Suspend'}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ==================== 5. FINANCE MANAGEMENT ==================== */}
            {activeSection === 'finance' && (
              <div className="space-y-5">
                {/* Coins & Diamonds Overview */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-4">
                    <p className="text-xs text-slate-400">Coins Circulation</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#F5CF74] tabular-nums">
                      {formatMillionLabel(totalCoinsCirculation)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-4">
                    <p className="text-xs text-slate-400">Diamonds Circulation</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                      {totalDiamondsCirculation.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-4">
                    <p className="text-xs text-slate-400">Active Packages</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                      {rechargePackages.filter((p) => p.active).length} / {rechargePackages.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-4">
                    <p className="text-xs text-slate-400">Total Payment Volume</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                      ${totalIncomeUsd.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Finance Sub-Tabs */}
                <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-3">
                  {(
                    [
                      { id: 'packages', label: 'Recharge Packages' },
                      { id: 'salaries', label: `Host Salaries (${mergedHostSalaries.length})` },
                      { id: 'payments', label: `Payment History (${rechargeHistory.length})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFinanceTab(t.id)}
                      className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold ${
                        financeTab === t.id
                          ? 'bg-[#F5CF74] text-[#140F04]'
                          : 'border border-white/10 bg-[#13151C] text-slate-300 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {financeTab === 'packages' && (
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    <form
                      onSubmit={handlePackageFormSubmit}
                      className="space-y-3 rounded-xl border border-white/[0.08] bg-[#13151C] p-5 lg:col-span-4"
                    >
                      <h3 className="text-sm font-bold text-white">
                        {editingPkgId ? 'Edit Recharge Package' : 'Add Recharge Package'}
                      </h3>
                      <input
                        type="text"
                        value={pkgName}
                        onChange={(e) => setPkgName(e.target.value)}
                        placeholder="Package Title (e.g. Gold Lounge)"
                        className="h-10 w-full rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={pkgLabel}
                          onChange={(e) => setPkgLabel(e.target.value)}
                          placeholder="Short Label (e.g. 100M)"
                          className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 font-mono text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                        />
                        <input
                          type="number"
                          min={1}
                          value={pkgPriceUsd}
                          onChange={(e) => setPkgPriceUsd(e.target.value)}
                          placeholder="Price USD"
                          className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 font-mono text-xs text-emerald-300 focus:border-[#F5CF74] focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min={100000}
                          value={pkgCoins}
                          onChange={(e) => setPkgCoins(e.target.value)}
                          placeholder="Coins"
                          className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 font-mono text-xs text-[#F5CF74] focus:border-[#F5CF74] focus:outline-none"
                        />
                        <input
                          type="number"
                          min={0}
                          value={pkgBonus}
                          onChange={(e) => setPkgBonus(e.target.value)}
                          placeholder="Bonus Coins"
                          className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 font-mono text-xs text-slate-200 focus:border-[#F5CF74] focus:outline-none"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={pkgPopular}
                          onChange={(e) => setPkgPopular(e.target.checked)}
                          className="accent-[#F5CF74]"
                        />
                        <span>Highlight as Popular Package</span>
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="h-9 flex-1 rounded-lg bg-[#F5CF74] text-xs font-bold text-[#140F04]"
                        >
                          {editingPkgId ? 'Save Changes' : 'Create Package'}
                        </button>
                        {editingPkgId && (
                          <button
                            type="button"
                            onClick={() => setEditingPkgId(null)}
                            className="h-9 rounded-lg border border-white/10 px-3 text-xs text-slate-300"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
                      {rechargePackages.map((pkg) => (
                        <div
                          key={pkg.id}
                          className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#13151C] p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-white">{pkg.name}</p>
                              <p className="mt-0.5 font-mono text-xs text-[#F5CF74] tabular-nums">
                                {pkg.coins.toLocaleString()} Coins
                                {pkg.bonusCoins > 0 ? ` (+${formatMillionLabel(pkg.bonusCoins)} bonus)` : ''}
                              </p>
                            </div>
                            <span className="font-mono text-base font-extrabold text-emerald-400 tabular-nums">
                              ${pkg.priceUsd}
                            </span>
                          </div>
                          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                            <span
                              className={`text-[11px] font-semibold ${
                                pkg.active ? 'text-emerald-400' : 'text-slate-500'
                              }`}
                            >
                              {pkg.active ? 'Active in Recharge' : 'Disabled'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPkgId(pkg.id);
                                  setPkgName(pkg.name);
                                  setPkgLabel(pkg.label);
                                  setPkgCoins(String(pkg.coins));
                                  setPkgBonus(String(pkg.bonusCoins));
                                  setPkgPriceUsd(String(pkg.priceUsd));
                                  setPkgPopular(Boolean(pkg.popular));
                                }}
                                className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#F5CF74]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onTogglePackageActive(pkg.id);
                                  notify(`Toggled ${pkg.name}`);
                                }}
                                className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                              >
                                {pkg.active ? 'Disable' : 'Enable'}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {financeTab === 'salaries' && (
                  <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#13151C]">
                    <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          <th className="px-4 py-3">Host</th>
                          <th className="px-4 py-3">Charm &amp; Live Time</th>
                          <th className="px-4 py-3">Salary Allocation</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Payout Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {mergedHostSalaries.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500">
                              No hosts found yet. Host salaries generate automatically from live room hosts.
                            </td>
                          </tr>
                        ) : (
                          mergedHostSalaries.map((sal) => (
                            <tr key={sal.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <AvatarBadge name={sal.hostName} avatarId={sal.avatar} size="xs" />
                                  <div>
                                    <p className="font-semibold text-white">{sal.hostName}</p>
                                    <p className="font-mono text-[11px] text-slate-400">
                                      UID {sal.hostUid}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                <p className="text-slate-200">{formatMillionLabel(sal.charmEarned)} Charm</p>
                                <p className="text-[11px] text-slate-400">{sal.liveMinutes} mins · {sal.period}</p>
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                <p className="font-bold text-[#F5CF74]">
                                  {formatMillionLabel(sal.salaryCoins)} Coins
                                </p>
                                <p className="text-[11px] text-emerald-400">${sal.salaryUsd} USD eq.</p>
                              </td>
                              <td className="px-4 py-3">
                                {sal.status === 'paid' ? (
                                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                    Paid {sal.paidAt ? `· ${sal.paidAt}` : ''}
                                  </span>
                                ) : sal.status === 'approved' ? (
                                  <span className="rounded-md border border-sky-500/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                                    Approved
                                  </span>
                                ) : (
                                  <span className="rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                    Pending Review
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {sal.status === 'pending' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onProcessHostSalary(sal.id, 'approved');
                                        notify(`Approved salary for ${sal.hostName}`);
                                      }}
                                      className="whitespace-nowrap rounded-lg border border-sky-500/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-300"
                                    >
                                      Approve
                                    </button>
                                  )}
                                  {sal.status !== 'paid' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onProcessHostSalary(sal.id, 'paid');
                                        notify(`Paid ${formatMillionLabel(sal.salaryCoins)} Coins to ${sal.hostName}`);
                                      }}
                                      className="whitespace-nowrap rounded-lg bg-[#F5CF74] px-2.5 py-1 text-[11px] font-bold text-[#140F04]"
                                    >
                                      Pay Coins
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {financeTab === 'payments' && (
                  <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#13151C]">
                    <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          <th className="px-4 py-3">Transaction ID</th>
                          <th className="px-4 py-3">Sender UID</th>
                          <th className="px-4 py-3">Recipient</th>
                          <th className="px-4 py-3">Amount</th>
                          <th className="px-4 py-3">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {rechargeHistory.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500">
                              No payment history entries recorded yet.
                            </td>
                          </tr>
                        ) : (
                          rechargeHistory.map((rec) => (
                            <tr key={rec.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3 font-mono text-[11px] text-slate-400">{rec.id}</td>
                              <td className="px-4 py-3 font-mono text-slate-200">{rec.fromUid}</td>
                              <td className="px-4 py-3">
                                <span className="font-semibold text-white">{rec.toName}</span>{' '}
                                <span className="font-mono text-slate-400">({rec.toUid})</span>
                              </td>
                              <td className="px-4 py-3 font-mono font-bold text-emerald-400 tabular-nums">
                                +{rec.amount.toLocaleString()}{' '}
                                {rec.creditType === 'diamonds' ? '💎' : 'Coins'}
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-slate-400">{rec.time}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ==================== 6. GIFT MANAGEMENT ==================== */}
            {activeSection === 'gifts' && (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Add / Edit Gift Form */}
                <form
                  onSubmit={handleGiftFormSubmit}
                  className="space-y-3 rounded-xl border border-white/[0.08] bg-[#13151C] p-5 xl:col-span-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">
                      {editingGiftId ? 'Edit Gift Item' : 'Add New Virtual Gift'}
                    </h3>
                    <Gift className="h-4 w-4 text-[#F5CF74]" />
                  </div>
                  <input
                    type="text"
                    value={giftName}
                    onChange={(e) => setGiftName(e.target.value)}
                    placeholder="Gift Name (e.g. Imperial Phoenix)"
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={giftEmoji}
                      onChange={(e) => setGiftEmoji(e.target.value)}
                      placeholder="Emoji"
                      className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-center text-base text-white focus:border-[#F5CF74] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={giftTag}
                      onChange={(e) => setGiftTag(e.target.value)}
                      placeholder="Tag"
                      className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={1}
                      value={giftCoins}
                      onChange={(e) => setGiftCoins(e.target.value)}
                      placeholder="Coins"
                      className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 font-mono text-xs text-[#F5CF74] focus:border-[#F5CF74] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={giftCategory}
                      onChange={(e) => setGiftCategory(e.target.value as GiftItem['category'])}
                      className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                    >
                      {GIFT_CATEGORY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          Category: {c.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <select
                      value={giftBadge}
                      onChange={(e) =>
                        setGiftBadge(e.target.value as NonNullable<GiftItem['badgeType']>)
                      }
                      className="h-10 rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                    >
                      {GIFT_BADGE_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          Badge: {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <select
                    value={giftAnim}
                    onChange={(e) => setGiftAnim(e.target.value as GiftAnimationStyle)}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                  >
                    {GIFT_ANIMATION_OPTIONS.map((anim) => (
                      <option key={anim.id} value={anim.id}>
                        Animation: {anim.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={giftGradient}
                    onChange={(e) => setGiftGradient(e.target.value)}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#0B0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                  >
                    {GIFT_GRADIENT_PRESETS.map((gp) => (
                      <option key={gp.label} value={gp.value}>
                        Theme: {gp.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="h-9 flex-1 rounded-lg bg-[#F5CF74] text-xs font-bold text-[#140F04]"
                    >
                      {editingGiftId ? 'Update Gift' : 'Add Gift to Live Rooms'}
                    </button>
                    {editingGiftId && (
                      <button
                        type="button"
                        onClick={() => setEditingGiftId(null)}
                        className="h-9 rounded-lg border border-white/10 px-3 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                {/* Gifts Catalog List */}
                <div className="space-y-3 xl:col-span-8">
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', ...GIFT_CATEGORY_OPTIONS] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setGiftCatFilter(cat)}
                        className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                          giftCatFilter === cat
                            ? 'bg-[#F5CF74] text-[#140F04]'
                            : 'border border-white/10 bg-[#13151C] text-slate-300'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {filteredGifts.map((gift) => (
                      <div
                        key={gift.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#13151C] p-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gift.accentGradient} text-xl`}
                          >
                            {gift.emoji}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-white">{gift.name}</p>
                            <p className="font-mono text-[11px] text-[#F5CF74] tabular-nums">
                              {gift.coins.toLocaleString()} Coins · {gift.category}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              Anim: {gift.animationStyle || 'sparkles'} ({gift.badgeType || 'star'})
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            title="Preview Animation"
                            onClick={() => setPreviewGift(gift)}
                            className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-amber-300 hover:bg-amber-400/15"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Edit Gift"
                            onClick={() => {
                              setEditingGiftId(gift.id);
                              setGiftName(gift.name);
                              setGiftTag(gift.urduTag);
                              setGiftCoins(String(gift.coins));
                              setGiftEmoji(gift.emoji);
                              setGiftCategory(gift.category);
                              setGiftBadge(gift.badgeType || '3d');
                              setGiftAnim(gift.animationStyle || 'sparkles');
                              setGiftGradient(gift.accentGradient);
                            }}
                            className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-200 hover:border-[#F5CF74]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title={gift.isActive !== false ? 'Disable Gift' : 'Enable Gift'}
                            onClick={() => {
                              onUpdateGift({ ...gift, isActive: gift.isActive === false });
                              notify(gift.isActive === false ? `Enabled ${gift.name}` : `Disabled ${gift.name}`);
                            }}
                            className={`rounded-lg border p-1.5 ${
                              gift.isActive !== false
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                : 'border-white/10 bg-white/[0.02] text-slate-500'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete Gift"
                            onClick={() => {
                              onDeleteGift(gift.id);
                              notify(`Deleted ${gift.name}`);
                            }}
                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 7. MODERATION & SECURITY CENTER ==================== */}
            {activeSection === 'security' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      {
                        id: 'restrictions',
                        label: `Active Restrictions (${restrictedCounts.suspended + restrictedCounts.banned + restrictedCounts.muted + restrictedCounts.blocked})`,
                      },
                      { id: 'user_reports', label: `User Reports (${userReports.length})` },
                      { id: 'room_reports', label: `Room Reports (${roomReports.length})` },
                      { id: 'spam', label: `Fake & Spam Control (${openSpamCount})` },
                      { id: 'fraud', label: `Fraud Alerts (${openFraudCount})` },
                      { id: 'bans', label: `Moderation History (${banHistory.length})` },
                      { id: 'logins', label: `Login Activity (${loginActivity.length})` },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSecurityTab(st.id)}
                      className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold ${
                        securityTab === st.id
                          ? 'bg-[#F5CF74] text-[#140F04]'
                          : 'border border-white/10 bg-[#13151C] text-slate-300 hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {/* Active Restrictions List (Moderation Center Screenshot Style) */}
                {securityTab === 'restrictions' && (() => {
                  const restrictedUsers = allUsers.filter((u) => {
                    const anyRestricted = u.isSuspended || u.isBanned || u.isMuted || u.isBlocked;
                    if (!anyRestricted) return false;
                    if (restrictionFilter === 'suspended') return Boolean(u.isSuspended);
                    if (restrictionFilter === 'banned') return Boolean(u.isBanned);
                    if (restrictionFilter === 'muted') return Boolean(u.isMuted);
                    if (restrictionFilter === 'blocked') return Boolean(u.isBlocked);
                    return true;
                  });
                  return (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'all', label: `All Active` },
                            { id: 'suspended', label: `Suspended (${restrictedCounts.suspended})` },
                            { id: 'banned', label: `Bans (${restrictedCounts.banned})` },
                            { id: 'muted', label: `Mutes / Gags (${restrictedCounts.muted})` },
                            { id: 'blocked', label: `Blocks (${restrictedCounts.blocked})` },
                          ] as const
                        ).map((rf) => (
                          <button
                            key={rf.id}
                            type="button"
                            onClick={() => setRestrictionFilter(rf.id)}
                            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
                              restrictionFilter === rf.id
                                ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200'
                                : 'border border-white/10 bg-[#13151C] text-slate-400 hover:text-white'
                            }`}
                          >
                            {rf.label}
                          </button>
                        ))}
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#13151C]">
                        <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                              <th className="px-4 py-3">User &amp; Reason</th>
                              <th className="px-4 py-3">Level</th>
                              <th className="px-4 py-3">Duration / Type</th>
                              <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {restrictedUsers.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="px-4 py-10 text-center text-xs text-slate-500">
                                  No active bans, mutes, or suspensions in this category.
                                </td>
                              </tr>
                            ) : (
                              restrictedUsers.map((ru) => (
                                <tr key={ru.uid} className="hover:bg-white/[0.02]">
                                  <td className="px-4 py-3">
                                    <p className="font-bold text-white">
                                      {ru.name}{' '}
                                      <span className="font-mono font-normal text-slate-400">
                                        (UID {ru.uid})
                                      </span>
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-rose-300">
                                      {ru.suspendReason || ru.banReason || 'Moderated by admin'}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 font-mono text-sky-300 tabular-nums">
                                    Lv.{ru.level ?? 0} · VIP {ru.vipLevel ?? 0}
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="flex flex-wrap gap-1">
                                      {ru.isSuspended && (
                                        <span className="rounded bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                          Suspended · {ru.suspendUntil || '7 Days'}
                                        </span>
                                      )}
                                      {ru.isBanned && (
                                        <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                                          Permanent Ban
                                        </span>
                                      )}
                                      {ru.isMuted && (
                                        <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                          Muted (Mic &amp; Chat)
                                        </span>
                                      )}
                                      {ru.isBlocked && (
                                        <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                                          Blocked
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="flex items-center justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (ru.isSuspended) onToggleSuspendUser(ru.uid, 'Restriction lifted');
                                          if (ru.isBanned) onToggleBanUser(ru.uid, 'Restriction lifted');
                                          if (ru.isMuted) onToggleMuteUser(ru.uid, 'Restriction lifted');
                                          if (ru.isBlocked) onToggleBlockUser(ru.uid, 'Restriction lifted');
                                          notify(`Lifted restrictions for ${ru.name}`);
                                        }}
                                        className="whitespace-nowrap rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                                      >
                                        Lift Restriction
                                      </button>
                                      {!ru.isSuspended && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onToggleSuspendUser(ru.uid, 'Extended suspension', 'Permanent');
                                            notify(`Suspended ${ru.name}`);
                                          }}
                                          className="whitespace-nowrap rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
                                        >
                                          Suspend
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}

                {/* User Reports & Voice Room Reports */}
                {(securityTab === 'user_reports' || securityTab === 'room_reports') && (() => {
                  const list = securityTab === 'user_reports' ? userReports : roomReports;
                  return (
                    <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5">
                      {list.length === 0 ? (
                        <p className="py-10 text-center text-xs text-slate-500">
                          No {securityTab === 'user_reports' ? 'user' : 'voice room'} reports filed yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-white/[0.06]">
                          {list.map((rep) => (
                            <div
                              key={rep.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-white">
                                  {rep.targetName}{' '}
                                  <span className="font-mono text-slate-400">({rep.targetId})</span>
                                </p>
                                <p className="mt-0.5 text-xs text-rose-300">{rep.reason}</p>
                                <p className="mt-0.5 text-[11px] text-slate-400">
                                  Reported by {rep.reporterName} ({rep.reporterUid}) · {rep.createdAt}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {rep.status === 'resolved' ? (
                                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                                    Resolved
                                  </span>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onResolveReport(rep.id, 'resolve')}
                                      className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                                    >
                                      Resolve
                                    </button>
                                    {rep.targetType === 'user' ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onResolveReport(rep.id, 'mute');
                                            notify(`Muted ${rep.targetName}`);
                                          }}
                                          className="rounded-lg border border-amber-500/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
                                        >
                                          Mute
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onResolveReport(rep.id, 'kick');
                                            notify(`Kicked ${rep.targetName}`);
                                          }}
                                          className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                                        >
                                          Kick
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onResolveReport(rep.id, 'suspend');
                                            notify(`Suspended ${rep.targetName}`);
                                          }}
                                          className="rounded-lg border border-rose-500/35 bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-200"
                                        >
                                          Suspend
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onResolveReport(rep.id, 'ban');
                                            notify(`Banned ${rep.targetName}`);
                                          }}
                                          className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white"
                                        >
                                          Ban
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => onResolveReport(rep.id, 'close_room')}
                                          className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-[#140F04]"
                                        >
                                          Close Room
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onResolveReport(rep.id, 'delete_room')}
                                          className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white"
                                        >
                                          Remove Room
                                        </button>
                                      </>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Fake Accounts & Room Spam Control */}
                {securityTab === 'spam' && (
                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5">
                    {fakeAndSpamAlerts.length === 0 ? (
                      <p className="py-10 text-center text-xs text-emerald-400">
                        No duplicate fake accounts or room chat spam detected right now.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/[0.06]">
                        {fakeAndSpamAlerts.map((alert) => (
                          <div
                            key={alert.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <div className="flex items-start gap-3">
                              <ShieldAlert
                                className={`mt-0.5 h-4 w-4 shrink-0 ${
                                  alert.severity === 'high' ? 'text-rose-400' : 'text-amber-400'
                                }`}
                              />
                              <div>
                                <p className="text-xs font-bold text-white">
                                  {alert.ruleTitle} ·{' '}
                                  <span className="text-[11px] font-semibold text-sky-300">
                                    {alert.category === 'chat_spam' ? 'Room Chat Spam' : 'Fake Account Check'}
                                  </span>{' '}
                                  · Risk <span className="font-mono text-[#F5CF74]">{alert.riskScore}</span>
                                </p>
                                <p className="text-xs text-slate-300">
                                  {alert.userName} (UID {alert.uid}) — {alert.detail}
                                </p>
                                <p className="text-[11px] text-slate-500">{alert.createdAt}</p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {alert.status === 'dismissed' ? (
                                <span className="text-[11px] text-slate-500">Dismissed</span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onHandleFraudAlert(alert, 'mute');
                                      notify(`Muted ${alert.userName}`);
                                    }}
                                    className="rounded-lg border border-amber-500/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
                                  >
                                    Mute
                                  </button>
                                  {alert.roomId && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onHandleFraudAlert(alert, 'kick');
                                        notify(`Kicked ${alert.userName} from ${alert.roomName || 'room'}`);
                                      }}
                                      className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                                    >
                                      Kick
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onHandleFraudAlert(alert, 'suspend');
                                      notify(`Suspended ${alert.userName}`);
                                    }}
                                    className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white"
                                  >
                                    Suspend Account
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onHandleFraudAlert(alert, 'dismiss')}
                                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-300"
                                  >
                                    Dismiss
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Financial Fraud Detection */}
                {securityTab === 'fraud' && (
                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5">
                    {fraudAlerts.length === 0 ? (
                      <p className="py-10 text-center text-xs text-emerald-400">
                        Zero suspicious velocity transfers or anomalies detected.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/[0.06]">
                        {fraudAlerts.map((alert) => (
                          <div
                            key={alert.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <div className="flex items-start gap-3">
                              <AlertTriangle
                                className={`mt-0.5 h-4 w-4 shrink-0 ${
                                  alert.severity === 'high' ? 'text-rose-400' : 'text-amber-400'
                                }`}
                              />
                              <div>
                                <p className="text-xs font-bold text-white">
                                  {alert.ruleTitle} · Risk Score{' '}
                                  <span className="font-mono text-[#F5CF74]">{alert.riskScore}</span>
                                </p>
                                <p className="text-xs text-slate-300">
                                  {alert.userName} (UID {alert.uid}) — {alert.detail}
                                </p>
                                <p className="text-[11px] text-slate-500">{alert.createdAt}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {alert.status === 'dismissed' ? (
                                <span className="text-[11px] text-slate-500">Dismissed</span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onHandleFraudAlert(alert, 'dismiss')}
                                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-300"
                                  >
                                    Dismiss
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onHandleFraudAlert(alert, 'ban')}
                                    className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white"
                                  >
                                    Ban UID
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Moderation & Ban History */}
                {securityTab === 'bans' && (
                  <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5">
                    {banHistory.length === 0 ? (
                      <p className="py-10 text-center text-xs text-slate-500">
                        No moderation actions recorded yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/[0.06]">
                        {banHistory.map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                            <div>
                              <p className="text-xs font-bold text-white">
                                <span className="uppercase text-rose-400">{item.action}</span> ·{' '}
                                {item.targetName} ({item.targetUid})
                                {item.duration ? ` · ${item.duration}` : ''}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Reason: {item.reason} · By {item.adminName}
                              </p>
                            </div>
                            <span className="font-mono text-[11px] text-slate-500">
                              {item.createdAt}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Login Activity */}
                {securityTab === 'logins' && (
                  <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#13151C]">
                    <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          <th className="px-4 py-3">Account</th>
                          <th className="px-4 py-3">Method</th>
                          <th className="px-4 py-3">Device &amp; Region</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {loginActivity.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500">
                              No login activity captured yet.
                            </td>
                          </tr>
                        ) : (
                          loginActivity.map((log) => (
                            <tr key={log.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-2.5">
                                <p className="font-semibold text-white">{log.name}</p>
                                <p className="font-mono text-[11px] text-slate-400">UID {log.uid}</p>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-200">{log.method}</td>
                              <td className="px-4 py-2.5 text-slate-300">
                                {log.deviceLabel} · {log.ipRegion}
                              </td>
                              <td className="px-4 py-2.5">
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    log.status === 'success'
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : log.status === 'blocked'
                                        ? 'bg-rose-500/15 text-rose-300'
                                        : 'bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  {log.status}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono text-[11px] text-slate-400">
                                {log.createdAt}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ==================== USER PROFILE DETAILS & MODERATION DRAWER ==================== */}
      <AnimatePresence>
        {selectedUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedUserUid(null)}
            className="fixed inset-0 z-50 flex justify-end bg-black/70"
          >
            <motion.div
              initial={{ x: 400 }}
              animate={{ x: 0 }}
              exit={{ x: 400 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#101218] p-5 text-slate-100"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div className="flex items-center gap-3">
                  <AvatarBadge
                    name={selectedUser.name}
                    avatarId={selectedUser.avatar}
                    size="sm"
                    vipLevel={selectedUser.vipLevel ?? 0}
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-bold text-white">{selectedUser.name}</h3>
                      {selectedUser.isVerified && <BadgeCheck className="h-4 w-4 text-sky-400" />}
                    </div>
                    <p className="font-mono text-xs text-slate-400">UID {selectedUser.uid}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUserUid(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-white/[0.08] bg-[#13151C] p-3">
                    <p className="text-[11px] text-slate-400">Coins Balance</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-[#F5CF74] tabular-nums">
                      {selectedUser.coins.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#13151C] p-3">
                    <p className="text-[11px] text-slate-400">Diamonds Balance</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-cyan-300 tabular-nums">
                      {(selectedUser.diamonds ?? 0).toLocaleString()} 💎
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#13151C] p-3">
                    <p className="text-[11px] text-slate-400">VIP &amp; Sender Level</p>
                    <p className="mt-0.5 font-mono text-xs font-bold text-white">
                      VIP {selectedUser.vipLevel ?? 0} · Lv.{selectedUser.level ?? 0}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#13151C] p-3">
                    <p className="text-[11px] text-slate-400">Region &amp; Language</p>
                    <p className="mt-0.5 text-xs font-semibold text-white">
                      {selectedUser.country || 'Global'} · {selectedUser.language || 'English'}
                    </p>
                  </div>
                </div>

                {/* Adjust Coins & Diamonds (Visible if manage_finance or Super Admin) */}
                {hasPerm('manage_finance') && (
                  <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#13151C] p-4">
                    <h4 className="text-xs font-bold text-white">Adjust User Coins &amp; Diamonds</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">Coins (+/-)</label>
                        <input
                          type="number"
                          value={coinAdjustInput}
                          onChange={(e) => setCoinAdjustInput(e.target.value)}
                          className="h-9 w-full rounded-lg border border-white/10 bg-[#0B0C10] px-2.5 font-mono text-xs text-[#F5CF74]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">Diamonds (+/-)</label>
                        <input
                          type="number"
                          value={diamondAdjustInput}
                          onChange={(e) => setDiamondAdjustInput(e.target.value)}
                          className="h-9 w-full rounded-lg border border-white/10 bg-[#0B0C10] px-2.5 font-mono text-xs text-cyan-300"
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      value={adjustNote}
                      onChange={(e) => setAdjustNote(e.target.value)}
                      placeholder="Reason / Audit Note"
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#0B0C10] px-2.5 text-xs text-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onAdjustUserBalance(
                            selectedUser.uid,
                            Math.floor(Number(coinAdjustInput) || 0),
                            Math.floor(Number(diamondAdjustInput) || 0),
                            adjustNote
                          );
                          notify(`Adjusted balance for ${selectedUser.name}`);
                        }}
                        className="h-9 flex-1 rounded-lg bg-[#F5CF74] text-xs font-bold text-[#140F04]"
                      >
                        Apply Balance Change
                      </button>
                    </div>
                  </div>
                )}

                {/* Moderation, Suspension & Verification Controls */}
                <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#13151C] p-4">
                  <h4 className="text-xs font-bold text-white">Moderation &amp; Suspension Controls</h4>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={banReasonInput}
                      onChange={(e) => setBanReasonInput(e.target.value)}
                      placeholder="Reason"
                      className="col-span-2 h-9 rounded-lg border border-white/10 bg-[#0B0C10] px-2.5 text-xs text-white"
                    />
                    <select
                      value={suspendDurationInput}
                      onChange={(e) => setSuspendDurationInput(e.target.value)}
                      className="h-9 rounded-lg border border-white/10 bg-[#0B0C10] px-2 text-xs text-white"
                    >
                      <option value="24 Hours">24 Hours</option>
                      <option value="7 Days">7 Days</option>
                      <option value="30 Days">30 Days</option>
                      <option value="Permanent">Permanent</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onToggleMuteUser(selectedUser.uid, banReasonInput, suspendDurationInput);
                        notify(selectedUser.isMuted ? `Unmuted ${selectedUser.name}` : `Muted ${selectedUser.name}`);
                      }}
                      className="h-9 rounded-lg border border-amber-500/35 bg-amber-500/15 text-xs font-semibold text-amber-300"
                    >
                      {selectedUser.isMuted ? 'Unmute User' : 'Mute User'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onKickUser(selectedUser.uid, undefined, banReasonInput);
                        notify(`Kicked ${selectedUser.name} from live rooms`);
                      }}
                      className="h-9 rounded-lg border border-white/15 bg-white/[0.06] text-xs font-semibold text-white"
                    >
                      Kick from Room
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onToggleSuspendUser(selectedUser.uid, banReasonInput, suspendDurationInput);
                        notify(selectedUser.isSuspended ? `Unsuspended ${selectedUser.name}` : `Suspended ${selectedUser.name}`);
                      }}
                      className="h-9 rounded-lg border border-rose-500/40 bg-rose-500/20 text-xs font-bold text-rose-200"
                    >
                      {selectedUser.isSuspended ? 'Unsuspend Account' : 'Suspend Account'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBanUser(selectedUser.uid, banReasonInput)}
                      className="h-9 rounded-lg border border-rose-500/40 bg-rose-600/30 text-xs font-bold text-rose-200"
                    >
                      {selectedUser.isBanned ? 'Unban User' : 'Ban User'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleVerifyUser(selectedUser.uid)}
                      className="h-9 rounded-lg border border-sky-500/35 bg-sky-500/15 text-xs font-semibold text-sky-300"
                    >
                      {selectedUser.isVerified ? 'Unverify Account' : 'Verify Account'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBlockUser(selectedUser.uid, banReasonInput)}
                      className="h-9 rounded-lg border border-amber-500/35 bg-amber-500/10 text-xs font-semibold text-amber-200"
                    >
                      {selectedUser.isBlocked ? 'Unblock User' : 'Block User'}
                    </button>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => onToggleCoinSeller(selectedUser.uid)}
                        className="col-span-2 h-9 rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-xs font-semibold text-emerald-300"
                      >
                        {selectedUser.isCoinSeller ? 'Revoke Coin Seller' : 'Grant Coin Seller'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== LIVE ROOM MONITORING & MODERATORS DRAWER ==================== */}
      <AnimatePresence>
        {monitoredRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMonitoredRoomId(null)}
            className="fixed inset-0 z-50 flex justify-end bg-black/70"
          >
            <motion.div
              initial={{ x: 420 }}
              animate={{ x: 0 }}
              exit={{ x: 420 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#101218] p-5 text-slate-100"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Room Monitor · {monitoredRoom.name}
                  </h3>
                  <p className="font-mono text-[11px] text-slate-400">
                    Host: {monitoredRoom.hostName} ({monitoredRoom.hostUid}) · {monitoredRoom.listenersCount} listeners
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMonitoredRoomId(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
                {/* 16 Voice Mic Seats with direct Mute / Kick */}
                <div>
                  <p className="mb-2 text-xs font-bold text-slate-300">
                    16 Voice Mic Seats ({monitoredRoom.seats.filter((s) => Boolean(s.occupantId)).length} occupied)
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {monitoredRoom.seats.map((seat) => (
                      <div
                        key={seat.seatNumber}
                        className="rounded-lg border border-white/[0.08] bg-[#13151C] p-2 text-center"
                      >
                        <p className="font-mono text-[10px] text-slate-500">Mic #{seat.seatNumber}</p>
                        {seat.occupantId ? (
                          <>
                            <p className="mt-1 truncate text-[11px] font-bold text-white">
                              {seat.occupantName}
                            </p>
                            <div className="mt-1 flex items-center justify-center gap-1 text-[10px]">
                              {seat.isMuted ? (
                                <MicOff className="h-3 w-3 text-rose-400" />
                              ) : (
                                <Mic className="h-3 w-3 text-emerald-400" />
                              )}
                              <span className="font-mono text-[#F5CF74]">
                                {formatMillionLabel(seat.charm ?? 0)}
                              </span>
                            </div>
                            <div className="mt-1.5 flex items-center justify-center gap-1">
                              <button
                                type="button"
                                title={seat.isMuted ? 'Unmute Mic' : 'Mute Mic'}
                                onClick={() => {
                                  onMuteRoomSeat(monitoredRoom.id, seat.seatNumber);
                                  notify(
                                    seat.isMuted
                                      ? `Unmuted ${seat.occupantName}`
                                      : `Muted ${seat.occupantName}`
                                  );
                                }}
                                className="rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[9px] font-semibold text-amber-300 hover:bg-amber-500/20"
                              >
                                {seat.isMuted ? 'Unmute' : 'Mute'}
                              </button>
                              {!seat.isHost && (
                                <button
                                  type="button"
                                  title="Kick Off Mic"
                                  onClick={() => {
                                    onKickRoomSeat(monitoredRoom.id, seat.seatNumber);
                                    notify(`Kicked ${seat.occupantName} off Mic #${seat.seatNumber}`);
                                  }}
                                  className="rounded border border-rose-500/30 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-300 hover:bg-rose-500/25"
                                >
                                  Kick
                                </button>
                              )}
                            </div>
                          </>
                        ) : (
                          <p className="mt-2 text-[10px] text-slate-600">
                            {seat.isLocked ? 'Locked' : 'Empty'}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Room Moderators Management */}
                <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#13151C] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                      <UserCog className="h-3.5 w-3.5 text-[#F5CF74]" />
                      Room Moderators ({monitoredRoom.adminIds.length})
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newRoomModUid}
                      onChange={(e) => setNewRoomModUid(e.target.value)}
                      placeholder="Enter UID to assign as Room Mod"
                      className="h-8 flex-1 rounded-lg border border-white/10 bg-[#0B0C10] px-2.5 font-mono text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = newRoomModUid.trim();
                        if (!clean) return;
                        const matched = allUsers.find((u) => u.uid === clean);
                        onToggleRoomModerator(monitoredRoom.id, clean, matched?.name);
                        setNewRoomModUid('');
                        notify(`Updated Room Moderator for UID ${clean}`);
                      }}
                      className="whitespace-nowrap rounded-lg bg-[#F5CF74] px-3 text-[11px] font-bold text-[#140F04]"
                    >
                      Toggle Mod
                    </button>
                  </div>
                  {monitoredRoom.adminIds.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      No moderators assigned to this room yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {monitoredRoom.adminIds.map((admId) => {
                        const rawUid = admId.replace(/^usr-/, '');
                        const match = allUsers.find((u) => u.uid === rawUid);
                        return (
                          <div
                            key={admId}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200"
                          >
                            <span className="font-semibold">{match?.name || `UID ${rawUid}`}</span>
                            <button
                              type="button"
                              onClick={() => {
                                onToggleRoomModerator(monitoredRoom.id, rawUid, match?.name);
                                notify(`Removed ${match?.name || rawUid} as Room Moderator`);
                              }}
                              className="text-rose-300 hover:text-rose-200"
                              title="Remove Room Moderator"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {(monitoredRoom.raisedHandUids?.length ?? 0) > 0 && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <Hand className="h-3.5 w-3.5" />
                      Raised Hands Queue: {monitoredRoom.raisedHandUids?.join(', ')}
                    </span>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-xs font-bold text-slate-300">
                    Live Room Chat &amp; Gift Feed ({monitoredRoom.messages.length})
                  </p>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-lg border border-white/[0.08] bg-[#0B0C10] p-3">
                    {monitoredRoom.messages.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">No chat messages yet.</p>
                    ) : (
                      monitoredRoom.messages.slice(-25).map((m) => {
                        const senderUid = m.senderUid || m.senderId.replace(/^usr-/, '');
                        const canModerateSender = m.type === 'chat' && senderUid && senderUid !== monitoredRoom.hostUid;
                        return (
                          <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <span className="font-semibold text-[#F5CF74]">{m.senderName}: </span>
                              <span className="text-slate-200">{m.text}</span>
                            </div>
                            {canModerateSender && (
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onToggleMuteUser(senderUid, 'Room chat moderation');
                                    notify(`Muted ${m.senderName}`);
                                  }}
                                  className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-300"
                                >
                                  Mute
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onKickUser(senderUid, monitoredRoom.id, 'Kicked from room chat');
                                    notify(`Kicked ${m.senderName}`);
                                  }}
                                  className="rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-rose-300"
                                >
                                  Kick
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex gap-2 border-t border-white/[0.08] pt-4">
                {monitoredRoom.isLive && (
                  <button
                    type="button"
                    onClick={() => {
                      onCloseRoom(monitoredRoom.id);
                      setMonitoredRoomId(null);
                      notify(`Closed ${monitoredRoom.name}`);
                    }}
                    className="h-10 flex-1 rounded-lg border border-amber-500/40 bg-amber-500/15 text-xs font-bold text-amber-300"
                  >
                    Close Live Room
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onDeleteRoom(monitoredRoom.id);
                    setMonitoredRoomId(null);
                    notify(`Removed ${monitoredRoom.name}`);
                  }}
                  className="h-10 flex-1 rounded-lg bg-rose-500 text-xs font-bold text-white"
                >
                  Delete Room Permanently
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== GIFT ANIMATION PREVIEW MODAL ==================== */}
      <AnimatePresence>
        {previewGift && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewGift(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-[#F5CF74]/40 bg-[#13151C] p-6 text-center"
            >
              <motion.div
                animate={{ scale: [1, 1.18, 1], rotate: [0, 8, -8, 0] }}
                transition={{ duration: 1.4, repeat: Infinity }}
                className={`mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br ${previewGift.accentGradient} text-5xl shadow-2xl`}
              >
                {previewGift.emoji}
              </motion.div>
              <h4 className="mt-4 font-display text-lg font-bold text-white">{previewGift.name}</h4>
              <p className="mt-1 font-mono text-xs text-[#F5CF74]">
                {previewGift.coins.toLocaleString()} Coins · {previewGift.category.toUpperCase()}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Animation: {previewGift.animationStyle || 'sparkles'} ({previewGift.badgeType || 'star'})
              </p>
              <button
                type="button"
                onClick={() => setPreviewGift(null)}
                className="mt-5 h-9 w-full rounded-lg bg-[#F5CF74] text-xs font-bold text-[#140F04]"
              >
                Close Preview
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
