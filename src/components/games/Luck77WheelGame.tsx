import { AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Coins,
  HelpCircle,
  History,
  Plus,
  RotateCcw,
  Users,
  Volume2,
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

interface Luck77WheelGameProps {
  coins: number;
  userUid?: string;
  userName: string;
  userAvatar?: string;
  ranking?: GameRankEntry[];
  onBalanceDelta: (delta: number) => void;
  onGamePlayed: () => void;
  onBack?: () => void;
  onOpenWallet?: () => void;
  onOpenRank?: () => void;
}

type WheelBetKind = 'watermelon' | 'seven' | 'plum';

interface WheelSlice {
  kind: WheelBetKind;
  label: string;
  mult: number;
  fill: string;
}

const WHEEL_SLICES: WheelSlice[] = [
  { kind: 'watermelon', label: 'Watermelon', mult: 2, fill: '#2563EB' },
  { kind: 'plum', label: 'Plum', mult: 2, fill: '#1D4ED8' },
  { kind: 'watermelon', label: 'Watermelon', mult: 2, fill: '#2563EB' },
  { kind: 'plum', label: 'Plum', mult: 2, fill: '#1D4ED8' },
  { kind: 'watermelon', label: 'Watermelon', mult: 2, fill: '#2563EB' },
  { kind: 'plum', label: 'Plum', mult: 2, fill: '#1D4ED8' },
  { kind: 'watermelon', label: 'Watermelon', mult: 2, fill: '#2563EB' },
  { kind: 'plum', label: 'Plum', mult: 2, fill: '#1D4ED8' },
  { kind: 'seven', label: '77', mult: 8, fill: '#DB2777' },
];

const LUCK77_CARDS: Array<{
  kind: WheelBetKind;
  name: string;
  emoji: string;
  mult: number;
  basePool: number;
  cardCls: string;
}> = [
  {
    kind: 'watermelon',
    name: 'Watermelon',
    emoji: '🍉',
    mult: 2,
    basePool: 0,
    cardCls: 'from-[#6D28D9] to-[#4C1D95] border-fuchsia-400/60',
  },
  {
    kind: 'seven',
    name: '77',
    emoji: '77',
    mult: 8,
    basePool: 0,
    cardCls: 'from-[#7E22CE] via-[#6B21A8] to-[#581C87] border-amber-300/75',
  },
  {
    kind: 'plum',
    name: 'Plum',
    emoji: '🫐',
    mult: 2,
    basePool: 0,
    cardCls: 'from-[#6D28D9] to-[#4C1D95] border-fuchsia-400/60',
  },
];

const LUCK77_CHIPS = [
  { label: '50K', value: 50_000, rim: 'from-emerald-400 to-green-600 border-emerald-200' },
  { label: '100K', value: 100_000, rim: 'from-sky-400 to-blue-600 border-sky-200' },
  { label: '500K', value: 500_000, rim: 'from-indigo-400 to-purple-600 border-indigo-200' },
  { label: '1M', value: 1_000_000, rim: 'from-rose-400 to-red-600 border-rose-200' },
  { label: '15M', value: 15_000_000, rim: 'from-amber-300 to-orange-600 border-yellow-200' },
];

function formatCompact(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) return `${Math.round(val / 1000)}K`;
  return val.toLocaleString();
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function Luck77WheelGame({
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
  onBack,
  onOpenWallet,
  onOpenRank,
}: Luck77WheelGameProps) {
  const {
    isFirebaseLive,
    roundNum,
    history,
    pools,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    roundSeed,
    phaseStartedAtMs,
    isOnline,
    recordBet,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: 'luck77',
    userUid,
    userName,
    userAvatar,
  });

  const [selectedChip, setSelectedChip] = useState(50_000);
  const [bets, setBets] = useState<Record<WheelBetKind, number>>({
    watermelon: 0,
    seven: 0,
    plum: 0,
  });
  const [lastBets, setLastBets] = useState<Record<WheelBetKind, number>>({
    watermelon: 0,
    seven: 0,
    plum: 0,
  });
  const [phase, setPhase] = useState<'betting' | 'spinning' | 'result'>('betting');
  const [countdown, setCountdown] = useState(12);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [outcome, setOutcome] = useState<{
    kind: WheelBetKind;
    mult: number;
    prize: number;
    cost: number;
    settledRound: number;
  } | null>(null);

  const betsRef = useRef(bets);
  const wheelAngleRef = useRef(0);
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
        12,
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
      const roll = isFirebaseLiveRef.current ? roundSeedRef.current : Math.random();
      const targetIdx = Math.min(
        WHEEL_SLICES.length - 1,
        Math.floor(roll * WHEEL_SLICES.length)
      );
      const sliceDeg = 360 / WHEEL_SLICES.length; // 40deg
      const targetMod = (360 - targetIdx * sliceDeg) % 360;
      const currentMod = ((wheelAngleRef.current % 360) + 360) % 360;
      const deltaMod = (targetMod - currentMod + 360) % 360;
      const nextAngle = wheelAngleRef.current + 5 * 360 + deltaMod;
      wheelAngleRef.current = nextAngle;
      setWheelAngle(nextAngle);

      timerId = window.setTimeout(() => {
        const winSlice = WHEEL_SLICES[targetIdx];
        const currentBets = betsRef.current;
        const totalPlaced = currentBets.watermelon + currentBets.seven + currentBets.plum;
        const staked = currentBets[winSlice.kind] || 0;
        const prize = staked > 0 ? Math.floor(staked * winSlice.mult * WIN_BOOST_FACTOR) : 0;
        const settledRound = roundNumRef.current;

        if (totalPlaced > 0) {
          setLastBets({ ...currentBets });
        }
        if (prize > 0 && isOnlineRef.current && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
          onBalanceDelta(prize);
          playGameTone('win', soundMutedRef.current);
        }

        recordSettlement({
          expectedRoundNum: settledRound,
          resultToken: winSlice.kind,
          advanceRound: true,
          clearPools: true,
          betAmount: totalPlaced,
          winAmount: prize,
          winLabel: `${winSlice.label} x${winSlice.mult}`,
        });

        setOutcome({
          kind: winSlice.kind,
          mult: winSlice.mult,
          prize,
          cost: totalPlaced,
          settledRound,
        });
        setBets({ watermelon: 0, seven: 0, plum: 0 });
        setPhase('result');
      }, 3150);
    } else if (phase === 'result') {
      timerId = window.setTimeout(() => {
        setPhase('betting');
      }, 2800);
    }

    return () => {
      if (timerId) {
        window.clearInterval(timerId);
        window.clearTimeout(timerId);
      }
    };
  }, [phase]);

  const placeBet = (kind: WheelBetKind) => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (phase !== 'betting' || coinsRef.current < selectedChip) return;
    const prevTotal = betsRef.current.watermelon + betsRef.current.seven + betsRef.current.plum;
    onBalanceDelta(-selectedChip);
    if (prevTotal === 0) onGamePlayed();
    playGameTone('bet', soundMutedRef.current);
    recordBet(kind, selectedChip);

    setBets((prev) => ({
      ...prev,
      [kind]: prev[kind] + selectedChip,
    }));
  };

  const handleRepeat = () => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (phase !== 'betting') return;
    const needed = lastBets.watermelon + lastBets.seven + lastBets.plum;
    if (needed <= 0 || coinsRef.current < needed) return;
    const prevTotal = betsRef.current.watermelon + betsRef.current.seven + betsRef.current.plum;
    onBalanceDelta(-needed);
    if (prevTotal === 0) onGamePlayed();
    playGameTone('bet', soundMutedRef.current);
    (['watermelon', 'seven', 'plum'] as WheelBetKind[]).forEach((k) => {
      if (lastBets[k] > 0) recordBet(k, lastBets[k]);
    });

    setBets((prev) => ({
      watermelon: prev.watermelon + lastBets.watermelon,
      seven: prev.seven + lastBets.seven,
      plum: prev.plum + lastBets.plum,
    }));
  };

  const sliceDeg = 360 / WHEEL_SLICES.length;
  const totalBet = bets.watermelon + bets.seven + bets.plum;

  return (
    <div className="space-y-2.5 text-white">
      {/* Royal Colosseum Violet Arena */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-indigo-400/45 bg-gradient-to-b from-[#2A1B6E] via-[#3A1772] to-[#1D0C44] p-3 shadow-2xl">
        {/* Decorative Subtle Columns Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-10 flex justify-between px-3 opacity-20"
        >
          <div className="h-44 w-9 rounded-t-lg border-x-2 border-indigo-300 bg-gradient-to-b from-indigo-400/40 to-transparent" />
          <div className="h-44 w-9 rounded-t-lg border-x-2 border-indigo-300 bg-gradient-to-b from-indigo-400/40 to-transparent" />
        </div>

        {/* Top Row: Back + Round | Right-Rail Action Icons */}
        <div className="relative z-10 flex items-start justify-between">
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to games"
                className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-pink-300/60 bg-gradient-to-b from-fuchsia-500 to-purple-700 text-white shadow"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <p className="font-mono text-xs font-extrabold text-amber-200 tabular-nums">
                Round:{roundNum}
              </p>
              <p className="font-mono text-[10px] font-bold text-cyan-200 tabular-nums">
                {phase === 'betting'
                  ? `Betting ${countdown}s · Max 15M`
                  : phase === 'spinning'
                    ? 'Spinning Wheel...'
                    : 'Round Complete'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onOpenRank && (
              <button
                type="button"
                onClick={onOpenRank}
                aria-label="Player rankings"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-fuchsia-600/80 text-white shadow"
              >
                <Users className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowHelp((p) => !p)}
              aria-label="Luck77 help"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-fuchsia-600/80 text-white shadow"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowHistoryDrawer((p) => !p)}
              aria-label="Toggle wheel history"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-fuchsia-600/80 text-white shadow"
            >
              <History className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSoundMuted((p) => !p)}
              aria-label={soundMuted ? 'Unmute wheel audio' : 'Mute wheel audio'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-fuchsia-600/80 text-white shadow"
            >
              {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {showHelp && (
          <div className="relative z-10 mt-2 rounded-xl border border-amber-300/40 bg-black/55 px-3 py-2 text-[11px] text-amber-100">
            Pick a chip (<span className="font-bold text-yellow-300">50K</span> to{' '}
            <span className="font-bold text-yellow-300">15M</span>) and tap Watermelon (x2), 77
            (x8), or Plum (x2). The golden wedge at the top selects the winner!
          </div>
        )}

        {/* Center Giant Golden-Framed Prize Wheel */}
        <div className="relative z-10 mx-auto mt-1 flex max-w-[260px] flex-col items-center">
          {/* Glowing Golden V-Pointer Wedge at Top */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative z-20 -mb-5 flex flex-col items-center"
          >
            <div className="h-4 w-4 rotate-45 rounded-sm border-2 border-white bg-gradient-to-br from-yellow-200 to-amber-500 shadow-[0_0_12px_rgba(253,224,71,0.9)]" />
          </div>

          <div className="relative h-56 w-56 rounded-full border-[6px] border-amber-400 bg-gradient-to-b from-amber-300 to-amber-600 p-1 shadow-[0_0_32px_rgba(245,158,11,0.45)] sm:h-60 sm:w-60">
            {/* Top Translucent Golden Highlight Window */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1 z-20 h-24 w-16 -translate-x-1/2 rounded-b-full border-2 border-yellow-200/85 bg-gradient-to-b from-yellow-300/35 to-amber-400/10 shadow-[0_0_18px_rgba(253,224,71,0.5)]"
            />

            {/* Rotating Wheel SVG */}
            <div
              className="h-full w-full overflow-hidden rounded-full border-2 border-amber-200/60 shadow-inner"
              style={{
                transform: `rotate(${wheelAngle}deg)`,
                transition:
                  phase === 'spinning'
                    ? 'transform 3.1s cubic-bezier(0.14, 0.85, 0.22, 1)'
                    : 'none',
              }}
            >
              <svg viewBox="0 0 200 200" className="h-full w-full">
                {WHEEL_SLICES.map((slice, idx) => {
                  const startAngle = idx * sliceDeg - sliceDeg / 2;
                  const endAngle = idx * sliceDeg + sliceDeg / 2;
                  const centerAngle = idx * sliceDeg;
                  const labelPos = polarToCartesian(100, 100, 67, centerAngle);

                  return (
                    <g key={idx}>
                      <path
                        d={describeSlice(100, 100, 99, startAngle, endAngle)}
                        fill={slice.fill}
                        stroke="#FACC15"
                        strokeWidth="1.6"
                      />
                      <g
                        transform={`translate(${labelPos.x.toFixed(1)}, ${labelPos.y.toFixed(1)}) rotate(${centerAngle})`}
                      >
                        {slice.kind === 'seven' ? (
                          <text
                            x="0"
                            y="6"
                            textAnchor="middle"
                            fill="#FDE047"
                            stroke="#581C87"
                            strokeWidth="1.5"
                            fontSize="20"
                            fontWeight="900"
                            fontFamily="monospace"
                          >
                            77
                          </text>
                        ) : (
                          <text x="0" y="7" textAnchor="middle" fontSize="20">
                            {slice.kind === 'watermelon' ? '🍉' : '🫐'}
                          </text>
                        )}
                      </g>
                    </g>
                  );
                })}
                {/* Center Metallic Hub */}
                <circle
                  cx="100"
                  cy="100"
                  r="22"
                  fill="#1E1042"
                  stroke="#FACC15"
                  strokeWidth="4"
                />
              </svg>
            </div>

            {/* Center Timer Badge (Fixed, non-rotating) */}
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-300 bg-[#1B0B3B] font-mono text-xs font-black text-amber-200 shadow-lg tabular-nums">
                {phase === 'betting' ? `${countdown}s` : phase === 'spinning' ? 'GO' : 'WIN'}
              </div>
            </div>
          </div>

          {/* Right-side Repeat Glossy Button */}
          <button
            type="button"
            disabled={phase !== 'betting' || lastBets.watermelon + lastBets.seven + lastBets.plum <= 0}
            onClick={handleRepeat}
            className="absolute -right-7 bottom-2 flex items-center gap-1 rounded-xl border-2 border-pink-200/80 bg-gradient-to-b from-pink-400 to-fuchsia-600 px-2.5 py-1.5 text-[11px] font-black text-white shadow-lg transition-transform active:scale-95 disabled:opacity-45 sm:-right-12"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Repeat</span>
          </button>
        </div>

        {/* Horizontal Result History Capsule directly under wheel */}
        <div className="relative z-10 mt-3 flex items-center justify-between gap-1.5 rounded-full border border-indigo-300/40 bg-indigo-950/75 px-3 py-1.5 shadow-inner">
          {history.slice(0, 9).map((item, idx) => (
            <div key={`${item}-${idx}`} className="relative flex shrink-0 items-center justify-center">
              {idx === 0 && (
                <span className="absolute -top-3.5 rounded-full border border-amber-200 bg-gradient-to-r from-amber-400 to-orange-500 px-1.5 py-0.2 text-[7px] font-black text-[#1E0836] shadow">
                  NEW
                </span>
              )}
              {item === 'seven' ? (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-pink-600 font-mono text-[10px] font-black text-yellow-300">
                  77
                </span>
              ) : (
                <span className="text-lg leading-none">
                  {item === 'watermelon' ? '🍉' : '🫐'}
                </span>
              )}
            </div>
          ))}
        </div>

        {showHistoryDrawer && (
          <div className="relative z-10 mt-2 flex flex-wrap gap-1.5 rounded-xl border border-white/15 bg-black/50 p-2 text-[10px]">
            <span className="font-bold text-amber-200">History:</span>
            {history.map((item, idx) => (
              <span
                key={`hist-${idx}`}
                className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono font-bold text-white"
              >
                {item === 'seven' ? '77 (x8)' : item === 'watermelon' ? '🍉 x2' : '🫐 x2'}
              </span>
            ))}
          </div>
        )}

        {/* 3 Big Betting Cards: Watermelon x2 | 77 x8 | Plum x2 */}
        <div className="relative z-10 mt-2.5 grid grid-cols-3 gap-2">
          {LUCK77_CARDS.map((card) => {
            const myBet = bets[card.kind];
            const poolTotal = pools[card.kind] ?? myBet;
            const isWinCard = phase === 'result' && outcome?.kind === card.kind;

            return (
              <button
                key={card.kind}
                type="button"
                disabled={phase !== 'betting'}
                onClick={() => placeBet(card.kind)}
                className={`flex flex-col items-center rounded-2xl border-2 bg-gradient-to-b ${card.cardCls} p-1.5 text-center transition-all active:scale-95 ${
                  isWinCard
                    ? 'ring-2 ring-yellow-300 shadow-[0_0_20px_rgba(253,224,71,0.65)]'
                    : myBet > 0
                      ? 'ring-2 ring-emerald-400'
                      : 'hover:brightness-110'
                }`}
              >
                <span className="font-mono text-[10px] font-extrabold text-amber-100 tabular-nums">
                  {poolTotal.toLocaleString()}
                </span>

                <div className="my-1 flex items-center justify-center gap-1 rounded-xl border border-white/20 bg-[#1B144A]/85 px-2 py-1.5">
                  {card.kind === 'seven' ? (
                    <span className="font-mono text-xl font-black leading-none text-pink-400 drop-shadow-[0_0_6px_rgba(250,204,21,0.85)]">
                      77
                    </span>
                  ) : (
                    <span className="text-xl leading-none">{card.emoji}</span>
                  )}
                  <span className="font-mono text-base font-black text-yellow-300">
                    x{card.mult}
                  </span>
                </div>

                <span
                  className={`font-mono text-[11px] font-black tabular-nums ${
                    myBet > 0 ? 'text-emerald-300' : 'text-amber-300/90'
                  }`}
                >
                  {myBet > 0 ? formatCompact(myBet) : '0'}
                </span>
              </button>
            );
          })}
        </div>

        <AnimatePresence>
          {phase === 'result' && outcome && (
            <GameRoundResultOverlay
              roundNum={outcome.settledRound}
              resultEmoji={
                outcome.kind === 'seven' ? '7️⃣' : outcome.kind === 'watermelon' ? '🍉' : '🫐'
              }
              resultLabel={`${outcome.kind} x${outcome.mult}`}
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

      {/* Bottom Balance & Circular Poker Chips (50K to 15M) */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-400/35 bg-[#1B1044] p-2">
        <div className="min-w-0 shrink-0">
          <p className="truncate text-[10px] font-bold text-slate-200">
            {userName}
          </p>
          <div className="flex items-center gap-1">
            <Coins className="h-3.5 w-3.5 shrink-0 text-yellow-400" />
            <span className="font-mono text-xs font-black text-amber-200 tabular-nums">
              {coins.toLocaleString()}
            </span>
            {onOpenWallet && (
              <button
                type="button"
                onClick={onOpenWallet}
                aria-label="Open wallet"
                className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[#1B1044]"
              >
                <Plus className="h-3 w-3" />
              </button>
            )}
          </div>
          {totalBet > 0 && (
            <p className="font-mono text-[9px] font-bold text-emerald-300 tabular-nums">
              Bet: {formatCompact(totalBet)}
            </p>
          )}
        </div>

        <div className="flex flex-1 items-center justify-end gap-1">
          {LUCK77_CHIPS.map((chip) => {
            const active = selectedChip === chip.value;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => setSelectedChip(chip.value)}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-dashed bg-gradient-to-b ${chip.rim} font-mono text-[9px] font-black text-white shadow transition-transform active:scale-95 sm:h-11 sm:w-11 sm:text-[10px] ${
                  active ? 'scale-105 ring-2 ring-yellow-300' : 'opacity-85 hover:opacity-100'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      <GameWinnersStrip
        roundBettors={roundBettors}
        recentWinners={recentWinners}
        currentUid={userUid}
      />
    </div>
  );
}
