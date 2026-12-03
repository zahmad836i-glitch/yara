import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  Crown,
  Flame,
  HelpCircle,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { UserProfile } from '../types';
import {
  calculateVipLevel,
  formatMillionLabel,
  getNameColorClass,
  getVipTierInfo,
  VIP_CENTER_DETAILS,
  VIP_NOBLE_PRIVILEGES,
  VIP_TIERS,
  VipPrivilegeDefinition,
} from '../utils/vip';
import {
  VipAvatarFramePreview,
  VipChatBubblePreview,
  VipHeroWingedCrest,
  VipTitlePillPreview,
} from './VipTierCrest';

interface VipCenterModalProps {
  isOpen: boolean;
  user: UserProfile;
  onClose: () => void;
  onUpgradeVip?: (targetVipLevel: number) => {
    ok: boolean;
    message: string;
  };
  onOpenWallet: () => void;
  onOpenRecharge: () => void;
}

function PrivilegeTileGraphic({
  privilege,
  selectedLevel,
  user,
  primaryHex,
  secondaryHex,
  accentHex,
}: {
  privilege: VipPrivilegeDefinition;
  selectedLevel: number;
  user: UserProfile;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
}) {
  const tierInfo = getVipTierInfo(selectedLevel);
  const detail = VIP_CENTER_DETAILS[selectedLevel] ?? VIP_CENTER_DETAILS[1];

  switch (privilege.kind) {
    case 'title':
      return <VipTitlePillPreview level={selectedLevel} />;
    case 'avatar_frame':
      return (
        <VipAvatarFramePreview
          level={selectedLevel}
          avatarId={user.avatar}
          userName={user.name}
        />
      );
    case 'chat_bubble':
      return <VipChatBubblePreview level={selectedLevel} />;
    case 'name_color':
      return (
        <div className="flex flex-col items-center gap-1">
          <span
            className={`max-w-[90px] truncate font-display text-xs font-extrabold ${getNameColorClass(
              selectedLevel,
              user.uid,
              'text-white'
            )}`}
          >
            {user.name}
          </span>
          <span
            className="h-1 w-10 rounded-full"
            style={{ background: `linear-gradient(90deg, ${secondaryHex}, ${accentHex})` }}
          />
        </div>
      );
    case 'recharge_bonus':
      return (
        <div
          className="flex h-11 w-11 flex-col items-center justify-center rounded-2xl border font-mono"
          style={{
            borderColor: `${primaryHex}66`,
            background: `linear-gradient(145deg, ${secondaryHex}55, rgba(16,16,22,0.9))`,
          }}
        >
          <span className="text-xs font-black text-amber-300 tabular-nums">
            +{tierInfo?.extraRechargePct ?? 2}%
          </span>
          <span className="text-[8px] font-bold text-white/70">COINS</span>
        </div>
      );
    case 'exp_boost':
      return (
        <div
          className="flex h-11 w-11 flex-col items-center justify-center rounded-2xl border"
          style={{
            borderColor: `${primaryHex}55`,
            background: `linear-gradient(145deg, ${secondaryHex}44, rgba(16,16,22,0.9))`,
          }}
        >
          <Zap className="h-4 w-4" style={{ color: accentHex }} />
          <span className="font-mono text-[9px] font-black text-white tabular-nums">
            +{detail.expAccelerationPct > 0 ? detail.expAccelerationPct : 5}%
          </span>
        </div>
      );
    case 'crown_shield':
      return (
        <div
          className="flex h-11 w-11 items-center justify-center rounded-2xl border"
          style={{
            borderColor: `${primaryHex}55`,
            background: `linear-gradient(145deg, ${secondaryHex}44, rgba(16,16,22,0.9))`,
          }}
        >
          <ShieldCheck className="h-5 w-5" style={{ color: accentHex }} />
        </div>
      );
    case 'spotlight':
    case 'emperor_halo':
      return (
        <div
          className="flex h-11 w-11 items-center justify-center rounded-2xl border"
          style={{
            borderColor: `${primaryHex}55`,
            background: `linear-gradient(145deg, ${secondaryHex}44, rgba(16,16,22,0.9))`,
          }}
        >
          <Flame className="h-5 w-5" style={{ color: accentHex }} />
        </div>
      );
    case 'entry_badge':
    case 'royal_aura':
    case 'phoenix_entry':
    case 'sovereign_seal':
    case 'lounge':
    default:
      return (
        <div
          className="flex h-11 w-11 items-center justify-center rounded-2xl border"
          style={{
            borderColor: `${primaryHex}55`,
            background: `linear-gradient(145deg, ${secondaryHex}44, rgba(16,16,22,0.9))`,
          }}
        >
          <Crown className="h-5 w-5" style={{ color: accentHex }} />
        </div>
      );
  }
}

export function VipCenterModal({
  isOpen,
  user,
  onClose,
  onUpgradeVip,
  onOpenWallet,
  onOpenRecharge,
}: VipCenterModalProps) {
  const currentVipLevel = user.vipLevel ?? calculateVipLevel(user.totalRecharged ?? 0, user.uid);
  const [selectedLevel, setSelectedLevel] = useState<number>(() =>
    Math.max(1, Math.min(7, currentVipLevel || 1))
  );
  const [showHelpSheet, setShowHelpSheet] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; needsCoins?: boolean } | null>(
    null
  );
  const tabRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (isOpen) {
      const initialTier = Math.max(1, Math.min(7, currentVipLevel || 1));
      setSelectedLevel(initialTier);
      setFeedback(null);
      setShowHelpSheet(false);
    }
  }, [isOpen, currentVipLevel]);

  useEffect(() => {
    const activeBtn = tabRefs.current[selectedLevel];
    activeBtn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [selectedLevel]);

  const selectedTier = getVipTierInfo(selectedLevel) ?? VIP_TIERS[0];
  const detail = VIP_CENTER_DETAILS[selectedLevel] ?? VIP_CENTER_DETAILS[1];
  const totalRecharged = Math.max(0, user.totalRecharged ?? 0);
  const remainingCoinsNeeded = Math.max(0, selectedTier.requiredRecharge - totalRecharged);
  const isTierUnlocked = currentVipLevel >= selectedLevel;
  const isCurrentTier = currentVipLevel === selectedLevel;
  const progressPct = Math.min(
    100,
    Math.round((totalRecharged / selectedTier.requiredRecharge) * 100)
  );

  const handlePrimaryAction = () => {
    if (isTierUnlocked) {
      setFeedback({
        ok: true,
        text: `${selectedTier.label} (${selectedTier.title}) is already active on your ID!`,
      });
      return;
    }
    if (!onUpgradeVip) {
      onOpenRecharge();
      return;
    }
    const res = onUpgradeVip(selectedLevel);
    if (!res.ok && user.coins < remainingCoinsNeeded) {
      setFeedback({
        ok: false,
        text: res.message,
        needsCoins: true,
      });
    } else {
      setFeedback({ ok: res.ok, text: res.message });
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#0A0A0D] text-white"
        >
          {/* Dynamic Tier Overhead Spotlight & Subtle Dust Glow */}
          <div
            className="pointer-events-none fixed inset-0 overflow-hidden"
            aria-hidden="true"
          >
            <div
              className="absolute -top-20 left-1/2 h-[420px] w-[540px] -translate-x-1/2 rounded-full blur-3xl transition-colors duration-500"
              style={{
                background: `radial-gradient(ellipse at top, ${detail.spotlightRgba} 0%, rgba(10,10,13,0) 72%)`,
              }}
            />
            <div
              className="absolute top-0 left-1/2 h-72 w-[180px] -translate-x-1/2 opacity-30 transition-colors duration-500"
              style={{
                background: `conic-gradient(from 180deg at 50% 0%, transparent 150deg, ${detail.primaryHex}33 175deg, ${detail.accentHex}44 180deg, ${detail.primaryHex}33 185deg, transparent 210deg)`,
              }}
            />
          </div>

          {/* 1. Compact Mobile Top Bar */}
          <header className="relative z-20 mx-auto flex h-13 w-full max-w-4xl shrink-0 items-center justify-between px-2 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back from VIP center"
              className="flex h-11 w-11 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 active:scale-95"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            <h1 className="font-display text-[17px] font-bold tracking-wide text-white">VIP</h1>

            <button
              type="button"
              onClick={() => setShowHelpSheet(true)}
              aria-label="VIP rules and help"
              className="flex h-11 w-11 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 active:scale-95"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
          </header>

          {/* 2. Horizontal VIP 1 - VIP 7 Selector Tabs */}
          <nav
            aria-label="VIP tiers"
            className="no-scrollbar relative z-20 mx-auto flex w-full max-w-4xl shrink-0 items-center justify-start gap-2 overflow-x-auto px-4 pt-1 pb-2.5 sm:justify-center"
          >
            {VIP_TIERS.map((tier) => {
              const active = tier.level === selectedLevel;
              const unlocked = currentVipLevel >= tier.level;
              return (
                <button
                  key={tier.level}
                  ref={(el) => {
                    tabRefs.current[tier.level] = el;
                  }}
                  type="button"
                  onClick={() => {
                    setSelectedLevel(tier.level);
                    setFeedback(null);
                  }}
                  className={`relative flex min-h-[40px] shrink-0 flex-col items-center justify-center px-3 py-1 transition-all active:scale-95 ${
                    active ? 'text-[#F5CF74]' : 'text-white/50 hover:text-white/80'
                  }`}
                >
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <span
                      className={`font-display tracking-wide ${
                        active ? 'text-[17px] font-extrabold' : 'text-[13px] font-medium'
                      }`}
                    >
                      {active ? `VIP ${tier.level}` : `VIP${tier.level}`}
                    </span>
                    {unlocked && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                        title="Unlocked"
                      />
                    )}
                  </span>
                  {active && (
                    <span
                      className="mt-1 h-[3px] w-7 rounded-full shadow-[0_0_10px_rgba(245,207,116,0.65)]"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(212,160,55,0.4), #FFE082, rgba(212,160,55,0.4))',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* 3. Main Scrollable Stage */}
          <div className="relative z-10 flex-1 overflow-y-auto px-3 pb-4 sm:px-6">
            <div className="mx-auto flex w-full max-w-4xl flex-col items-center pt-2">
              {/* Compact Live User Progress Pill in Spotlight */}
              <div className="mb-3 flex w-full max-w-xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2 backdrop-blur-md">
                <div className="flex items-center gap-2 text-xs">
                  <Crown className="h-4 w-4 text-[#F5CF74]" />
                  <span className="font-semibold text-white/85">
                    {currentVipLevel > 0 ? `Your Tier: VIP ${currentVipLevel}` : 'Standard Member'}
                  </span>
                  <span className="text-white/35">·</span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {formatMillionLabel(user.coins)} Coins
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-white/65">
                  <span className="font-mono tabular-nums">
                    {isTierUnlocked
                      ? `${selectedTier.label} Unlocked ✓`
                      : `${progressPct}% (${formatMillionLabel(remainingCoinsNeeded)} needed)`}
                  </span>
                </div>
              </div>

              {/* Dramatic Spotlight Breathing Space + Tier Name */}
              <div className="mb-1 flex flex-col items-center text-center">
                <span
                  className="rounded-full border px-3 py-0.5 text-[10px] font-bold tracking-widest uppercase"
                  style={{
                    borderColor: `${detail.primaryHex}55`,
                    backgroundColor: `${detail.secondaryHex}28`,
                    color: detail.accentHex,
                  }}
                >
                  {selectedTier.title} · +{selectedTier.extraRechargePct}% Recharge Bonus
                </span>
              </div>

              {/* Hero Winged Crest overlapping the Ornate Noble Arch */}
              <div className="relative z-20 -mb-9 w-full max-w-[350px] pt-1">
                <VipHeroWingedCrest level={selectedLevel} />
              </div>

              {/* Ornate Winged Arch Container */}
              <div
                className="relative w-full max-w-2xl overflow-hidden rounded-t-[28px] rounded-b-3xl p-[2px] shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
                style={{
                  background: `linear-gradient(180deg, ${detail.accentHex}CC 0%, ${detail.primaryHex}AA 22%, ${detail.secondaryHex}55 68%, rgba(255,255,255,0.08) 100%)`,
                }}
              >
                {/* Inner Dark Arch Surface */}
                <div className="relative rounded-t-[26px] rounded-b-[22px] bg-gradient-to-b from-[#16161D] via-[#121217] to-[#0E0E12] pt-11">
                  {/* Subtle Top Rim Glow */}
                  <div
                    className="pointer-events-none absolute top-0 left-1/2 h-24 w-3/4 -translate-x-1/2 rounded-full opacity-25 blur-2xl"
                    style={{ background: detail.primaryHex }}
                  />

                  {/* Noble identification Header with side filigree */}
                  <div className="relative z-10 px-4 text-center">
                    <div className="flex items-center justify-center gap-3">
                      <span className="h-[1px] w-10 bg-gradient-to-r from-transparent via-white/30 to-white/60 sm:w-16" />
                      <h2 className="font-display text-[15px] font-bold tracking-wide text-white sm:text-base">
                        Noble identification
                      </h2>
                      <span className="h-[1px] w-10 bg-gradient-to-l from-transparent via-white/30 to-white/60 sm:w-16" />
                    </div>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-white/55 tabular-nums">
                      {detail.privilegeCount}/{detail.totalPrivileges}
                    </p>
                  </div>

                  {/* Privileges Grid (All 14 items, top 3 signature items prominent) */}
                  <div className="relative z-10 mt-3.5 grid grid-cols-3 gap-2.5 px-3.5 pb-4 sm:gap-3 sm:px-5 md:grid-cols-4">
                    {VIP_NOBLE_PRIVILEGES.map((priv) => {
                      const unlockedInTier = selectedLevel >= priv.minLevel;
                      return (
                        <div
                          key={priv.id}
                          className={`relative flex min-h-[126px] flex-col items-center justify-between rounded-2xl border p-2.5 text-center transition-all ${
                            unlockedInTier
                              ? 'border-white/10 bg-[#1B1B22]/90 shadow-inner'
                              : 'border-white/5 bg-[#141419]/60 opacity-45'
                          }`}
                          style={
                            unlockedInTier
                              ? {
                                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 20px -10px ${detail.spotlightRgba}`,
                                }
                              : undefined
                          }
                        >
                          {/* Lock / Level indicator */}
                          {!unlockedInTier && (
                            <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-full bg-black/55 px-1.5 py-0.5 font-mono text-[8px] font-bold text-white/75">
                              <Lock className="h-2.5 w-2.5" />
                              V{priv.minLevel}
                            </span>
                          )}

                          <div className="flex flex-1 items-center justify-center py-1">
                            <PrivilegeTileGraphic
                              privilege={priv}
                              selectedLevel={selectedLevel}
                              user={user}
                              primaryHex={detail.primaryHex}
                              secondaryHex={detail.secondaryHex}
                              accentHex={detail.accentHex}
                            />
                          </div>

                          <div className="w-full">
                            <p className="line-clamp-2 text-[11px] leading-tight font-medium text-white/90">
                              {priv.label}
                            </p>
                            <p className="mt-0.5 truncate text-[9px] text-white/45">
                              {priv.shortDesc}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 30-Day Extra Coins & EXP Acceleration Footer Strip inside Arch */}
                  <div
                    className="relative z-10 border-t border-white/10 px-4 py-3 text-center backdrop-blur-md"
                    style={{
                      background: `linear-gradient(180deg, rgba(24,22,20,0.86) 0%, ${detail.secondaryHex}30 100%)`,
                    }}
                  >
                    <p className="text-[11px] leading-relaxed font-medium text-[#EFE6D2]/90 sm:text-xs">
                      {selectedTier.label} can get a total of extra{' '}
                      <span className="font-mono font-bold text-[#F5CF74] tabular-nums">
                        {detail.extra30DayCoins.toLocaleString()}
                      </span>{' '}
                      coins by signing in for 30 days
                      {detail.expAccelerationPct > 0
                        ? ` , Enjoy ${detail.expAccelerationPct}%Exp user experience acceleration every day.`
                        : '.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Inline Action Feedback Banner */}
              {feedback && (
                <div
                  className={`mt-3 flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
                    feedback.ok
                      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                      : 'border-rose-400/35 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  <span>{feedback.text}</span>
                  {feedback.needsCoins && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenRecharge();
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-black text-amber-950"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Recharge Now
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 4. Bottom Sticky Purchase & Stored-Value Action Bar */}
          <footer className="relative z-20 shrink-0 border-t border-white/10 bg-[#111115]/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
            <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2.5">
              {/* Price + Coin Requirement */}
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-[#F2EDE1] tabular-nums sm:text-base">
                  {detail.priceLabel}
                </p>
                <p className="truncate font-mono text-[10px] font-semibold text-white/55 tabular-nums">
                  {isTierUnlocked
                    ? isCurrentTier
                      ? 'Active on your ID'
                      : `Included in VIP ${currentVipLevel}`
                    : `Unlock: ${formatMillionLabel(remainingCoinsNeeded)} Coins`}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                {detail.hasCashPurchase && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRecharge();
                    }}
                    className="min-h-[44px] px-2 text-xs font-semibold text-[#5CE1FF] transition-opacity hover:opacity-80 active:scale-95 sm:text-sm"
                  >
                    Cash purchase
                  </button>
                )}

                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className={`flex min-h-[44px] min-w-[146px] items-center justify-center rounded-full px-4 py-1.5 text-center transition-transform active:scale-95 sm:min-w-[172px] ${
                    isTierUnlocked
                      ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                      : 'bg-gradient-to-b from-[#FCE1A0] via-[#F2C368] to-[#D69B3A] text-[#2A1B04] shadow-[0_6px_22px_rgba(242,195,104,0.34)]'
                  }`}
                >
                  {isTierUnlocked ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                      <Check className="h-4 w-4" />
                      {isCurrentTier ? `VIP ${selectedLevel} Active` : 'Unlocked'}
                    </span>
                  ) : (
                    <span className="max-w-[144px] text-[11px] leading-tight font-extrabold sm:max-w-[170px] sm:text-xs">
                      {detail.ctaLabel}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </footer>

          {/* 5. VIP Rules & Privileges Help Sheet */}
          <AnimatePresence>
            {showHelpSheet && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowHelpSheet(false)}
                className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ y: 30, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 30, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#15151C] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-[#F5CF74]" />
                      <h3 className="font-display text-base font-bold">VIP Privileges Guide</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowHelpSheet(false)}
                      aria-label="Close VIP guide"
                      className="flex h-10 w-10 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5 text-xs leading-relaxed text-white/75">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                      <p className="font-bold text-[#F5CF74]">1. How to Unlock VIP 1 – VIP 7</p>
                      <p className="mt-1">
                        Every coin recharge counts toward your VIP progress, or you can unlock any
                        higher tier directly using your stored Wallet coins.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                      <p className="font-bold text-[#F5CF74]">2. Live Room &amp; Profile Perks</p>
                      <p className="mt-1">
                        Unlocked VIP tiers activate exclusive avatar frames, metallic VIP badges,
                        colored nicknames, room chat styling, and up to +15% bonus coins on every
                        recharge.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                      <p className="font-bold text-[#F5CF74]">3. Crown Shield (VIP 4+)</p>
                      <p className="mt-1">
                        VIP 4 and above gain Crown Shield defense against normal room blocks and kicks.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowHelpSheet(false);
                        onClose();
                        onOpenWallet();
                      }}
                      className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/5 text-xs font-bold text-white hover:bg-white/10"
                    >
                      <Star className="h-4 w-4 text-amber-300" />
                      Open Wallet
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHelpSheet(false)}
                      className="flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-gradient-to-b from-[#FCE1A0] to-[#D69B3A] text-xs font-extrabold text-[#2A1B04]"
                    >
                      Got it
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
