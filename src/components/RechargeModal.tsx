import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRightLeft,
  BadgeCheck,
  CheckCircle2,
  Coins,
  Crown,
  Loader2,
  Search,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { RechargePackageItem, RechargeRecord, UidDirectoryEntry, UserProfile } from '../types';
import { isCoinSellerUser, isOfficialIdsRechargeUser } from '../utils/storage';
import {
  calculateRechargeWithVipBonus,
  calculateVipLevel,
  getNameColorClass,
  getVipBadgeClass,
} from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';
import { VipWalletLockScreen } from './VipWalletLockScreen';

interface RechargeModalProps {
  isOpen: boolean;
  user: UserProfile;
  directory: UidDirectoryEntry[];
  history: RechargeRecord[];
  isWalletUnlocked: boolean;
  onUnlockWallet: () => void;
  onUpdateWalletPassword: (nextWalletPassword: string | undefined) => void;
  onClose: () => void;
  onRechargeUid: (
    targetUid: string,
    amount: number,
    mode?: 'recharge' | 'diamonds'
  ) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  onRegisterDirectoryUid?: (payload: {
    name: string;
    password: string;
    customUid?: string;
    initialCoins?: number;
  }) => { ok: boolean; message: string; createdUid?: string };
  packages?: RechargePackageItem[];
}

const DIAMOND_PRESET_AMOUNTS = [
  { label: '40M', value: 40_000_000 },
  { label: '70M', value: 70_000_000 },
  { label: '107M', value: 107_000_000 },
  { label: '201M', value: 201_000_000 },
  { label: '367M', value: 367_000_000 },
  { label: '640M', value: 640_000_000 },
  { label: '1,000M', value: 1_000_000_000 },
];

const IDS_RECHARGE_PRESETS = [
  { label: '2M', value: 2_000_000 },
  { label: '10M', value: 10_000_000 },
  { label: '40M', value: 40_000_000 },
  { label: '100M', value: 100_000_000 },
  { label: '500M', value: 500_000_000 },
  { label: '1,000M', value: 1_000_000_000 },
  { label: '5,000M', value: 5_000_000_000 },
];

export function RechargeModal({
  isOpen,
  user,
  directory,
  history,
  isWalletUnlocked,
  onUnlockWallet,
  onUpdateWalletPassword,
  onClose,
  onRechargeUid,
  onRegisterDirectoryUid,
  packages,
}: RechargeModalProps) {
  const isOfficialRecharger = isOfficialIdsRechargeUser(user.uid);
  const isCoinSeller = isCoinSellerUser(user);
  const isLocked =
    Boolean(user.walletPassword && user.walletPassword.length > 0) && !isWalletUnlocked;

  const defaultSendMode: 'recharge' | 'diamonds' =
    isOfficialRecharger || isCoinSeller ? 'recharge' : 'diamonds';
  const [mode, setMode] = useState<'recharge' | 'diamonds'>(defaultSendMode);
  const [targetUid, setTargetUid] = useState(directory[0]?.uid || '');
  const [uidSearch, setUidSearch] = useState('');
  const [amountInput, setAmountInput] = useState(isCoinSeller ? '10000000' : '2000000');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showAddUidBox, setShowAddUidBox] = useState(false);
  const [newUidName, setNewUidName] = useState('');
  const [newUidCode, setNewUidCode] = useState('');
  const [newUidPass, setNewUidPass] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMode(isOfficialRecharger || isCoinSeller ? 'recharge' : 'diamonds');
      setFeedback(null);
      if (!targetUid && directory.length > 0) {
        setTargetUid(directory[0].uid);
      }
    }
  }, [isOpen, targetUid, directory, isOfficialRecharger, isCoinSeller]);

  const activeMode: 'recharge' | 'diamonds' = mode;
  const activePackagePresets = useMemo(() => {
    if (activeMode !== 'recharge') return DIAMOND_PRESET_AMOUNTS;
    const enabled = (packages ?? []).filter((p) => p.active);
    if (enabled.length === 0) return IDS_RECHARGE_PRESETS;
    return enabled.map((p) => ({
      label: `${p.label} · $${p.priceUsd}`,
      value: p.coins + p.bonusCoins,
    }));
  }, [activeMode, packages]);
  const activePresets = activePackagePresets;

  const filteredDirectory = useMemo(() => {
    const q = uidSearch.trim().toLowerCase();
    if (!q) return directory;
    return directory.filter(
      (entry) =>
        entry.uid.toLowerCase().includes(q) || entry.name.toLowerCase().includes(q)
    );
  }, [directory, uidSearch]);

  const cleanedPreviewUid = targetUid.replace(/^uid\s*:?\s*/i, '').trim();
  const matchedRecipient = directory.find((entry) => entry.uid === cleanedPreviewUid);
  const matchedRecipientVip = matchedRecipient
    ? matchedRecipient.vipLevel ??
      calculateVipLevel(matchedRecipient.totalRecharged ?? 0, matchedRecipient.uid)
    : 0;
  const parsedPreviewAmount = Number(amountInput.replace(/,/g, '').trim());
  const vipRechargePreview =
    activeMode === 'recharge' && Number.isFinite(parsedPreviewAmount) && parsedPreviewAmount > 0
      ? calculateRechargeWithVipBonus(
          Math.floor(parsedPreviewAmount),
          matchedRecipient?.totalRecharged ?? 0,
          cleanedPreviewUid
        )
      : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const cleanedUid = targetUid.replace(/^uid\s*:?\s*/i, '').trim();
    const numericAmount = Number(amountInput.replace(/,/g, '').trim());

    if (!cleanedUid) {
      setFeedback({ ok: false, text: 'Please enter a recipient ID.' });
      return;
    }
    if (cleanedUid === user.uid) {
      setFeedback({ ok: false, text: 'Enter another user ID to transfer coins.' });
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFeedback({ ok: false, text: 'Please enter a valid coin amount.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await onRechargeUid(cleanedUid, Math.floor(numericAmount), activeMode);
      setFeedback({ ok: res.ok, text: res.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="glass-elevated max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-amber-400/25 bg-[#0F0E13] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pb-5"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-amber-300/25 sm:hidden" />

            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                    activeMode === 'recharge'
                      ? 'bg-gradient-to-tr from-[#B6821E] via-[#F5CF74] to-[#E3AA3E] text-[#09090C]'
                      : 'border border-amber-400/40 bg-[#1B1822] text-[#F5CF74]'
                  }`}
                >
                  {activeMode === 'recharge' ? (
                    <Coins className="h-5 w-5" />
                  ) : (
                    <ArrowRightLeft className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="font-display text-lg font-bold text-white">
                      {activeMode === 'recharge' ? 'Coin Seller / Send Coins' : 'Send Coins → 💎'}
                    </h2>
                    {isCoinSeller && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-[#F5CF74] ring-1 ring-amber-400/40">
                        {isOfficialRecharger ? (
                          <BadgeCheck className="h-3 w-3" />
                        ) : (
                          <Crown className="h-3 w-3" />
                        )}
                        <span>Official Coin Seller ✓</span>
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-xs text-amber-200/80 tabular-nums">
                    Balance: {user.coins.toLocaleString()} coins
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close recharge modal"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!isLocked && (
              <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-amber-400/20 bg-[#141319] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('recharge');
                    setFeedback(null);
                  }}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
                    mode === 'recharge'
                      ? 'aurevo-gold-btn shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Coins className="h-3.5 w-3.5" />
                  <span>Send Coins</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('diamonds');
                    setFeedback(null);
                  }}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
                    mode === 'diamonds'
                      ? 'border border-amber-400/50 bg-[#241E14] text-[#F5CF74] shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  <span>Send → 💎 Diamonds</span>
                </button>
              </div>
            )}

            {/* Wallet Lock Password Gate */}
            {isLocked ? (
              <VipWalletLockScreen
                user={user}
                title="Wallet Send Locked"
                subtitle="Enter your Wallet Lock password to access UID recharge and transfers."
                onUnlock={onUnlockWallet}
                onResetWalletPassword={(nextPass) => onUpdateWalletPassword(nextPass)}
              />
            ) : (
              <>
                {/* Live Registered Users UID Directory */}
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-amber-100/80">
                      Registered Users ({directory.length})
                    </span>
                    {onRegisterDirectoryUid && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddUidBox((prev) => !prev);
                          setFeedback(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-[#F5CF74] hover:bg-amber-400/25"
                      >
                        <UserPlus className="h-3 w-3" />
                        <span>{showAddUidBox ? 'Close' : '+ Add UID'}</span>
                      </button>
                    )}
                  </div>

                  {directory.length > 4 && (
                    <div className="relative mb-2">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={uidSearch}
                        onChange={(e) => setUidSearch(e.target.value)}
                        placeholder="Search by UID or Name"
                        className="min-h-[38px] w-full rounded-xl border border-amber-400/15 bg-[#141319] pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#F5CF74] focus:outline-none"
                      />
                    </div>
                  )}

                  {showAddUidBox && onRegisterDirectoryUid && (
                    <div className="mb-3 space-y-2 rounded-2xl border border-amber-400/25 bg-[#15131B] p-3">
                      <p className="text-[11px] font-bold text-[#F5CF74]">Register New User UID</p>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={newUidName}
                          onChange={(e) => setNewUidName(e.target.value)}
                          placeholder="User Name"
                          className="min-h-[38px] rounded-xl border border-white/15 bg-[#0D0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={newUidCode}
                          onChange={(e) => setNewUidCode(e.target.value)}
                          placeholder="UID (blank = auto)"
                          className="min-h-[38px] rounded-xl border border-white/15 bg-[#0D0C10] px-3 font-mono text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                        />
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newUidPass}
                          onChange={(e) => setNewUidPass(e.target.value)}
                          placeholder="Password (min 3 chars)"
                          className="min-h-[38px] flex-1 rounded-xl border border-white/15 bg-[#0D0C10] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const res = onRegisterDirectoryUid({
                              name: newUidName,
                              password: newUidPass,
                              customUid: newUidCode,
                              initialCoins: 2_000_000,
                            });
                            setFeedback({ ok: res.ok, text: res.message });
                            if (res.ok && res.createdUid) {
                              setTargetUid(res.createdUid);
                              setNewUidName('');
                              setNewUidCode('');
                              setNewUidPass('');
                              setShowAddUidBox(false);
                            }
                          }}
                          className="aurevo-gold-btn min-h-[38px] rounded-xl px-3.5 text-xs font-bold"
                        >
                          Add UID
                        </button>
                      </div>
                    </div>
                  )}

                  {filteredDirectory.length === 0 ? (
                    <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#141319] px-3.5 py-3 text-xs text-slate-400">
                      <Users className="h-4 w-4 shrink-0 text-[#F5CF74]" />
                      <span>
                        {directory.length === 0
                          ? 'Enter any user UID below to send Coins directly.'
                          : 'No matching UID found — enter the UID directly below.'}
                      </span>
                    </div>
                  ) : (
                    <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto pr-0.5">
                      {filteredDirectory.map((entry) => {
                        const selected = cleanedPreviewUid === entry.uid;
                        const entryVip =
                          entry.vipLevel ??
                          calculateVipLevel(entry.totalRecharged ?? 0, entry.uid);
                        return (
                          <button
                            key={entry.uid}
                            type="button"
                            onClick={() => {
                              setTargetUid(entry.uid);
                              setFeedback(null);
                            }}
                            className={`flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-colors ${
                              selected
                                ? 'border-[#F5CF74] bg-amber-400/15'
                                : 'border-white/10 bg-[#141319] hover:border-amber-400/35'
                            }`}
                          >
                            <AvatarBadge
                              name={entry.name}
                              avatarId={entry.avatar}
                              size="xs"
                              vipLevel={entryVip}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1">
                                <p
                                  className={`truncate text-xs font-bold ${getNameColorClass(
                                    entryVip,
                                    entry.uid,
                                    'text-white'
                                  )}`}
                                >
                                  {entry.name}
                                </p>
                                {entryVip > 0 && (
                                  <span
                                    className={`shrink-0 rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                                      entryVip
                                    )}`}
                                  >
                                    V{entryVip}
                                  </span>
                                )}
                              </div>
                              <p className="font-mono text-[10px] text-slate-300 tabular-nums">
                                {entry.uid} · {entry.coins.toLocaleString()}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="recharge-uid-input"
                      className="mb-1.5 block text-xs font-medium text-amber-100/80"
                    >
                      Target ID (Any UID)
                    </label>
                    <input
                      id="recharge-uid-input"
                      type="text"
                      value={targetUid}
                      onChange={(e) => {
                        setTargetUid(e.target.value);
                        setFeedback(null);
                      }}
                      placeholder="Enter recipient UID"
                      className="min-h-[44px] w-full rounded-xl border border-amber-400/20 bg-[#141319] px-4 font-mono text-sm text-white focus:border-[#F5CF74] focus:outline-none"
                    />
                    {cleanedPreviewUid && cleanedPreviewUid !== user.uid && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                        {matchedRecipient ? (
                          <>
                            <span>{activeMode === 'recharge' ? 'Sending Coins to' : 'Sending 💎 to'}</span>
                            <span
                              className={`font-bold ${getNameColorClass(
                                matchedRecipientVip,
                                matchedRecipient.uid,
                                'text-white'
                              )}`}
                            >
                              {matchedRecipient.name}
                            </span>
                            {matchedRecipientVip > 0 && (
                              <span
                                className={`rounded px-1.5 py-0.2 font-mono text-[9px] font-black ${getVipBadgeClass(
                                  matchedRecipientVip
                                )}`}
                              >
                                VIP {matchedRecipientVip}
                              </span>
                            )}
                            <span>
                              (Balance:{' '}
                              <span className="font-mono font-bold text-[#F5CF74]">
                                {matchedRecipient.coins.toLocaleString()}
                              </span>
                              )
                            </span>
                          </>
                        ) : (
                          <span>
                            UID <span className="font-mono font-bold text-[#F5CF74]">{cleanedPreviewUid}</span>{' '}
                            — will verify &amp; credit directly on transfer.
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="recharge-amount-input"
                        className="block text-xs font-medium text-amber-100/80"
                      >
                        Coins Amount
                      </label>
                      {Number.isFinite(parsedPreviewAmount) && parsedPreviewAmount > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#F5CF74] tabular-nums">
                            {activeMode === 'recharge' && vipRechargePreview
                              ? vipRechargePreview.extraCoins > 0
                                ? `Recipient gets +${vipRechargePreview.totalCoinsCredited.toLocaleString()} Coins (+${vipRechargePreview.bonusPct}% VIP)`
                                : `Recipient gets +${vipRechargePreview.totalCoinsCredited.toLocaleString()} Coins`
                              : `Recipient gets +${Math.floor(parsedPreviewAmount).toLocaleString()} 💎 & Charm`}
                          </span>
                          {vipRechargePreview &&
                            vipRechargePreview.nextVipLevel > matchedRecipientVip && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-black ${getVipBadgeClass(
                                  vipRechargePreview.nextVipLevel
                                )}`}
                              >
                                → VIP {vipRechargePreview.nextVipLevel}
                              </span>
                            )}
                        </div>
                      )}
                    </div>
                    <input
                      id="recharge-amount-input"
                      type="number"
                      min={1}
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-amber-400/20 bg-[#141319] px-4 font-mono text-sm text-[#F5CF74] focus:border-[#F5CF74] focus:outline-none"
                    />
                    <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {activePresets.map((preset) => {
                        const isHighlightPreset =
                          (activeMode === 'recharge' && preset.value === 5_000_000_000) ||
                          (activeMode === 'diamonds' && preset.value === 1_000_000_000);
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setAmountInput(String(preset.value))}
                            className={`min-h-[34px] rounded-lg border px-1.5 font-mono text-[10px] font-bold transition-colors ${
                              isHighlightPreset
                                ? 'aurevo-gold-btn col-span-2 border-amber-300/60 shadow-md hover:brightness-110 sm:col-span-3'
                                : 'border-white/10 bg-[#181620] text-slate-200 hover:border-[#F5CF74]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {feedback && (
                    <div
                      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                        feedback.ok
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {feedback.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                      <span>{feedback.text}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60 ${
                      activeMode === 'recharge'
                        ? 'aurevo-gold-btn shadow-amber-500/20'
                        : 'border border-amber-400/50 bg-[#231C12] text-[#F5CF74] shadow-amber-500/10 hover:bg-[#2F2516]'
                    }`}
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>
                      {isSubmitting
                        ? 'Processing...'
                        : activeMode === 'recharge'
                          ? 'Send Coins to UID'
                          : 'Send Coins (Recipient gets 💎)'}
                    </span>
                  </button>
                </form>

                {history.length > 0 && (
                  <div className="mt-5 border-t border-white/10 pt-4">
                    <h3 className="mb-2 text-xs font-semibold text-amber-100/80">Recent Transfers</h3>
                    <div className="max-h-36 space-y-1.5 overflow-y-auto">
                      {history.slice(0, 6).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded-xl bg-[#141319] px-3 py-2 text-xs"
                        >
                          <span className="truncate text-slate-200">
                            UID {item.toUid} ({item.toName}) ·{' '}
                            {item.creditType === 'recharge' ? 'Coins' : '💎'}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-mono font-bold text-[#F5CF74] tabular-nums">
                            <Coins className="h-3 w-3" />+{item.amount.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
