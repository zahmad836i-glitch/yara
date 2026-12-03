import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  Coins,
  Flag,
  Gamepad2,
  Gift,
  HelpCircle,
  Home,
  Lock,
  Megaphone,
  Mic,
  Sparkles,
  Trees,
  X,
} from 'lucide-react';
import { CoinTreeState, VoiceRoom } from '../types';
import { COIN_TREE_TASKS, CoinTreeTaskDef } from '../utils/coinTreeConfig';
import { createDefaultCoinTreeState } from '../utils/storage';

interface CoinTreeModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: VoiceRoom;
  isRoomOwner: boolean;
  coinTreeState: CoinTreeState;
  onClaimPool: () => void;
  onClaimMilestone: (milestoneKey: string) => void;
  onGoToAction: (actionType: CoinTreeTaskDef['actionType'], taskId: CoinTreeTaskDef['id']) => void;
}

function getCountdownParts() {
  const now = new Date();
  const nextMidnight = new Date(now);
  nextMidnight.setHours(24, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { days, hours, minutes, seconds };
}

function renderTaskIcon(icon: CoinTreeTaskDef['icon']) {
  switch (icon) {
    case 'gamepad':
      return <Gamepad2 className="h-5 w-5 text-amber-300" />;
    case 'coins':
      return <Coins className="h-5 w-5 text-amber-300" />;
    case 'room':
      return <Home className="h-5 w-5 text-amber-300" />;
    case 'mic':
      return <Mic className="h-5 w-5 text-amber-300" />;
    case 'gift':
      return <Gift className="h-5 w-5 text-amber-300" />;
    case 'convene':
      return <Megaphone className="h-5 w-5 text-amber-300" />;
    case 'activity':
      return <Flag className="h-5 w-5 text-amber-300" />;
  }
}

export const CoinTreeModal: React.FC<CoinTreeModalProps> = ({
  isOpen,
  onClose,
  room,
  isRoomOwner,
  coinTreeState,
  onClaimPool,
  onClaimMilestone,
  onGoToAction,
}) => {
  const [activeTab, setActiveTab] = useState<'personal' | 'owner'>('personal');
  const [showHelp, setShowHelp] = useState(false);
  const [countdown, setCountdown] = useState(getCountdownParts);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCountdown(getCountdownParts());
    const id = window.setInterval(() => {
      setCountdown(getCountdownParts());
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(id);
  }, [notice]);

  const safeState = coinTreeState ?? createDefaultCoinTreeState();
  const rewardMult = 1;
  const poolCoins = Math.max(0, Math.floor(room.coinTreeCoins ?? 0));

  const visibleTasks = useMemo(
    () => COIN_TREE_TASKS.filter((t) => t.tab === activeTab),
    [activeTab]
  );

  if (!isOpen) return null;

  const handleReceivePoolClick = () => {
    if (!isRoomOwner) {
      setNotice('Sirf room owner Coin Tree ke 5% coins claim kar sakta hai.');
      return;
    }
    if (poolCoins <= 0) {
      setNotice('Abhi Coin Tree pool empty hai — room mein gifts send karne par 5% add hoga!');
      return;
    }
    onClaimPool();
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-md">
      <div className="relative flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-gradient-to-b from-[#230e54] via-[#170939] to-[#110529] text-white shadow-2xl sm:h-[92vh] sm:rounded-3xl sm:border sm:border-amber-400/25">
        {/* Top Bar + Golden Coin Tree Hero */}
        <div className="relative shrink-0 overflow-hidden pb-3">
          {/* Glowing Golden Canopy Backdrop */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.42),rgba(120,53,15,0.18)_45%,transparent_75%)]" />
          <div className="pointer-events-none absolute -top-10 left-1/2 h-48 w-64 -translate-x-1/2 rounded-full bg-amber-400/25 blur-3xl" />

          {/* Header Bar */}
          <div className="relative z-10 flex items-center justify-between px-4 pt-4">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white transition hover:bg-black/55"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <h2 className="text-lg font-extrabold tracking-wide text-white drop-shadow">
              Coin Tree
            </h2>
            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              aria-label="Coin Tree Rules"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white/90 transition hover:bg-black/55"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
          </div>

          {/* Stylized Golden Tree Visual with Floating Coin Bubbles */}
          <div className="relative z-10 mx-auto mt-1 flex h-44 w-full max-w-[330px] flex-col items-center justify-center">
            {/* Floating Coin Bubbles */}
            <div className="pointer-events-none absolute left-7 top-3 flex h-10 w-10 animate-bounce items-center justify-center rounded-full border border-amber-200/70 bg-amber-300/25 shadow-[0_0_14px_rgba(251,191,36,0.6)]">
              <span className="text-base font-black text-amber-300">★</span>
            </div>
            <div className="pointer-events-none absolute right-6 top-2 flex h-12 w-12 animate-pulse items-center justify-center rounded-full border border-amber-200/70 bg-amber-300/25 shadow-[0_0_16px_rgba(251,191,36,0.65)]">
              <span className="text-lg font-black text-amber-300">★</span>
            </div>
            <div className="pointer-events-none absolute left-3 top-20 flex h-8 w-8 items-center justify-center rounded-full border border-amber-200/60 bg-amber-300/20">
              <span className="text-xs font-black text-amber-200">★</span>
            </div>
            <div className="pointer-events-none absolute right-3 top-20 flex h-9 w-9 items-center justify-center rounded-full border border-amber-200/60 bg-amber-300/20">
              <span className="text-sm font-black text-amber-200">★</span>
            </div>

            {/* Golden Coin Tree Emblem */}
            <div className="relative flex h-32 w-44 items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-amber-300/40 via-yellow-500/25 to-transparent blur-xl" />
              <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-amber-200/60 bg-gradient-to-b from-amber-300 via-yellow-500 to-amber-700 shadow-[0_0_32px_rgba(245,158,11,0.7)]">
                <Trees className="h-16 w-16 text-[#3b1c00] drop-shadow-[0_2px_4px_rgba(255,235,160,0.9)]" />
                <Sparkles className="absolute -right-2 -top-2 h-6 w-6 text-yellow-200" />
                <Sparkles className="absolute -left-2 bottom-2 h-5 w-5 text-yellow-200" />
              </div>
            </div>

            {/* Pool Counter + Receive Pill */}
            <div className="relative z-10 -mt-2 flex items-center gap-2 rounded-full border border-amber-200/40 bg-[#3a2006]/85 px-2.5 py-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.45)] backdrop-blur-md">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-b from-yellow-300 to-amber-500 text-xs font-black text-[#4a2200] shadow">
                ★
              </div>
              <div className="min-w-[130px] rounded-xl bg-[#693f0b]/90 px-4 py-1 text-center text-lg font-black tracking-wide text-white shadow-inner">
                {poolCoins.toLocaleString()}
              </div>
              <button
                type="button"
                disabled={!isRoomOwner}
                onClick={handleReceivePoolClick}
                aria-disabled={!isRoomOwner}
                className={`inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-extrabold shadow transition ${
                  !isRoomOwner
                    ? 'cursor-not-allowed border border-white/15 bg-white/10 text-purple-200/75'
                    : poolCoins > 0
                      ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 text-[#431d00] shadow-[0_0_12px_rgba(251,191,36,0.75)] active:scale-95'
                      : 'bg-gradient-to-b from-amber-200/90 to-amber-400/90 text-[#431d00] active:scale-95'
                }`}
              >
                {!isRoomOwner && <Lock className="h-3.5 w-3.5" />}
                <span>{isRoomOwner ? 'receive' : 'Host Only'}</span>
              </button>
            </div>
          </div>

          <p className="relative z-10 mt-2 px-4 text-center text-[11px] font-medium text-amber-100/85">
            {isRoomOwner ? (
              <>
                *If anyone sends gifts in the room, the room host can receive{' '}
                <span className="font-extrabold text-amber-300">5% coins</span> worth the gift value.
              </>
            ) : (
              <>
                🔒 Sirf <span className="font-extrabold text-amber-300">Room Host ({room.hostName})</span>{' '}
                hi Room Tree se coins receive kar sakta hai.
              </>
            )}
          </p>

          {notice && (
            <div className="relative z-20 mx-4 mt-2 rounded-xl border border-amber-300/40 bg-amber-500/20 px-3 py-1.5 text-center text-xs font-semibold text-amber-100">
              {notice}
            </div>
          )}
        </div>

        {/* Help Drawer */}
        {showHelp && (
          <div className="mx-3 mb-2 rounded-2xl border border-amber-300/35 bg-[#2a1260] p-3 text-xs text-purple-100 shadow-lg">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-bold text-amber-300">Coin Tree Rules</span>
              <button type="button" onClick={() => setShowHelp(false)} className="text-white/70 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-1 text-[11px] text-purple-200">
              <li>• Room mein koi bhi gift send kare, uska 5% Room Coin Tree pool mein add hota hai.</li>
              <li>• Sirf Room Owner &quot;receive&quot; dabaa kar pool coins apne wallet mein claim kar sakta hai.</li>
              <li>• Daily Personal &amp; Roomowner tasks rozana raat 12:00 baje reset hote hain.</li>
            </ul>
          </div>
        )}

        {/* Primary Tabs: Personal tasks / Roomowner tasks */}
        <div className="grid shrink-0 grid-cols-2 gap-2.5 px-3 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('personal')}
            className={`relative rounded-full border px-3 py-2.5 text-sm font-extrabold transition ${
              activeTab === 'personal'
                ? 'border-amber-300 bg-gradient-to-r from-[#5e2ec9] via-[#713ae3] to-[#5e2ec9] text-white shadow-[0_0_16px_rgba(168,85,247,0.65)]'
                : 'border-white/25 bg-[#2a175d]/80 text-white/75 hover:text-white'
            }`}
          >
            Personal tasks
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('owner')}
            className={`relative rounded-full border px-3 py-2.5 text-sm font-extrabold transition ${
              activeTab === 'owner'
                ? 'border-amber-300 bg-gradient-to-r from-[#5e2ec9] via-[#713ae3] to-[#5e2ec9] text-white shadow-[0_0_16px_rgba(168,85,247,0.65)]'
                : 'border-white/25 bg-[#2a175d]/80 text-white/75 hover:text-white'
            }`}
          >
            Roomowner tasks
          </button>
        </div>

        {/* Scrollable Daily Tasks Panel */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          <div className="rounded-3xl border border-amber-300/35 bg-gradient-to-b from-[#2f1675]/95 to-[#1f0d52]/95 p-3 shadow-xl">
            {/* Sub-banner */}
            <div className="mx-auto -mt-5 mb-2 flex w-fit items-center gap-1.5 rounded-full border border-amber-300/70 bg-gradient-to-r from-[#4b239b] via-[#6732c7] to-[#4b239b] px-5 py-1.5 shadow">
              <span className="text-sm font-extrabold text-white">
                {activeTab === 'personal' ? 'Daily personal tasks' : 'Daily Roomowner Tasks'}
              </span>
            </div>

            {/* Countdown */}
            <div className="mb-3 flex flex-wrap items-center justify-center gap-1 text-[11px] font-semibold text-purple-100/90">
              <span>Countdown</span>
              <span className="rounded bg-[#4a2999] px-1.5 py-0.5 font-mono font-bold text-white">
                {countdown.days}
              </span>
              <span>Day</span>
              <span className="rounded bg-[#4a2999] px-1.5 py-0.5 font-mono font-bold text-white">
                {countdown.hours}
              </span>
              <span>Hour</span>
              <span className="rounded bg-[#4a2999] px-1.5 py-0.5 font-mono font-bold text-white">
                {countdown.minutes}
              </span>
              <span>Minute</span>
              <span className="rounded bg-[#4a2999] px-1.5 py-0.5 font-mono font-bold text-white">
                {countdown.seconds}
              </span>
              <span>Second</span>
            </div>

            {/* Tasks List */}
            <div className="space-y-2.5">
              {visibleTasks.map((task) => {
                const currentVal = safeState.progress[task.id] ?? 0;
                const claimableMilestone = task.milestones.find(
                  (m) =>
                    currentVal >= m.target &&
                    !safeState.claimedMilestones.includes(m.key)
                );
                const allClaimed = task.milestones.every((m) =>
                  safeState.claimedMilestones.includes(m.key)
                );
                const isOwnerLocked = task.tab === 'owner' && !isRoomOwner;
                const ratioPct = Math.min(100, (currentVal / task.maxTarget) * 100);

                return (
                  <div
                    key={task.id}
                    className="rounded-2xl border border-white/10 bg-[#251159]/90 px-3 py-3 shadow-inner"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      {/* Left icon + Content */}
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-300/20 bg-[#3a207a]">
                          {renderTaskIcon(task.icon)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-bold leading-snug text-white">
                            {task.title}
                          </div>

                          {task.singleReward ? (
                            <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#3f247d] px-2.5 py-0.5 text-xs font-extrabold text-amber-300">
                              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-[#431d00]">
                                ★
                              </span>
                              <span>
                                +{(task.milestones[0].reward * rewardMult).toLocaleString()}
                              </span>
                            </div>
                          ) : (
                            <div className="mt-2">
                              {/* Progress Bar + Dots */}
                              <div className="relative h-2 w-full rounded-full bg-[#130730]">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-300"
                                  style={{ width: `${ratioPct}%` }}
                                />
                              </div>

                              {/* Milestones Row */}
                              <div
                                className={`mt-1.5 grid gap-1 text-center ${
                                  task.milestones.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                                }`}
                              >
                                {task.milestones.map((m) => {
                                  const reached = currentVal >= m.target;
                                  const claimed = safeState.claimedMilestones.includes(m.key);
                                  return (
                                    <div key={m.key} className="flex flex-col items-center">
                                      <div
                                        className={`-mt-4 mb-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black shadow ${
                                          claimed
                                            ? 'bg-emerald-400 text-emerald-950'
                                            : reached
                                              ? 'bg-yellow-300 text-amber-950 ring-2 ring-amber-200'
                                              : 'bg-amber-400/90 text-amber-950'
                                        }`}
                                      >
                                        {claimed ? '✓' : '★'}
                                      </div>
                                      <span className="text-[10px] leading-tight text-purple-200/85">
                                        {m.label}
                                      </span>
                                      {m.unitLabel && (
                                        <span className="text-[10px] leading-tight text-purple-200/75">
                                          {m.unitLabel}
                                        </span>
                                      )}
                                      <span className="mt-0.5 text-[11px] font-extrabold text-amber-300">
                                        +{(m.reward * rewardMult).toLocaleString()}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Action Button + Progress Ratio */}
                      <div className="flex shrink-0 flex-col items-end">
                        {allClaimed ? (
                          <span className="rounded-full bg-emerald-500/25 px-3 py-1.5 text-[11px] font-bold text-emerald-300">
                            Completed
                          </span>
                        ) : claimableMilestone && !isOwnerLocked ? (
                          <button
                            type="button"
                            onClick={() => onClaimMilestone(claimableMilestone.key)}
                            className="rounded-full bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 px-3 py-1.5 text-[11px] font-extrabold text-[#431d00] shadow-[0_0_12px_rgba(251,191,36,0.7)] transition active:scale-95"
                          >
                            Receive +{((claimableMilestone.reward ?? 0) * rewardMult).toLocaleString()}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (isOwnerLocked) {
                                setNotice('Ye task sirf apke apne room mein (Roomowner) complete hota hai.');
                                return;
                              }
                              onGoToAction(task.actionType, task.id);
                            }}
                            className="rounded-full bg-gradient-to-r from-[#ffec9c] to-[#f8cd6c] px-3 py-1.5 text-[11px] font-extrabold text-[#4b2300] shadow transition active:scale-95"
                          >
                            Go to complete
                          </button>
                        )}
                        <span className="mt-1 text-[10px] font-semibold text-purple-200/80">
                          ({Math.min(currentVal, task.maxTarget)}/{task.maxTarget})
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
