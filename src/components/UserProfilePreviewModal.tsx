import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Edit3,
  Gift,
  Heart,
  MicOff,
  Share2,
  Shield,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { FamilyNameColor } from '../types';
import { getNameColorClass, getVipBadgeClass, getVipTierInfo } from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';

export interface PreviewProfileTarget {
  id: string;
  uid?: string;
  name: string;
  avatar: string;
  vipLevel?: number;
  familyName?: string;
  familyColor?: FamilyNameColor;
  roleLabel: string;
  bio?: string;
  level?: number;
  followersLabel?: string;
  followingCount?: number;
  followersCount?: number;
  charm?: number;
  cpPartnerName?: string;
  isAdmin?: boolean;
  isSelf?: boolean;
  canGift?: boolean;
  canFollow?: boolean;
  isFollowing?: boolean;
}

interface UserProfilePreviewModalProps {
  target: PreviewProfileTarget | null;
  onClose: () => void;
  onSendGift?: (recipientName: string) => void;
  onToggleFollow?: (targetId: string) => void;
  onEditProfile?: () => void;
  onLeaveMic?: () => void;
}

function formatCompactStat(val: number): string {
  if (val >= 1_000_000_000) {
    const b = val / 1_000_000_000;
    return `${Number.isInteger(b) ? b : b.toFixed(2)}B`;
  }
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(2)}M`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return val.toLocaleString();
}

export function UserProfilePreviewModal({
  target,
  onClose,
  onSendGift,
  onToggleFollow,
  onEditProfile,
  onLeaveMic,
}: UserProfilePreviewModalProps) {
  const [activeTab, setActiveTab] = useState<'about' | 'trends' | 'relations'>('about');
  const [copiedToast, setCopiedToast] = useState('');
  const [localFollowed, setLocalFollowed] = useState(false);

  useEffect(() => {
    setActiveTab('about');
    setCopiedToast('');
    setLocalFollowed(Boolean(target?.isFollowing));
  }, [target?.id, target?.isFollowing]);

  const targetLevel = Math.max(0, target?.level ?? 0);
  const targetVip = Math.max(0, target?.vipLevel ?? 0);
  const targetVipTier = getVipTierInfo(targetVip);
  const targetUid = target?.uid || target?.id || '2000001';
  const targetFamily = target?.familyName;
  const targetNameColor = getNameColorClass(targetVip, targetUid, 'text-slate-900');

  const playerTierTitle =
    targetLevel >= 25
      ? 'Royal Player'
      : targetLevel >= 12
        ? 'Gold Player'
        : targetLevel >= 5
          ? 'Silver Player'
          : 'Iron Player';
  const playerTierLv = targetLevel > 0 ? Math.min(9, Math.ceil(targetLevel / 8)) : 0;

  const followingCount = target?.followingCount ?? 18;
  const followersDisplay =
    target?.followersCount !== undefined
      ? formatCompactStat(target.followersCount)
      : target?.followersLabel || '24';
  const charmValue = target?.charm ?? 0;

  const handleCopyUid = () => {
    if (navigator.clipboard && targetUid) {
      navigator.clipboard.writeText(targetUid).catch(() => {});
    }
    setCopiedToast(`UID ${targetUid} copied!`);
    setTimeout(() => setCopiedToast(''), 2000);
  };

  const handleShareProfile = () => {
    const shareText = `${target?.name} (UID: ${targetUid}) on Yami Star Live`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    setCopiedToast('Profile link copied!');
    setTimeout(() => setCopiedToast(''), 2000);
  };

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 44, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 44, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-white text-slate-900 shadow-2xl sm:rounded-[28px]"
          >
            {/* Dark Hero Cover Banner */}
            <div className="relative h-40 shrink-0 overflow-hidden bg-gradient-to-b from-[#080316] via-[#13092D] to-[#26114B]">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(139,92,246,0.32),transparent_65%)]"
              />
              {/* Subtle Crown Silhouette Watermark */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15">
                <Crown className="h-28 w-28 text-amber-200" />
              </div>

              {/* Top Nav Overlay */}
              <div className="relative z-10 flex items-center justify-between px-3 pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition-colors hover:bg-black/55"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>

                <button
                  type="button"
                  onClick={handleShareProfile}
                  aria-label="Share profile"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition-colors hover:bg-black/55"
                >
                  <Share2 className="h-5 w-5" />
                </button>
              </div>

              {copiedToast && (
                <div className="absolute bottom-8 left-1/2 z-20 -translate-x-1/2 rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-bold text-white shadow-lg">
                  {copiedToast}
                </div>
              )}
            </div>

            {/* Rounded Lavender-to-White Profile Body */}
            <div className="relative -mt-6 flex-1 overflow-y-auto rounded-t-[28px] bg-gradient-to-b from-[#EFE3FF] via-white to-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {/* Overlapping Avatar & Role Badges */}
              <div className="flex items-end justify-between gap-3">
                <div className="-mt-9 rounded-full bg-white p-1 shadow-md">
                  <AvatarBadge
                    name={target.name}
                    avatarId={target.avatar}
                    size="xl"
                    vipLevel={targetVip}
                    isSpeaking
                  />
                </div>

                <div className="mb-1 flex items-center gap-1.5 pt-2">
                  {target.isAdmin && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-bold text-violet-700">
                      <Shield className="h-3 w-3" />
                      <span>Admin</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2.5 py-1 text-[11px] font-bold text-pink-700">
                    <Sparkles className="h-3 w-3" />
                    <span>{target.roleLabel}</span>
                  </span>
                </div>
              </div>

              {/* Name, Level Pill, Flag */}
              <div className="mt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  <h2 className={`font-display text-xl font-extrabold ${targetNameColor}`}>
                    {target.name}
                  </h2>
                  <span className="rounded-full bg-sky-500 px-2 py-0.5 font-mono text-[10px] font-extrabold text-white">
                    ♂ {targetLevel}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-2 py-0.5 font-mono text-[10px] font-extrabold text-white shadow-sm">
                    Lv.{targetLevel}
                  </span>
                  {targetVip > 0 && (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-black ${getVipBadgeClass(
                        targetVip
                      )}`}
                    >
                      <Crown className="h-2.5 w-2.5" />
                      VIP {targetVip}
                    </span>
                  )}
                  <span className="text-base leading-none" title="Pakistan">
                    🇵🇰
                  </span>
                </div>

                {/* UID Row with Copy */}
                <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <span className="font-mono tabular-nums">UID: {targetUid}</span>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    aria-label="Copy UID"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Family Ribbon + Event Ribbons */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {targetVipTier && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black shadow-sm ${getVipBadgeClass(
                        targetVip
                      )}`}
                    >
                      <span>{targetVipTier.icon}</span>
                      <span>
                        {targetVipTier.label} · {targetVipTier.title}
                      </span>
                    </span>
                  )}
                  {targetFamily && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-black text-white shadow-sm ${
                        target.familyColor === 'red'
                          ? 'bg-gradient-to-r from-rose-600 via-pink-600 to-fuchsia-600'
                          : 'bg-gradient-to-r from-violet-600 to-pink-600'
                      }`}
                    >
                      <Crown className="h-3 w-3 fill-amber-300 text-amber-300" />
                      <span>{targetFamily}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                    <span>PAK EVENT</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-600 to-yellow-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                    <span>Active Host</span>
                  </span>
                </div>
              </div>

              {/* Player Tier & Level Strip */}
              <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                <div className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#2D1458] via-[#4A1C88] to-[#1D0B3B] px-3 py-2.5 text-white shadow-md">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15">
                    <Sparkles className="h-5 w-5 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold">Yami Star</p>
                    <p className="font-mono text-[10px] font-bold text-amber-200 tabular-nums">
                      Lv.{targetLevel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#565A69] via-[#3A3D49] to-[#23252D] px-3 py-2.5 text-white shadow-md">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/15">
                    <Shield className="h-6 w-6 text-sky-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold">{playerTierTitle}</p>
                    <p className="font-mono text-[10px] font-bold text-slate-200 tabular-nums">
                      Lv.{playerTierLv}
                    </p>
                  </div>
                </div>
              </div>

              {/* 3-Column Stat Strip */}
              <div className="mt-4 grid grid-cols-3 gap-1 border-b border-slate-100 pb-3.5 text-center">
                <div>
                  <p className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                    {formatCompactStat(followingCount)}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">Follow</p>
                </div>
                <div>
                  <p className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                    {followersDisplay}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">Fans</p>
                </div>
                <div>
                  <p className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                    {formatCompactStat(charmValue)}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">Charm</p>
                </div>
              </div>

              {/* Bio */}
              <p className="mt-3 text-sm font-medium text-slate-700">
                {target.bio || 'Dil se awaaz, raat ki mehfil aur behtareen dosti 🙂'}
              </p>

              {/* Profile Visit Tabs: About me | Trends | Relations */}
              <div className="mt-4 flex items-center gap-6 border-b border-slate-100">
                {(['about', 'trends', 'relations'] as const).map((tab) => {
                  const active = activeTab === tab;
                  const label =
                    tab === 'about' ? 'About me' : tab === 'trends' ? 'Trends' : 'Relations';
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`relative pb-2.5 text-sm font-bold transition-colors ${
                        active ? 'text-slate-900' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      <span>{label}</span>
                      {active && (
                        <span className="absolute bottom-0 left-1/2 h-1 w-6 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Tab Body */}
              <div className="mt-3 min-h-[76px]">
                {activeTab === 'about' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-3">
                      <span className="text-sm font-semibold text-slate-800">my family</span>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <span>{targetFamily ? `${targetFamily} Family` : 'Independent'}</span>
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                      <span>Room Status</span>
                      <span className="font-semibold text-violet-700">{target.roleLabel}</span>
                    </div>
                  </div>
                )}

                {activeTab === 'trends' && (
                  <div className="rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-600">
                    <p className="font-bold text-slate-800">Recent Moments</p>
                    <p className="mt-1">
                      Hosting live voice parties &amp; collecting room gifts with friends on Yami Star.
                    </p>
                  </div>
                )}

                {activeTab === 'relations' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between rounded-2xl bg-pink-50 px-3.5 py-3">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-pink-700">
                        <Heart className="h-4 w-4 fill-pink-500 text-pink-500" />
                        <span>CP Partner</span>
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        {target.cpPartnerName || 'Open Slot'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl bg-violet-50 px-3.5 py-2.5">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-violet-700">
                        <Users className="h-4 w-4" />
                        <span>Family Squad</span>
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        {targetFamily || 'None'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-4 flex gap-2.5">
                {target.isSelf ? (
                  <>
                    {onEditProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onEditProfile();
                        }}
                        className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 text-sm font-bold text-violet-700 transition-transform active:scale-95 hover:bg-violet-100"
                      >
                        <Edit3 className="h-4 w-4" />
                        <span>Edit Profile</span>
                      </button>
                    )}
                    {onLeaveMic && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onLeaveMic();
                        }}
                        className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 text-sm font-bold text-rose-700 transition-transform active:scale-95 hover:bg-rose-100"
                      >
                        <MicOff className="h-4 w-4" />
                        <span>Leave Mic</span>
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (onToggleFollow) {
                          onToggleFollow(target.id);
                        } else {
                          setLocalFollowed((prev) => !prev);
                        }
                      }}
                      className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-bold transition-transform active:scale-95 ${
                        (onToggleFollow ? target.isFollowing : localFollowed)
                          ? 'border border-slate-200 bg-slate-100 text-slate-700'
                          : 'border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100'
                      }`}
                    >
                      {(onToggleFollow ? target.isFollowing : localFollowed) ? (
                        <>
                          <UserCheck className="h-4 w-4" />
                          <span>Following</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-4 w-4" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>

                    {target.canGift !== false && onSendGift && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSendGift(target.name);
                        }}
                        className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-sm font-bold text-white shadow-lg shadow-pink-500/25 transition-transform active:scale-95"
                      >
                        <Gift className="h-4 w-4" />
                        <span>Send Gift</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
