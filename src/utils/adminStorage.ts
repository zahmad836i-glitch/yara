import { GIFT_CATALOG } from '../data/seedData';
import {
  AdminActivityEntry,
  AdminPermission,
  AdminRecord,
  AdminRole,
  BanHistoryRecord,
  FraudAlertItem,
  GiftItem,
  HostSalaryRecord,
  LoginActivityRecord,
  RechargePackageItem,
  UidDirectoryEntry,
  UserProfile,
  VoiceRoom,
} from '../types';
import { OFFICIAL_RECHARGE_UID } from './storage';

const ADMIN_KEYS = {
  ADMINS: 'yami_star_admin_records_v4',
  ACTIVITIES: 'yami_star_admin_activities_v4',
  PACKAGES: 'yami_star_admin_packages_v4',
  SALARIES: 'yami_star_admin_salaries_v4',
  GIFTS: 'yami_star_admin_gifts_v4',
  BAN_HISTORY: 'yami_star_admin_ban_history_v4',
  LOGIN_ACTIVITY: 'yami_star_admin_login_activity_v4',
  DISMISSED_FRAUD: 'yami_star_admin_dismissed_fraud_v4',
};

export const ALL_ADMIN_PERMISSIONS: { id: AdminPermission; label: string; description: string }[] = [
  { id: 'manage_users', label: 'User Management', description: 'Verify, block, ban & adjust balances' },
  { id: 'manage_admins', label: 'Admin Management', description: 'Create/remove admins & edit permissions' },
  { id: 'manage_rooms', label: 'Room Management', description: 'Monitor, close & remove voice rooms' },
  { id: 'manage_finance', label: 'Finance Management', description: 'Packages, host salaries & payments' },
  { id: 'manage_gifts', label: 'Gift Management', description: 'Add/edit gifts, prices & animations' },
  { id: 'manage_security', label: 'Reports & Security', description: 'Reports, fraud alerts, bans & logins' },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  'Super Admin': [
    'manage_users',
    'manage_admins',
    'manage_rooms',
    'manage_finance',
    'manage_gifts',
    'manage_security',
  ],
  Moderator: ['manage_users', 'manage_rooms', 'manage_security'],
  'Finance Admin': ['manage_finance', 'manage_gifts'],
  'Room Admin': ['manage_rooms', 'manage_security'],
};

export const DEFAULT_RECHARGE_PACKAGES: RechargePackageItem[] = [
  {
    id: 'pkg-2m',
    name: 'Starter Pack',
    label: '2M',
    coins: 2_000_000,
    bonusCoins: 100_000,
    priceUsd: 2,
    active: true,
  },
  {
    id: 'pkg-10m',
    name: 'Bronze Party',
    label: '10M',
    coins: 10_000_000,
    bonusCoins: 750_000,
    priceUsd: 10,
    active: true,
  },
  {
    id: 'pkg-40m',
    name: 'Silver Crown',
    label: '40M',
    coins: 40_000_000,
    bonusCoins: 4_000_000,
    priceUsd: 40,
    active: true,
  },
  {
    id: 'pkg-100m',
    name: 'Gold Lounge',
    label: '100M',
    coins: 100_000_000,
    bonusCoins: 12_000_000,
    priceUsd: 99,
    popular: true,
    active: true,
  },
  {
    id: 'pkg-500m',
    name: 'Royal Sovereign',
    label: '500M',
    coins: 500_000_000,
    bonusCoins: 75_000_000,
    priceUsd: 479,
    active: true,
  },
  {
    id: 'pkg-1000m',
    name: 'Imperial Vault',
    label: '1,000M',
    coins: 1_000_000_000,
    bonusCoins: 180_000_000,
    priceUsd: 899,
    active: true,
  },
  {
    id: 'pkg-5000m',
    name: 'AUREVO Black Titan',
    label: '5,000M',
    coins: 5_000_000_000,
    bonusCoins: 1_000_000_000,
    priceUsd: 3999,
    popular: true,
    active: true,
  },
];

function safeParseStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function formatIsoTimestampNow(): string {
  return new Date().toLocaleString([], {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Safari / Mobile';
  if (/Android/i.test(ua)) return 'Android Mobile';
  if (/Mac/i.test(ua)) return 'macOS Desktop';
  if (/Win/i.test(ua)) return 'Windows Desktop';
  if (/Linux/i.test(ua)) return 'Linux Desktop';
  return 'Web Client';
}

export function loadAdminRecords(currentUser?: UserProfile | null): AdminRecord[] {
  const stored = safeParseStorage<AdminRecord[]>(ADMIN_KEYS.ADMINS, []);
  const map = new Map<string, AdminRecord>();
  stored.forEach((rec) => {
    if (!rec || !rec.uid) return;
    // Only UID 6335528 can ever hold Super Admin; purge any legacy auto-seeded SYSTEM admins
    if (rec.uid !== OFFICIAL_RECHARGE_UID && (rec.role === 'Super Admin' || rec.addedByUid === 'SYSTEM')) {
      return;
    }
    map.set(rec.uid, rec);
  });

  const existingRoot = map.get(OFFICIAL_RECHARGE_UID);
  map.set(OFFICIAL_RECHARGE_UID, {
    uid: OFFICIAL_RECHARGE_UID,
    name:
      currentUser?.uid === OFFICIAL_RECHARGE_UID && currentUser.name
        ? currentUser.name
        : existingRoot?.name || 'Super Admin 6335528',
    avatar:
      currentUser?.uid === OFFICIAL_RECHARGE_UID && currentUser.avatar
        ? currentUser.avatar
        : existingRoot?.avatar || 'gold-crown',
    role: 'Super Admin',
    permissions: [...DEFAULT_ROLE_PERMISSIONS['Super Admin']],
    addedByUid: 'SYSTEM',
    createdAt: existingRoot?.createdAt || formatIsoTimestampNow(),
  });

  const list = Array.from(map.values());
  saveAdminRecords(list);
  return list;
}

export function saveAdminRecords(records: AdminRecord[]): void {
  safeWriteStorage(ADMIN_KEYS.ADMINS, records);
}

export function loadAdminActivities(): AdminActivityEntry[] {
  return safeParseStorage<AdminActivityEntry[]>(ADMIN_KEYS.ACTIVITIES, []);
}

export function saveAdminActivities(entries: AdminActivityEntry[]): void {
  safeWriteStorage(ADMIN_KEYS.ACTIVITIES, entries.slice(0, 150));
}

export function loadRechargePackages(): RechargePackageItem[] {
  const stored = safeParseStorage<RechargePackageItem[]>(ADMIN_KEYS.PACKAGES, []);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  saveRechargePackages(DEFAULT_RECHARGE_PACKAGES);
  return DEFAULT_RECHARGE_PACKAGES;
}

export function saveRechargePackages(packages: RechargePackageItem[]): void {
  safeWriteStorage(ADMIN_KEYS.PACKAGES, packages);
}

export function loadHostSalaries(): HostSalaryRecord[] {
  return safeParseStorage<HostSalaryRecord[]>(ADMIN_KEYS.SALARIES, []);
}

export function saveHostSalaries(records: HostSalaryRecord[]): void {
  safeWriteStorage(ADMIN_KEYS.SALARIES, records);
}

export function loadManagedGifts(): GiftItem[] {
  const stored = safeParseStorage<GiftItem[]>(ADMIN_KEYS.GIFTS, []);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored.map((g) => ({
      ...g,
      isActive: g.isActive !== false,
      animationStyle: g.animationStyle || (g.badgeType === '3d' || g.badgeType === '3d-music' ? 'royal-entrance' : 'sparkles'),
    }));
  }
  const seeded: GiftItem[] = GIFT_CATALOG.map((g) => ({
    ...g,
    isActive: true,
    animationStyle:
      g.category === 'lucky'
        ? 'lucky-spin'
        : g.category === 'cp'
          ? 'heart-burst'
          : g.badgeType === '3d-music' || g.badgeType === '3d'
            ? 'royal-entrance'
            : 'sparkles',
  }));
  saveManagedGifts(seeded);
  return seeded;
}

export function saveManagedGifts(gifts: GiftItem[]): void {
  safeWriteStorage(ADMIN_KEYS.GIFTS, gifts);
}

export function loadBanHistory(): BanHistoryRecord[] {
  return safeParseStorage<BanHistoryRecord[]>(ADMIN_KEYS.BAN_HISTORY, []);
}

export function saveBanHistory(records: BanHistoryRecord[]): void {
  safeWriteStorage(ADMIN_KEYS.BAN_HISTORY, records.slice(0, 200));
}

export function loadLoginActivity(): LoginActivityRecord[] {
  return safeParseStorage<LoginActivityRecord[]>(ADMIN_KEYS.LOGIN_ACTIVITY, []);
}

export function saveLoginActivity(records: LoginActivityRecord[]): void {
  safeWriteStorage(ADMIN_KEYS.LOGIN_ACTIVITY, records.slice(0, 200));
}

export function loadDismissedFraudIds(): string[] {
  return safeParseStorage<string[]>(ADMIN_KEYS.DISMISSED_FRAUD, []);
}

export function saveDismissedFraudIds(ids: string[]): void {
  safeWriteStorage(ADMIN_KEYS.DISMISSED_FRAUD, ids.slice(0, 200));
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const escapeCell = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  try {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch {
    // ignore download errors in restricted environments
  }
}

export function deriveFraudAlerts(params: {
  directory: { uid: string; name: string; coins: number; isVerified?: boolean; isBanned?: boolean; isBlocked?: boolean }[];
  rechargeHistory: { id: string; fromUid: string; toUid: string; toName: string; amount: number; time: string }[];
  loginActivity: LoginActivityRecord[];
  dismissedIds: string[];
}): FraudAlertItem[] {
  const { directory, rechargeHistory, loginActivity, dismissedIds } = params;
  const dismissed = new Set(dismissedIds);
  const alerts: FraudAlertItem[] = [];

  // 1. High-volume single transfers (>= 500M from non-official accounts)
  rechargeHistory.forEach((rec) => {
    if (rec.amount >= 500_000_000 && rec.fromUid !== OFFICIAL_RECHARGE_UID) {
      const id = `fraud-tx-${rec.id}`;
      alerts.push({
        id,
        uid: rec.fromUid,
        userName: `UID ${rec.fromUid}`,
        category: 'financial',
        ruleTitle: 'Abnormal Large Transfer',
        detail: `Transferred ${rec.amount.toLocaleString()} coins to ${rec.toName} (${rec.toUid})`,
        riskScore: 86,
        severity: 'high',
        status: dismissed.has(id) ? 'dismissed' : 'open',
        createdAt: rec.time || formatIsoTimestampNow(),
      });
    }
  });

  // 2. Rapid transfer velocity (3+ outgoing transfers from same UID)
  const txCounts = new Map<string, number>();
  rechargeHistory.forEach((rec) => {
    if (rec.fromUid !== OFFICIAL_RECHARGE_UID) {
      txCounts.set(rec.fromUid, (txCounts.get(rec.fromUid) ?? 0) + 1);
    }
  });
  txCounts.forEach((count, uid) => {
    if (count >= 3) {
      const entry = directory.find((d) => d.uid === uid);
      const id = `fraud-vel-${uid}`;
      alerts.push({
        id,
        uid,
        userName: entry?.name || `UID ${uid}`,
        category: 'financial',
        ruleTitle: 'High-Velocity Coin Transfers',
        detail: `${count} outgoing coin transfers detected from this UID`,
        riskScore: 74,
        severity: 'medium',
        status: dismissed.has(id) ? 'dismissed' : 'open',
        createdAt: formatIsoTimestampNow(),
      });
    }
  });

  // 3. Unverified high-balance wallets (>= 1B excluding Official Root)
  directory.forEach((entry) => {
    if (entry.uid !== OFFICIAL_RECHARGE_UID && !entry.isVerified && entry.coins >= 1_000_000_000) {
      const id = `fraud-bal-${entry.uid}`;
      alerts.push({
        id,
        uid: entry.uid,
        userName: entry.name,
        category: 'financial',
        ruleTitle: 'Unverified Whale Balance',
        detail: `Holds ${entry.coins.toLocaleString()} coins without account verification`,
        riskScore: 68,
        severity: 'medium',
        status: dismissed.has(id) ? 'dismissed' : 'open',
        createdAt: formatIsoTimestampNow(),
      });
    }
  });

  // 4. Blocked or flagged login attempts
  loginActivity.forEach((log) => {
    if (log.status === 'blocked' || log.status === 'flagged') {
      const id = `fraud-login-${log.id}`;
      alerts.push({
        id,
        uid: log.uid,
        userName: log.name,
        category: 'financial',
        ruleTitle: log.status === 'blocked' ? 'Blocked Account Login Attempt' : 'Flagged Session Activity',
        detail: `${log.method} login from ${log.deviceLabel} (${log.ipRegion})`,
        riskScore: log.status === 'blocked' ? 92 : 65,
        severity: log.status === 'blocked' ? 'high' : 'medium',
        status: dismissed.has(id) ? 'dismissed' : 'open',
        createdAt: log.createdAt,
      });
    }
  });

  return alerts;
}

export function deriveFakeAndSpamAlerts(params: {
  directory: UidDirectoryEntry[];
  rooms: VoiceRoom[];
  dismissedIds: string[];
}): FraudAlertItem[] {
  const { directory, rooms, dismissedIds } = params;
  const dismissed = new Set(dismissedIds);
  const alerts: FraudAlertItem[] = [];

  // 1. Duplicate display names across multiple UIDs (potential clone / fake accounts)
  const nameBuckets = new Map<string, UidDirectoryEntry[]>();
  directory.forEach((entry) => {
    const key = entry.name.trim().toLowerCase();
    if (!key) return;
    const list = nameBuckets.get(key) || [];
    list.push(entry);
    nameBuckets.set(key, list);
  });

  nameBuckets.forEach((entries) => {
    if (entries.length >= 2) {
      entries.forEach((entry) => {
        if (entry.uid === OFFICIAL_RECHARGE_UID || entry.isVerified || entry.isSuspended || entry.isBanned) {
          return;
        }
        const id = `fake-dup-${entry.uid}`;
        alerts.push({
          id,
          uid: entry.uid,
          userName: entry.name,
          category: 'fake_account',
          ruleTitle: 'Duplicate Clone Account',
          detail: `${entries.length} accounts share display name "${entry.name}" without verification`,
          riskScore: 76,
          severity: 'medium',
          status: dismissed.has(id) ? 'dismissed' : 'open',
          createdAt: entry.createdAt || formatIsoTimestampNow(),
        });
      });
    }
  });

  // 2. Unverified account with no Google/Email link and suspicious coin/spam profile pattern
  directory.forEach((entry) => {
    if (entry.uid === OFFICIAL_RECHARGE_UID || entry.isVerified || entry.isSuspended || entry.isBanned) {
      return;
    }
    const lowerName = entry.name.toLowerCase();
    const suspiciousName =
      /^(guest|test|bot|fake|spam|user\d{3,}|aaa+|zzz+)/i.test(lowerName) ||
      /(free\s*coins|promo|whatsapp|t\.me|http)/i.test(lowerName);
    const noIdentityLink = !entry.authUid && !entry.email;
    if (suspiciousName || (noIdentityLink && (entry.coins ?? 0) > 10_000_000)) {
      const id = `fake-bot-${entry.uid}`;
      alerts.push({
        id,
        uid: entry.uid,
        userName: entry.name,
        category: 'fake_account',
        ruleTitle: suspiciousName ? 'Suspicious Bot / Promo Profile' : 'Unlinked Guest High Balance',
        detail: suspiciousName
          ? `Username "${entry.name}" matches automated spam or promo pattern`
          : `Unlinked guest UID holds ${entry.coins.toLocaleString()} coins with no verified email or Google auth`,
        riskScore: suspiciousName ? 88 : 72,
        severity: suspiciousName ? 'high' : 'medium',
        status: dismissed.has(id) ? 'dismissed' : 'open',
        createdAt: entry.createdAt || formatIsoTimestampNow(),
      });
    }
  });

  // 3. Live room chat spam (3+ repeated or rapid flood messages, or external spam URLs)
  rooms.forEach((room) => {
    const senderCounts = new Map<string, { name: string; uid: string; count: number; duplicates: number; lastTexts: Set<string>; lastTime: string }>();
    room.messages.forEach((msg) => {
      if (msg.type !== 'chat') return;
      const uid = msg.senderUid || msg.senderId.replace(/^usr-/, '');
      if (!uid || uid === OFFICIAL_RECHARGE_UID) return;
      const cleanText = msg.text.trim().toLowerCase();
      const hasUrlSpam = /(https?:\/\/|t\.me\/|wa\.me\/|bit\.ly\/|free\s*coins)/i.test(cleanText);
      const prev = senderCounts.get(uid) || {
        name: msg.senderName,
        uid,
        count: 0,
        duplicates: 0,
        lastTexts: new Set<string>(),
        lastTime: msg.timestamp,
      };
      const isDup = prev.lastTexts.has(cleanText);
      prev.lastTexts.add(cleanText);
      prev.count += 1;
      if (isDup) prev.duplicates += 1;
      prev.lastTime = msg.timestamp;
      senderCounts.set(uid, prev);

      if (hasUrlSpam) {
        const urlId = `spam-url-${room.id}-${msg.id}`;
        alerts.push({
          id: urlId,
          uid,
          userName: msg.senderName,
          category: 'chat_spam',
          roomId: room.id,
          roomName: room.name,
          ruleTitle: 'External Link / Promo Spam',
          detail: `Posted blocked promo/link text in "${room.name}": "${msg.text.slice(0, 60)}"`,
          riskScore: 91,
          severity: 'high',
          status: dismissed.has(urlId) ? 'dismissed' : 'open',
          createdAt: msg.timestamp || formatIsoTimestampNow(),
        });
      }
    });

    senderCounts.forEach((info, uid) => {
      if (info.duplicates >= 2 || info.count >= 6) {
        const floodId = `spam-flood-${room.id}-${uid}`;
        alerts.push({
          id: floodId,
          uid,
          userName: info.name,
          category: 'chat_spam',
          roomId: room.id,
          roomName: room.name,
          ruleTitle: 'Room Chat Flood / Repeat Spam',
          detail: `${info.count} chat messages (${info.duplicates} duplicates) sent in "${room.name}"`,
          riskScore: 84,
          severity: 'high',
          status: dismissed.has(floodId) ? 'dismissed' : 'open',
          createdAt: info.lastTime || formatIsoTimestampNow(),
        });
      }
    });
  });

  return alerts;
}
