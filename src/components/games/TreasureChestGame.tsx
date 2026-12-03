import { AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Coins,
  HelpCircle,
  History,
  Minus,
  Music,
  Plus,
  Trophy,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  computeSyncedRemainingSeconds,
  useFirebaseGameRoom,
  WIN_BOOST_FACTOR,
} from '../../services/firebaseGames';
import { GameRankEntry } from '../../types';
import { GameRoundResultOverlay } from './GameRoundResultOverlay';
import { GameWinnersStrip } from './GameWinnersStrip';
import { playGameTone } from './gameSfx';

interface TreasureChestGameProps {
  coins: number;
  userUid?: string;
  userName: string;
  userAvatar?: string;
  ranking?: GameRankEntry[];
  onBalanceDelta: (delta: number) => void;
  onGamePlayed: () => void;
  onBack?: () => void;
}

interface ChestConfig {
  id: string;
  name: string;
  mult: number;
  weight: number;
  bodyFrom: string;
  bodyTo: string;
  trimColor: string;
  gemColor: string;
  badgeStyle: string;
}

const CHESTS: ChestConfig[] = [
  {
    id: 'purple',
    name: 'Amethyst Chest',
    mult: 5,
    weight: 21,
    bodyFrom: '#9333EA',
    bodyTo: '#4C1D95',
    trimColor: '#E2E8F0',
    gemColor: '#F0ABFC',
    badgeStyle: 'bg-purple-500/25 border-purple-400/40',
  },
  {
    id: 'dragon_gold',
    name: 'Imperial Dragon',
    mult: 45,
    weight: 1,
    bodyFrom: '#DC2626',
    bodyTo: '#7F1D1D',
    trimColor: '#FACC15',
    gemColor: '#FEF08A',
    badgeStyle: 'bg-amber-500/25 border-amber-400/50',
  },
  {
    id: 'fire_demon',
    name: 'Inferno Chest',
    mult: 25,
    weight: 2,
    bodyFrom: '#EA580C',
    bodyTo: '#7C2D12',
    trimColor: '#FDE047',
    gemColor: '#FB923C',
    badgeStyle: 'bg-orange-500/25 border-orange-400/50',
  },
  {
    id: 'cyan_dragon',
    name: 'Azure Dragon',
    mult: 15,
    weight: 5,
    bodyFrom: '#0284C7',
    bodyTo: '#0C4A6E',
    trimColor: '#FACC15',
    gemColor: '#67E8F9',
    badgeStyle: 'bg-cyan-500/25 border-cyan-400/50',
  },
  {
    id: 'winged_bronze',
    name: 'Winged Relic',
    mult: 10,
    weight: 8,
    bodyFrom: '#B45309',
    bodyTo: '#451A03',
    trimColor: '#FBBF24',
    gemColor: '#F472B6',
    badgeStyle: 'bg-amber-600/25 border-amber-400/40',
  },
  {
    id: 'emerald',
    name: 'Jade Chest',
    mult: 5,
    weight: 21,
    bodyFrom: '#10B981',
    bodyTo: '#065F46',
    trimColor: '#E2E8F0',
    gemColor: '#A7F3D0',
    badgeStyle: 'bg-emerald-500/25 border-emerald-400/40',
  },
  {
    id: 'ruby_gold',
    name: 'Crimson Gold',
    mult: 5,
    weight: 21,
    bodyFrom: '#E11D48',
    bodyTo: '#881337',
    trimColor: '#FDE047',
    gemColor: '#FDA4AF',
    badgeStyle: 'bg-rose-500/25 border-rose-400/40',
  },
  {
    id: 'ice_silver',
    name: 'Frost Chest',
    mult: 5,
    weight: 21,
    bodyFrom: '#38BDF8',
    bodyTo: '#1E3A8A',
    trimColor: '#E2E8F0',
    gemColor: '#BAE6FD',
    badgeStyle: 'bg-sky-500/25 border-sky-400/40',
  },
];

const CHEST_EMOJIS: Record<string, string> = {
  purple: '💎',
  dragon_gold: '🐉',
  fire_demon: '🔥',
  cyan_dragon: '🧊',
  winged_bronze: '🪙',
  emerald: '💚',
  ruby_gold: '❤️',
  ice_silver: '❄️',
};

// Clockwise 3x3 ring indices around the center guardian tile (null)
const BOARD_CELLS: Array<number | null> = [0, 1, 2, 7, null, 3, 6, 5, 4];

const CHEST_CHIPS = [
  { label: '100K', value: 100_000, keyGradient: 'from-amber-200 via-yellow-400 to-amber-600' },
  { label: '500K', value: 500_000, keyGradient: 'from-rose-300 via-orange-400 to-red-600' },
  { label: '1M', value: 1_000_000, keyGradient: 'from-cyan-300 via-sky-400 to-indigo-500' },
  { label: '5M', value: 5_000_000, keyGradient: 'from-fuchsia-300 via-pink-500 to-purple-700' },
  { label: '15M', value: 15_000_000, keyGradient: 'from-yellow-200 via-amber-400 to-rose-600' },
];

function formatCompact(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) return `${Math.round(val / 1000)}K`;
  return val.toLocaleString();
}

function pickWeightedChest(roll = Math.random()): number {
  const total = CHESTS.reduce((sum, c) => sum + c.weight, 0);
  let r = roll * total;
  for (let i = 0; i < CHESTS.length; i += 1) {
    r -= CHESTS[i].weight;
    if (r <= 0) return i;
  }
  return 0;
}

function ChestArtwork({ chest, compact = false }: { chest: ChestConfig; compact?: boolean }) {
  const sizeClass = compact ? 'h-7 w-7' : 'h-12 w-12 sm:h-14 sm:w-14';
  return (
    <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
      <defs>
        <linearGradient id={`chest-${chest.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={chest.bodyFrom} />
          <stop offset="100%" stopColor={chest.bodyTo} />
        </linearGradient>
      </defs>
      {/* Decorative Crown / Horns for high-multiplier chests */}
      {chest.mult >= 15 && (
        <path
          d="M14 18 L19 7 L26 15 L32 5 L38 15 L45 7 L50 18 Z"
          fill={chest.trimColor}
          stroke="#451A03"
          strokeWidth="1.5"
        />
      )}
      {chest.mult === 10 && (
        <path
          d="M6 26 L16 20 L16 32 Z M58 26 L48 20 L48 32 Z"
          fill={chest.trimColor}
          stroke="#451A03"
          strokeWidth="1.2"
        />
      )}
      {/* Chest Lid */}
      <path
        d="M10 26 C10 15, 54 15, 54 26 L54 31 L10 31 Z"
        fill={`url(#chest-${chest.id})`}
        stroke={chest.trimColor}
        strokeWidth="3"
      />
      {/* Chest Base */}
      <rect
        x="11"
        y="31"
        width="42"
        height="22"
        rx="4"
        fill={`url(#chest-${chest.id})`}
        stroke={chest.trimColor}
        strokeWidth="3"
      />
      {/* Metal Straps */}
      <rect x="19" y="18" width="4.5" height="35" rx="1.5" fill={chest.trimColor} opacity="0.9" />
      <rect x="40.5" y="18" width="4.5" height="35" rx="1.5" fill={chest.trimColor} opacity="0.9" />
      {/* Center Lock Plate & Gem */}
      <rect
        x="27"
        y="27"
        width="10"
        height="11"
        rx="2.5"
        fill={chest.trimColor}
        stroke="#451A03"
        strokeWidth="1.3"
      />
      <circle cx="32" cy="32.5" r="2.8" fill={chest.gemColor} />
    </svg>
  );
}

export function TreasureChestGame({
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
  onBack,
}: TreasureChestGameProps) {
  const {
    isFirebaseLive,
    roundNum,
    history: historyIds,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    todayWin,
    roundSeed,
    phaseStartedAtMs,
    lastWinner,
    isOnline,
    recordBet,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: 'greedy_box',
    userUid,
    userName,
    userAvatar,
  });

  const [selectedChip, setSelectedChip] = useState(100_000);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [phase, setPhase] = useState<'betting' | 'spinning' | 'result'>('betting');
  const [countdown, setCountdown] = useState(17);
  const [activeRingIdx, setActiveRingIdx] = useState(2);
  const [autoPlay, setAutoPlay] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [outcome, setOutcome] = useState<{
    chest: ChestConfig;
    prize: number;
    cost: number;
    settledRound: number;
  } | null>(null);

  const betsRef = useRef<Record<string, number>>({});
  const lastBetsRef = useRef<Record<string, number>>({ purple: 100_000 });
  const coinsRef = useRef(coins);
  const autoPlayRef = useRef(autoPlay);
  const soundMutedRef = useRef(soundMuted);
  const roundSeedRef = useRef(roundSeed);
  const isFirebaseLiveRef = useRef(isFirebaseLive);
  const roundNumRef = useRef(roundNum);
  const phaseStartedAtMsRef = useRef(phaseStartedAtMs);
  const isOnlineRef = useRef(isOnline);

  coinsRef.current = coins;
  autoPlayRef.current = autoPlay;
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

      if (autoPlayRef.current && isOnlineRef.current && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        const template = lastBetsRef.current;
        const needed = Object.values(template).reduce((s, v) => s + v, 0);
        if (needed > 0 && coinsRef.current >= needed) {
          onBalanceDelta(-needed);
          onGamePlayed();
          betsRef.current = { ...template };
          setBets({ ...template });
          Object.entries(template).forEach(([cId, amt]) => {
            if (amt > 0) recordBet(cId, amt);
          });
        }
      }

      let sec = computeSyncedRemainingSeconds(
        phaseStartedAtMsRef.current,
        17,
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
      const targetIdx = pickWeightedChest(
        isFirebaseLiveRef.current ? roundSeedRef.current : Math.random()
      );
      const totalSteps = 16 + targetIdx;
      let step = 0;

      const tick = () => {
        step += 1;
        setActiveRingIdx(step % CHESTS.length);
        playGameTone('tick', soundMutedRef.current);

        if (step < totalSteps) {
          const delay = 55 + Math.floor((step / totalSteps) * 120);
          timerId = window.setTimeout(tick, delay);
        } else {
          const winChest = CHESTS[targetIdx];
          const staked = betsRef.current[winChest.id] || 0;
          const totalPlaced = Object.values(betsRef.current).reduce((s, v) => s + v, 0);
          const prize = staked > 0 ? Math.floor(staked * winChest.mult * WIN_BOOST_FACTOR) : 0;
          const settledRound = roundNumRef.current;

          if (prize > 0 && isOnlineRef.current && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
            onBalanceDelta(prize);
            playGameTone('win', soundMutedRef.current);
          }

          recordSettlement({
            expectedRoundNum: settledRound,
            resultToken: winChest.id,
            advanceRound: true,
            clearPools: true,
            betAmount: totalPlaced,
            winAmount: prize,
            winLabel: `${winChest.name} x${winChest.mult}`,
          });

          setOutcome({ chest: winChest, prize, cost: totalPlaced, settledRound });
          betsRef.current = {};
          setBets({});
          setPhase('result');
        }
      };

      tick();
    } else if (phase === 'result') {
      timerId = window.setTimeout(() => {
        setPhase('betting');
      }, 3000);
    }

    return () => {
      if (timerId) {
        window.clearInterval(timerId);
        window.clearTimeout(timerId);
      }
    };
  }, [phase]);

  const handlePlaceChestBet = (chestId: string) => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (phase !== 'betting' || coinsRef.current < selectedChip) return;
    const prevTotal = Object.values(betsRef.current).reduce((s, v) => s + v, 0);
    onBalanceDelta(-selectedChip);
    if (prevTotal === 0) onGamePlayed();
    playGameTone('bet', soundMutedRef.current);
    recordBet(chestId, selectedChip);

    const next = {
      ...betsRef.current,
      [chestId]: (betsRef.current[chestId] || 0) + selectedChip,
    };
    betsRef.current = next;
    lastBetsRef.current = next;
    setBets(next);
  };

  const stepChipSize = (dir: -1 | 1) => {
    const idx = CHEST_CHIPS.findIndex((c) => c.value === selectedChip);
    const currentIdx = idx === -1 ? 0 : idx;
    const nextIdx = Math.min(CHEST_CHIPS.length - 1, Math.max(0, currentIdx + dir));
    setSelectedChip(CHEST_CHIPS[nextIdx].value);
  };

  const totalRoundBet = Object.values(bets).reduce((s, v) => s + v, 0);

  return (
    <div className="space-y-2.5 text-white">
      {/* Dark Bronze & Dragon Chest Arena */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-amber-600/60 bg-gradient-to-b from-[#33180B] via-[#1C0D07] to-[#120805] p-2.5 shadow-2xl">
        {/* Top Row: Back, Sound, Top Winner Plaque, History, Help */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to games"
                className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-300/60 bg-gradient-to-b from-amber-400 to-amber-700 text-[#281003] shadow"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSoundMuted((p) => !p)}
              aria-label={soundMuted ? 'Unmute game sound' : 'Mute game sound'}
              className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-300/60 bg-gradient-to-b from-amber-400 to-amber-700 text-[#281003] shadow"
            >
              {soundMuted ? <VolumeX className="h-4 w-4" /> : <Music className="h-4 w-4" />}
            </button>
          </div>

          {/* Center Golden Winner Plaque */}
          <div className="flex min-w-0 flex-1 items-center justify-center">
            <div className="flex max-w-[190px] items-center gap-2 rounded-2xl border-2 border-amber-500/70 bg-gradient-to-b from-[#4E2813] to-[#261108] px-2.5 py-1 shadow-inner">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-amber-300 to-yellow-500 text-[#2C1204]">
                <Trophy className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-bold text-amber-200">
                  {lastWinner && lastWinner.amount > 0
                    ? `${lastWinner.name}${lastWinner.bet ? ` (Bet ${formatCompact(lastWinner.bet)})` : ''}`
                    : 'Treasure Pot'}
                </p>
                <p className="flex items-center gap-1 truncate font-mono text-xs font-black text-yellow-300 tabular-nums">
                  <Coins className="h-3 w-3 shrink-0 text-amber-400" />
                  {(lastWinner && lastWinner.amount > 0
                    ? lastWinner.amount
                    : 15_000_000
                  ).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowHistoryDrawer((p) => !p)}
              aria-label="Toggle chest history"
              className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-300/60 bg-gradient-to-b from-amber-400 to-amber-700 text-[#281003] shadow"
            >
              <History className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowHelp((p) => !p)}
              aria-label="Chest game help"
              className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-300/60 bg-gradient-to-b from-amber-400 to-amber-700 text-[#281003] shadow"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showHelp && (
          <div className="mt-2 rounded-xl border border-amber-400/40 bg-black/55 px-3 py-2 text-[11px] text-amber-100">
            Select a key chip (up to <span className="font-bold text-yellow-300">15M</span>) on the
            right, then tap any of the 8 Treasure Chests before time runs out to win up to{' '}
            <span className="font-bold text-yellow-300">45x</span>!
          </div>
        )}

        {/* Round & Select Time Bronze Bar */}
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-[#281208]/90 px-3 py-1.5">
          <span className="font-mono text-[11px] font-bold text-amber-200/90 tabular-nums">
            round: {roundNum}
          </span>
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-black/45 px-2.5 py-0.5">
            <span className="text-[11px] font-bold text-amber-200">
              {phase === 'betting' ? 'Select Time' : phase === 'spinning' ? 'Opening' : 'Winner'}
            </span>
            <span className="font-mono text-sm font-black text-yellow-300 tabular-nums">
              {phase === 'betting' ? `${countdown}s` : phase === 'spinning' ? '•••' : `x${outcome?.chest.mult ?? 5}`}
            </span>
          </div>
          <span className="font-mono text-[10px] font-bold text-emerald-300 tabular-nums">
            {totalRoundBet > 0 ? `Bet ${formatCompact(totalRoundBet)}` : 'Max 15M'}
          </span>
        </div>

        {/* Main 3-Column Layout: Left History Rail | Center 3x3 Chest Grid | Right Key Chips */}
        <div className="mt-2.5 flex items-stretch gap-1.5">
          {/* Left Vertical History Rail */}
          <div className="flex w-10 shrink-0 flex-col items-center gap-1 rounded-xl border border-amber-500/35 bg-black/45 px-1 py-1.5">
            {historyIds.slice(0, 6).map((cId, idx) => {
              const c = CHESTS.find((item) => item.id === cId) || CHESTS[0];
              return (
                <div key={`${cId}-${idx}`} className="relative flex flex-col items-center">
                  {idx === 0 && (
                    <span className="mb-0.5 rounded bg-gradient-to-r from-sky-400 to-amber-300 px-1 text-[7px] font-black text-slate-950">
                      NEW
                    </span>
                  )}
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1B100A]">
                    <ChestArtwork chest={c} compact />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center 3x3 Treasure Chest Grid */}
          <div className="relative flex-1 rounded-2xl border-2 border-amber-500/60 bg-[#160A06] p-1.5 shadow-inner">
            <div className="grid grid-cols-3 gap-1.5">
              {BOARD_CELLS.map((ringIdx, cellIdx) => {
                if (ringIdx === null) {
                  return (
                    <div
                      key={`hero-${cellIdx}`}
                      className="relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-amber-400/60 bg-gradient-to-b from-[#452414] via-[#26120B] to-[#140805] p-1 text-center shadow-inner"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-300/80 bg-gradient-to-b from-amber-400/30 to-amber-700/40 text-2xl shadow">
                        🛡️
                      </div>
                      <span className="mt-0.5 text-[9px] font-black uppercase tracking-wider text-amber-200">
                        {phase === 'betting'
                          ? `${countdown}s`
                          : phase === 'spinning'
                            ? 'SPIN'
                            : outcome?.chest.name.split(' ')[0]}
                      </span>
                    </div>
                  );
                }

                const chest = CHESTS[ringIdx];
                const isSpotlight = activeRingIdx === ringIdx;
                const myBet = bets[chest.id] || 0;

                return (
                  <button
                    key={chest.id}
                    type="button"
                    disabled={phase !== 'betting'}
                    onClick={() => handlePlaceChestBet(chest.id)}
                    className={`relative flex aspect-square flex-col items-center justify-center rounded-xl border p-1 transition-all active:scale-95 ${
                      isSpotlight
                        ? 'border-yellow-300 bg-amber-400/20 shadow-[0_0_16px_rgba(253,224,71,0.75)] ring-2 ring-yellow-300'
                        : myBet > 0
                          ? 'border-emerald-400 bg-emerald-950/50'
                          : 'border-amber-700/50 bg-[#23120B] hover:border-amber-400/80'
                    }`}
                  >
                    <ChestArtwork chest={chest} />
                    <span className="absolute bottom-1 right-1.5 font-mono text-xs font-black text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      x{chest.mult}
                    </span>

                    {myBet > 0 && (
                      <span className="absolute left-1 top-1 rounded-md border border-amber-200/70 bg-gradient-to-r from-emerald-500 to-teal-600 px-1 py-0.2 font-mono text-[9px] font-black text-white shadow">
                        {formatCompact(myBet)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Vertical Key Bet Selector (Up to 15M) */}
          <div className="flex w-14 shrink-0 flex-col items-center justify-between gap-1 rounded-xl border border-amber-500/35 bg-black/45 p-1">
            <button
              type="button"
              onClick={() => stepChipSize(-1)}
              aria-label="Decrease chip amount"
              className="flex h-7 w-full items-center justify-center rounded-lg bg-amber-700/60 text-amber-200 hover:bg-amber-600/80"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>

            {CHEST_CHIPS.map((chip) => {
              const active = selectedChip === chip.value;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setSelectedChip(chip.value)}
                  className={`flex w-full flex-1 flex-col items-center justify-center rounded-xl border px-0.5 py-1 transition-all active:scale-95 ${
                    active
                      ? 'border-yellow-300 bg-amber-400/25 ring-2 ring-yellow-300 shadow'
                      : 'border-white/10 bg-[#25130C] opacity-85 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-b ${chip.keyGradient} text-[10px] shadow`}
                  >
                    🗝️
                  </span>
                  <span className="mt-0.5 font-mono text-[9px] font-black text-amber-100">
                    {chip.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => stepChipSize(1)}
              aria-label="Increase chip amount"
              className="flex h-7 w-full items-center justify-center rounded-lg bg-amber-700/60 text-amber-200 hover:bg-amber-600/80"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {showHistoryDrawer && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-500/30 bg-black/55 p-2">
            <span className="text-[10px] font-bold text-amber-200">Recent:</span>
            {historyIds.map((cId, i) => {
              const c = CHESTS.find((x) => x.id === cId) || CHESTS[0];
              return (
                <span
                  key={`${cId}-full-${i}`}
                  className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 font-mono text-[10px] font-bold text-white ${c.badgeStyle}`}
                >
                  x{c.mult}
                </span>
              );
            })}
          </div>
        )}

        <AnimatePresence>
          {phase === 'result' && outcome && (
            <GameRoundResultOverlay
              roundNum={outcome.settledRound}
              resultEmoji={CHEST_EMOJIS[outcome.chest.id] || '🧰'}
              resultLabel={`${outcome.chest.name} x${outcome.chest.mult}`}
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

      {/* Bottom Wooden/Bronze Footer: Coins | Today Win | Auto Play */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-amber-600/50 bg-gradient-to-b from-[#3A1C0E] to-[#1D0D07] p-2">
        <div className="flex items-center gap-1.5 rounded-xl bg-black/40 px-2.5 py-1.5">
          <Coins className="h-4 w-4 shrink-0 text-yellow-400" />
          <div className="min-w-0">
            <p className="text-[9px] text-amber-200/80">Coins</p>
            <p className="truncate font-mono text-xs font-black text-yellow-300 tabular-nums">
              {coins.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-1 rounded-xl bg-black/40 px-2.5 py-1.5">
          <div className="min-w-0">
            <p className="text-[9px] text-orange-300">Today Win</p>
            <p className="truncate font-mono text-xs font-black text-amber-200 tabular-nums">
              {todayWin.toLocaleString()}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAutoPlay((prev) => !prev)}
          className={`flex min-h-[42px] items-center justify-center rounded-xl border-2 text-xs font-black transition-all active:scale-95 ${
            autoPlay
              ? 'border-emerald-300 bg-gradient-to-b from-emerald-500 to-teal-700 text-white shadow-lg shadow-emerald-500/25'
              : 'border-amber-300/70 bg-gradient-to-b from-rose-600 to-red-800 text-amber-100 hover:brightness-110'
          }`}
        >
          {autoPlay ? 'Auto: ON' : 'Auto Play'}
        </button>
      </div>

      <GameWinnersStrip
        roundBettors={roundBettors}
        recentWinners={recentWinners}
        currentUid={userUid}
      />
    </div>
  );
}
