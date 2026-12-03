import { AnimatePresence, motion } from 'motion/react';
import { Menu, Minus, Play, Plus, RefreshCw, Wifi, WifiOff, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  seededRandom,
  useFirebaseGameRoom,
  WIN_BOOST_FACTOR,
} from '../../services/firebaseGames';
import { GameRankEntry } from '../../types';
import { GameRoundResultOverlay } from './GameRoundResultOverlay';
import { GameWinnersStrip } from './GameWinnersStrip';
import { playGameTone } from './gameSfx';

interface GatesOfOlympusGameProps {
  coins: number;
  userUid?: string;
  userName: string;
  userAvatar?: string;
  ranking?: GameRankEntry[];
  onBalanceDelta: (delta: number) => void;
  onGamePlayed: () => void;
}

interface OlympusSymbol {
  id: string;
  emoji: string;
  label: string;
  weight: number;
  baseMult: number;
  tileBg: string;
  isScatter?: boolean;
}

const SYMBOLS: OlympusSymbol[] = [
  {
    id: 'gem-purple',
    emoji: '🔻',
    label: 'Amethyst',
    weight: 18,
    baseMult: 0.75,
    tileBg: 'from-fuchsia-600/35 to-purple-900/60 border-fuchsia-400/40',
  },
  {
    id: 'gem-blue',
    emoji: '🔷',
    label: 'Sapphire',
    weight: 17,
    baseMult: 1.0,
    tileBg: 'from-sky-500/35 to-indigo-900/60 border-sky-400/40',
  },
  {
    id: 'gem-yellow',
    emoji: '🔶',
    label: 'Topaz',
    weight: 16,
    baseMult: 1.25,
    tileBg: 'from-amber-400/35 to-orange-900/60 border-amber-300/45',
  },
  {
    id: 'chalice',
    emoji: '🏆',
    label: 'Chalice',
    weight: 14,
    baseMult: 1.8,
    tileBg: 'from-indigo-500/35 to-violet-950/70 border-amber-400/45',
  },
  {
    id: 'ring',
    emoji: '💍',
    label: 'Ring',
    weight: 12,
    baseMult: 2.4,
    tileBg: 'from-rose-500/35 to-purple-950/70 border-rose-300/45',
  },
  {
    id: 'hourglass',
    emoji: '⏳',
    label: 'Hourglass',
    weight: 10,
    baseMult: 3.2,
    tileBg: 'from-emerald-500/35 to-teal-950/70 border-emerald-300/45',
  },
  {
    id: 'crown',
    emoji: '👑',
    label: 'Zeus Crown',
    weight: 8,
    baseMult: 4.5,
    tileBg: 'from-red-500/40 to-amber-900/70 border-yellow-300/60',
  },
  {
    id: 'scatter',
    emoji: '⚡',
    label: 'SCATTER',
    weight: 5,
    baseMult: 5.5,
    tileBg: 'from-yellow-300/40 via-amber-500/40 to-indigo-950/80 border-yellow-300/85',
    isScatter: true,
  },
];

const BET_STEPS = [
  { label: '5K', value: 5_000 },
  { label: '30K', value: 30_000 },
  { label: '100K', value: 100_000 },
  { label: '500K', value: 500_000 },
  { label: '1M', value: 1_000_000 },
  { label: '5M', value: 5_000_000 },
  { label: '15M', value: 15_000_000 },
];

function formatChip(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) return `${Math.round(val / 1000)}K`;
  return val.toLocaleString();
}

function pickWeightedSymbol(roll = Math.random()): OlympusSymbol {
  const total = SYMBOLS.reduce((acc, s) => acc + s.weight, 0);
  let r = roll * total;
  for (const sym of SYMBOLS) {
    r -= sym.weight;
    if (r <= 0) return sym;
  }
  return SYMBOLS[0];
}

// 6 columns x 5 rows = 30 cells matching Screenshot 2
function generateBoard(seed?: number): OlympusSymbol[] {
  return Array.from({ length: 30 }, (_, i) =>
    pickWeightedSymbol(seed !== undefined ? seededRandom(seed, i + 1) : Math.random())
  );
}

export function GatesOfOlympusGame({
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
}: GatesOfOlympusGameProps) {
  const {
    isFirebaseLive,
    roundNum,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    todayWin,
    roundSeed,
    pingMs,
    isOnline,
    recordBet,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: 'olympus',
    userUid,
    userName,
    userAvatar,
  });

  const [betIdx, setBetIdx] = useState(1); // default 30K like Screenshot 2
  const bet = BET_STEPS[betIdx].value;

  const [board, setBoard] = useState<OlympusSymbol[]>(() => generateBoard());
  const [spinning, setSpinning] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [turboMode, setTurboMode] = useState(false);
  const [freeSpinsLeft, setFreeSpinsLeft] = useState(0);
  const [zeusMultiplier, setZeusMultiplier] = useState<number>(1);
  const [lastSpinWin, setLastSpinWin] = useState<number>(0);
  const [winningIds, setWinningIds] = useState<string[]>([]);
  const [showRules, setShowRules] = useState(false);
  const [statusHeadline, setStatusHeadline] = useState('GOOD LUCK');
  const [winPopup, setWinPopup] = useState<{
    settledRound: number;
    resultEmoji: string;
    label: string;
    prize: number;
    cost: number;
  } | null>(null);

  const coinsRef = useRef(coins);
  const betRef = useRef(bet);
  const spinningRef = useRef(spinning);
  const freeSpinsRef = useRef(freeSpinsLeft);
  const turboRef = useRef(turboMode);
  const roundNumRef = useRef(roundNum);
  const roundSeedRef = useRef(roundSeed);
  const isFirebaseLiveRef = useRef(isFirebaseLive);
  const isOnlineRef = useRef(isOnline);
  const overlayTimerRef = useRef<number | null>(null);

  coinsRef.current = coins;
  betRef.current = bet;
  spinningRef.current = spinning;
  freeSpinsRef.current = freeSpinsLeft;
  turboRef.current = turboMode;
  roundNumRef.current = roundNum;
  roundSeedRef.current = roundSeed;
  isFirebaseLiveRef.current = isFirebaseLive;
  isOnlineRef.current = isOnline;

  useEffect(() => {
    return () => {
      if (overlayTimerRef.current) window.clearTimeout(overlayTimerRef.current);
    };
  }, []);

  const triggerSpin = () => {
    if (!isOnlineRef.current || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      setAutoSpin(false);
      setStatusHeadline('NET OFF');
      return;
    }
    if (spinningRef.current) return;
    const isFreeSpin = freeSpinsRef.current > 0;
    const currentBet = betRef.current;

    if (!isFreeSpin) {
      if (!Number.isFinite(currentBet) || currentBet <= 0 || coinsRef.current < currentBet) {
        setAutoSpin(false);
        setStatusHeadline('LOW COINS');
        return;
      }
      onBalanceDelta(-currentBet);
      onGamePlayed();
      recordBet('spin', currentBet);
    } else {
      setFreeSpinsLeft((prev) => Math.max(0, prev - 1));
    }

    playGameTone('spin', false);
    setSpinning(true);
    spinningRef.current = true;
    setWinPopup(null);
    setWinningIds([]);
    setLastSpinWin(0);
    setStatusHeadline(isFreeSpin ? `FREE SPIN (${freeSpinsRef.current})` : 'ZEUS SPINNING...');

    const maxTicks = turboRef.current ? 3 : 6;
    const tickDelay = turboRef.current ? 55 : 90;
    let ticks = 0;

    const rollInterval = window.setInterval(() => {
      ticks += 1;
      setBoard(generateBoard());

      if (ticks >= maxTicks) {
        window.clearInterval(rollInterval);
        const seedVal = isFirebaseLiveRef.current ? roundSeedRef.current : undefined;
        const finalBoard = generateBoard(seedVal);
        setBoard(finalBoard);

        const counts = new Map<string, number>();
        for (const item of finalBoard) {
          counts.set(item.id, (counts.get(item.id) || 0) + 1);
        }

        const scatterCount = counts.get('scatter') || 0;
        const matchedSymbols = SYMBOLS.filter((s) => (counts.get(s.id) || 0) >= 8);
        const settledRound = roundNumRef.current;

        if (scatterCount >= 4) {
          setFreeSpinsLeft((prev) => prev + 10);
        }

        if (matchedSymbols.length > 0 || scatterCount >= 4) {
          const orbRoll = seedVal !== undefined ? seededRandom(seedVal, 31) : Math.random();
          const lightningOrb =
            orbRoll < 0.68 ? 1 : orbRoll < 0.86 ? 2 : orbRoll < 0.95 ? 3 : orbRoll < 0.99 ? 5 : 10;
          setZeusMultiplier(lightningOrb);

          let totalMult = scatterCount >= 4 ? 3.5 : 0;
          for (const sym of matchedSymbols) {
            const count = counts.get(sym.id) || 8;
            totalMult += sym.baseMult * (1 + (count - 8) * 0.2);
          }
          const finalPrize = Math.floor(currentBet * totalMult * lightningOrb * WIN_BOOST_FACTOR);
          if (isOnlineRef.current && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
            onBalanceDelta(finalPrize);
          }
          setLastSpinWin(finalPrize);
          playGameTone('win', false);
          setStatusHeadline(
            scatterCount >= 4 ? '4X SCATTER! +10 FREE SPINS!' : `ZEUS ${lightningOrb}X WIN!`
          );

          recordSettlement({
            expectedRoundNum: settledRound,
            resultToken: matchedSymbols[0]?.emoji || '⚡',
            advanceRound: true,
            clearPools: true,
            betAmount: isFreeSpin ? 0 : currentBet,
            winAmount: finalPrize,
            winLabel: `Olympus ${lightningOrb}x`,
          });

          setWinningIds(
            scatterCount >= 4
              ? Array.from(new Set([...matchedSymbols.map((m) => m.id), 'scatter']))
              : matchedSymbols.map((m) => m.id)
          );
          setWinPopup({
            settledRound,
            resultEmoji: matchedSymbols[0]?.emoji || '⚡',
            label: scatterCount >= 4 ? '4X Scatter Free Spins' : `Zeus ${lightningOrb}x`,
            prize: finalPrize,
            cost: isFreeSpin ? 0 : currentBet,
          });
        } else {
          setZeusMultiplier(1);
          setStatusHeadline('GOOD LUCK');
          recordSettlement({
            expectedRoundNum: settledRound,
            resultToken: finalBoard[0].emoji,
            advanceRound: true,
            clearPools: true,
            betAmount: isFreeSpin ? 0 : currentBet,
            winAmount: 0,
          });
        }

        if (overlayTimerRef.current) window.clearTimeout(overlayTimerRef.current);
        overlayTimerRef.current = window.setTimeout(() => {
          setWinPopup(null);
        }, 2600);

        setSpinning(false);
        spinningRef.current = false;
      }
    }, tickDelay);
  };

  useEffect(() => {
    if (!isOnline || (!autoSpin && freeSpinsLeft <= 0) || spinning) return;
    const id = window.setTimeout(() => {
      triggerSpin();
    }, turboMode ? 550 : 1050);
    return () => window.clearTimeout(id);
  }, [isOnline, autoSpin, freeSpinsLeft, spinning, turboMode]);

  const latestBannerWinner = recentWinners[0];

  return (
    <div className="space-y-3 text-white">
      {/* Olympus Temple Stage matching Screenshot 2 */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-amber-400/50 bg-gradient-to-b from-[#2A1B6E] via-[#211048] to-[#120729] p-3 shadow-2xl">
        {/* Zeus Temple Header */}
        <div className="relative mb-2 flex flex-col items-center rounded-2xl border border-amber-300/35 bg-gradient-to-b from-[#3B2680] via-[#28155B] to-[#1A0D3D] px-3 pb-2 pt-2.5">
          {/* Top-left & Top-right status + menu */}
          <div className="flex w-full items-center justify-between text-[10px]">
            <span className="font-mono font-bold text-amber-200">
              Round #{roundNum}
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 font-mono font-bold ${
                  !isOnline
                    ? 'text-rose-400'
                    : pingMs > 300
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                }`}
              >
                {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                <span>{isOnline ? `${pingMs}ms` : 'Offline'}</span>
              </span>
              <button
                type="button"
                onClick={() => setShowRules((p) => !p)}
                aria-label="Olympus paytable"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-300/60 bg-amber-400/20 text-amber-200"
              >
                <Menu className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Zeus Portrait Crest */}
          <div className="mt-1 flex items-center gap-2.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-300 bg-gradient-to-b from-sky-400/30 to-indigo-900 shadow-[0_0_18px_rgba(251,191,36,0.5)]">
              <span className="text-2xl">⚡</span>
            </div>
            <div className="text-center">
              <h3 className="bg-gradient-to-r from-amber-100 via-yellow-300 to-amber-200 bg-clip-text font-display text-sm font-black tracking-wider text-transparent">
                GATES OF OLYMPUS
              </h3>
              {latestBannerWinner ? (
                <p className="max-w-[210px] truncate text-[10px] font-semibold text-amber-100">
                  🏆 {latestBannerWinner.name} won {latestBannerWinner.win.toLocaleString()} Coins
                </p>
              ) : (
                <p className="text-[10px] font-semibold text-purple-200">
                  Zeus Orb: <span className="font-mono font-black text-amber-300">{zeusMultiplier}x</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 4X SCATTER WINS FREE SPINS Bar matching Screenshot 2 */}
        <div className="mb-2 flex items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-gradient-to-r from-[#58120B] via-[#831E10] to-[#58120B] px-3 py-1.5 text-center shadow">
          <span className="font-display text-[11px] font-black tracking-wide text-amber-100">
            4X
          </span>
          <span className="rounded bg-gradient-to-b from-amber-300 to-orange-500 px-1.5 py-0.5 text-[9px] font-black text-[#2A0E03] shadow">
            ⚡ SCATTER
          </span>
          <span className="font-display text-[11px] font-black tracking-wide text-amber-100">
            {freeSpinsLeft > 0 ? `FREE SPINS LEFT: ${freeSpinsLeft}` : 'WINS FREE SPINS'}
          </span>
        </div>

        {showRules && (
          <div className="mb-2 rounded-xl border border-amber-300/40 bg-black/75 px-3 py-2 text-[11px] text-amber-100">
            Land <span className="font-bold text-yellow-300">8+ matching tiles</span> anywhere on
            the 6×5 board to win with Zeus Orb up to{' '}
            <span className="font-bold text-yellow-300">10x</span>! Land{' '}
            <span className="font-bold text-amber-300">4+ ⚡ SCATTER</span> for 10 Free Spins.
          </div>
        )}

        {/* 6x5 Olympus Slot Grid matching Screenshot 2 */}
        <div className="rounded-2xl border-2 border-amber-400/70 bg-gradient-to-b from-[#2A1052] to-[#1A0836] p-1.5 shadow-[inset_0_0_24px_rgba(0,0,0,0.65)]">
          <div className="grid grid-cols-6 gap-1">
            {board.map((sym, idx) => {
              const isWin = winningIds.includes(sym.id);
              return (
                <motion.div
                  key={`${idx}-${sym.id}`}
                  animate={
                    spinning
                      ? { y: [-3, 3, 0], opacity: [0.75, 1] }
                      : isWin
                        ? { scale: [1, 1.09, 1] }
                        : { scale: 1 }
                  }
                  transition={{ duration: 0.16 }}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-lg border bg-gradient-to-b ${sym.tileBg} transition-colors ${
                    isWin
                      ? 'border-yellow-300 ring-2 ring-yellow-300 shadow-[0_0_12px_rgba(253,224,71,0.75)]'
                      : ''
                  }`}
                >
                  <span className="text-lg leading-none drop-shadow sm:text-xl">{sym.emoji}</span>
                  {sym.isScatter && (
                    <span className="mt-0.5 text-[6px] font-black tracking-tighter text-yellow-200">
                      SCATTER
                    </span>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* GOOD LUCK Headline */}
        <p className="mt-2.5 text-center font-display text-sm font-black tracking-widest text-amber-300 drop-shadow-[0_2px_6px_rgba(251,191,36,0.5)]">
          {statusHeadline}
        </p>

        {/* WALLET / BET / WIN Bar matching Screenshot 2 */}
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <div className="rounded-xl border border-amber-300/45 bg-[#120A2A]/90 px-2 py-1.5 text-center">
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-amber-200">
              WALLET
            </p>
            <p className="truncate font-mono text-xs font-black text-white tabular-nums">
              {coins.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-amber-300/45 bg-[#120A2A]/90 px-2 py-1.5 text-center">
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-amber-200">
              BET
            </p>
            <p className="truncate font-mono text-xs font-black text-yellow-300 tabular-nums">
              {formatChip(bet)}
            </p>
          </div>
          <div className="rounded-xl border border-amber-300/45 bg-[#120A2A]/90 px-2 py-1.5 text-center">
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-amber-200">
              WIN
            </p>
            <p className="truncate font-mono text-xs font-black text-emerald-300 tabular-nums">
              {(lastSpinWin > 0 ? lastSpinWin : todayWin).toLocaleString()}
            </p>
          </div>
        </div>

        {/* Bottom Olympus Control Deck: Turbo / - / Gold Spin Orb / + / Auto */}
        <div className="mt-3 flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => setTurboMode((p) => !p)}
            aria-label="Toggle Turbo spin"
            className={`flex h-11 w-12 flex-col items-center justify-center rounded-xl border text-[9px] font-black transition-colors ${
              turboMode
                ? 'border-amber-300 bg-amber-400/25 text-yellow-200'
                : 'border-white/20 bg-white/10 text-slate-300'
            }`}
          >
            <Zap className="h-4 w-4" />
            <span>{turboMode ? 'TURBO' : 'OFF'}</span>
          </button>

          <button
            type="button"
            disabled={spinning || betIdx <= 0}
            onClick={() => setBetIdx((i) => Math.max(0, i - 1))}
            aria-label="Decrease bet"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-slate-300/60 bg-slate-700/70 text-white shadow active:scale-95 disabled:opacity-45"
          >
            <Minus className="h-5 w-5" />
          </button>

          {/* Center Giant Gold Spin Orb */}
          <button
            type="button"
            disabled={spinning || (freeSpinsLeft <= 0 && coins < bet)}
            onClick={triggerSpin}
            aria-label="Spin Gates of Olympus"
            className="relative flex h-16 w-16 items-center justify-center rounded-full border-4 border-yellow-200 bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-[#2D1400] shadow-[0_0_24px_rgba(251,191,36,0.7)] transition-transform active:scale-95 disabled:opacity-55"
          >
            <RefreshCw className={`h-7 w-7 stroke-[2.6] ${spinning ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            disabled={spinning || betIdx >= BET_STEPS.length - 1}
            onClick={() => setBetIdx((i) => Math.min(BET_STEPS.length - 1, i + 1))}
            aria-label="Increase bet"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-300/70 bg-amber-500/25 text-yellow-200 shadow active:scale-95 disabled:opacity-45"
          >
            <Plus className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setAutoSpin((p) => !p)}
            aria-label="Toggle Auto spin"
            className={`flex h-11 w-12 flex-col items-center justify-center rounded-xl border text-[9px] font-black transition-colors ${
              autoSpin
                ? 'border-emerald-300 bg-emerald-500/35 text-emerald-100'
                : 'border-white/20 bg-white/10 text-slate-300'
            }`}
          >
            <Play className="h-4 w-4" />
            <span>{autoSpin ? 'STOP' : 'AUTO'}</span>
          </button>
        </div>

        {/* Center Winner Overlay */}
        <AnimatePresence>
          {winPopup && (
            <GameRoundResultOverlay
              roundNum={winPopup.settledRound}
              resultEmoji={winPopup.resultEmoji}
              resultLabel={winPopup.label}
              earnings={winPopup.prize}
              cost={winPopup.cost}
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
              durationSeconds={2.6}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Quick Bet Preset Pills */}
      <div className="grid grid-cols-7 gap-1">
        {BET_STEPS.map((chip, idx) => (
          <button
            key={chip.label}
            type="button"
            disabled={spinning}
            onClick={() => setBetIdx(idx)}
            className={`min-h-[34px] rounded-lg font-mono text-[10px] font-black tabular-nums transition-transform active:scale-95 ${
              betIdx === idx
                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#0F0A1E] shadow'
                : 'border border-white/10 bg-[#17102E] text-slate-300'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <GameWinnersStrip
        roundBettors={roundBettors}
        recentWinners={recentWinners}
        currentUid={userUid}
      />
    </div>
  );
}
