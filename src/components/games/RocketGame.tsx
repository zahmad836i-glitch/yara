import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ClipboardList,
  Coins,
  Fuel,
  HelpCircle,
  Minus,
  PieChart,
  Plus,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeSyncedRemainingSeconds,
  seededRandom,
  useFirebaseGameRoom,
  WIN_BOOST_FACTOR,
} from '../../services/firebaseGames';
import { GameRankEntry } from '../../types';
import { GameRoundResultOverlay } from './GameRoundResultOverlay';
import { GameWinnersStrip } from './GameWinnersStrip';
import { playGameTone } from './gameSfx';

interface RocketGameProps {
  coins: number;
  userUid?: string;
  userName: string;
  userAvatar?: string;
  ranking?: GameRankEntry[];
  onBalanceDelta: (delta: number) => void;
  onGamePlayed: () => void;
  onOpenWallet?: () => void;
  onBack?: () => void;
  onOpenRank?: () => void;
}

const ROCKET_HIS_KEY = 'yami_rocket_history_v2';
const DEFAULT_ROCKET_HISTORY = [1.44, 3.28, 1.29, 1.89, 5.03, 1.5];

function loadRocketHistory(): number[] {
  try {
    const raw = localStorage.getItem(ROCKET_HIS_KEY);
    if (!raw) return DEFAULT_ROCKET_HISTORY;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n >= 1)
        .slice(0, 24);
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_ROCKET_HISTORY;
}

const ROCKET_FUEL_CANS = [
  {
    label: '50K',
    value: 50_000,
    bodyCls: 'from-[#2D7CF6] via-[#215EE0] to-[#1A42B8]',
    capCls: 'bg-[#1D4ED8]',
  },
  {
    label: '100K',
    value: 100_000,
    bodyCls: 'from-[#7E4DF7] via-[#6838E4] to-[#4E23BF]',
    capCls: 'bg-[#5B21B6]',
  },
  {
    label: '500K',
    value: 500_000,
    bodyCls: 'from-[#EC3FA2] via-[#D82789] to-[#AE176B]',
    capCls: 'bg-[#9D174D]',
  },
  {
    label: '5000K',
    value: 5_000_000,
    bodyCls: 'from-[#BC33E8] via-[#9E1FD1] to-[#7714A6]',
    capCls: 'bg-[#7E22CE]',
  },
];

function formatCompactFuel(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) return `${Math.round(val / 1000)}k`;
  return String(val);
}

function encodeRocketSlotName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/\s+/g, '_s_')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 28);
  return cleaned || 'Player';
}

function decodeRocketSlotName(encoded: string): string {
  const restored = encoded.replace(/_s_/g, ' ').trim();
  return restored || 'Player';
}

function RocketCartoonSvg({
  flying,
  crashed,
  compact = false,
}: {
  flying: boolean;
  crashed: boolean;
  compact?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 64 78"
      className={compact ? 'h-9 w-9 drop-shadow-md' : 'h-16 w-14 drop-shadow-[0_6px_14px_rgba(56,189,248,0.35)]'}
      aria-hidden="true"
    >
      {/* Thruster Flame */}
      {flying && !crashed && (
        <g>
          <path d="M25 60 L32 77 L39 60 Z" fill="#F97316" />
          <path d="M28 60 L32 72 L36 60 Z" fill="#FDE047" />
        </g>
      )}
      {/* Left & Right Blue Fins */}
      <path d="M20 40 L8 55 L19 56 Z" fill="#1D7AFC" />
      <path d="M44 40 L56 55 L45 56 Z" fill="#1D7AFC" />
      <path d="M30 43 L34 43 L33 58 L31 58 Z" fill="#2563EB" />
      {/* Nozzle */}
      <rect x="25" y="55" width="14" height="5" rx="2" fill="#475569" />
      {/* Main White Body */}
      <path
        d="M32 4 C21 15 19 32 21 55 L43 55 C45 32 43 15 32 4 Z"
        fill="#F8FAFC"
      />
      {/* Nose Cone Tint */}
      <path d="M32 4 C27 10 24 16 23 22 L41 22 C40 16 37 10 32 4 Z" fill="#38BDF8" />
      {/* Dark Space Porthole Window */}
      <circle cx="32" cy="34" r="8.5" fill="#94A3B8" />
      <circle cx="32" cy="34" r="6" fill="#0F172A" />
      <circle cx="30" cy="32" r="2" fill="#38BDF8" opacity="0.7" />
    </svg>
  );
}

interface RoundResult {
  crashPoint: number;
  winnerName: string | null;
  prize: number;
  cost: number;
  settledRound: number;
  multiplier: number;
  hadBet: boolean;
}

export function RocketGame({
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
  onOpenWallet,
  onBack,
  onOpenRank,
}: RocketGameProps) {
  const {
    isFirebaseLive,
    roundNum,
    history: remoteHistoryTokens,
    pools,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    todayWin,
    roundSeed,
    phaseStartedAtMs,
    isOnline,
    recordBet,
    recordCashOut,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: 'rocket',
    userUid,
    userName,
    userAvatar,
  });

  const [selectedChip, setSelectedChip] = useState(50_000);
  const [phase, setPhase] = useState<'betting' | 'flying' | 'result'>('betting');
  const [countdown, setCountdown] = useState(9);
  const [multiplier, setMultiplier] = useState(1.0);
  const [joinedBet, setJoinedBet] = useState(0);
  const [cashedOutMult, setCashedOutMult] = useState<number | null>(null);
  const [autoSpend, setAutoSpend] = useState(false);
  const [autoEscEnabled, setAutoEscEnabled] = useState(true);
  const [autoEscTarget, setAutoEscTarget] = useState(1.35);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [localHistoryList, setLocalHistoryList] = useState<number[]>(() => loadRocketHistory());
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null);

  const historyList = isFirebaseLive
    ? remoteHistoryTokens
        .map((t) => Number(t))
        .filter((n) => Number.isFinite(n) && n >= 1)
    : localHistoryList;

  const joinedBetRef = useRef(0);
  const cashedOutRef = useRef<number | null>(null);
  const coinsRef = useRef(coins);
  const userNameRef = useRef(userName);
  const userUidRef = useRef(userUid);
  const autoSpendRef = useRef(autoSpend);
  const selectedChipRef = useRef(selectedChip);
  const autoEscEnabledRef = useRef(autoEscEnabled);
  const autoEscTargetRef = useRef(autoEscTarget);
  const soundMutedRef = useRef(soundMuted);
  const roundSeedRef = useRef(roundSeed);
  const isFirebaseLiveRef = useRef(isFirebaseLive);
  const roundNumRef = useRef(roundNum);
  const phaseStartedAtMsRef = useRef(phaseStartedAtMs);
  const isOnlineRef = useRef(isOnline);

  coinsRef.current = coins;
  userNameRef.current = userName;
  userUidRef.current = userUid;
  autoSpendRef.current = autoSpend;
  selectedChipRef.current = selectedChip;
  autoEscEnabledRef.current = autoEscEnabled;
  autoEscTargetRef.current = autoEscTarget;
  soundMutedRef.current = soundMuted;
  roundSeedRef.current = roundSeed;
  isFirebaseLiveRef.current = isFirebaseLive;
  roundNumRef.current = roundNum;
  phaseStartedAtMsRef.current = phaseStartedAtMs;
  isOnlineRef.current = isOnline;

  const playerSlotKey = useMemo(() => {
    const cleanName = encodeRocketSlotName(userName);
    const uidTail = (userUid || 'guest').replace(/[^a-zA-Z0-9]/g, '').slice(-6) || '0000';
    return `p_${uidTail}_${cleanName}`;
  }, [userName, userUid]);

  const liveBetFeed = useMemo(() => {
    const rows: Array<{
      key: string;
      uid: string;
      label: string;
      amount: number;
      win: number;
      isSelf: boolean;
    }> = [];
    const seenUids = new Set<string>();

    const effectiveSelfUid = userUid || 'player';
    roundBettors.forEach((b) => {
      const isSelf = b.uid === effectiveSelfUid || (!userUid && b.name === userName);
      if (seenUids.has(b.uid)) return;
      seenUids.add(b.uid);
      rows.push({
        key: `rb-${b.uid}`,
        uid: b.uid,
        label: b.name,
        amount: isSelf ? Math.max(joinedBet, b.bet) : b.bet,
        win: b.win,
        isSelf,
      });
    });

    Object.entries(pools || {}).forEach(([k, val]) => {
      if (typeof val !== 'number' || val <= 0) return;
      const isSelf = k === playerSlotKey;
      if (isSelf) return;
      const parts = k.split('_');
      const uidPart = parts[1] || k;
      if (seenUids.has(uidPart)) return;
      const rawDisplay = parts.length >= 3 ? decodeRocketSlotName(parts.slice(2).join('_')) : k;
      rows.push({
        key: k,
        uid: uidPart,
        label: rawDisplay,
        amount: val,
        win: 0,
        isSelf: false,
      });
    });

    if (joinedBet > 0 && !rows.some((r) => r.isSelf)) {
      rows.unshift({
        key: 'self',
        uid: userUid || userName,
        label: userName,
        amount: joinedBet,
        win: cashedOutMult ? Math.floor(joinedBet * cashedOutMult) : 0,
        isSelf: true,
      });
    }
    return rows.slice(0, 7);
  }, [roundBettors, pools, joinedBet, cashedOutMult, playerSlotKey, userName, userUid]);

  useEffect(() => {
    let timerId: number | null = null;

    if (phase === 'betting') {
      setMultiplier(1.0);
      setRoundResult(null);
      cashedOutRef.current = null;
      setCashedOutMult(null);
      joinedBetRef.current = 0;
      setJoinedBet(0);

      if (
        isOnlineRef.current &&
        (typeof navigator === 'undefined' || navigator.onLine !== false) &&
        autoSpendRef.current &&
        selectedChipRef.current > 0 &&
        coinsRef.current >= selectedChipRef.current
      ) {
        const amt = selectedChipRef.current;
        onBalanceDelta(-amt);
        onGamePlayed();
        playGameTone('bet', soundMutedRef.current);
        recordBet(playerSlotKey, amt, `Rocket ${formatCompactFuel(amt)}`);
        joinedBetRef.current = amt;
        setJoinedBet(amt);
      }

      let sec = computeSyncedRemainingSeconds(
        phaseStartedAtMsRef.current,
        9,
        isFirebaseLiveRef.current
      );
      setCountdown(sec);
      timerId = window.setInterval(() => {
        sec -= 1;
        if (sec > 0) {
          setCountdown(sec);
        } else {
          if (timerId) window.clearInterval(timerId);
          setPhase('flying');
        }
      }, 1000);
    } else if (phase === 'flying') {
      playGameTone('spin', soundMutedRef.current);
      const roll = isFirebaseLiveRef.current ? roundSeedRef.current : Math.random();
      const subRoll = isFirebaseLiveRef.current
        ? seededRandom(roundSeedRef.current, 2)
        : Math.random();

      const crashPoint = Number(
        (roll < 0.3
          ? 1.0 + subRoll * 0.18
          : roll < 0.65
            ? 1.18 + subRoll * 0.27
            : roll < 0.88
              ? 1.45 + subRoll * 0.65
              : roll < 0.97
                ? 2.1 + subRoll * 1.4
                : 3.5 + subRoll * 3.0
        ).toFixed(2)
      );

      let currentMult = 1.0;

      timerId = window.setInterval(() => {
        const stepped = Number((currentMult + 0.02 + currentMult * 0.01).toFixed(2));
        currentMult = Math.min(crashPoint, stepped);
        setMultiplier(currentMult);

        if (
          isOnlineRef.current &&
          (typeof navigator === 'undefined' || navigator.onLine !== false) &&
          autoEscEnabledRef.current &&
          joinedBetRef.current > 0 &&
          !cashedOutRef.current &&
          currentMult >= autoEscTargetRef.current &&
          currentMult < crashPoint
        ) {
          const payout = Math.floor(joinedBetRef.current * currentMult * WIN_BOOST_FACTOR);
          cashedOutRef.current = currentMult;
          setCashedOutMult(currentMult);
          onBalanceDelta(payout);
          playGameTone('win', soundMutedRef.current);
          recordCashOut(payout, `Rocket ${currentMult.toFixed(2)}x`, joinedBetRef.current);
        }

        if (currentMult >= crashPoint) {
          if (timerId) window.clearInterval(timerId);

          setLocalHistoryList((prev) => {
            const updated = [crashPoint, ...prev].slice(0, 24);
            try {
              localStorage.setItem(ROCKET_HIS_KEY, JSON.stringify(updated));
            } catch {
              // ignore storage errors
            }
            return updated;
          });

          const myBet = joinedBetRef.current;
          const myCashMult = cashedOutRef.current;
          const myPrize =
            myBet > 0 && myCashMult ? Math.floor(myBet * myCashMult * WIN_BOOST_FACTOR) : 0;
          const settledRound = roundNumRef.current;

          recordSettlement({
            expectedRoundNum: settledRound,
            resultToken: crashPoint.toFixed(2),
            advanceRound: true,
            clearPools: true,
            betAmount: myBet,
            winAmount: myPrize,
            winLabel: myCashMult ? `Rocket ${myCashMult.toFixed(2)}x` : undefined,
          });

          setRoundResult({
            crashPoint,
            winnerName: myBet > 0 && myCashMult ? userNameRef.current : null,
            prize: myPrize,
            cost: myBet,
            settledRound,
            multiplier: myCashMult || crashPoint,
            hadBet: myBet > 0,
          });

          setPhase('result');
        }
      }, 85);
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

  const handleAddFuel = (chipValue: number) => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (!Number.isFinite(chipValue) || chipValue <= 0) return;
    setSelectedChip(chipValue);
    if (phase !== 'betting') return;
    if (coinsRef.current < chipValue) return;

    onBalanceDelta(-chipValue);
    if (joinedBetRef.current === 0) {
      onGamePlayed();
    }
    playGameTone('bet', soundMutedRef.current);
    recordBet(playerSlotKey, chipValue, `Rocket ${formatCompactFuel(chipValue)}`);
    const nextTotal = joinedBetRef.current + chipValue;
    joinedBetRef.current = nextTotal;
    setJoinedBet(nextTotal);
  };

  const handleCashOut = () => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (phase !== 'flying' || joinedBetRef.current <= 0 || cashedOutRef.current) return;
    const cashMult = multiplier;
    const payout = Math.floor(joinedBetRef.current * cashMult * WIN_BOOST_FACTOR);
    cashedOutRef.current = cashMult;
    setCashedOutMult(cashMult);
    onBalanceDelta(payout);
    playGameTone('win', soundMutedRef.current);
    recordCashOut(payout, `Rocket ${cashMult.toFixed(2)}x`, joinedBetRef.current);
  };

  const rocketLiftY = phase === 'flying' ? Math.min(92, Math.max(0, (multiplier - 1) * 44)) : 0;
  const rocketDriftX = phase === 'flying' ? Math.min(54, rocketLiftY * 0.48) : 0;

  return (
    <div className="overflow-hidden rounded-[26px] border border-slate-600/35 bg-[#122232] text-white shadow-2xl">
      {/* Top Bar matching Screenshot 1 */}
      <div className="flex items-center justify-between gap-2 px-3 pt-3">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to games"
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <span className="font-display text-base font-extrabold tracking-wide text-slate-100">
            ROCKET
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Coin Pill + Plus Button */}
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#09121B]/90 py-0.5 pl-1.5 pr-1">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-[#451A03] shadow">
              <Coins className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-[46px] text-right font-mono text-xs font-extrabold text-white tabular-nums">
              {coins.toLocaleString()}
            </span>
            {onOpenWallet && (
              <button
                type="button"
                onClick={onOpenWallet}
                aria-label="Top up coins"
                className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-300 text-[#091522] shadow hover:brightness-110"
              >
                <Plus className="h-3.5 w-3.5 stroke-[3]" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => (onOpenRank ? onOpenRank() : setShowAllHistory((p) => !p))}
            aria-label="Rankings and history"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-200/90 text-[#122232] hover:bg-white"
          >
            <ClipboardList className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowHelp((prev) => !prev)}
            aria-label="Rocket rules"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200/90 text-[#122232] hover:bg-white"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Sub-Header Latency + Round ID */}
      <div className="mt-1 flex items-center justify-between px-3.5 text-[11px]">
        <div className="flex items-center gap-1.5 font-mono text-amber-300 tabular-nums">
          <Wifi className="h-3.5 w-3.5 text-amber-300" />
          <span>{isFirebaseLive ? '148ms' : '172ms'}</span>
          {isFirebaseLive && (
            <span className="rounded bg-emerald-500/20 px-1 py-0.2 text-[9px] font-bold text-emerald-300">
              LIVE
            </span>
          )}
        </div>
        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
          round: {roundNum}
        </span>
      </div>

      {showHelp && (
        <div className="mx-3 mt-2 rounded-2xl border border-sky-400/25 bg-[#0A141E]/95 px-3 py-2 text-[11px] text-slate-200">
          Load fuel during countdown, set <span className="font-bold text-emerald-300">auto esc</span>{' '}
          or tap <span className="font-bold text-amber-300">CASH OUT</span> before the rocket
          crashes. Wins &amp; rounds sync live with Firebase!
        </div>
      )}

      {/* Main Space Sky Stage */}
      <div className="relative mt-1.5 h-[252px] overflow-hidden bg-gradient-to-b from-[#132333] via-[#101F2E] to-[#0B1622] px-3 pt-2">
        {/* Subtle Stars */}
        <span className="pointer-events-none absolute left-[64%] top-6 h-1.5 w-1.5 rounded-full bg-white/75" />
        <span className="pointer-events-none absolute left-[78%] top-20 h-1.5 w-1.5 rounded-full bg-white/60" />
        <span className="pointer-events-none absolute left-[18%] top-24 h-1 w-1 rounded-full bg-white/50" />
        <span className="pointer-events-none absolute left-[46%] top-10 h-1 w-1 rounded-full bg-sky-200/60" />

        {/* Left Live Bet Feed */}
        <div className="relative z-10 w-[180px] space-y-1 text-[11px] sm:w-[200px]">
          {liveBetFeed.map((row, idx) => (
            <div
              key={`${row.key}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-md bg-[#0A131C]/55 px-2 py-0.5 font-mono backdrop-blur-[1px]"
            >
              <span
                className={`truncate font-semibold ${
                  row.isSelf ? 'text-sky-200' : 'text-slate-200'
                }`}
              >
                {row.label}
              </span>
              <span
                className={`font-bold tabular-nums ${
                  row.win > 0
                    ? 'text-emerald-300'
                    : row.amount >= 500_000
                      ? 'text-amber-300'
                      : row.amount >= 100_000
                        ? 'text-cyan-300'
                        : 'text-sky-300'
                }`}
              >
                {row.win > 0
                  ? `+${formatCompactFuel(row.win)}`
                  : formatCompactFuel(row.amount)}
              </span>
            </div>
          ))}
        </div>

        {/* Right Y-Axis Scale */}
        <div className="pointer-events-none absolute bottom-12 right-2.5 top-2 flex flex-col justify-between font-mono text-[10px] text-slate-400 tabular-nums">
          <span>2.0x</span>
          <span>1.8x</span>
          <span>1.6x</span>
          <span>1.4x</span>
          <span>1.2x</span>
        </div>

        {/* Curved Cream/Stone Planet Dome */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-gradient-to-b from-[#F4ECC2] via-[#BDB797] to-[#52544D] opacity-90 shadow-[0_-8px_28px_rgba(244,236,194,0.22)]"
        />

        {/* Center Rocket & Gold Digital Countdown */}
        <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex flex-col items-center justify-end">
          <motion.div
            animate={
              phase === 'flying'
                ? { y: -rocketLiftY, x: rocketDriftX, rotate: 24 }
                : { y: 0, x: 0, rotate: 0 }
            }
            transition={{ duration: 0.16 }}
            className="flex flex-col items-center"
          >
            <RocketCartoonSvg flying={phase === 'flying'} crashed={phase === 'result'} />
            {phase === 'flying' && (
              <span className="mt-0.5 rounded-full bg-sky-500/90 px-2 py-0.5 font-mono text-[10px] font-black text-white shadow">
                {multiplier.toFixed(2)}x
              </span>
            )}
          </motion.div>

          {phase === 'betting' ? (
            <div className="mt-0.5 text-center leading-none">
              <p className="font-mono text-[26px] font-black italic tracking-wider text-amber-300 tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                {String(countdown).padStart(2, '0')}s
              </p>
              <p className="mt-0.5 text-[11px] font-extrabold italic tracking-wide text-amber-300 drop-shadow">
                count down
              </p>
            </div>
          ) : (
            <div className="mt-1 text-center">
              <p
                className={`font-mono text-2xl font-black italic tabular-nums drop-shadow ${
                  phase === 'result' ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {multiplier.toFixed(2)}x
              </p>
              {cashedOutMult && (
                <p className="text-[10px] font-extrabold text-emerald-200">
                  Cashed @ {cashedOutMult.toFixed(2)}x
                </p>
              )}
            </div>
          )}
        </div>

        {/* Flying Side Mini Rocket Tag (when bet placed & flying) */}
        {phase === 'flying' && joinedBet > 0 && (
          <motion.div
            initial={{ x: -16, y: 12, opacity: 0 }}
            animate={{ x: 0, y: -Math.min(36, rocketLiftY * 0.35), opacity: 1 }}
            className="pointer-events-none absolute bottom-20 right-9 flex flex-col items-center"
          >
            <span className="mb-0.5 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
              {userName}
            </span>
            <div className="flex items-center gap-1 rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 px-2 py-0.5 shadow-lg">
              <span className="font-mono text-[10px] font-black text-rose-100">
                {formatCompactFuel(joinedBet)}
              </span>
            </div>
          </motion.div>
        )}

        {/* Bottom-right Speaker Toggle matching Screenshot 1 */}
        <button
          type="button"
          onClick={() => setSoundMuted((prev) => !prev)}
          aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
          className="absolute bottom-2.5 right-3 z-20 flex h-9 w-9 items-center justify-center rounded-xl bg-[#4D778B]/90 text-white shadow hover:bg-[#5C8AA0]"
        >
          {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>

        {/* Round Result Overlay */}
        <AnimatePresence>
          {phase === 'result' && roundResult && (
            <GameRoundResultOverlay
              roundNum={roundResult.settledRound}
              resultEmoji="🚀"
              resultLabel={`Crashed ${roundResult.crashPoint.toFixed(2)}x`}
              earnings={roundResult.prize}
              cost={roundResult.cost}
              userName={userName}
              userAvatar={userAvatar}
              userUid={userUid}
              ranking={ranking}
              roundBettors={(settledRoundBettors.length > 0
                ? settledRoundBettors
                : liveBetFeed.map((r) => ({
                    uid: r.uid,
                    name: r.label,
                    avatar: userAvatar || 'violet-rose',
                    bet: r.amount,
                    win: r.win,
                  }))
              ).map((b) => ({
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

      {/* History Strip (`his:` + chips + `ALL`) */}
      <div className="flex items-center justify-between gap-2 border-t border-white/5 bg-[#101D2A] px-3 pb-2 pt-2.5 text-[11px]">
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pt-2">
          <span className="shrink-0 font-mono text-slate-300">his:</span>
          {historyList.slice(0, 6).map((val, idx) => (
            <span
              key={`${idx}-${val}`}
              className={`relative shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                val >= 4
                  ? 'border-amber-400/75 bg-amber-500/15 text-amber-300'
                  : val >= 2
                    ? 'border-violet-400/70 bg-violet-500/15 text-violet-300'
                    : 'border-sky-400/55 bg-sky-500/10 text-sky-300'
              }`}
            >
              {idx === 0 && (
                <span className="absolute -right-1.5 -top-2.5 rounded-full bg-rose-500 px-1 text-[8px] font-black leading-tight text-white">
                  new
                </span>
              )}
              {val.toFixed(2)}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAllHistory((prev) => !prev)}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-extrabold transition-colors ${
            showAllHistory
              ? 'bg-sky-400 text-[#0B1522]'
              : 'bg-[#45677B] text-white hover:bg-[#527A91]'
          }`}
        >
          <PieChart className="h-3 w-3" />
          <span>ALL</span>
        </button>
      </div>

      {showAllHistory && (
        <div className="mx-3 mb-2 flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#0A131D] p-2">
          {historyList.map((val, idx) => (
            <span
              key={`all-${idx}-${val}`}
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                val >= 4
                  ? 'border-amber-400/70 bg-amber-500/15 text-amber-300'
                  : val >= 2
                    ? 'border-violet-400/65 bg-violet-500/15 text-violet-300'
                    : 'border-sky-400/50 bg-sky-500/10 text-sky-300'
              }`}
            >
              {val.toFixed(2)}x
            </span>
          ))}
        </div>
      )}

      {(roundBettors.length > 0 || recentWinners.length > 0) && (
        <div className="mx-3 mb-2">
          <GameWinnersStrip
            roundBettors={roundBettors}
            recentWinners={recentWinners}
            currentUid={userUid}
          />
        </div>
      )}

      {/* Bottom Fuel Deck matching Screenshot 1 */}
      <div className="border-t border-white/10 bg-[#101C28] px-3 pb-3 pt-2">
        {/* Hazard-Striped Fuel Gauge Bar */}
        <div className="flex items-center gap-1.5">
          <div
            className="flex h-8 flex-1 items-center justify-center gap-2 rounded-lg border border-amber-400/35 px-3"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #1E242B 0px, #1E242B 10px, #594316 10px, #594316 20px)',
            }}
          >
            <Fuel className="h-4 w-4 text-white drop-shadow" />
            <span className="font-mono text-sm font-black text-white tabular-nums drop-shadow">
              {joinedBet.toLocaleString()}
            </span>
          </div>
          {onOpenWallet && (
            <button
              type="button"
              onClick={onOpenWallet}
              aria-label="Add coins"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3F6B80] text-white hover:bg-[#4C7E96]"
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* 4 Colorful Shaped Fuel Canisters + Yellow AUTO SPEND */}
        <div className="mt-2.5 grid grid-cols-5 gap-2">
          {ROCKET_FUEL_CANS.map((can) => {
            const isSelected = selectedChip === can.value;
            return (
              <button
                key={can.label}
                type="button"
                disabled={phase !== 'betting' || coins < can.value}
                onClick={() => handleAddFuel(can.value)}
                className={`group relative flex h-12 flex-col items-center justify-end overflow-hidden rounded-xl bg-gradient-to-b ${can.bodyCls} pb-1.5 pt-2.5 font-mono text-[11px] font-black text-white shadow-md transition-transform active:scale-95 disabled:opacity-45 ${
                  isSelected ? 'ring-2 ring-white/90' : ''
                }`}
              >
                {/* Canister Top Spout/Handle */}
                <span
                  aria-hidden="true"
                  className={`absolute left-1.5 top-0 h-2 w-4 rounded-b-sm ${can.capCls} opacity-90`}
                />
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-0.5 h-1.5 w-3 rounded-full bg-black/25"
                />
                <span>{can.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setAutoSpend((prev) => !prev)}
            className={`flex h-12 flex-col items-center justify-center rounded-xl text-[10px] font-black leading-tight tracking-tight shadow-md transition-colors active:scale-95 ${
              autoSpend
                ? 'bg-emerald-400 text-[#0B1522] ring-2 ring-white'
                : 'bg-gradient-to-b from-[#FCE043] to-[#E9B914] text-[#452800]'
            }`}
          >
            <span>AUTO</span>
            <span>{autoSpend ? 'ON' : 'SPEND'}</span>
          </button>
        </div>

        {/* Bottom Auto-Esc & Cash Out Row */}
        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-slate-300">auto esc</span>
            <button
              type="button"
              role="switch"
              aria-checked={autoEscEnabled}
              onClick={() => setAutoEscEnabled((prev) => !prev)}
              className={`relative h-5 w-9 rounded-full transition-colors ${
                autoEscEnabled ? 'bg-emerald-400' : 'bg-slate-600'
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  autoEscEnabled ? 'left-4' : 'left-0.5'
                }`}
              />
            </button>

            <div className="flex items-center gap-1 rounded-full bg-[#09121B] px-1.5 py-0.5 font-mono text-xs text-white tabular-nums">
              <button
                type="button"
                onClick={() => setAutoEscTarget((v) => Math.max(1.1, Number((v - 0.1).toFixed(2))))}
                aria-label="Decrease auto escape multiplier"
                className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:text-white"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="min-w-[44px] text-center font-bold">
                {autoEscTarget.toFixed(2)}x
              </span>
              <button
                type="button"
                onClick={() => setAutoEscTarget((v) => Math.min(6.0, Number((v + 0.1).toFixed(2))))}
                aria-label="Increase auto escape multiplier"
                className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:text-white"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          {phase === 'flying' && joinedBet > 0 && !cashedOutMult ? (
            <button
              type="button"
              onClick={handleCashOut}
              className="min-h-[34px] rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 px-3 font-mono text-[11px] font-black text-[#08241C] shadow-md active:scale-95"
            >
              CASH OUT {Math.floor(joinedBet * multiplier).toLocaleString()}
            </button>
          ) : (
            <span className="font-mono text-[10px] font-semibold text-emerald-300/90 tabular-nums">
              Today Win: {todayWin.toLocaleString()}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
