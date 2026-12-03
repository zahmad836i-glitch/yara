export type RoomCategory = 'All' | 'Music' | 'Gaming' | 'Chatting' | 'Poetry' | 'Funny';

export type ExcludeAllCategory = Exclude<RoomCategory, 'All'>;

export type AppTab = 'home' | 'explore' | 'party' | 'messages' | 'profile';

export type FamilyNameColor = 'red' | 'gold' | 'pink';

export interface FamilyMember {
  uid: string;
  name: string;
  avatar: string;
  role: 'Leader' | 'Co-Leader' | 'Member';
  vipLevel?: number;
  contribution?: number;
  joinedAt: string;
}

export interface FamilyChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderAvatar: string;
  senderVipLevel?: number;
  text: string;
  time: string;
}

export interface FamilyGroup {
  id: string;
  name: string;
  tag: string;
  slogan: string;
  leaderUid: string;
  leaderAuthUid?: string;
  nameColor: FamilyNameColor;
  level: number;
  points: number;
  members: FamilyMember[];
  messages?: FamilyChatMessage[];
  lastCheckInByUid?: Record<string, string>;
  createdAt: string;
}

export interface CpPartner {
  uid: string;
  name: string;
  avatar: string;
  relation: 'CP' | 'Best Friend';
  level: number;
  intimacy: number;
  pairedAt: string;
}

export interface DailyCheckinState {
  streak: number;
  lastCheckinDate: string | null;
  totalClaimedCoins: number;
}

export interface UserProfile {
  id: string;
  uid: string;
  authUid?: string;
  name: string;
  avatar: string;
  isGuest: boolean;
  isVip?: boolean;
  vipLevel?: number;
  totalRecharged?: number;
  charm?: number;
  cpPartner?: CpPartner | null;
  familyId?: string;
  familyName?: string;
  familyColor?: FamilyNameColor;
  email?: string;
  password?: string;
  walletPassword?: string;
  coins: number;
  rechargeCoins?: number;
  diamonds: number;
  gems?: number;
  level: number;
  xp: number;
  totalSentCoins?: number;
  sendingCycleKey?: string;
  claimedLevelRewards?: number[];
  claimedRoomPolicyRewards?: string[];
  claimedGrants?: string[];
  followers: number;
  following: number;
  bio: string;
  country?: string;
  language?: string;
  isCoinSeller?: boolean;
  isVerified?: boolean;
  isBlocked?: boolean;
  isBanned?: boolean;
  isMuted?: boolean;
  isSuspended?: boolean;
  suspendReason?: string;
  suspendUntil?: string;
  banReason?: string;
  lastLoginAt?: string;
  createdAt?: string;
  blockedUids?: string[];
  privacySettings?: {
    allowStrangerDms: boolean;
    showOnlineStatus: boolean;
    showRoomActivity: boolean;
  };
  notificationSettings?: {
    roomInvites: boolean;
    giftsAndCoins: boolean;
    friendRequests: boolean;
    globalEvents: boolean;
  };
}

export interface MicSeat {
  seatNumber: number;
  occupantId: string | null;
  occupantUid?: string | null;
  occupantName: string | null;
  occupantAvatar: string | null;
  occupantVipLevel?: number;
  occupantFamilyName?: string;
  occupantFamilyColor?: FamilyNameColor;
  charm?: number;
  isBoss?: boolean;
  isHost: boolean;
  isAdmin?: boolean;
  isMuted: boolean;
  isSpeaking: boolean;
  isLocked?: boolean;
}

export interface RoomParticipant {
  id: string;
  uid: string;
  name: string;
  avatar: string;
  vipLevel?: number;
  familyName?: string;
  familyColor?: FamilyNameColor;
}

export type GiftAnimationStyle =
  | 'sparkles'
  | 'fireworks'
  | 'royal-entrance'
  | 'lucky-spin'
  | 'heart-burst';

export interface GiftItem {
  id: string;
  name: string;
  urduTag: string;
  coins: number;
  emoji: string;
  image?: string;
  badgeType?: 'star' | '3d' | 'music' | '3d-music';
  animationStyle?: GiftAnimationStyle;
  accentGradient: string;
  category: 'normal' | 'lucky' | 'rebate' | 'events' | 'cp';
  maxMultiplier?: number;
  isLuckyRebate?: boolean;
  multiplierLabel?: string;
  isActive?: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderUid?: string;
  senderName: string;
  senderAvatar: string;
  senderVipLevel?: number;
  senderFamilyName?: string;
  senderFamilyColor?: FamilyNameColor;
  text: string;
  timestamp: string;
  type: 'chat' | 'system' | 'gift';
  gift?: {
    id: string;
    name: string;
    emoji: string;
    image?: string;
    coins: number;
    quantity?: number;
    recipientName: string;
    isLucky?: boolean;
    luckyMultiplier?: number;
    luckyWinCoins?: number;
  };
}

export type CoinTreePersonalTaskId =
  | 'game_consumption'
  | 'recharge_coins'
  | 'active_room'
  | 'active_new_room'
  | 'mic_room'
  | 'mic_new_room'
  | 'gifts_users'
  | 'gifts_new_users'
  | 'gift_coins';

export type CoinTreeOwnerTaskId =
  | 'owner_active_room'
  | 'owner_mic'
  | 'owner_convene'
  | 'owner_activity';

export type CoinTreeTaskId = CoinTreePersonalTaskId | CoinTreeOwnerTaskId;

export interface CoinTreeState {
  dateKey: string;
  progress: Record<CoinTreeTaskId, number>;
  claimedMilestones: string[];
  giftedRecipientsToday: string[];
  visitedRoomsToday: string[];
}

export interface VoiceRoom {
  id: string;
  name: string;
  topic: ExcludeAllCategory;
  subtitle: string;
  announcement?: string;
  bossMode?: boolean;
  rocketLevel?: number;
  rocketProgress?: number;
  coinTreeCoins?: number;
  hostId: string;
  hostUid: string;
  hostAuthUid?: string;
  hostName: string;
  hostAvatar: string;
  hostVipLevel?: number;
  hostFamilyName?: string;
  hostFamilyColor?: FamilyNameColor;
  adminIds: string[];
  adminAuthUids?: string[];
  participants: RoomParticipant[];
  coverImage: string;
  listenersCount: number;
  isLive: boolean;
  isPrivate: boolean;
  password?: string;
  country?: string;
  language?: string;
  raisedHandUids?: string[];
  createdByUser?: boolean;
  seats: MicSeat[];
  participantCharms?: Record<string, number>;
  messages: ChatMessage[];
}

export interface DirectMessage {
  id: string;
  fromMe: boolean;
  text: string;
  time: string;
}

export interface DirectThread {
  id: string;
  peerId: string;
  peerName: string;
  peerAvatar: string;
  peerStatus: string;
  roomId?: string;
  unread: number;
  messages: DirectMessage[];
}

export interface HostSpotlight {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  specialty: ExcludeAllCategory;
  followers: string;
}

export interface DailyTaskItem {
  id: 'checkin' | 'room' | 'game' | 'gift';
  title: string;
  subtitle: string;
  reward: number;
  progress: number;
  target: number;
  claimed: boolean;
}

export interface ShareRewardState {
  sharesCount: number;
  lastSharedAt?: string;
  totalEarned: number;
}

export interface RechargeRecord {
  id: string;
  fromUid: string;
  fromAuthUid?: string;
  toUid: string;
  toAuthUid?: string;
  toName: string;
  amount: number;
  creditType?: 'recharge' | 'diamonds' | 'recharge_vault';
  time: string;
  claimed?: boolean;
}

export interface UidDirectoryEntry {
  uid: string;
  authUid?: string;
  name: string;
  avatar: string;
  coins: number;
  rechargeCoins?: number;
  diamonds?: number;
  gems?: number;
  charm?: number;
  totalRecharged?: number;
  vipLevel?: number;
  level?: number;
  sendingCycleKey?: string;
  familyId?: string;
  familyName?: string;
  familyColor?: FamilyNameColor;
  cpPartner?: CpPartner | null;
  password?: string;
  walletPassword?: string;
  email?: string;
  claimedGrants?: string[];
  country?: string;
  language?: string;
  isCoinSeller?: boolean;
  isVerified?: boolean;
  isBlocked?: boolean;
  isBanned?: boolean;
  isMuted?: boolean;
  isSuspended?: boolean;
  suspendReason?: string;
  suspendUntil?: string;
  banReason?: string;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface WalletTransaction {
  id: string;
  title: string;
  detail: string;
  deltaLabel: string;
  time: string;
}

export interface GameRankEntry {
  uid: string;
  name: string;
  avatar: string;
  vipLevel?: number;
  totalWon: number;
  bestWin: number;
  winsCount: number;
  lastGame: string;
  cycleKey?: string;
}

export interface RoomContributionEntry {
  id: string;
  roomId: string;
  yamiUid: string;
  authUid?: string;
  name: string;
  avatar: string;
  vipLevel?: number;
  level?: number;
  dailyKey: string;
  dailyTotal: number;
  weeklyKey: string;
  weeklyTotal: number;
  monthlyKey: string;
  monthlyTotal: number;
  cycleKey?: string;
}

export interface FriendEntry {
  id: string;
  ownerUid: string;
  friendUid: string;
  friendAuthUid?: string;
  friendName: string;
  friendAvatar: string;
  friendVipLevel?: number;
  status: 'accepted' | 'pending';
  online?: boolean;
  roomId?: string | null;
}

export interface PresenceRecord {
  uid: string;
  name: string;
  avatar: string;
  online: boolean;
  roomId: string | null;
  lastSeenMs: number;
}

export interface GameHistoryEntry {
  id: string;
  gameId: string;
  roundNum: number;
  bet: number;
  win: number;
  net: number;
  label: string;
  serverVerified: boolean;
  receiptToken?: string;
  cycleKey?: string;
  createdAtMs: number;
}

export interface ModerationReport {
  id: string;
  reporterUid: string;
  reporterName: string;
  targetType: 'user' | 'room';
  targetId: string;
  targetName: string;
  roomId?: string;
  severity?: 'low' | 'medium' | 'high';
  reason: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface AurevoEventItem {
  id: string;
  title: string;
  subtitle: string;
  scheduleLabel: string;
  rewardLabel: string;
  category: ExcludeAllCategory;
  country: string;
  accent: string;
}

export type AdminPermission =
  | 'manage_users'
  | 'manage_admins'
  | 'manage_rooms'
  | 'manage_finance'
  | 'manage_gifts'
  | 'manage_security';

export type AdminRole = 'Super Admin' | 'Moderator' | 'Finance Admin' | 'Room Admin';

export interface AdminRecord {
  uid: string;
  name: string;
  avatar: string;
  role: AdminRole;
  permissions: AdminPermission[];
  addedByUid: string;
  createdAt: string;
}

export interface AdminActivityEntry {
  id: string;
  adminUid: string;
  adminName: string;
  action: string;
  target: string;
  category: 'user' | 'admin' | 'room' | 'finance' | 'gift' | 'security';
  createdAt: string;
}

export interface RechargePackageItem {
  id: string;
  name: string;
  label: string;
  coins: number;
  bonusCoins: number;
  priceUsd: number;
  popular?: boolean;
  active: boolean;
}

export interface HostSalaryRecord {
  id: string;
  hostUid: string;
  hostName: string;
  avatar: string;
  period: string;
  charmEarned: number;
  liveMinutes: number;
  salaryCoins: number;
  salaryUsd: number;
  status: 'pending' | 'approved' | 'paid';
  paidAt?: string;
}

export interface BanHistoryRecord {
  id: string;
  targetUid: string;
  targetName: string;
  action: 'ban' | 'unban' | 'block' | 'unblock' | 'mute' | 'unmute' | 'kick' | 'suspend' | 'unsuspend';
  reason: string;
  duration?: string;
  adminUid: string;
  adminName: string;
  createdAt: string;
}

export interface LoginActivityRecord {
  id: string;
  uid: string;
  name: string;
  method: 'Google' | 'UID' | 'Email' | 'Guest';
  deviceLabel: string;
  ipRegion: string;
  status: 'success' | 'blocked' | 'flagged';
  createdAt: string;
}

export interface FraudAlertItem {
  id: string;
  uid: string;
  userName: string;
  category?: 'financial' | 'fake_account' | 'chat_spam';
  roomId?: string;
  roomName?: string;
  ruleTitle: string;
  detail: string;
  riskScore: number;
  severity: 'medium' | 'high';
  status: 'open' | 'dismissed' | 'actioned';
  createdAt: string;
}

