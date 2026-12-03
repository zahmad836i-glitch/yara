import { AnimatePresence } from 'motion/react';
import {
  ChevronRight,
  Coins,
  Crown,
  HelpCircle,
  Music,
  Power,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  computeSyncedRemainingSeconds,
  useFirebaseGameRoom,
  WIN_BOOST_FACTOR,
} from '../../services/firebaseGames';
import { resolveGameRoundOnServer } from '../../services/serverGameEngine';
import { GameRankEntry } from '../../types';
import { GameRoundResultOverlay } from './GameRoundResultOverlay';
import { GameWinnersStrip } from './GameWinnersStrip';
import { playGameTone } from './gameSfx';

interface DeliciousWheelGameProps {
  coins: number;
  userUid?: string;
  userName: string;
  userAvatar?: string;
  ranking?: GameRankEntry[];
  onBalanceDelta: (delta: number) => void;
  onGamePlayed: () => void;
  onBack?: () => void;
  onOpenRank?: () => void;
}

type ComboKind = 'salad' | 'pizza';

interface FoodPod {
  id: string;
  name: string;
  emoji: string;
  mult: number;
  weight: number;
  fires: number;
  isHot?: boolean;
  combo: ComboKind;
}

// Clockwise starting at 12 o'clock (0 deg) matching Screenshot 1 Ferris Wheel
const FOOD_PODS: FoodPod[] = [
  { id: 'hotdog', name: 'Hotdog', emoji: '🌭', mult: 10, weight: 8, fires: 2, combo: 'pizza' },
  { id: 'kebab', name: 'Kebab', emoji: '🍢', mult: 15, weight: 5, fires: 1, combo: 'pizza' },
  { id: 'chicken', name: 'Drumstick', emoji: '🍗', mult: 25, weight: 3, fires: 0, combo: 'pizza' },
  { id: 'steak', name: 'Steak', emoji: '🥩', mult: 45, weight: 1, fires: 0, combo: 'pizza' },
  {
    id: 'carrot',
    name: 'Carrot',
    emoji: '🥕',
    mult: 5,
    weight: 22,
    fires: 3,
    isHot: true,
    combo: 'salad',
  },
  { id: 'corn', name: 'Corn', emoji: '🌽', mult: 5, weight: 21, fires: 1, combo: 'salad' },
  { id: 'cabbage', name: 'Cabbage', emoji: '🥬', mult: 5, weight: 20, fires: 2, combo: 'salad' },
  { id: 'tomato', name: 'Tomato', emoji: '🍅', mult: 5, weight: 20, fires: 1, combo: 'salad' },
];

const DELICIOUS_CHIPS = [
  { label: '100K', value: 100_000, badgeCls: 'from-amber-300 to-yellow-500' },
  { label: '500K', value: 500_000, badgeCls: 'from-orange-300 to-amber-500' },
  { label: '5M', value: 5_000_000, badgeCls: 'from-rose-400 to-orange-500' },
  { label: '10M', value: 10_000_000, badgeCls: 'from-sky-400 to-blue-600' },
  { label: '15M', value: 15_000_000, badgeCls: 'from-fuchsia-500 to-pink-600' },
];

const BETTING_DURATION_SEC = 19;
const SALAD_MULT = 1.02;
const PIZZA_MULT = 2.0;

function formatCompact(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) return `${Math.round(val / 1000)}K`;
  return val.toLocaleString();
}

function pickWeightedFood(roll = Math.random()): number {
  const total = FOOD_PODS.reduce((sum, f) => sum + f.weight, 0);
  let r = roll * total;
  for (let i = 0; i < FOOD_PODS.length; i += 1) {
    r -= FOOD_PODS[i].weight;
    if (r <= 0) return i;
  }
  return 4;
}

export function DeliciousWheelGame({
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
  onBack,
  onOpenRank,
}: DeliciousWheelGameProps) {
  const {
    isFirebaseLive,
    roundNum,
    history: results,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    todayWin: todayRevenue,
    roundSeed,
    phaseStartedAtMs,
    pingMs,
    isOnline,
    lastWinner,
    recordBet,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: 'delicious',
    userUid,
    userName,
    userAvatar,
  });

  const [selectedChip, setSelectedChip] = useState(100_000);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [phase, setPhase] = useState<'betting' | 'spinning' | 'result'>('betting');
  const [countdown, setCountdown] = useState(BETTING_DURATION_SEC);
  const [activePodIdx, setActivePodIdx] = useState(4);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [outcome, setOutcome] = useState<{
    pod: FoodPod;
    prize: number;
    cost: number;
    settledRound: number;
  } | null>(null);

  const betsRef = useRef<Record<string, number>>({});
  const coinsRef = useRef(coins);
  const soundMutedRef = useRef(soundMuted);
  const roundSeedRef = useRef(roundSeed);
  const isFirebaseLiveRef = useRef(isFirebaseLive);
  const roundNumRef = useRef(roundNum);
  const phaseStartedAtMsRef = useRef(phaseStartedAtMs);
  const isOnlineRef = useRef(isOnline);

  betsRef.current = bets;
  coinsRef.current = coins;
  soundMutedRef.current = soundMuted;
  roundSeedRef.current = roundSeed;
  isFirebaseLiveRef.current = isFirebaseLive;
  roundNumRef.current = roundNum;
  phaseStartedAtMsRef.current = phaseStartedAtMs;
  isOnlineRef.current = isOnline;

  useEffect(() => {
    let timerId: number | null = null;

    if (phase === 'betting') {
      setOutcome(null);
      let sec = computeSyncedRemainingSeconds(
        phaseStartedAtMsRef.current,
        BETTING_DURATION_SEC,
        isFirebaseLiveRef.current
      );
      setCountdown(sec);
      timerId = window.setInterval(() => {
        sec -= 1;
        if (sec > 0) {
          setCountdown(sec);
        } else {
          if (timerId) window.clearInterval(timerId);
          setPhase('spinning');
        }
      }, 1000);
    } else if (phase === 'spinning') {
      playGameTone('spin', soundMutedRef.current);
      let cancelledSpin = false;
      let targetIdx = pickWeightedFood(
        isFirebaseLiveRef.current ? roundSeedRef.current : Math.random()
      );
      let serverPrizeOverride: number | null = null;

      const startSpinAnimation = () => {
        if (cancelledSpin) return;
        const totalSteps = 16 + targetIdx;
        let step = 0;

        const tick = () => {
          if (cancelledSpin) return;
          step += 1;
          setActivePodIdx(step % FOOD_PODS.length);
          playGameTone('tick', soundMutedRef.current);

          if (step < totalSteps) {
            const delay = 55 + Math.floor((step / totalSteps) * 115);
            timerId = window.setTimeout(tick, delay);
          } else {
            const winPod = FOOD_PODS[targetIdx];
            const currentBets = betsRef.current;
            const totalPlaced = Object.values(currentBets).reduce((s, v) => s + v, 0);
            const settledRound = roundNumRef.current;

            const directWin = (currentBets[winPod.id] || 0) * winPod.mult;
            const boostedDirectWin = directWin > 0 ? Math.floor(directWin * WIN_BOOST_FACTOR) : 0;
            const saladWin =
              winPod.combo === 'salad' ? Math.round((currentBets.salad || 0) * SALAD_MULT) : 0;
            const pizzaWin =
              winPod.combo === 'pizza' ? Math.round((currentBets.pizza || 0) * PIZZA_MULT) : 0;
            const prize =
              serverPrizeOverride !== null
                ? serverPrizeOverride
                : boostedDirectWin + saladWin + pizzaWin;

            if (prize > 0 && isOnlineRef.current && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
              onBalanceDelta(prize);
              playGameTone('win', soundMutedRef.current);
            }

            recordSettlement({
              expectedRoundNum: settledRound,
              resultToken: winPod.id,
              advanceRound: true,
              clearPools: true,
              betAmount: totalPlaced,
              winAmount: prize,
              winLabel: `${winPod.name} ${winPod.mult}x`,
            });

            setOutcome({ pod: winPod, prize, cost: totalPlaced, settledRound });
            betsRef.current = {};
            setBets({});
            setPhase('result');
          }
        };

        tick();
      };

      const roundBetsSnapshot = { ...betsRef.current };
      const hasAnyBet = Object.values(roundBetsSnapshot).some((v) => v > 0);
      if (hasAnyBet) {
        void Promise.race([
          resolveGameRoundOnServer({
            userUid,
            gameId: 'delicious',
            bets: roundBetsSnapshot,
          }),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 900)),
        ])
          .then((srvRes) => {
            if (srvRes && srvRes.ok && srvRes.outcome) {
              if (
                srvRes.outcome.winnerIndex >= 0 &&
                srvRes.outcome.winnerIndex < FOOD_PODS.length
              ) {
                targetIdx = srvRes.outcome.winnerIndex;
                serverPrizeOverride = srvRes.outcome.prize;
              }
            }
          })
          .finally(() => {
            startSpinAnimation();
          });
      } else {
        startSpinAnimation();
      }

      return () => {
        cancelledSpin = true;
        if (timerId) {
          window.clearInterval(timerId);
          window.clearTimeout(timerId);
        }
      };
    } else if (phase === 'result') {
      timerId = window.setTimeout(() => {
        setPhase('betting');
      }, 2900);
    }

    return () => {
      if (timerId) {
        window.clearInterval(timerId);
        window.clearTimeout(timerId);
      }
    };
  }, [phase]);

  const placeFoodBet = (targetId: string) => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (phase !== 'betting' || coinsRef.current < selectedChip) return;
    const prevTotal = Object.values(betsRef.current).reduce((s, v) => s + v, 0);
    onBalanceDelta(-selectedChip);
    if (prevTotal === 0) onGamePlayed();
    playGameTone('bet', soundMutedRef.current);
    recordBet(targetId, selectedChip);

    setBets((prev) => ({
      ...prev,
      [targetId]: (prev[targetId] || 0) + selectedChip,
    }));
  };

  const totalRoundBet = Object.values(bets).reduce((s, v) => s + v, 0);

  return (
    <div className="space-y-2 text-white">
      {/* Dark Carnival Backdrop + 8-Spoke Ferris Wheel */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-b from-[#070812] via-[#121024] to-[#1A102E] p-3 shadow-2xl">
        {/* Top Control Row matching Screenshot 1 */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Exit game"
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-amber-300/70 bg-gradient-to-b from-amber-300 to-orange-500 text-[#2A0E03] shadow"
              >
                <Power className="h-4 w-4" />
              </button>
            )}
            <div className="flex flex-col items-start leading-none">
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                  !isOnline
                    ? 'text-rose-400'
                    : pingMs > 300
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                }`}
              >
                {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                <span className="font-mono tabular-nums">
                  {isOnline ? `${pingMs}ms` : 'Cached'}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-full border-2 border-amber-300/70 bg-white px-3 py-1 text-slate-900 shadow">
            <Coins className="h-4 w-4 text-amber-500" />
            <span className="font-mono text-xs font-black tabular-nums">
              {coins.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSoundMuted((p) => !p)}
              aria-label={soundMuted ? 'Unmute game sound' : 'Mute game sound'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-200 bg-gradient-to-b from-amber-300 to-orange-500 text-[#2A0E03] shadow"
            >
              {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Music className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setShowHelp((p) => !p)}
              aria-label="Delicious rules"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-200 bg-gradient-to-b from-amber-300 to-orange-500 text-[#2A0E03] shadow"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {showHelp && (
          <div className="mt-2 rounded-xl border border-amber-300/40 bg-black/75 px-3 py-2 text-[11px] text-amber-100">
            Global Sync Mode: Place your bets before <span className="font-bold text-yellow-300">Select Time</span> ends — the system spins the wheel automatically! Combos: SALAD 1.02x · PIZZA 2.0x.
          </div>
        )}

        {/* 8-Spoke Food Ferris Wheel Container */}
        <div className="relative mx-auto mt-2 aspect-square w-full max-w-[325px]">
          <svg
            viewBox="0 0 200 200"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {/* Orange A-Frame Legs */}
            <polygon points="82,118 92,118 70,192 52,192" fill="#F97316" opacity="0.9" />
            <polygon points="108,118 118,118 148,192 130,192" fill="#F97316" opacity="0.9" />
            <circle
              cx="100"
              cy="100"
              r="72"
              fill="none"
              stroke="#EA580C"
              strokeWidth="4.5"
              opacity="0.78"
            />
            {FOOD_PODS.map((_, idx) => {
              const rad = ((idx * 45 - 90) * Math.PI) / 180;
              const x2 = 100 + 72 * Math.cos(rad);
              const y2 = 100 + 72 * Math.sin(rad);
              return (
                <line
                  key={idx}
                  x1="100"
                  y1="100"
                  x2={x2}
                  y2={y2}
                  stroke="#FB923C"
                  strokeWidth="3.5"
                  opacity="0.8"
                />
              );
            })}
          </svg>

          {/* Center Crimson & Gold Hub matching Screenshot 1 */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 border-amber-400 bg-gradient-to-b from-[#A81D1D] to-[#4A0B0B] p-1 text-center shadow-[0_0_26px_rgba(249,115,22,0.55)]">
            <span className="-mt-2 text-lg leading-none">🥗</span>
            <p className="mt-0.5 font-mono text-[9px] font-extrabold text-white tabular-nums">
              Round: {roundNum}
            </p>
            <p className="text-[8px] font-bold text-amber-200">
              {phase === 'betting' ? 'Select Time' : phase === 'spinning' ? 'System Spin' : 'Winner'}
            </p>
            <span className="mt-0.5 font-mono text-lg font-black leading-none text-yellow-300 tabular-nums">
              {phase === 'betting'
                ? `${countdown}s`
                : phase === 'spinning'
                  ? 'GO'
                  : outcome?.pod.emoji}
            </span>
          </div>

          {/* 8 Circular Food Pods */}
          {FOOD_PODS.map((pod, idx) => {
            const rad = ((idx * 45 - 90) * Math.PI) / 180;
            const leftPct = 50 + 36.5 * Math.cos(rad);
            const topPct = 50 + 36.5 * Math.sin(rad);
            const isSpotlight = activePodIdx === idx && phase !== 'betting';
            const myBet = bets[pod.id] || 0;

            return (
              <button
                key={pod.id}
                type="button"
                disabled={phase !== 'betting'}
                onClick={() => placeFoodBet(pod.id)}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className={`absolute z-20 flex h-[68px] w-[68px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-between overflow-hidden rounded-full border-2 bg-[#FFFBF2] pt-1 text-slate-900 shadow-lg transition-transform active:scale-95 disabled:cursor-not-allowed sm:h-[74px] sm:w-[74px] ${
                  isSpotlight
                    ? 'scale-110 border-yellow-300 ring-4 ring-amber-400/85 shadow-[0_0_22px_rgba(250,204,21,0.95)]'
                    : myBet > 0
                      ? 'border-emerald-500 ring-2 ring-emerald-400'
                      : 'border-rose-400 hover:border-amber-400'
                }`}
              >
                {pod.isHot && (
                  <span className="absolute right-0.5 top-0.5 rounded bg-rose-600 px-1 text-[7px] font-black text-white shadow">
                    HOT
                  </span>
                )}
                {myBet > 0 && (
                  <span className="absolute left-0.5 top-0.5 rounded-full bg-emerald-600 px-1.5 font-mono text-[8px] font-black text-white shadow">
                    {formatCompact(myBet)}
                  </span>
                )}
                <span className="mt-1 text-xl leading-none sm:text-2xl">{pod.emoji}</span>
                <span className="w-full bg-emerald-100/90 py-0.5 text-center font-mono text-[8px] font-extrabold text-slate-800">
                  with {pod.mult} times
                </span>
              </button>
            );
          })}

          {/* Bottom Left SALAD Combo Pedestal */}
          <button
            type="button"
            disabled={phase !== 'betting'}
            onClick={() => placeFoodBet('salad')}
            className={`absolute bottom-0 left-1 z-20 flex flex-col items-center rounded-2xl border px-3 py-1 shadow-md transition-transform active:scale-95 disabled:opacity-75 ${
              (bets.salad || 0) > 0
                ? 'border-emerald-300 bg-emerald-600/90'
                : 'border-emerald-400/60 bg-black/70 hover:bg-emerald-950/80'
            }`}
          >
            <span className="text-lg leading-none">🥗</span>
            <span className="text-[9px] font-black tracking-wide text-emerald-200">SALAD</span>
            <span className="font-mono text-[8px] font-bold text-emerald-100">1.02x</span>
            {(bets.salad || 0) > 0 && (
              <span className="font-mono text-[8px] font-black text-yellow-300">
                {formatCompact(bets.salad)}
              </span>
            )}
          </button>

          {/* Bottom Right PIZZA Combo Pedestal */}
          <button
            type="button"
            disabled={phase !== 'betting'}
            onClick={() => placeFoodBet('pizza')}
            className={`absolute bottom-0 right-1 z-20 flex flex-col items-center rounded-2xl border px-3 py-1 shadow-md transition-transform active:scale-95 disabled:opacity-75 ${
              (bets.pizza || 0) > 0
                ? 'border-orange-300 bg-orange-600/90'
                : 'border-orange-400/60 bg-black/70 hover:bg-orange-950/80'
            }`}
          >
            <span className="text-lg leading-none">🍕</span>
            <span className="text-[9px] font-black tracking-wide text-orange-200">PIZZA</span>
            <span className="font-mono text-[8px] font-bold text-orange-100">2.0x</span>
            {(bets.pizza || 0) > 0 && (
              <span className="font-mono text-[8px] font-black text-yellow-300">
                {formatCompact(bets.pizza)}
              </span>
            )}
          </button>
        </div>

        {/* Step 1 & Step 2 Mint/Cream Bet Console matching Screenshot 1 (No Spin button — System spins automatically) */}
        <div className="mt-2.5 rounded-2xl border border-amber-200/50 bg-gradient-to-r from-[#D1FAE5] via-[#FEF3C7] to-[#BAE6FD] p-2.5 text-slate-900 shadow-lg">
          <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-slate-800">
            <span>① Select Amount · ② Select Food</span>
            <span className="font-mono text-emerald-700 tabular-nums">
              {phase === 'betting'
                ? totalRoundBet > 0
                  ? `Bet: ${formatCompact(totalRoundBet)}`
                  : 'Betting Open'
                : 'Betting Locked'}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {DELICIOUS_CHIPS.map((chip) => {
              const active = selectedChip === chip.value;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setSelectedChip(chip.value)}
                  className={`flex flex-col items-center justify-center rounded-xl border-2 py-1.5 font-mono text-[10px] font-black transition-all active:scale-95 ${
                    active
                      ? 'border-amber-500 bg-sky-500 text-white shadow-md ring-2 ring-amber-300'
                      : 'border-amber-300/80 bg-white/95 text-slate-800 hover:bg-white'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-b ${chip.badgeCls} text-[11px] text-white shadow`}
                  >
                    ★
                  </span>
                  <span className="mt-0.5">{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence>
          {phase === 'result' && outcome && (
            <GameRoundResultOverlay
              roundNum={outcome.settledRound}
              resultEmoji={outcome.pod.emoji}
              resultLabel={`${outcome.pod.name} x${outcome.pod.mult}`}
              earnings={outcome.prize}
              cost={outcome.cost}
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

      {/* Today's Revenue Bar */}
      <div className="flex items-center justify-between rounded-full border border-orange-300/35 bg-gradient-to-r from-[#FCA5A5]/25 via-[#FDBA74]/25 to-[#8B5CF6]/25 px-4 py-1.5 text-xs">
        <span className="font-bold text-amber-100">Today&apos;s Revenue:</span>
        <span className="flex items-center gap-1.5 font-mono font-black text-yellow-300 tabular-nums">
          <Coins className="h-3.5 w-3.5 text-amber-400" />
          {todayRevenue.toLocaleString()}
        </span>
      </div>

      {/* Results Strip with NEW badge */}
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#140F29] px-3 py-1.5">
        <span className="shrink-0 text-[11px] font-bold text-slate-300">Results</span>
        <div className="flex flex-1 items-center gap-1.5 overflow-x-auto">
          {results.slice(0, 8).map((foodId, idx) => {
            const pod = FOOD_PODS.find((f) => f.id === foodId) || FOOD_PODS[0];
            return (
              <div key={`${foodId}-${idx}`} className="relative flex shrink-0 flex-col items-center">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-[#FFFBF2] text-sm">
                  {pod.emoji}
                </span>
                {idx === 0 && (
                  <span className="-mt-1 rounded bg-amber-400 px-1 text-[7px] font-black text-slate-950">
                    NEW
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Round Winner Strip (shows once on win, clears automatically) */}
      <button
        type="button"
        onClick={onOpenRank}
        className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#1B1726] px-3 py-2 text-left text-xs hover:bg-[#231D33]"
      >
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 text-[#281202]">
            <Crown className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-bold text-slate-300">Round Winner</p>
            <p className="font-mono text-xs font-extrabold text-amber-300 tabular-nums">
              {lastWinner && lastWinner.amount > 0
                ? `${lastWinner.name} · ${lastWinner.amount.toLocaleString()}`
                : 'Play & wait for wheel result'}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-slate-400" />
      </button>

      <GameWinnersStrip
        roundBettors={roundBettors}
        recentWinners={recentWinners}
        currentUid={userUid}
      />
    </div>
  );
}
