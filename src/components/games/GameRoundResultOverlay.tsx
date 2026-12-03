import { Crown } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { GameRankEntry } from '../../types';
import { AvatarBadge } from '../AvatarBadge';

export interface RoundBettorSummary {
  uid: string;
  name: string;
  avatar?: string;
  amount: number;
  betAmount?: number;
  winAmount?: number;
  isMe?: boolean;
}

export interface GameRoundResultOverlayProps {
  roundNum: number;
  resultEmoji: string;
  resultLabel?: string;
  earnings: number;
  cost: number;
  userName: string;
  userAvatar?: string;
  userUid?: string;
  ranking?: GameRankEntry[];
  roundBettors?: RoundBettorSummary[];
  durationSeconds?: number;
}

interface PodiumEntry {
  uid: string;
  name: string;
  avatar: string;
  amount: number;
  betAmount: number;
  winAmount: number;
  isMe?: boolean;
}

function formatCompactCoins(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) return `${Math.round(val / 1000)}K`;
  return val.toLocaleString();
}

export function GameRoundResultOverlay({
  roundNum,
  resultEmoji,
  resultLabel,
  earnings,
  cost,
  userName,
  userAvatar = 'violet-rose',
  userUid,
  ranking = [],
  roundBettors,
  durationSeconds = 3,
}: GameRoundResultOverlayProps) {
  const [secLeft, setSecLeft] = useState(durationSeconds);

  useEffect(() => {
    setSecLeft(durationSeconds);
    const id = window.setInterval(() => {
      setSecLeft((s) => (s > 1 ? s - 1 : 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [roundNum, durationSeconds]);

  const avatarByUid = new Map<string, string>();
  ranking.forEach((entry) => {
    avatarByUid.set(entry.uid, entry.avatar);
  });

  const effectiveSelfUid = userUid || 'player';
  const mergedMap = new Map<string, PodiumEntry>();
  if (Array.isArray(roundBettors) && roundBettors.length > 0) {
    roundBettors.forEach((bettor) => {
      const resolvedWin = bettor.winAmount ?? 0;
      const resolvedBet = bettor.betAmount ?? (resolvedWin > 0 ? 0 : bettor.amount);
      const isMe =
        Boolean(bettor.isMe) ||
        bettor.uid === effectiveSelfUid ||
        (!userUid && bettor.name === userName);
      const mapKey = isMe ? effectiveSelfUid : bettor.uid;
      const existing = mergedMap.get(mapKey);
      mergedMap.set(mapKey, {
        uid: mapKey,
        name: bettor.name,
        avatar: bettor.avatar || avatarByUid.get(bettor.uid) || 'violet-rose',
        amount: Math.max(existing?.amount ?? 0, resolvedWin > 0 ? resolvedWin : bettor.amount),
        betAmount: Math.max(existing?.betAmount ?? 0, resolvedBet),
        winAmount: Math.max(existing?.winAmount ?? 0, resolvedWin),
        isMe: Boolean(existing?.isMe || isMe),
      });
    });
  }
  if (cost > 0 || earnings > 0) {
    const prev = mergedMap.get(effectiveSelfUid);
    const effectiveBet = cost > 0 ? cost : prev?.betAmount ?? 0;
    const effectiveWin = earnings > 0 ? earnings : prev?.winAmount ?? 0;
    mergedMap.set(effectiveSelfUid, {
      uid: effectiveSelfUid,
      name: userName,
      avatar: userAvatar,
      amount: effectiveWin > 0 ? effectiveWin : effectiveBet,
      betAmount: effectiveBet,
      winAmount: effectiveWin,
      isMe: true,
    });
  }

  const sortedTop = Array.from(mergedMap.values())
    .sort((a, b) => {
      if (b.winAmount !== a.winAmount) return b.winAmount - a.winAmount;
      return b.amount - a.amount;
    })
    .slice(0, 3);

  const first = sortedTop[0] ?? null;
  const second = sortedTop[1] ?? null;
  const third = sortedTop[2] ?? null;

  const renderPodiumSlot = (
    slot: PodiumEntry | null,
    rank: 1 | 2 | 3,
    crownBg: string,
    crownText: string
  ) => {
    const elevate = rank === 1 ? '-mt-1' : 'mt-1.5';
    return (
      <div className={`flex flex-col items-center text-center ${elevate}`}>
        <div className="relative flex items-center justify-center">
          {slot ? (
            <AvatarBadge name={slot.name} avatarId={slot.avatar} size={rank === 1 ? 'md' : 'sm'} />
          ) : (
            <div
              className={`${
                rank === 1 ? 'h-11 w-11' : 'h-9 w-9'
              } rounded-full border border-white/15 bg-[#3A276B]/85`}
            />
          )}
          <span
            className={`absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#241449] shadow ${crownBg} ${crownText}`}
          >
            <Crown className="h-3 w-3" />
          </span>
        </div>

        <p className="mt-1.5 max-w-[82px] truncate text-[11px] font-bold text-white/95">
          {slot ? slot.name : '---'}
        </p>

        <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] font-extrabold text-amber-300 tabular-nums">
          <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[8px] font-black text-amber-950">
            ★
          </span>
          <span>{slot ? slot.amount.toLocaleString() : '0'}</span>
        </div>

        {slot && slot.betAmount > 0 && (
          <p className="mt-0.5 font-mono text-[9px] font-semibold text-emerald-200/90 tabular-nums">
            Bet {formatCompactCoins(slot.betAmount)}
            {slot.winAmount > 0 ? ` · Win` : ''}
          </p>
        )}
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center p-2.5"
    >
      <div className="relative w-full max-w-[336px] rounded-2xl border border-indigo-300/35 bg-[#2A1B54]/94 px-4 py-3.5 text-white shadow-2xl backdrop-blur-md">
        <span className="absolute right-3 top-2.5 font-mono text-xs font-extrabold text-amber-300 tabular-nums">
          ({secLeft}s)
        </span>

        <div className="space-y-1.5 pt-1 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-white/95">
            <span>Round {roundNum}&apos;s Result:</span>
            <span className="text-xl leading-none" title={resultLabel}>
              {resultEmoji}
            </span>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs font-bold">
            <span className="text-slate-200">This Round Earnings:</span>
            <span className="inline-flex items-center gap-1 font-mono text-sm font-black text-amber-300 tabular-nums">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950">
                ★
              </span>
              {earnings.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs font-bold">
            <span className="text-slate-200">This Round Cost:</span>
            <span className="inline-flex items-center gap-1 font-mono text-sm font-black text-amber-300 tabular-nums">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950">
                ★
              </span>
              {cost.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Section Divider: ------- This Round Ranking: ------- */}
        <div className="mt-3 flex items-center gap-2">
          <div className="h-px flex-1 border-t border-dashed border-amber-300/60" />
          <span className="text-xs font-extrabold text-amber-300">This Round Ranking:</span>
          <div className="h-px flex-1 border-t border-dashed border-amber-300/60" />
        </div>

        {/* 2nd | 1st | 3rd Podium */}
        <div className="mt-2.5 grid grid-cols-3 items-start gap-2">
          {renderPodiumSlot(second, 2, 'bg-gradient-to-br from-sky-200 to-cyan-400', 'text-sky-950')}
          {renderPodiumSlot(first, 1, 'bg-gradient-to-br from-yellow-300 to-amber-500', 'text-amber-950')}
          {renderPodiumSlot(third, 3, 'bg-gradient-to-br from-amber-300 to-orange-500', 'text-amber-950')}
        </div>
      </div>
    </motion.div>
  );
}
