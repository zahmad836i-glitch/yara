import { AnimatePresence } from 'motion/react';
import { Car, Coins, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  computeSyncedRemainingSeconds,
  useFirebaseGameRoom,
  WIN_BOOST_FACTOR,
} from '../../services/firebaseGames';
import { GameRankEntry } from '../../types';
import { GameRoundResultOverlay } from './GameRoundResultOverlay';
import { GameWinnersStrip } from './GameWinnersStrip';

interface BountyRacingGameProps {
  coins: number;
  userUid?: string;
  userName: string;
  userAvatar?: string;
  ranking?: GameRankEntry[];
  onBalanceDelta: (delta: number) => void;
  onGamePlayed: () => void;
}

interface CarOption {
  id: string;
  label: string;
  shortLabel: string;
  badge: string;
  multiplier: number;
  weight: number;
  ringGradient: string;
}

const CAR_OPTIONS: CarOption[] = [
  {
    id: 'bugatti',
    label: 'Bugatti',
    shortLabel: 'BUGATTI',
    badge: '🏎️',
    multiplier: 100,
    weight: 1,
    ringGradient: 'from-rose-500 to-red-700',
  },
  {
    id: 'ferrari',
    label: 'Ferrari',
    shortLabel: 'FERRARI',
    badge: '🐎',
    multiplier: 66,
    weight: 1,
    ringGradient: 'from-red-500 to-amber-500',
  },
  {
    id: 'lambo',
    label: 'Lamborghini',
    shortLabel: 'LAMBO',
    badge: '🐂',
    multiplier: 50,
    weight: 2,
    ringGradient: 'from-amber-400 to-yellow-600',
  },
  {
    id: 'porsche',
    label: 'Porsche',
    shortLabel: 'PORSCHE',
    badge: '🛡️',
    multiplier: 30,
    weight: 4,
    ringGradient: 'from-orange-500 to-rose-600',
  },
  {
    id: 'landrover',
    label: 'Land Rover',
    shortLabel: 'ROVER',
    badge: '🚙',
    multiplier: 20,
    weight: 6,
    ringGradient: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'vw',
    label: 'VW Sport',
    shortLabel: 'VW',
    badge: '💠',
    multiplier: 18,
    weight: 10,
    ringGradient: 'from-sky-500 to-indigo-600',
  },
  {
    id: 'mercedes',
    label: 'Mercedes',
    shortLabel: 'BENZ',
    badge: '⭐',
    multiplier: 10,
    weight: 26,
    ringGradient: 'from-slate-400 to-slate-600',
  },
  {
    id: 'bmw',
    label: 'BMW',
    shortLabel: 'BMW',
    badge: '🔵',
    multiplier: 5,
    weight: 50,
    ringGradient: 'from-blue-500 to-cyan-500',
  },
];

const RACING_CHIPS = [
  { label: '30K', value: 30_000, cls: 'from-emerald-400 to-green-600' },
  { label: '300K', value: 300_000, cls: 'from-sky-400 to-blue-600' },
  { label: '1.5M', value: 1_500_000, cls: 'from-purple-500 to-violet-700' },
  { label: '5M', value: 5_000_000, cls: 'from-amber-400 to-orange-500' },
  { label: '15M', value: 15_000_000, cls: 'from-rose-500 to-red-600' },
];

const DEFAULT_CAR_HISTORY = ['bmw', 'mercedes', 'porsche', 'bmw', 'lambo', 'vw', 'mercedes', 'bmw'];

function pickWeightedCar(roll = Math.random()): CarOption {
  const totalWeight = CAR_OPTIONS.reduce((acc, c) => acc + c.weight, 0);
  let r = roll * totalWeight;
  for (const car of CAR_OPTIONS) {
    r -= car.weight;
    if (r <= 0) return car;
  }
  return CAR_OPTIONS[CAR_OPTIONS.length - 1];
}

function formatShortCoins(amount: number): string {
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(2)}M`;
  }
  if (amount >= 1_000) {
    const k = amount / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return amount.toLocaleString();
}

export function BountyRacingGame({
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
}: BountyRacingGameProps) {
  const {
    isFirebaseLive,
    roundNum,
    history,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    roundSeed,
    phaseStartedAtMs,
    isOnline,
    recordBet,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: 'racing',
    userUid,
    userName,
    userAvatar,
    defaultHistory: DEFAULT_CAR_HISTORY,
  });

  const [selectedChip, setSelectedChip] = useState(30_000);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [lastBets, setLastBets] = useState<Record<string, number>>({});
  const [phase, setPhase] = useState<'betting' | 'spinning' | 'result'>('betting');
  const [countdown, setCountdown] = useState(14);
  const [activeWheelIndex, setActiveWheelIndex] = useState(0);
  const [resultInfo, setResultInfo] = useState<{
    car: CarOption;
    payout: number;
    cost: number;
    settledRound: number;
  } | null>(null);

  const betsRef = useRef<Record<string, number>>({});
  const coinsRef = useRef(coins);
  const roundSeedRef = useRef(roundSeed);
  const isFirebaseLiveRef = useRef(isFirebaseLive);
  const roundNumRef = useRef(roundNum);
  const phaseStartedAtMsRef = useRef(phaseStartedAtMs);
  const isOnlineRef = useRef(isOnline);

  useEffect(() => {
    betsRef.current = bets;
  }, [bets]);

  useEffect(() => {
    coinsRef.current = coins;
  }, [coins]);

  roundSeedRef.current = roundSeed;
  isFirebaseLiveRef.current = isFirebaseLive;
  roundNumRef.current = roundNum;
  phaseStartedAtMsRef.current = phaseStartedAtMs;
  isOnlineRef.current = isOnline;

  useEffect(() => {
    let timerId: number | null = null;
    let spinTimer: number | null = null;

    if (phase === 'betting') {
      setResultInfo(null);
      setCountdown(
        computeSyncedRemainingSeconds(phaseStartedAtMsRef.current, 14, isFirebaseLiveRef.current)
      );
      timerId = window.setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (timerId) window.clearInterval(timerId);
            setPhase('spinning');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (phase === 'spinning') {
      const winner = pickWeightedCar(
        isFirebaseLiveRef.current ? roundSeedRef.current : Math.random()
      );
      const targetIdx = CAR_OPTIONS.findIndex((c) => c.id === winner.id);
      const totalSteps = 16 + targetIdx;
      let step = 0;

      spinTimer = window.setInterval(() => {
        step += 1;
        setActiveWheelIndex(step % CAR_OPTIONS.length);
        if (step >= totalSteps) {
          if (spinTimer) window.clearInterval(spinTimer);
          const currentBets = betsRef.current;
          const totalBet = Object.values(currentBets).reduce((s, v) => s + v, 0);
          const winStake = currentBets[winner.id] || 0;
          const payout = winStake > 0 ? Math.floor(winStake * winner.multiplier * WIN_BOOST_FACTOR) : 0;
          const settledRound = roundNumRef.current;

          if (totalBet > 0) {
            setLastBets(currentBets);
            onGamePlayed();
          }
          if (payout > 0 && isOnlineRef.current && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
            onBalanceDelta(payout);
          }

          recordSettlement({
            expectedRoundNum: settledRound,
            resultToken: winner.id,
            advanceRound: true,
            clearPools: true,
            betAmount: totalBet,
            winAmount: payout,
            winLabel: `${winner.label} x${winner.multiplier}`,
          });

          setResultInfo({ car: winner, payout, cost: totalBet, settledRound });
          setPhase('result');
        }
      }, 95);
    } else if (phase === 'result') {
      timerId = window.setTimeout(() => {
        setBets({});
        setPhase('betting');
      }, 3200);
    }

    return () => {
      if (timerId) window.clearInterval(timerId);
      if (spinTimer) window.clearTimeout(spinTimer);
    };
  }, [phase]);

  const placeBet = (carId: string) => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (phase !== 'betting') return;
    if (coinsRef.current < selectedChip) return;
    onBalanceDelta(-selectedChip);
    recordBet(carId, selectedChip);
    setBets((prev) => ({
      ...prev,
      [carId]: (prev[carId] || 0) + selectedChip,
    }));
  };

  const handleRepeat = () => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (phase !== 'betting') return;
    const totalNeeded = Object.values(lastBets).reduce((s, v) => s + v, 0);
    if (totalNeeded <= 0 || coinsRef.current < totalNeeded) return;
    onBalanceDelta(-totalNeeded);
    Object.entries(lastBets).forEach(([k, v]) => {
      if (v > 0) recordBet(k, v);
    });
    setBets((prev) => {
      const next = { ...prev };
      Object.entries(lastBets).forEach(([k, v]) => {
        next[k] = (next[k] || 0) + v;
      });
      return next;
    });
  };

  const totalRoundBet = Object.values(bets).reduce((s, v) => s + v, 0);

  return (
    <div className="space-y-3">
      {/* Arena Header */}
      <div className="flex items-center justify-between rounded-2xl border border-rose-500/30 bg-gradient-to-r from-[#2D0E29] via-[#1C0E2E] to-[#130C24] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 text-white shadow">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-sm font-extrabold text-white">Bounty Racing</p>
            <p className="text-[11px] font-semibold text-amber-300">
              {userName} · {coins.toLocaleString()} Coins
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {Object.keys(lastBets).length > 0 && phase === 'betting' && (
            <button
              type="button"
              onClick={handleRepeat}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/15 px-2.5 text-[11px] font-extrabold text-amber-200 hover:bg-amber-400/25"
            >
              <RotateCcw className="h-3 w-3" />
              <span>REPEAT</span>
            </button>
          )}
          <span
            className={`rounded-xl px-2.5 py-1 font-mono text-xs font-black tabular-nums ${
              phase === 'betting'
                ? 'bg-emerald-500/20 text-emerald-300'
                : phase === 'spinning'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-pink-500/20 text-pink-300'
            }`}
          >
            {phase === 'betting' ? `${countdown}s` : phase === 'spinning' ? 'RACE!' : 'RESULT'}
          </span>
        </div>
      </div>

      {/* Circular Racing Arena Grid */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-indigo-400/35 bg-gradient-to-b from-[#3A1432] via-[#261134] to-[#170C27] p-3 shadow-inner">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CAR_OPTIONS.map((car, index) => {
            const myBet = bets[car.id] || 0;
            const isHighlighted = phase !== 'betting' && activeWheelIndex === index;
            const isWinner = phase === 'result' && resultInfo?.car.id === car.id;
            return (
              <button
                key={car.id}
                type="button"
                disabled={phase !== 'betting'}
                onClick={() => placeBet(car.id)}
                className={`relative flex flex-col items-center justify-center rounded-2xl border p-2.5 text-center transition-all active:scale-95 ${
                  isWinner
                    ? 'border-amber-300 bg-gradient-to-br from-amber-400/35 to-rose-500/35 shadow-lg shadow-amber-400/30 ring-2 ring-amber-300'
                    : isHighlighted
                      ? 'border-pink-300 bg-pink-500/30 shadow-md ring-2 ring-pink-300'
                      : myBet > 0
                        ? 'border-emerald-400/60 bg-black/35'
                        : 'border-white/12 bg-black/25 hover:border-pink-400/50'
                }`}
              >
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr ${car.ringGradient} text-lg shadow`}
                >
                  {car.badge}
                </div>
                <span className="mt-1 font-display text-[11px] font-extrabold text-white">
                  {car.shortLabel}
                </span>
                <span className="font-mono text-xs font-black text-amber-300">
                  x{car.multiplier}
                </span>
                {myBet > 0 && (
                  <span className="mt-1 rounded-md bg-emerald-500/25 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-emerald-200 tabular-nums">
                    {formatShortCoins(myBet)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <AnimatePresence>
          {phase === 'result' && resultInfo && (
            <GameRoundResultOverlay
              roundNum={resultInfo.settledRound}
              resultEmoji={resultInfo.car.badge}
              resultLabel={`${resultInfo.car.label} x${resultInfo.car.multiplier}`}
              earnings={resultInfo.payout}
              cost={resultInfo.cost}
              userName={userName}
              userAvatar={userAvatar}
              userUid={userUid}
              ranking={ranking}
              roundBettors={settledRoundBettors.map((b) => ({
                uid: b.uid,
                name: b.name,
                avatar: b.avatar,
                amount: b.win > 0 ? b.win : b.bet,
                betAmount: b.bet,
                winAmount: b.win,
                isMe: b.uid === userUid,
              }))}
              durationSeconds={3}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Recent Winners Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-white/10 bg-[#140E28] px-3 py-2">
        <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          History
        </span>
        {history.map((carId, idx) => {
          const car = CAR_OPTIONS.find((c) => c.id === carId);
          if (!car) return null;
          return (
            <span
              key={`${carId}-${idx}`}
              title={car.label}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                idx === 0
                  ? 'border border-amber-300/50 bg-amber-400/20 text-amber-200'
                  : 'bg-white/8 text-slate-200'
              }`}
            >
              <span>{car.badge}</span>
              <span className="text-[10px]">{idx === 0 ? 'NEW' : `x${car.multiplier}`}</span>
            </span>
          );
        })}
      </div>

      {/* Chip Selector */}
      <div className="grid grid-cols-5 gap-1.5">
        {RACING_CHIPS.map((chip) => {
          const active = selectedChip === chip.value;
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => setSelectedChip(chip.value)}
              className={`flex min-h-[42px] flex-col items-center justify-center rounded-2xl border bg-gradient-to-b ${chip.cls} text-white transition-transform active:scale-95 ${
                active ? 'ring-2 ring-amber-300 scale-[1.03]' : 'opacity-80 hover:opacity-100'
              }`}
            >
              <span className="font-mono text-xs font-black">{chip.label}</span>
            </button>
          );
        })}
      </div>

      {totalRoundBet > 0 && (
        <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-300">
          <Coins className="h-3.5 w-3.5" />
          <span className="font-mono font-bold tabular-nums">
            Total Bet This Lap: {totalRoundBet.toLocaleString()} Coins
          </span>
        </div>
      )}

      <GameWinnersStrip
        roundBettors={roundBettors}
        recentWinners={recentWinners}
        currentUid={userUid}
      />
    </div>
  );
}
