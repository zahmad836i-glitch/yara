import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRightLeft,
  Award,
  Brush,
  Camera,
  Check,
  ChevronRight,
  Cloud,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Heart,
  History,
  KeyRound,
  Lock,
  LogOut,
  Medal,
  Plus,
  Power,
  Radio,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import { AVATAR_PRESETS, SPOTLIGHT_HOSTS } from '../data/seedData';
import {
  CpPartner,
  DailyTaskItem,
  ShareRewardState,
  UidDirectoryEntry,
  UserProfile,
  VoiceRoom,
} from '../types';
import { processAvatarFile, processRoomCoverFile } from '../utils/imageUpload';
import { computeSenderLevelProgress, LEVEL_BRACKETS, MAX_SENDER_LEVEL } from '../utils/level';
import { isCoinSellerUser, isOfficialIdsRechargeUser } from '../utils/storage';
import {
  calculateVipLevel,
  formatMillionLabel,
  getFamilyBadgeClass,
  getNameColorClass,
  getVipBadgeClass,
  getVipTierInfo,
} from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';
import { RewardsSection } from './RewardsSection';
import { SafeImage } from './SafeImage';
import { UserProfilePreviewModal } from './UserProfilePreviewModal';
import { VipCenterModal } from './VipCenterModal';

interface ProfileViewProps {
  user: UserProfile;
  rooms: VoiceRoom[];
  recentRoomIds?: string[];
  directory?: UidDirectoryEntry[];
  isFirebaseConnected?: boolean;
  dailyTasks: DailyTaskItem[];
  shareReward: ShareRewardState;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onUpdateWalletPassword: (nextWalletPassword: string | undefined) => void;
  onConnectGoogleSync?: () => Promise<{ ok: boolean; message: string }>;
  onSetCpPartner?: (partner: CpPartner | null) => void;
  onBoostCpIntimacy?: () => void;
  onOpenRoom: (room: VoiceRoom) => void;
  onToggleRoomLive: (roomId: string) => void;
  onUpdateRoomCover?: (roomId: string, coverImage: string) => void;
  onDeleteRoom: (roomId: string) => void;
  onCreateRoomClick: () => void;
  onOpenWallet: () => void;
  onOpenRecharge: () => void;
  onOpenFamily: () => void;
  onClaimTask: (taskId: DailyTaskItem['id']) => void;
  onShareInvite: () => void;
  onClaimLevelReward?: (milestoneLevel: number) => {
    ok: boolean;
    message: string;
  };
  onUpgradeVip?: (targetVipLevel: number) => {
    ok: boolean;
    message: string;
  };
  onOpenSettings?: () => void;
  onOpenAdminDashboard?: () => void;
  isAdminUser?: boolean;
  onLogout: () => void;
}

export function ProfileView({
  user,
  rooms,
  recentRoomIds = [],
  directory = [],
  isFirebaseConnected = false,
  dailyTasks,
  shareReward,
  onUpdateProfile,
  onUpdateWalletPassword,
  onConnectGoogleSync,
  onSetCpPartner,
  onBoostCpIntimacy,
  onOpenRoom,
  onToggleRoomLive,
  onUpdateRoomCover,
  onDeleteRoom,
  onCreateRoomClick,
  onOpenWallet,
  onOpenRecharge,
  onOpenFamily,
  onClaimTask,
  onShareInvite,
  onClaimLevelReward,
  onUpgradeVip,
  onOpenSettings,
  onOpenAdminDashboard,
  isAdminUser = false,
  onLogout,
}: ProfileViewProps) {
  const [showEditModal, setShowEditModal] = useState(false);
  const [showSelfPreview, setShowSelfPreview] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showCpModal, setShowCpModal] = useState(false);
  const [showLevelModal, setShowLevelModal] = useState(false);
  const [showVipModal, setShowVipModal] = useState(false);
  const [showMedalsModal, setShowMedalsModal] = useState(false);
  const [showRoomsModal, setShowRoomsModal] = useState(false);
  const [showRewardsModal, setShowRewardsModal] = useState(false);

  const [cpRelationChoice, setCpRelationChoice] = useState<'CP' | 'Best Friend'>('CP');
  const [cpUidInput, setCpUidInput] = useState('');
  const [cpUidError, setCpUidError] = useState('');
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);
  const [editName, setEditName] = useState(user.name);
  const [editBio, setEditBio] = useState(user.bio);
  const [editAvatar, setEditAvatar] = useState(user.avatar);
  const [uploadError, setUploadError] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassValues, setShowPassValues] = useState(false);
  const [passwordTab, setPasswordTab] = useState<'account' | 'wallet'>('account');
  const [passwordFeedback, setPasswordFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [currentWalletPass, setCurrentWalletPass] = useState('');
  const [newWalletPass, setNewWalletPass] = useState('');
  const [confirmWalletPass, setConfirmWalletPass] = useState('');
  const [walletPassFeedback, setWalletPassFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const quickFileInputRef = useRef<HTMLInputElement | null>(null);
  const modalFileInputRef = useRef<HTMLInputElement | null>(null);

  const myRooms = rooms.filter((r) => r.hostUid === user.uid || r.hostId === user.id);

  const recentRooms = useMemo(() => {
    const mapped: VoiceRoom[] = [];
    for (const rid of recentRoomIds) {
      const found = rooms.find((r) => r.id === rid);
      if (found) mapped.push(found);
    }
    return mapped.slice(0, 6);
  }, [recentRoomIds, rooms]);

  const cpCandidates = useMemo(() => {
    const fromDir = directory
      .filter((d) => d.uid !== user.uid)
      .map((d) => ({
        uid: d.uid,
        name: d.name,
        avatar: d.avatar,
        subtitle: `UID: ${d.uid}`,
      }));
    const dirUids = new Set(fromDir.map((d) => d.uid));
    const fromSpotlights = SPOTLIGHT_HOSTS.filter((h) => !dirUids.has(h.id)).map((h) => ({
      uid: h.id,
      name: h.name,
      avatar: h.avatar,
      subtitle: `${h.specialty} Host`,
    }));
    return [...fromDir, ...fromSpotlights];
  }, [directory, user.uid]);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard?.writeText(user.uid);
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1800);
  };

  const handleQuickDpUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processAvatarFile(file);
      onUpdateProfile({ avatar: dataUrl });
      setEditAvatar(dataUrl);
      setUploadError('');
    } catch {
      setUploadError('Could not load this image. Try another photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleModalDpUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processAvatarFile(file);
      setEditAvatar(dataUrl);
      setUploadError('');
    } catch {
      setUploadError('Could not load this image. Try another photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    onUpdateProfile({
      name: editName.trim(),
      bio: editBio.trim() || 'Dil se awaaz, raat ki mehfil aur behtareen dosti.',
      avatar: editAvatar,
    });
    setShowEditModal(false);
  };

  const openPasswordSettings = (defaultTab: 'account' | 'wallet' = 'account') => {
    setPasswordTab(defaultTab);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setCurrentWalletPass('');
    setNewWalletPass('');
    setConfirmWalletPass('');
    setShowPassValues(false);
    setPasswordFeedback(null);
    setWalletPassFeedback(null);
    setShowPasswordModal(true);
  };

  const handleChangeWalletPassword = (e: FormEvent) => {
    e.preventDefault();
    const hasExisting = Boolean(user.walletPassword);
    if (hasExisting && currentWalletPass.trim() !== user.walletPassword) {
      setWalletPassFeedback({ ok: false, text: 'Current Wallet Lock password is incorrect.' });
      return;
    }
    const next = newWalletPass.trim();
    if (next.length < 4) {
      setWalletPassFeedback({
        ok: false,
        text: 'Wallet Lock password must be at least 4 characters.',
      });
      return;
    }
    if (next !== confirmWalletPass.trim()) {
      setWalletPassFeedback({
        ok: false,
        text: 'New wallet password and confirm password do not match.',
      });
      return;
    }

    onUpdateWalletPassword(next);
    setCurrentWalletPass('');
    setNewWalletPass('');
    setConfirmWalletPass('');
    setWalletPassFeedback({
      ok: true,
      text: hasExisting
        ? 'Wallet Lock password updated!'
        : 'Wallet Lock password enabled! Your wallet is now locked.',
    });
  };

  const handleRemoveWalletPassword = () => {
    if (user.walletPassword && currentWalletPass.trim() !== user.walletPassword) {
      setWalletPassFeedback({
        ok: false,
        text: 'Enter your current Wallet Lock password to remove the lock.',
      });
      return;
    }
    onUpdateWalletPassword(undefined);
    setCurrentWalletPass('');
    setNewWalletPass('');
    setConfirmWalletPass('');
    setWalletPassFeedback({ ok: true, text: 'Wallet Lock password removed.' });
  };

  const handleChangePassword = (e: FormEvent) => {
    e.preventDefault();
    const fallbackPass = '1234';
    const expectedCurrent = user.password || fallbackPass;
    const current = currentPassword.trim();
    const next = newPassword.trim();
    const confirm = confirmPassword.trim();

    if (!current || current !== expectedCurrent) {
      setPasswordFeedback({ ok: false, text: 'Current password is incorrect.' });
      return;
    }
    if (next.length < 4) {
      setPasswordFeedback({ ok: false, text: 'New password must be at least 4 characters.' });
      return;
    }
    if (next !== confirm) {
      setPasswordFeedback({ ok: false, text: 'New password and confirm password do not match.' });
      return;
    }

    onUpdateProfile({ password: next });
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordFeedback({
      ok: true,
      text: 'Password updated! Use your new password next time you log in.',
    });
  };

  const hasWalletPass = Boolean(user.walletPassword && user.walletPassword.length > 0);
  const vipLevel = user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid);
  const vipTier = getVipTierInfo(vipLevel);
  const nameColorClass = getNameColorClass(vipLevel, user.uid, 'text-white');
  const levelProgress = computeSenderLevelProgress(user.totalSentCoins ?? 0);
  const effectiveLevel = Math.max(user.level, levelProgress.level);
  const claimedLevelRewards = user.claimedLevelRewards ?? [];
  const isSeller = isCoinSellerUser(user);

  return (
    <div className="min-h-full bg-[#09090C] pb-10 text-[#F7F4EC]">
      <main className="mx-auto max-w-2xl space-y-3.5 px-3.5 pt-4 sm:px-6 sm:pt-5">
        {/* 1. Top Profile Summary Card */}
        <section className="rounded-3xl border border-amber-400/20 bg-[#131217] p-4 shadow-xl sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              {/* Avatar with Quick Upload DP */}
              <div className="relative shrink-0">
                <AvatarBadge
                  name={user.name}
                  avatarId={user.avatar}
                  size="lg"
                  vipLevel={vipLevel}
                />
                <input
                  ref={quickFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleQuickDpUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => quickFileInputRef.current?.click()}
                  aria-label="Upload custom DP"
                  title="Change DP"
                  className="aurevo-gold-btn absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full shadow ring-2 ring-[#131217] transition-transform active:scale-95"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => setShowSelfPreview(true)}
                  className="flex items-center gap-1.5 text-left transition-opacity hover:opacity-85 active:scale-[0.98]"
                  title="View my profile card"
                >
                  <h1 className={`truncate font-display text-lg font-extrabold ${nameColorClass}`}>
                    {user.name}
                  </h1>
                  {user.country && (
                    <span className="shrink-0 rounded-md border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-bold text-[#F5CF74]">
                      {user.country}
                    </span>
                  )}
                </button>

                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#F5CF74] to-[#C8942B] px-2 py-0.5 font-mono text-[10px] font-black text-[#171104]">
                    Lv.{user.level}
                  </span>
                  {vipLevel > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowVipModal(true)}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-black ${getVipBadgeClass(
                        vipLevel
                      )}`}
                    >
                      <Crown className="h-3 w-3" />
                      <span>VIP {vipLevel}</span>
                    </button>
                  )}
                  {isSeller && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      Coin Seller
                    </span>
                  )}
                  {user.familyName && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${getFamilyBadgeClass(
                        user.familyColor,
                        user.familyName
                      )}`}
                    >
                      {user.familyName}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="inline-flex items-center gap-1 font-mono text-xs text-slate-400 hover:text-[#F5CF74]"
                  >
                    <span>UID {user.uid}</span>
                    {copiedUid ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-amber-400/60" />
                    )}
                  </button>
                  {user.language && (
                    <span className="text-[11px] text-slate-500">· {user.language}</span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditName(user.name);
                setEditBio(user.bio);
                setEditAvatar(user.avatar);
                setUploadError('');
                setShowEditModal(true);
              }}
              aria-label="Edit profile"
              className="flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 text-xs font-bold text-[#F5CF74] transition hover:bg-amber-400/20"
            >
              <span>Edit</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {uploadError && (
            <p className="mt-2 text-xs text-rose-400">{uploadError}</p>
          )}

          {/* Stats Row: Followers | Following | Charm */}
          <div className="mt-4 grid grid-cols-3 border-t border-amber-400/15 pt-3.5 text-center">
            <div>
              <p className="font-display text-lg font-extrabold text-white tabular-nums">
                {user.followers}
              </p>
              <p className="text-[11px] font-medium text-slate-400">Followers</p>
            </div>
            <div>
              <p className="font-display text-lg font-extrabold text-white tabular-nums">
                {user.following}
              </p>
              <p className="text-[11px] font-medium text-slate-400">Following</p>
            </div>
            <div>
              <p className="font-display text-lg font-extrabold text-[#F5CF74] tabular-nums">
                {formatMillionLabel(user.charm ?? 0)}
              </p>
              <p className="text-[11px] font-medium text-slate-400">Charm</p>
            </div>
          </div>
        </section>

        {/* 2. Golden Wallet Banner */}
        <button
          type="button"
          onClick={onOpenWallet}
          className="surface-4k-card relative flex w-full items-center justify-between overflow-hidden rounded-2xl bg-gradient-to-r from-[#FCE694] via-[#F7CE5B] to-[#D4A037] px-4 py-3 text-left ring-1 ring-inset ring-white/40 transition-transform active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-yellow-200 to-amber-500 shadow-md ring-2 ring-amber-100">
              <Star className="h-6 w-6 fill-amber-800 text-amber-900" />
            </div>
            <div>
              <p className="font-display text-lg font-extrabold text-[#1D1403]">Wallet</p>
              <p className="font-mono text-[11px] font-bold text-[#4E3507] tabular-nums">
                {hasWalletPass
                  ? 'Pass Protected'
                  : `${formatMillionLabel(user.coins)} Coins · ${user.diamonds.toLocaleString()} 💎`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[#3B2804]">
            {hasWalletPass && <Lock className="h-4 w-4" />}
            <ChevronRight className="h-5 w-5" />
          </div>
        </button>

        {/* 3. Celebrity Level & VIP Privileges Luxury Gold Cards */}
        <section className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShowLevelModal(true)}
            className="aurevo-gold-border relative flex min-h-[74px] w-full items-center justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#231B09] via-[#3A2B0E] to-[#131008] px-3.5 py-3 text-left transition-transform active:scale-[0.99]"
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-bold text-amber-300">Sender Level</p>
              <p className="mt-0.5 font-display text-lg font-black italic text-[#F8DF96]">
                LV.{user.level}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/30 bg-amber-400/15 text-[#F5CF74]">
              <Award className="h-5 w-5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowVipModal(true)}
            className="aurevo-gold-border relative flex min-h-[74px] w-full items-center justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#1C170D] via-[#2F2410] to-[#110E08] px-3.5 py-3 text-left transition-transform active:scale-[0.99]"
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-bold text-amber-200/80">VIP Center</p>
              <p className="mt-0.5 truncate font-display text-base font-black italic text-[#F5CF74]">
                {vipTier ? `${vipTier.icon} VIP ${vipLevel}` : 'Join VIP'}
              </p>
              <p className="truncate text-[10px] font-semibold text-amber-100/65">
                {vipTier ? `${vipTier.title} · +${vipTier.extraRechargePct}%` : 'VIP 1 – VIP 7 Perks'}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/30 bg-amber-400/15 text-[#F5CF74]">
              <Crown className="h-5 w-5" />
            </div>
          </button>
        </section>

        {/* 4. Main Luxury Gold Menu */}
        <section className="overflow-hidden rounded-3xl border border-amber-400/15 bg-[#131217] divide-y divide-amber-400/10 shadow-xl">
          {/* Invite new users to earn coins */}
          <button
            type="button"
            onClick={() => setShowRewardsModal(true)}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-[#F5CF74]">
                <Share2 className="h-4 w-4" />
              </span>
              <span className="truncate text-sm font-semibold text-[#F7F4EC]">
                Invite Friends &amp; Earn Coins
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-[11px] font-black text-[#171104]">
                $
              </span>
              <ChevronRight className="h-4 w-4 text-amber-400/50" />
            </div>
          </button>

          {/* VIP Center */}
          <button
            type="button"
            onClick={() => setShowVipModal(true)}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#F5CF74] to-[#C8942B] text-[#171104]">
                <Crown className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">VIP Center</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                  vipLevel > 0 ? getVipBadgeClass(vipLevel) : 'bg-white/10 text-slate-300'
                }`}
              >
                {vipTier ? `${vipTier.label} · ${vipTier.title}` : 'VIP 0'}
              </span>
              <ChevronRight className="h-4 w-4 text-amber-400/50" />
            </div>
          </button>

          {/* User level */}
          <button
            type="button"
            onClick={() => setShowLevelModal(true)}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-[#F5CF74]">
                <Award className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">Achievements &amp; Level</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-amber-300">Lv.{user.level}</span>
              <ChevronRight className="h-4 w-4 text-amber-400/50" />
            </div>
          </button>

          {/* Customization Center */}
          <button
            type="button"
            onClick={() => {
              setEditName(user.name);
              setEditBio(user.bio);
              setEditAvatar(user.avatar);
              setUploadError('');
              setShowEditModal(true);
            }}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-[#F5CF74]">
                <Brush className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">Customization Center</span>
            </div>
            <ChevronRight className="h-4 w-4 text-amber-400/50" />
          </button>

          {/* Medal of Honor */}
          <button
            type="button"
            onClick={() => setShowMedalsModal(true)}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-[#F5CF74]">
                <Medal className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">Medal of Honor</span>
            </div>
            <ChevronRight className="h-4 w-4 text-amber-400/50" />
          </button>

          {/* Shop / Daily Rewards */}
          <button
            type="button"
            onClick={() => setShowRewardsModal(true)}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-[#F5CF74]">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">Daily Tasks &amp; Rewards</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-amber-200/65">Open</span>
              <ChevronRight className="h-4 w-4 text-amber-400/50" />
            </div>
          </button>

          {/* Family */}
          <button
            type="button"
            onClick={onOpenFamily}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-[#F5CF74]">
                <Shield className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">Family &amp; Community</span>
            </div>
            <div className="flex items-center gap-2">
              {user.familyName && (
                <span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-bold text-[#F5CF74]">
                  {user.familyName}
                </span>
              )}
              <ChevronRight className="h-4 w-4 text-amber-400/50" />
            </div>
          </button>

          {/* CP & Best Friends */}
          <button
            type="button"
            onClick={() => onSetCpPartner && setShowCpModal(true)}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
                <Heart className="h-4 w-4 fill-rose-300" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">CP &amp; Best Friends</span>
            </div>
            <div className="flex items-center gap-1.5">
              {user.cpPartner && (
                <span className="text-xs font-semibold text-[#F5CF74]">
                  {user.cpPartner.name}
                </span>
              )}
              <ChevronRight className="h-4 w-4 text-amber-400/50" />
            </div>
          </button>
        </section>

        {/* 5. Secondary Utility List: My Rooms, Coin Seller, Security, Settings, Admin, Cloud Sync, Logout */}
        <section className="overflow-hidden rounded-3xl border border-amber-400/15 bg-[#131217] divide-y divide-amber-400/10 shadow-xl">
          <button
            type="button"
            onClick={() => setShowRoomsModal(true)}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-[#F5CF74]">
                <Radio className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">My Rooms &amp; Recents</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">{myRooms.length} rooms</span>
              <ChevronRight className="h-4 w-4 text-amber-400/50" />
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenRecharge}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  isSeller
                    ? 'bg-gradient-to-tr from-[#F5CF74] to-[#C8942B] text-[#171104]'
                    : 'bg-amber-400/15 text-[#F5CF74]'
                }`}
              >
                <ArrowRightLeft className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">
                {isSeller ? 'Coin Seller · Send Coins' : 'Send Coins by UID'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {isOfficialIdsRechargeUser(user.uid) ? (
                <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-extrabold text-[#F5CF74]">
                  Official
                </span>
              ) : isSeller ? (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                  Seller
                </span>
              ) : null}
              <ChevronRight className="h-4 w-4 text-amber-400/50" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => openPasswordSettings('wallet')}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-[#F5CF74]">
                <KeyRound className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-[#F7F4EC]">Security &amp; Passwords</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">
                {hasWalletPass ? 'Wallet Locked' : 'Set Pass'}
              </span>
              <ChevronRight className="h-4 w-4 text-amber-400/50" />
            </div>
          </button>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-[#F5CF74]">
                  <Settings className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-[#F7F4EC]">Settings &amp; Privacy</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">{user.language || 'English'}</span>
                <ChevronRight className="h-4 w-4 text-amber-400/50" />
              </div>
            </button>
          )}

          {onOpenAdminDashboard && (isOfficialIdsRechargeUser(user.uid) || isAdminUser) && (
            <button
              type="button"
              onClick={onOpenAdminDashboard}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#F5CF74] to-[#C8942B] text-[#171104]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-[#F5CF74]">Admin Console</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-[#F5CF74]">
                  Manage
                </span>
                <ChevronRight className="h-4 w-4 text-amber-400/50" />
              </div>
            </button>
          )}

          {onConnectGoogleSync && (
            <button
              type="button"
              disabled={isFirebaseConnected || syncLoading}
              onClick={async () => {
                if (isFirebaseConnected) return;
                setSyncLoading(true);
                setSyncFeedback(null);
                const res = await onConnectGoogleSync();
                setSyncFeedback({ ok: res.ok, text: res.message });
                setSyncLoading(false);
              }}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    isFirebaseConnected
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-sky-500/20 text-sky-300'
                  }`}
                >
                  <Cloud className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-[#F7F4EC]">Google Cloud Sync</span>
              </div>
              <span
                className={`text-xs font-bold ${
                  isFirebaseConnected ? 'text-emerald-400' : 'text-[#F5CF74]'
                }`}
              >
                {isFirebaseConnected ? 'Synced ✓' : syncLoading ? 'Connecting...' : 'Connect'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-rose-500/10"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                <LogOut className="h-4 w-4" />
              </span>
              <span className="text-sm font-bold text-rose-400">Sign Out</span>
            </div>
            <ChevronRight className="h-4 w-4 text-rose-400/50" />
          </button>
        </section>

        {syncFeedback && (
          <p
            className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
              syncFeedback.ok
                ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                : 'border-rose-400/30 bg-rose-500/15 text-rose-300'
            }`}
          >
            {syncFeedback.text}
          </p>
        )}
      </main>

      {/* Level & XP Modal */}
      <AnimatePresence>
        {showLevelModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLevelModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-elevated flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl"
            >
              <div className="mb-3 flex shrink-0 items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">Sender Level &amp; Rewards</h2>
                  <p className="text-[11px] text-slate-400">
                    Send Gifts or Coins to level up (Lv.1 – Lv.{MAX_SENDER_LEVEL})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLevelModal(false)}
                  aria-label="Close level modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mb-3 shrink-0 rounded-2xl border border-amber-400/25 bg-[#130D26] p-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold text-white">
                    <Award className="h-4 w-4 text-amber-400" />
                    Level {effectiveLevel}
                  </span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {formatMillionLabel(levelProgress.totalSentCoins)} Sent Total
                  </span>
                </div>

                <div className="mb-1 flex items-center justify-between text-[11px] text-slate-300">
                  <span>
                    {levelProgress.isMaxLevel
                      ? 'Max Level 110 Reached!'
                      : `Tier Lv.${levelProgress.currentBracket.fromLevel} → Lv.${levelProgress.currentBracket.toLevel}`}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatMillionLabel(levelProgress.sentInBracket)} /{' '}
                    {formatMillionLabel(levelProgress.currentBracket.bracketSendRequired)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-amber-400 transition-all"
                    style={{ width: `${levelProgress.bracketPercent}%` }}
                  />
                </div>

                {!levelProgress.isMaxLevel && (
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">
                      Next Level ({effectiveLevel + 1}): {levelProgress.xpPercent}%
                    </span>
                    <span className="font-bold text-emerald-300">
                      Lv.{levelProgress.currentBracket.toLevel} Reward:{' '}
                      +{formatMillionLabel(levelProgress.currentBracket.rewardCoins)} Coins
                    </span>
                  </div>
                )}
              </div>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                {LEVEL_BRACKETS.map((bracket) => {
                  const reached = effectiveLevel >= bracket.toLevel;
                  const claimed = claimedLevelRewards.includes(bracket.toLevel);
                  const isCurrent =
                    !levelProgress.isMaxLevel &&
                    levelProgress.currentBracket.toLevel === bracket.toLevel;

                  return (
                    <div
                      key={bracket.toLevel}
                      className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                        reached
                          ? 'border-emerald-400/35 bg-emerald-500/10'
                          : isCurrent
                            ? 'border-pink-400/40 bg-pink-500/10'
                            : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-xs font-extrabold text-white">
                            Lv.{bracket.fromLevel} → Lv.{bracket.toLevel}
                          </span>
                          {isCurrent && (
                            <span className="rounded-full bg-pink-500/25 px-2 py-0.5 text-[10px] font-bold text-pink-200">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-300 tabular-nums">
                          Send: {formatMillionLabel(bracket.bracketSendRequired)} Coins
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-xl bg-amber-400/15 px-2.5 py-1 font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                          +{formatMillionLabel(bracket.rewardCoins)}
                        </span>
                        {reached ? (
                          claimed ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                              <Check className="h-3 w-3" />
                              Claimed
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onClaimLevelReward?.(bracket.toLevel)}
                              className="rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-1 text-[10px] font-black text-amber-950 shadow"
                            >
                              Claim
                            </button>
                          )
                        ) : (
                          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-slate-400">
                            Locked
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dedicated Full-Screen VIP Center */}
      <VipCenterModal
        isOpen={showVipModal}
        user={user}
        onClose={() => setShowVipModal(false)}
        onUpgradeVip={onUpgradeVip}
        onOpenWallet={onOpenWallet}
        onOpenRecharge={onOpenRecharge}
      />

      {/* Self Profile Visit Modal (opened when clicking own name) */}
      <UserProfilePreviewModal
        target={
          showSelfPreview
            ? {
                id: user.id,
                uid: user.uid,
                name: user.name,
                avatar: user.avatar,
                vipLevel,
                familyName: user.familyName,
                familyColor: user.familyColor,
                roleLabel: 'Member',
                bio: user.bio,
                level: user.level,
                followingCount: user.following,
                followersCount: user.followers,
                charm: user.charm ?? 0,
                cpPartnerName: user.cpPartner?.name,
                isAdmin: false,
                isSelf: true,
                canGift: false,
              }
            : null
        }
        onClose={() => setShowSelfPreview(false)}
        onEditProfile={() => {
          setEditName(user.name);
          setEditBio(user.bio);
          setEditAvatar(user.avatar);
          setUploadError('');
          setShowEditModal(true);
        }}
      />

      {/* Medal of Honor Modal */}
      <AnimatePresence>
        {showMedalsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowMedalsModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-elevated w-full max-w-md rounded-t-3xl p-6 text-white shadow-2xl sm:rounded-3xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Medal className="h-5 w-5 text-amber-300" />
                  <h2 className="font-display text-lg font-bold">Medal of Honor</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMedalsModal(false)}
                  aria-label="Close medals modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {vipTier && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black ${getVipBadgeClass(
                      vipLevel
                    )}`}
                  >
                    <Crown className="h-4 w-4" />
                    {vipTier.label} · {vipTier.title}
                  </span>
                )}
                {user.familyName && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold ${getFamilyBadgeClass(
                      user.familyColor,
                      user.familyName
                    )}`}
                  >
                    <Shield className="h-4 w-4" />
                    {user.familyName}
                  </span>
                )}
                {(user.charm ?? 0) >= 1000 && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-pink-400/35 bg-pink-500/15 px-3 py-1.5 text-xs font-bold text-pink-200">
                    <Heart className="h-4 w-4 fill-pink-400 text-pink-400" />
                    Charm Star
                  </span>
                )}
                {user.coins >= 1_000_000 && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
                    <Sparkles className="h-4 w-4 text-emerald-300" />
                    High Roller
                  </span>
                )}
                {!vipTier &&
                  !user.familyName &&
                  (user.charm ?? 0) < 1000 &&
                  user.coins < 1_000_000 && (
                    <p className="text-xs text-slate-300">
                      Send gifts, unlock VIP, join a family, or play games to unlock Medal of Honor badges.
                    </p>
                  )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Invite & Daily Tasks Modal */}
      <AnimatePresence>
        {showRewardsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRewardsModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-elevated max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">Rewards &amp; Daily Tasks</h2>
                <button
                  type="button"
                  onClick={() => setShowRewardsModal(false)}
                  aria-label="Close rewards modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <RewardsSection
                uid={user.uid}
                dailyTasks={dailyTasks}
                shareReward={shareReward}
                onClaimTask={onClaimTask}
                onShareInvite={onShareInvite}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* My Rooms & Recents Modal */}
      <AnimatePresence>
        {showRoomsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRoomsModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-elevated max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">My Rooms &amp; Recents</h2>
                  <p className="text-xs text-slate-400">1 open room max per ID</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRoomsModal(false);
                      onCreateRoomClick();
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-3 text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Room</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRoomsModal(false)}
                    aria-label="Close rooms modal"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {myRooms.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No rooms created yet. Tap New Room to open your live room!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {myRooms.map((room) => (
                    <div
                      key={room.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#140E28] p-3"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#1C1238]">
                          <SafeImage
                            src={room.coverImage}
                            alt={room.name}
                            fallbackTitle={room.name}
                            className="h-full w-full object-cover"
                          />
                          {onUpdateRoomCover && (
                            <label
                              htmlFor={`my-room-dp-${room.id}`}
                              title="Change Room DP"
                              className="absolute inset-0 flex cursor-pointer items-end justify-end bg-gradient-to-t from-black/70 via-transparent to-transparent p-1 opacity-90 hover:opacity-100"
                            >
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-500 text-white shadow">
                                <Camera className="h-3 w-3" />
                              </span>
                              <input
                                id={`my-room-dp-${room.id}`}
                                type="file"
                                accept="image/*"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  try {
                                    const compressed = await processRoomCoverFile(file);
                                    onUpdateRoomCover(room.id, compressed);
                                  } catch {
                                    // ignore invalid image
                                  } finally {
                                    e.target.value = '';
                                  }
                                }}
                                className="sr-only"
                              />
                            </label>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="truncate font-display text-sm font-bold text-white">
                            {room.name}
                          </h4>
                          <p className="text-xs text-slate-400">
                            {room.topic} · {room.isLive ? 'Live' : 'Closed'} ·{' '}
                            {room.isPrivate ? 'Private' : 'Public'}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleRoomLive(room.id)}
                          className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold ${
                            room.isLive
                              ? 'border border-rose-400/30 bg-rose-500/15 text-rose-200'
                              : 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{room.isLive ? 'Close' : 'Open'}</span>
                        </button>
                        {room.isLive && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomsModal(false);
                              onOpenRoom(room);
                            }}
                            className="min-h-[34px] rounded-xl bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/15"
                          >
                            Enter
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteRoom(room.id)}
                          aria-label={`Delete ${room.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {recentRooms.length > 0 && (
                <div className="mt-5 border-t border-white/10 pt-4">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                    <History className="h-3.5 w-3.5" />
                    <span>Recently Visited</span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {recentRooms.map((room) => (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => {
                          setShowRoomsModal(false);
                          onOpenRoom(room);
                        }}
                        className="flex w-36 shrink-0 items-center gap-2 rounded-2xl border border-white/10 bg-[#140E28] p-2 text-left hover:border-pink-400/45"
                      >
                        <SafeImage
                          src={room.coverImage}
                          alt={room.name}
                          className="h-9 w-9 shrink-0 rounded-xl object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">{room.name}</p>
                          <p className="truncate text-[10px] text-slate-400">{room.hostName}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Profile & Custom DP Modal */}
      <AnimatePresence>
        {showEditModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="glass-elevated max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl sm:pb-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-white">Edit Profile &amp; DP</h2>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  aria-label="Close edit profile"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="flex items-center gap-4">
                  <AvatarBadge
                    name={editName || user.name}
                    avatarId={editAvatar}
                    size="lg"
                    vipLevel={vipLevel}
                  />
                  <div className="flex-1">
                    <input
                      ref={modalFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleModalDpUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => modalFileInputRef.current?.click()}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-pink-400/40 bg-pink-500/15 px-3.5 text-xs font-bold text-pink-200 hover:bg-pink-500/25"
                    >
                      <Upload className="h-4 w-4" />
                      <span>Upload Custom DP</span>
                    </button>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Choose any photo from gallery or pick a style below.
                    </p>
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-xs font-medium text-slate-300">
                    Or Pick Avatar Style
                  </span>
                  <div className="flex flex-wrap gap-3">
                    {AVATAR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setEditAvatar(preset.id)}
                        className={`rounded-full p-0.5 transition-transform ${
                          editAvatar === preset.id
                            ? 'scale-110 ring-2 ring-pink-400'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        <AvatarBadge name={editName || user.name} avatarId={preset.id} size="md" />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="edit-stage-name"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Stage Name
                  </label>
                  <input
                    id="edit-stage-name"
                    type="text"
                    maxLength={24}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#120C24] px-4 text-sm font-bold text-white focus:border-pink-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-bio"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Bio
                  </label>
                  <textarea
                    id="edit-bio"
                    rows={2}
                    maxLength={100}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#120C24] px-4 py-2.5 text-sm text-white focus:border-pink-400 focus:outline-none"
                  />
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] flex-1 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-4 text-sm font-bold text-white"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Security & Passwords Modal */}
      <AnimatePresence>
        {showPasswordModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="glass-elevated max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl sm:pb-6"
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#7C3AED] to-[#EC4899] text-white">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">Security &amp; Passwords</h2>
                    <p className="text-xs text-slate-400">
                      Manage Account Login &amp; Wallet Lock Password
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  aria-label="Close password settings"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#120C24] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setPasswordTab('wallet');
                    setWalletPassFeedback(null);
                  }}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
                    passwordTab === 'wallet'
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Wallet Pass</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPasswordTab('account');
                    setPasswordFeedback(null);
                  }}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
                    passwordTab === 'account'
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Account Login</span>
                </button>
              </div>

              {passwordTab === 'wallet' ? (
                <form onSubmit={handleChangeWalletPassword} className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs">
                    <span className="font-semibold text-amber-200">Wallet Lock Status</span>
                    <span
                      className={`font-bold ${
                        hasWalletPass ? 'text-emerald-300' : 'text-slate-300'
                      }`}
                    >
                      {hasWalletPass ? 'Locked & Protected' : 'Not Set'}
                    </span>
                  </div>

                  {hasWalletPass && (
                    <div>
                      <label
                        htmlFor="profile-wallet-current"
                        className="mb-1.5 block text-xs font-medium text-slate-300"
                      >
                        Current Wallet Lock Password
                      </label>
                      <input
                        id="profile-wallet-current"
                        type={showPassValues ? 'text' : 'password'}
                        value={currentWalletPass}
                        onChange={(e) => setCurrentWalletPass(e.target.value)}
                        placeholder="Enter current wallet password"
                        className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#120C24] px-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="profile-wallet-new"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      New Wallet Lock Password
                    </label>
                    <input
                      id="profile-wallet-new"
                      type={showPassValues ? 'text' : 'password'}
                      value={newWalletPass}
                      onChange={(e) => setNewWalletPass(e.target.value)}
                      placeholder="Minimum 4 characters"
                      className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#120C24] px-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-wallet-confirm"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Confirm Wallet Lock Password
                    </label>
                    <input
                      id="profile-wallet-confirm"
                      type={showPassValues ? 'text' : 'password'}
                      value={confirmWalletPass}
                      onChange={(e) => setConfirmWalletPass(e.target.value)}
                      placeholder="Re-enter wallet password"
                      className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#120C24] px-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowPassValues((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
                  >
                    {showPassValues ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showPassValues ? 'Hide passwords' : 'Show passwords'}</span>
                  </button>

                  {walletPassFeedback && (
                    <p
                      className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                        walletPassFeedback.ok
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {walletPassFeedback.text}
                    </p>
                  )}

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowPasswordModal(false)}
                      className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-slate-200"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      className="min-h-[44px] flex-1 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-4 text-sm font-bold text-white"
                    >
                      {hasWalletPass ? 'Update Pass' : 'Save Wallet Pass'}
                    </button>
                  </div>

                  {hasWalletPass && (
                    <button
                      type="button"
                      onClick={handleRemoveWalletPassword}
                      className="w-full rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      Remove Wallet Lock Password
                    </button>
                  )}
                </form>
              ) : (
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div>
                    <label
                      htmlFor="settings-current-password"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        id="settings-current-password"
                        type={showPassValues ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#120C24] pl-4 pr-11 text-sm text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassValues((prev) => !prev)}
                        aria-label={showPassValues ? 'Hide passwords' : 'Show passwords'}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                      >
                        {showPassValues ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="settings-new-password"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      New Password
                    </label>
                    <input
                      id="settings-new-password"
                      type={showPassValues ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 4 characters"
                      className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#120C24] px-4 text-sm text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-confirm-password"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Confirm New Password
                    </label>
                    <input
                      id="settings-confirm-password"
                      type={showPassValues ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#120C24] px-4 text-sm text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                    />
                  </div>

                  {passwordFeedback && (
                    <p
                      className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                        passwordFeedback.ok
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {passwordFeedback.text}
                    </p>
                  )}

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowPasswordModal(false)}
                      className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-slate-200"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      className="min-h-[44px] flex-1 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-4 text-sm font-bold text-white"
                    >
                      Update Password
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CP & Best Friends Pairing Modal */}
      <AnimatePresence>
        {showCpModal && onSetCpPartner && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="glass-elevated max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl sm:pb-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Heart className="h-5 w-5 fill-pink-400 text-pink-400" />
                  <h2 className="font-display text-lg font-bold text-white">
                    CP &amp; Best Friends
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCpModal(false)}
                  aria-label="Close CP modal"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {user.cpPartner && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-pink-400/30 bg-pink-500/10 p-3">
                  <div className="flex items-center gap-2.5">
                    <AvatarBadge name={user.cpPartner.name} avatarId={user.cpPartner.avatar} size="sm" />
                    <div>
                      <p className="text-xs font-bold text-white">
                        {user.cpPartner.name} · {user.cpPartner.relation} Lv.{user.cpPartner.level}
                      </p>
                      <p className="flex items-center gap-1 font-mono text-[11px] text-amber-300">
                        <Flame className="h-3 w-3" />
                        Intimacy: {user.cpPartner.intimacy.toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {onBoostCpIntimacy && (
                      <button
                        type="button"
                        onClick={onBoostCpIntimacy}
                        className="rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 px-2.5 py-1.5 text-[11px] font-bold text-white"
                      >
                        +100 Heart
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSetCpPartner(null)}
                      className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-rose-500/20"
                    >
                      Unpair
                    </button>
                  </div>
                </div>
              )}

              <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#120C24] p-1">
                {(['CP', 'Best Friend'] as const).map((rel) => (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => setCpRelationChoice(rel)}
                    className={`min-h-[38px] rounded-xl text-xs font-bold transition-colors ${
                      cpRelationChoice === rel
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {rel}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const cleanUid = cpUidInput.replace(/^uid\s*:?\s*/i, '').trim();
                  if (!cleanUid) {
                    setCpUidError('Please enter a valid UID.');
                    return;
                  }
                  if (cleanUid === user.uid) {
                    setCpUidError('Enter another user UID to pair.');
                    return;
                  }
                  const dirMatch = directory.find((d) => d.uid === cleanUid);
                  onSetCpPartner({
                    uid: cleanUid,
                    name: dirMatch ? dirMatch.name : `User ${cleanUid}`,
                    avatar: dirMatch ? dirMatch.avatar : 'indigo-cyan',
                    relation: cpRelationChoice,
                    level: 1,
                    intimacy: 100,
                    pairedAt: new Date().toLocaleDateString(),
                  });
                  setCpUidInput('');
                  setCpUidError('');
                  setShowCpModal(false);
                }}
                className="mb-4 rounded-2xl border border-pink-400/20 bg-[#140E28] p-3"
              >
                <label
                  htmlFor="cp-pair-uid"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-pink-200"
                >
                  Pair Directly by UID
                </label>
                <div className="flex gap-2">
                  <input
                    id="cp-pair-uid"
                    type="text"
                    value={cpUidInput}
                    onChange={(e) => {
                      setCpUidInput(e.target.value);
                      setCpUidError('');
                    }}
                    placeholder="Enter UID (e.g. 2481930)"
                    className="min-h-[40px] flex-1 rounded-xl border border-white/15 bg-[#120C24] px-3 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] shrink-0 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 text-xs font-bold text-white"
                  >
                    Pair UID
                  </button>
                </div>
                {cpUidError && (
                  <p className="mt-1.5 text-[11px] font-semibold text-rose-300">{cpUidError}</p>
                )}
              </form>

              <div className="space-y-2">
                {cpCandidates.map((cand) => (
                  <div
                    key={cand.uid}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#140E28] p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <AvatarBadge name={cand.name} avatarId={cand.avatar} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">{cand.name}</p>
                        <p className="truncate text-[11px] text-slate-400">{cand.subtitle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSetCpPartner({
                          uid: cand.uid,
                          name: cand.name,
                          avatar: cand.avatar,
                          relation: cpRelationChoice,
                          level: 1,
                          intimacy: 100,
                          pairedAt: new Date().toLocaleDateString(),
                        });
                        setShowCpModal(false);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Pair</span>
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
