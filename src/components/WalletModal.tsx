import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRightLeft,
  Check,
  ChevronLeft,
  Copy,
  Eye,
  EyeOff,
  Gem,
  Headphones,
  KeyRound,
  Lock,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { UserProfile, WalletTransaction } from '../types';
import { isOfficialIdsRechargeUser } from '../utils/storage';
import { VipWalletLockScreen } from './VipWalletLockScreen';

interface WalletModalProps {
  isOpen: boolean;
  user: UserProfile;
  transactions: WalletTransaction[];
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onUpdateWalletPassword: (nextWalletPassword: string | undefined) => void;
  onClose: () => void;
  onConvert: (direction: 'coins_to_diamonds' | 'diamonds_to_coins', diamondUnits: number) => {
    ok: boolean;
    message: string;
  };
  onConvertGems?: (gemUnits: number) => {
    ok: boolean;
    message: string;
  };
  onOpenRecharge: () => void;
}

type WalletTab = 'coin' | 'diamond' | 'gem';

const DIAMONDS_PER_COIN = 2; // 20,000 Diamonds = 10,000 Coins
const COIN_SELLER_NUMBER = '03449171924';

const DIAMOND_TO_COIN_TIERS = [
  { diamonds: 20_000, coins: 10_000 },
  { diamonds: 100_000, coins: 50_000 },
  { diamonds: 400_000, coins: 200_000 },
  { diamonds: 2_000_000, coins: 1_000_000 },
  { diamonds: 10_000_000, coins: 5_000_000 },
];

const GEM_TO_COIN_TIERS = [
  { gems: 2_000_000, coins: 200_000 },
  { gems: 5_000_000, coins: 500_000 },
  { gems: 10_000_000, coins: 1_000_000 },
  { gems: 20_000_000, coins: 2_000_000 },
  { gems: 50_000_000, coins: 5_000_000 },
];

const OFFICIAL_AGENT_COIN_PACKAGES = [
  { coinsLabel: '2M', coins: 2_000_000, pricePkr: 280, tag: 'Popular' },
  { coinsLabel: '5M', coins: 5_000_000, pricePkr: 700 },
  { coinsLabel: '10M', coins: 10_000_000, pricePkr: 1_400 },
  { coinsLabel: '20M', coins: 20_000_000, pricePkr: 2_800 },
  { coinsLabel: '50M', coins: 50_000_000, pricePkr: 7_000, tag: 'Best Value' },
  { coinsLabel: '100M', coins: 100_000_000, pricePkr: 14_000 },
];

export function WalletModal({
  isOpen,
  user,
  transactions,
  isUnlocked,
  onUnlock,
  onLock,
  onUpdateWalletPassword,
  onClose,
  onConvert,
  onConvertGems,
  onOpenRecharge,
}: WalletModalProps) {
  const [activeTab, setActiveTab] = useState<WalletTab>('coin');
  const [showRecords, setShowRecords] = useState(false);
  const [showAgentDetails, setShowAgentDetails] = useState(false);
  const [gemUnitsInput, setGemUnitsInput] = useState('2000000');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [gemFeedback, setGemFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [showPassSetup, setShowPassSetup] = useState(false);
  const [currentWalletPass, setCurrentWalletPass] = useState('');
  const [newWalletPass, setNewWalletPass] = useState('');
  const [confirmWalletPass, setConfirmWalletPass] = useState('');
  const [showPassChars, setShowPassChars] = useState(false);
  const [passFeedback, setPassFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedSeller, setCopiedSeller] = useState(false);
  const [selectedCoinPackage, setSelectedCoinPackage] = useState<{
    coinsLabel: string;
    coins: number;
    pricePkr: number;
  } | null>(OFFICIAL_AGENT_COIN_PACKAGES[0]);

  const hasWalletPass = Boolean(user.walletPassword && user.walletPassword.length > 0);
  const isLocked = hasWalletPass && !isUnlocked;

  const handleCopySellerNumber = async () => {
    try {
      await navigator.clipboard?.writeText(COIN_SELLER_NUMBER);
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedSeller(true);
    setTimeout(() => setCopiedSeller(false), 1800);
  };

  useEffect(() => {
    if (!isOpen) {
      setShowPassSetup(false);
      setShowRecords(false);
      setShowAgentDetails(false);
      setCurrentWalletPass('');
      setNewWalletPass('');
      setConfirmWalletPass('');
      setShowPassChars(false);
      setPassFeedback(null);
      setCopiedSeller(false);
      setFeedback(null);
      setGemFeedback(null);
    }
  }, [isOpen]);

  const handleQuickGemConvert = (gemsAmount: number) => {
    if (!onConvertGems) return;
    const res = onConvertGems(gemsAmount);
    setGemFeedback({ ok: res.ok, text: res.message });
  };

  const handleCustomGemExchange = (e: FormEvent) => {
    e.preventDefault();
    if (!onConvertGems) return;
    const units = Math.floor(Number(gemUnitsInput));
    if (!Number.isFinite(units) || units < 10) {
      setGemFeedback({
        ok: false,
        text: 'Minimum 10 Gems (= 1 Coin). Rate: 2,000,000 Gems = 200,000 Coins.',
      });
      return;
    }
    const res = onConvertGems(units);
    setGemFeedback({ ok: res.ok, text: res.message });
  };

  const handleQuickTierConvert = (diamondUnits: number) => {
    const res = onConvert('diamonds_to_coins', diamondUnits);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleSaveWalletPassword = (e: FormEvent) => {
    e.preventDefault();
    if (hasWalletPass && currentWalletPass.trim() !== user.walletPassword) {
      setPassFeedback({ ok: false, text: 'Current Wallet Lock password is incorrect.' });
      return;
    }
    const next = newWalletPass.trim();
    if (next.length < 4) {
      setPassFeedback({ ok: false, text: 'Wallet Lock password must be at least 4 characters.' });
      return;
    }
    if (next !== confirmWalletPass.trim()) {
      setPassFeedback({ ok: false, text: 'New password and confirm password do not match.' });
      return;
    }

    onUpdateWalletPassword(next);
    onUnlock();
    setCurrentWalletPass('');
    setNewWalletPass('');
    setConfirmWalletPass('');
    setPassFeedback({
      ok: true,
      text: hasWalletPass
        ? 'Wallet Lock password updated!'
        : 'Wallet Lock password enabled! Your wallet is now password-protected.',
    });
  };

  const handleRemoveWalletPassword = () => {
    if (hasWalletPass && currentWalletPass.trim() !== user.walletPassword) {
      setPassFeedback({
        ok: false,
        text: 'Enter your current Wallet Lock password to remove the lock.',
      });
      return;
    }
    onUpdateWalletPassword(undefined);
    setCurrentWalletPass('');
    setNewWalletPass('');
    setConfirmWalletPass('');
    setPassFeedback({ ok: true, text: 'Wallet Lock password removed.' });
  };

  const useDarkSheet = isLocked || showPassSetup;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className={`max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pb-5 ${
              useDarkSheet
                ? 'glass-elevated p-5 text-white'
                : activeTab === 'diamond' || activeTab === 'gem'
                  ? 'bg-gradient-to-b from-[#FBE7FF] via-[#FDF7FF] to-white text-slate-900'
                  : 'bg-gradient-to-b from-[#FFEBE2] via-[#FFF8F5] to-white text-slate-900'
            }`}
          >
            {useDarkSheet ? (
              <>
                <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-amber-300" />
                    <h2 className="font-display text-lg font-bold text-white">
                      Yami Star Wallet
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close wallet"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {isLocked ? (
                  <VipWalletLockScreen
                    user={user}
                    title="Wallet Locked"
                    subtitle="Enter your Wallet Lock password to view coins, diamonds, convert, or send."
                    onUnlock={onUnlock}
                    onResetWalletPassword={(nextPass) => onUpdateWalletPassword(nextPass)}
                  />
                ) : (
                  <form
                    onSubmit={handleSaveWalletPassword}
                    className="space-y-3.5 rounded-2xl border border-amber-400/25 bg-[#140D28] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-amber-300" />
                        <h3 className="font-display text-sm font-bold text-white">
                          {hasWalletPass ? 'Change Wallet Lock Password' : 'Set Wallet Lock Password'}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPassSetup(false)}
                        className="text-xs font-semibold text-slate-400 hover:text-white"
                      >
                        Back
                      </button>
                    </div>

                    <p className="text-xs text-slate-300">
                      Lock your Wallet and Coin Send screen so only you can access balances and transfers.
                    </p>

                    {hasWalletPass && (
                      <div>
                        <label
                          htmlFor="wallet-pass-current"
                          className="mb-1 block text-xs font-medium text-slate-300"
                        >
                          Current Wallet Lock Password
                        </label>
                        <div className="relative">
                          <input
                            id="wallet-pass-current"
                            type={showPassChars ? 'text' : 'password'}
                            value={currentWalletPass}
                            onChange={(e) => setCurrentWalletPass(e.target.value)}
                            placeholder="Enter current wallet password"
                            className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#120C24] pl-3.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassChars((prev) => !prev)}
                            aria-label={showPassChars ? 'Hide passwords' : 'Show passwords'}
                            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                          >
                            {showPassChars ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    <div>
                        <label
                          htmlFor="wallet-pass-new"
                          className="mb-1 block text-xs font-medium text-slate-300"
                        >
                          New Wallet Lock Password
                        </label>
                        <div className="relative">
                          <input
                            id="wallet-pass-new"
                            type={showPassChars ? 'text' : 'password'}
                            value={newWalletPass}
                            onChange={(e) => setNewWalletPass(e.target.value)}
                            placeholder="Minimum 4 characters"
                            className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#120C24] pl-3.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                          {!hasWalletPass && (
                            <button
                              type="button"
                              onClick={() => setShowPassChars((prev) => !prev)}
                              aria-label={showPassChars ? 'Hide passwords' : 'Show passwords'}
                              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                            >
                              {showPassChars ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="wallet-pass-confirm"
                          className="mb-1 block text-xs font-medium text-slate-300"
                        >
                          Confirm Wallet Lock Password
                        </label>
                      <input
                        id="wallet-pass-confirm"
                        type={showPassChars ? 'text' : 'password'}
                        value={confirmWalletPass}
                        onChange={(e) => setConfirmWalletPass(e.target.value)}
                        placeholder="Re-enter wallet password"
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#120C24] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>

                    {passFeedback && (
                      <p
                        className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                          passFeedback.ok
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {passFeedback.text}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPassSetup(false)}
                        className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-semibold text-slate-200"
                      >
                        Back to Wallet
                      </button>
                      <button
                        type="submit"
                        className="min-h-[44px] flex-1 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-3 text-xs font-bold text-white"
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
                        Remove Wallet Password Lock
                      </button>
                    )}
                  </form>
                )}
              </>
            ) : (
              <>
                {/* Top App Bar matching Wallet Screenshot */}
                <div className="flex items-center justify-between px-4 pb-2 pt-4">
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close wallet"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-800 hover:bg-black/5"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>

                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-lg font-bold text-slate-900">Wallet</h2>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPassSetup(true);
                        setPassFeedback(null);
                      }}
                      title={hasWalletPass ? 'Change Wallet Lock Password' : 'Set Wallet Lock Password'}
                      aria-label="Wallet Password Security"
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 hover:bg-black/5"
                    >
                      <KeyRound className="h-4 w-4" />
                    </button>
                    {hasWalletPass && (
                      <button
                        type="button"
                        onClick={onLock}
                        title="Lock Wallet"
                        aria-label="Lock Wallet"
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50"
                      >
                        <Lock className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 3 Top Tabs: Coin | Diamond | Gem */}
                <div className="grid grid-cols-3 px-4 pb-3 pt-1 text-center">
                  {(
                    [
                      { id: 'coin', label: 'Coin' },
                      { id: 'diamond', label: 'Diamond' },
                      { id: 'gem', label: 'Gem' },
                    ] as const
                  ).map((t) => {
                    const active = activeTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(t.id);
                          setFeedback(null);
                          setShowRecords(false);
                        }}
                        className={`relative pb-2 font-display text-sm transition-colors ${
                          active ? 'font-extrabold text-slate-950' : 'font-medium text-slate-500'
                        }`}
                      >
                        {t.label}
                        {active && (
                          <span className="absolute bottom-0 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full bg-slate-900" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="px-4">
                  {/* TAB 1: COIN */}
                  {activeTab === 'coin' && (
                    <div>
                      {/* Coral-Orange-Gold Coin Balance Card */}
                      <div className="relative rounded-2xl bg-gradient-to-r from-[#FF5964] via-[#FF8852] to-[#FFC249] p-5 text-white shadow-lg shadow-orange-500/20">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-medium text-white/95">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-300 text-amber-950 shadow-xs">
                              <Star className="h-3.5 w-3.5 fill-amber-700 text-amber-800" />
                            </span>
                            <span>balance:</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowRecords((prev) => !prev)}
                            className="rounded-full border border-white/60 bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/25"
                          >
                            {showRecords ? 'Hide records' : 'Recharge records'}
                          </button>
                        </div>

                        <p
                          className={`mt-2 truncate font-display font-black tracking-tight tabular-nums ${
                            user.coins >= 1_000_000_000 ? 'text-2xl sm:text-3xl' : 'text-3xl'
                          }`}
                        >
                          {user.coins.toLocaleString()}
                        </p>

                        {/* Bottom Notch */}
                        <div
                          aria-hidden="true"
                          className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-[#FF9850]"
                        />
                      </div>

                      {showRecords ? (
                        <div className="mt-5 space-y-2">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Wallet &amp; Recharge Records
                          </h3>
                          {transactions.length === 0 ? (
                            <p className="rounded-2xl bg-slate-100 px-4 py-5 text-center text-xs text-slate-500">
                              No recent coin transactions yet.
                            </p>
                          ) : (
                            <div className="max-h-56 space-y-2 overflow-y-auto">
                              {transactions.slice(0, 12).map((tx) => (
                                <div
                                  key={tx.id}
                                  className="flex items-center justify-between gap-2 rounded-2xl bg-slate-100/90 px-3.5 py-2.5 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-bold text-slate-900">{tx.title}</p>
                                    <p className="truncate text-[10px] text-slate-500">
                                      {tx.detail} · {tx.time}
                                    </p>
                                  </div>
                                  <span className="shrink-0 font-mono text-xs font-extrabold text-amber-600 tabular-nums">
                                    {tx.deltaLabel}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          {/* Recharge Methods Header */}
                          <div className="mb-3 mt-6 flex items-center justify-between">
                            <h3 className="font-display text-sm font-extrabold text-slate-900">
                              Recharge methods
                            </h3>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs shadow-2xs">
                              <MapPin className="h-3.5 w-3.5 text-violet-600" />
                              <span>🇵🇰</span>
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {/* Official Agent Row */}
                            <button
                              type="button"
                              onClick={() => setShowAgentDetails((prev) => !prev)}
                              className="relative flex w-full items-center gap-3 overflow-hidden rounded-2xl bg-[#F4F5F8] px-3.5 py-3.5 text-left transition-colors hover:bg-[#ECEEF3]"
                            >
                              <span className="absolute right-0 top-0 rounded-bl-xl bg-gradient-to-r from-rose-500 to-pink-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                                The best discount
                              </span>
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#EC4899] text-white shadow-xs">
                                <Sparkles className="h-5 w-5" />
                              </div>
                              <div className="min-w-0 flex-1 pt-1">
                                <p className="font-display text-sm font-black italic text-slate-900">
                                  Yami Star{' '}
                                  <span className="ml-1 font-sans text-xs font-semibold not-italic text-slate-600">
                                    Official agent
                                  </span>
                                </p>
                              </div>
                            </button>

                            {/* Official Agent Coin Packages (280 = 2M & more) */}
                            <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-b from-amber-50/90 to-white p-3">
                              <div className="mb-2 flex items-center justify-between text-[11px]">
                                <span className="font-extrabold text-slate-800">
                                  Official Agent Coin Packages
                                </span>
                                <span className="font-mono font-bold text-rose-600">
                                  Rs. 280 = 2M Coins
                                </span>
                              </div>
                              <div className="grid grid-cols-3 gap-2">
                                {OFFICIAL_AGENT_COIN_PACKAGES.map((pkg) => {
                                  const isSelected = selectedCoinPackage?.coins === pkg.coins;
                                  return (
                                    <button
                                      key={pkg.coins}
                                      type="button"
                                      onClick={() => {
                                        setSelectedCoinPackage(pkg);
                                        setShowAgentDetails(true);
                                      }}
                                      className={`relative flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-all active:scale-95 ${
                                        isSelected
                                          ? 'border-amber-500 bg-amber-100/80 shadow-xs ring-1 ring-amber-400'
                                          : 'border-slate-200 bg-white hover:border-amber-300'
                                      }`}
                                    >
                                      {pkg.tag && (
                                        <span className="mb-0.5 rounded-full bg-rose-500 px-1.5 py-0.2 text-[8px] font-extrabold text-white">
                                          {pkg.tag}
                                        </span>
                                      )}
                                      <span className="inline-flex items-center gap-1 font-display text-sm font-black text-amber-600 tabular-nums">
                                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                        {pkg.coinsLabel}
                                      </span>
                                      <span className="mt-0.5 font-mono text-[11px] font-bold text-slate-700 tabular-nums">
                                        Rs. {pkg.pricePkr.toLocaleString()}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {showAgentDetails && (
                              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
                                {selectedCoinPackage && (
                                  <div className="mb-2.5 rounded-xl bg-white/80 px-2.5 py-2 text-xs">
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-slate-800">
                                        Selected: {selectedCoinPackage.coinsLabel} Coins
                                      </span>
                                      <span className="font-mono font-extrabold text-emerald-700 tabular-nums">
                                        Rs. {selectedCoinPackage.pricePkr.toLocaleString()}
                                      </span>
                                    </div>
                                  </div>
                                )}
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <p className="text-[11px] font-bold uppercase text-emerald-700">
                                      Official Coin Seller
                                    </p>
                                    <p className="font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                                      {COIN_SELLER_NUMBER}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleCopySellerNumber}
                                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-white px-2.5 text-xs font-bold text-emerald-700 shadow-2xs"
                                    >
                                      {copiedSeller ? (
                                        <>
                                          <Check className="h-3.5 w-3.5" />
                                          <span>Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="h-3.5 w-3.5" />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                    <a
                                      href={`tel:${COIN_SELLER_NUMBER}`}
                                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-xl bg-emerald-600 text-white"
                                      aria-label="Call official coin seller"
                                    >
                                      <Phone className="h-3.5 w-3.5" />
                                    </a>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Global VISA */}
                            <button
                              type="button"
                              onClick={() => setShowAgentDetails(true)}
                              className="flex w-full items-center gap-3 rounded-2xl bg-[#F4F5F8] px-3.5 py-3.5 text-left transition-colors hover:bg-[#ECEEF3]"
                            >
                              <div className="flex w-20 shrink-0 items-center gap-1.5">
                                <span className="font-display text-sm font-black italic text-blue-700">
                                  VISA
                                </span>
                                <span className="flex items-center">
                                  <span className="h-4 w-4 rounded-full bg-rose-600 opacity-90" />
                                  <span className="-ml-1.5 h-4 w-4 rounded-full bg-amber-400 opacity-90" />
                                </span>
                              </div>
                              <span className="text-sm font-medium text-slate-700">Global VISA</span>
                            </button>

                            {/* Apple Pay */}
                            <button
                              type="button"
                              onClick={() => setShowAgentDetails(true)}
                              className="flex w-full items-center gap-3 rounded-2xl bg-[#F4F5F8] px-3.5 py-3.5 text-left transition-colors hover:bg-[#ECEEF3]"
                            >
                              <div className="flex w-20 shrink-0 items-center font-display text-sm font-bold text-slate-900">
                                 Pay
                              </div>
                              <span className="text-sm font-medium text-slate-700">Apple Pay</span>
                            </button>

                            <button
                              type="button"
                              onClick={onOpenRecharge}
                              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-4 text-xs font-bold text-white shadow-md"
                            >
                              <ArrowRightLeft className="h-4 w-4" />
                              <span>
                                {isOfficialIdsRechargeUser(user.uid)
                                  ? 'IDs Recharge (Send Coins to Any UID)'
                                  : 'Send Coins to UID (Recipient gets 💎)'}
                              </span>
                            </button>
                          </div>

                          <div className="mt-6 text-center">
                            <button
                              type="button"
                              onClick={() => setShowAgentDetails((prev) => !prev)}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
                            >
                              <Headphones className="h-3.5 w-3.5" />
                              <span>Consult the customer service</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* TAB 2: DIAMOND */}
                  {activeTab === 'diamond' && (
                    <div>
                      {/* Purple-Magenta Diamond Balance Card */}
                      <div className="relative rounded-2xl bg-gradient-to-r from-[#8B2CF5] via-[#C926DC] to-[#F43F9E] p-5 text-white shadow-lg shadow-fuchsia-500/20">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-medium text-white/95">
                            <Gem className="h-5 w-5 text-cyan-300" />
                            <span>balance:</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowRecords((prev) => !prev)}
                            className="rounded-full border border-white/60 bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/25"
                          >
                            {showRecords ? 'Hide Record' : 'Diamond Record'}
                          </button>
                        </div>

                        <p className="mt-2 truncate font-display text-3xl font-black tracking-tight tabular-nums">
                          {user.diamonds.toLocaleString()}
                        </p>

                        <div
                          aria-hidden="true"
                          className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-[#D426C8]"
                        />
                      </div>

                      {showRecords ? (
                        <div className="mt-5 space-y-2">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Diamond Exchange History
                          </h3>
                          {transactions.length === 0 ? (
                            <p className="rounded-2xl bg-slate-100 px-4 py-5 text-center text-xs text-slate-500">
                              No diamond transactions yet.
                            </p>
                          ) : (
                            <div className="max-h-56 space-y-2 overflow-y-auto">
                              {transactions.slice(0, 12).map((tx) => (
                                <div
                                  key={tx.id}
                                  className="flex items-center justify-between gap-2 rounded-2xl bg-slate-100/90 px-3.5 py-2.5 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-bold text-slate-900">{tx.title}</p>
                                    <p className="truncate text-[10px] text-slate-500">
                                      {tx.detail} · {tx.time}
                                    </p>
                                  </div>
                                  <span className="shrink-0 font-mono text-xs font-extrabold text-fuchsia-600 tabular-nums">
                                    {tx.deltaLabel}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="mt-5 space-y-2.5">
                          {DIAMOND_TO_COIN_TIERS.map((tier) => (
                            <button
                              key={tier.diamonds}
                              type="button"
                              onClick={() => handleQuickTierConvert(tier.diamonds)}
                              className="flex w-full items-center justify-between rounded-2xl border border-slate-100 bg-white px-3.5 py-3 text-left shadow-2xs transition-colors hover:border-fuchsia-200 hover:bg-fuchsia-50/40 active:scale-[0.99]"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-2xs">
                                  <Star className="h-3.5 w-3.5 fill-amber-800 text-amber-900" />
                                </span>
                                <span className="font-mono text-base font-bold text-amber-600 tabular-nums">
                                  {tier.coins.toLocaleString()}
                                </span>
                              </div>

                              <span className="inline-flex min-w-[104px] items-center justify-center gap-1.5 rounded-full bg-slate-200/80 px-3 py-1 font-mono text-xs font-bold text-slate-700 tabular-nums">
                                <Gem className="h-3.5 w-3.5 text-sky-500" />
                                {tier.diamonds.toLocaleString()}
                              </span>
                            </button>
                          ))}

                          {feedback && (
                            <p
                              className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                                feedback.ok
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-600'
                              }`}
                            >
                              {feedback.text}
                            </p>
                          )}

                          <p className="pt-1 text-center text-[11px] text-slate-400">
                            Tap any tier above to exchange Diamonds → Coins (20,000 💎 = 10,000 Coins)
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: GEM (Game Gems Balance & 2M Gems -> 200K Coins Exchange) */}
                  {activeTab === 'gem' && (
                    <div className="space-y-4">
                      {/* Vibrant Pink-Purple Gems Balance Card */}
                      <div className="relative rounded-2xl bg-gradient-to-r from-[#D946EF] via-[#EC4899] to-[#F43F5E] p-5 text-white shadow-lg shadow-pink-500/20">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-semibold text-white/95">
                            <Sparkles className="h-5 w-5 text-amber-200" />
                            <span>Game Gems:</span>
                          </div>
                          <span className="rounded-full border border-white/50 bg-white/15 px-3 py-1 text-[11px] font-bold text-white">
                            10 Gems = 1 Coin
                          </span>
                        </div>

                        <p className="mt-2 truncate font-display text-3xl font-black tracking-tight tabular-nums">
                          {(user.gems ?? 0).toLocaleString()}
                        </p>

                        <p className="mt-1.5 text-[11px] font-medium text-white/90">
                          Play 2M Coins in games → Earn 200K Gems · Exchange 2M Gems → 200K Coins
                        </p>

                        <div
                          aria-hidden="true"
                          className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-[#E6458F]"
                        />
                      </div>

                      {/* Quick Exchange Tiers */}
                      <div className="space-y-2">
                        {GEM_TO_COIN_TIERS.map((tier) => {
                          const canAfford = (user.gems ?? 0) >= tier.gems;
                          return (
                            <button
                              key={tier.gems}
                              type="button"
                              onClick={() => handleQuickGemConvert(tier.gems)}
                              className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-3 text-left shadow-2xs transition-colors active:scale-[0.99] ${
                                canAfford
                                  ? 'border-pink-200 bg-white hover:border-pink-300 hover:bg-pink-50/50'
                                  : 'border-slate-100 bg-white/80 opacity-85 hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-2xs">
                                  <Star className="h-3.5 w-3.5 fill-amber-800 text-amber-900" />
                                </span>
                                <span className="font-mono text-base font-bold text-amber-600 tabular-nums">
                                  +{tier.coins.toLocaleString()} Coins
                                </span>
                              </div>

                              <span className="inline-flex min-w-[112px] items-center justify-center gap-1.5 rounded-full bg-pink-100 px-3 py-1 font-mono text-xs font-bold text-pink-700 tabular-nums">
                                <Sparkles className="h-3.5 w-3.5 text-pink-500" />
                                {tier.gems.toLocaleString()} Gems
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Gems -> Coins Form */}
                      <form
                        onSubmit={handleCustomGemExchange}
                        className="space-y-2.5 rounded-2xl border border-pink-100 bg-white p-4 shadow-xs"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900">Custom Gems Exchange</span>
                          <span className="font-mono text-[11px] text-slate-500">
                            2M Gems = 200K Coins
                          </span>
                        </div>

                        <input
                          id="wallet-gem-units"
                          type="number"
                          min={10}
                          step={10}
                          value={gemUnitsInput}
                          onChange={(e) => {
                            setGemUnitsInput(e.target.value);
                            setGemFeedback(null);
                          }}
                          className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-sm text-slate-900 focus:border-pink-500 focus:outline-none"
                        />

                        {Number.isFinite(Number(gemUnitsInput)) && Math.floor(Number(gemUnitsInput)) >= 10 && (
                          <p className="font-mono text-[11px] font-semibold text-pink-700 tabular-nums">
                            {(() => {
                              const coinGain = Math.floor(Math.floor(Number(gemUnitsInput)) / 10);
                              const spentGems = coinGain * 10;
                              return `Exchange ${spentGems.toLocaleString()} Gems → Receive +${coinGain.toLocaleString()} Coins`;
                            })()}
                          </p>
                        )}

                        {gemFeedback && (
                          <p
                            className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                              gemFeedback.ok
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-600'
                            }`}
                          >
                            {gemFeedback.text}
                          </p>
                        )}

                        <button
                          type="submit"
                          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#7C3AED] px-4 text-xs font-bold text-white shadow"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Exchange Gems → Coins</span>
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
