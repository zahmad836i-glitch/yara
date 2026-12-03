import { FamilyNameColor } from '../types';

export interface VipTierInfo {
  level: number;
  requiredRecharge: number;
  extraRechargePct: number;
  label: string;
  title: string;
  icon: string;
  perk: string;
}

export const MAX_VIP_LEVEL = 7;

export const VIP_TIERS: VipTierInfo[] = [
  {
    level: 1,
    requiredRecharge: 2_000_000,
    extraRechargePct: 2,
    label: 'VIP 1',
    title: 'Bronze Star',
    icon: '✨',
    perk: '+2% Recharge Bonus & VIP 1 Badge',
  },
  {
    level: 2,
    requiredRecharge: 10_000_000,
    extraRechargePct: 4,
    label: 'VIP 2',
    title: 'Silver Star',
    icon: '🌟',
    perk: '+4% Recharge Bonus & Silver Name',
  },
  {
    level: 3,
    requiredRecharge: 40_000_000,
    extraRechargePct: 6,
    label: 'VIP 3',
    title: 'Emerald Star',
    icon: '💠',
    perk: '+6% Recharge Bonus & Emerald Name',
  },
  {
    level: 4,
    requiredRecharge: 100_000_000,
    extraRechargePct: 8,
    label: 'VIP 4',
    title: 'Sapphire Crown',
    icon: '👑',
    perk: '+8% Recharge Bonus & Crown Badge',
  },
  {
    level: 5,
    requiredRecharge: 300_000_000,
    extraRechargePct: 10,
    label: 'VIP 5',
    title: 'Royal Gold',
    icon: '⚜️',
    perk: '+10% Recharge Bonus & Golden Name',
  },
  {
    level: 6,
    requiredRecharge: 800_000_000,
    extraRechargePct: 12,
    label: 'VIP 6',
    title: 'Diamond Sovereign',
    icon: '💎',
    perk: '+12% Recharge Bonus & Diamond Aura',
  },
  {
    level: 7,
    requiredRecharge: 2_000_000_000,
    extraRechargePct: 15,
    label: 'VIP 7',
    title: 'Celestial Emperor',
    icon: '🔥',
    perk: '+15% Recharge Bonus & Royal Frame',
  },
];

export type VipCrestBeast =
  | 'stag'
  | 'wolf'
  | 'lion'
  | 'bear'
  | 'winged_lion'
  | 'phoenix'
  | 'fire_lion';

export interface VipCenterDetail {
  level: number;
  priceLabel: string;
  extra30DayCoins: number;
  expAccelerationPct: number;
  privilegeCount: number;
  totalPrivileges: number;
  hasCashPurchase: boolean;
  ctaLabel: string;
  beast: VipCrestBeast;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  spotlightRgba: string;
}

export const VIP_CENTER_DETAILS: Record<number, VipCenterDetail> = {
  1: {
    level: 1,
    priceLabel: '$15/30 days',
    extra30DayCoins: 972_000,
    expAccelerationPct: 0,
    privilegeCount: 5,
    totalPrivileges: 14,
    hasCashPurchase: true,
    ctaLabel: 'Limited time offer, Get stored value',
    beast: 'stag',
    primaryHex: '#E59A54',
    secondaryHex: '#9E5322',
    accentHex: '#FFD59E',
    spotlightRgba: 'rgba(229, 154, 84, 0.22)',
  },
  2: {
    level: 2,
    priceLabel: '$50/30 days',
    extra30DayCoins: 3_240_000,
    expAccelerationPct: 5,
    privilegeCount: 6,
    totalPrivileges: 14,
    hasCashPurchase: true,
    ctaLabel: 'Limited time offer, Get stored value',
    beast: 'wolf',
    primaryHex: '#63E6EC',
    secondaryHex: '#257098',
    accentHex: '#C7FAFF',
    spotlightRgba: 'rgba(99, 230, 236, 0.22)',
  },
  3: {
    level: 3,
    priceLabel: '$99.99/30 days',
    extra30DayCoins: 6_480_000,
    expAccelerationPct: 10,
    privilegeCount: 7,
    totalPrivileges: 14,
    hasCashPurchase: true,
    ctaLabel: 'Limited time offer, Get stored value',
    beast: 'lion',
    primaryHex: '#F5CF74',
    secondaryHex: '#B88428',
    accentHex: '#FFF0B8',
    spotlightRgba: 'rgba(245, 207, 116, 0.22)',
  },
  4: {
    level: 4,
    priceLabel: '$300/30 days',
    extra30DayCoins: 20_250_000,
    expAccelerationPct: 10,
    privilegeCount: 7,
    totalPrivileges: 14,
    hasCashPurchase: false,
    ctaLabel: 'Special event',
    beast: 'bear',
    primaryHex: '#34E58C',
    secondaryHex: '#15804B',
    accentHex: '#BDFCE0',
    spotlightRgba: 'rgba(52, 229, 140, 0.20)',
  },
  5: {
    level: 5,
    priceLabel: '$700/30 days',
    extra30DayCoins: 46_980_000,
    expAccelerationPct: 15,
    privilegeCount: 8,
    totalPrivileges: 14,
    hasCashPurchase: false,
    ctaLabel: 'Special event',
    beast: 'winged_lion',
    primaryHex: '#BC74FF',
    secondaryHex: '#6B28B5',
    accentHex: '#ECD4FF',
    spotlightRgba: 'rgba(188, 116, 255, 0.22)',
  },
  6: {
    level: 6,
    priceLabel: '$1500/30 days',
    extra30DayCoins: 101_250_000,
    expAccelerationPct: 15,
    privilegeCount: 9,
    totalPrivileges: 14,
    hasCashPurchase: false,
    ctaLabel: 'Special event',
    beast: 'phoenix',
    primaryHex: '#4BA6FF',
    secondaryHex: '#1D4ED8',
    accentHex: '#CCE6FF',
    spotlightRgba: 'rgba(75, 166, 255, 0.24)',
  },
  7: {
    level: 7,
    priceLabel: '$3000/30 days',
    extra30DayCoins: 202_500_000,
    expAccelerationPct: 20,
    privilegeCount: 12,
    totalPrivileges: 14,
    hasCashPurchase: false,
    ctaLabel: 'Special event',
    beast: 'fire_lion',
    primaryHex: '#FF5449',
    secondaryHex: '#B91C1C',
    accentHex: '#FFE082',
    spotlightRgba: 'rgba(255, 84, 73, 0.25)',
  },
};

export interface VipPrivilegeDefinition {
  id: string;
  label: string;
  shortDesc: string;
  minLevel: number;
  kind:
    | 'title'
    | 'avatar_frame'
    | 'chat_bubble'
    | 'name_color'
    | 'recharge_bonus'
    | 'exp_boost'
    | 'entry_badge'
    | 'crown_shield'
    | 'royal_aura'
    | 'phoenix_entry'
    | 'spotlight'
    | 'emperor_halo'
    | 'sovereign_seal'
    | 'lounge';
}

export const VIP_NOBLE_PRIVILEGES: VipPrivilegeDefinition[] = [
  { id: 'title', label: 'VIP title', shortDesc: 'Noble crest pill', minLevel: 1, kind: 'title' },
  {
    id: 'avatar_frame',
    label: 'Exclusive avatar frame',
    shortDesc: 'Winged beast ring',
    minLevel: 1,
    kind: 'avatar_frame',
  },
  {
    id: 'chat_bubble',
    label: 'Chat bubble',
    shortDesc: 'Styled room frame',
    minLevel: 1,
    kind: 'chat_bubble',
  },
  {
    id: 'name_color',
    label: 'Colored nickname',
    shortDesc: 'Radiant room name',
    minLevel: 1,
    kind: 'name_color',
  },
  {
    id: 'recharge_bonus',
    label: 'Recharge bonus',
    shortDesc: '+2% to +15% extra',
    minLevel: 1,
    kind: 'recharge_bonus',
  },
  {
    id: 'exp_boost',
    label: 'Exp acceleration',
    shortDesc: '+5% to +20% daily',
    minLevel: 2,
    kind: 'exp_boost',
  },
  {
    id: 'entry_badge',
    label: 'Room entry badge',
    shortDesc: 'VIP join highlight',
    minLevel: 3,
    kind: 'entry_badge',
  },
  {
    id: 'crown_shield',
    label: 'Crown shield',
    shortDesc: 'Anti-kick defense',
    minLevel: 4,
    kind: 'crown_shield',
  },
  {
    id: 'royal_aura',
    label: 'Royal mic aura',
    shortDesc: 'Golden seat ring',
    minLevel: 5,
    kind: 'royal_aura',
  },
  {
    id: 'phoenix_entry',
    label: 'Grand entrance',
    shortDesc: 'Winged join wave',
    minLevel: 6,
    kind: 'phoenix_entry',
  },
  {
    id: 'spotlight',
    label: 'Party spotlight',
    shortDesc: 'Top room glow',
    minLevel: 7,
    kind: 'spotlight',
  },
  {
    id: 'emperor_halo',
    label: 'Emperor halo',
    shortDesc: 'Flame crown border',
    minLevel: 7,
    kind: 'emperor_halo',
  },
  {
    id: 'sovereign_seal',
    label: 'Sovereign seal',
    shortDesc: 'Honor crest mark',
    minLevel: 7,
    kind: 'sovereign_seal',
  },
  {
    id: 'lounge',
    label: 'Noble sanctuary',
    shortDesc: 'Supreme prestige',
    minLevel: 8,
    kind: 'lounge',
  },
];

export function calculateVipLevel(totalRecharged = 0, _uid?: string): number {
  const safeTotal = Math.max(0, Math.floor(totalRecharged || 0));
  let level = 0;
  for (const tier of VIP_TIERS) {
    if (safeTotal >= tier.requiredRecharge) {
      level = tier.level;
    }
  }
  return Math.min(MAX_VIP_LEVEL, level);
}

export function getVipTierInfo(vipLevel: number): VipTierInfo | null {
  if (!vipLevel || vipLevel <= 0) return null;
  const clamped = Math.min(MAX_VIP_LEVEL, Math.max(1, Math.floor(vipLevel)));
  return VIP_TIERS.find((tier) => tier.level === clamped) ?? null;
}

export function getVipExtraRechargePct(vipLevel = 0, _uid?: string): number {
  const tier = getVipTierInfo(vipLevel);
  return tier ? tier.extraRechargePct : 0;
}

export function calculateRechargeWithVipBonus(
  baseAmount: number,
  existingTotalRecharged = 0,
  recipientUid?: string
): {
  baseAmount: number;
  bonusPct: number;
  extraCoins: number;
  totalCoinsCredited: number;
  nextTotalRecharged: number;
  nextVipLevel: number;
} {
  const cleanBase = Math.max(0, Math.floor(baseAmount));
  const prevTotal = Math.max(0, Math.floor(existingTotalRecharged));
  const currentVip = calculateVipLevel(prevTotal, recipientUid);
  const bonusPct = getVipExtraRechargePct(currentVip, recipientUid);
  const extraCoins = Math.floor((cleanBase * bonusPct) / 100);
  const totalCoinsCredited = cleanBase + extraCoins;
  const nextTotalRecharged = prevTotal + cleanBase;
  const nextVipLevel = calculateVipLevel(nextTotalRecharged, recipientUid);

  return {
    baseAmount: cleanBase,
    bonusPct,
    extraCoins,
    totalCoinsCredited,
    nextTotalRecharged,
    nextVipLevel,
  };
}

export function getVipBadgeClass(vipLevel = 0): string {
  if (vipLevel >= 7) {
    return 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white shadow-xs';
  }
  if (vipLevel >= 5) {
    return 'bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 shadow-xs';
  }
  if (vipLevel >= 3) {
    return 'bg-gradient-to-r from-cyan-400 to-indigo-500 text-white shadow-xs';
  }
  if (vipLevel >= 1) {
    return 'bg-gradient-to-r from-violet-500 to-pink-500 text-white shadow-xs';
  }
  return 'bg-slate-600 text-white';
}

export function getNameColorClass(
  vipLevel = 0,
  _uid?: string,
  fallback = 'text-white'
): string {
  const isLightFallback = fallback.includes('slate-9') || fallback.includes('slate-8');
  if (vipLevel >= 7) return isLightFallback ? 'text-amber-600' : 'text-amber-300';
  if (vipLevel >= 5) return isLightFallback ? 'text-amber-700' : 'text-amber-400';
  if (vipLevel >= 3) return isLightFallback ? 'text-indigo-700' : 'text-cyan-300';
  if (vipLevel >= 1) return isLightFallback ? 'text-fuchsia-700' : 'text-pink-300';
  return fallback;
}

export function getFamilyNameColorClass(
  color?: FamilyNameColor,
  _familyName?: string
): string {
  if (color === 'red') {
    return 'text-red-500';
  }
  if (color === 'gold') {
    return 'text-amber-400';
  }
  return 'text-pink-300';
}

export function getFamilyBadgeClass(
  color?: FamilyNameColor,
  _familyName?: string
): string {
  if (color === 'red') {
    return 'border-red-500/45 bg-red-500/15 text-red-500';
  }
  if (color === 'gold') {
    return 'border-amber-400/40 bg-amber-400/15 text-amber-300';
  }
  return 'border-pink-400/35 bg-pink-500/15 text-pink-200';
}

export function canBypassRoomBlock(vipLevel = 0, _uid?: string): boolean {
  return vipLevel >= 4;
}

export function getNextVipInfo(vipLevel: number): VipTierInfo | null {
  const nextLv = Math.max(1, Math.floor(vipLevel || 0) + 1);
  if (nextLv > MAX_VIP_LEVEL) return null;
  return VIP_TIERS.find((tier) => tier.level === nextLv) ?? null;
}

export function formatMillionLabel(amount: number): string {
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    const k = amount / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return amount.toLocaleString();
}
