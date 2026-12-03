import { AnimatePresence } from 'motion/react';
import { Coins, Dices, RotateCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  computeSyncedRemainingSeconds,
  seededRandom,
  useFirebaseGameRoom,
  WIN_BOOST_FACTOR,
} from '../../services/firebaseGames';
import { GameRankEntry } from '../../types';
import { GameRoundResultOverlay } from './GameRoundResultOverlay';
import { GameWinnersStrip } from './GameWinnersStrip';

export interface ArcadeCommonProps {
  coins: number;
  userUid?: string;
  userName: string;
  userAvatar?: string;
  ranking?: GameRankEntry[];
  onBalanceDelta: (delta: number) => void;
  onGamePlayed: () => void;
}

const BASE_CHIPS = [
  { label: '5K', value: 5_000 },
  { label: '50K', value: 50_000 },
  { label: '200K', value: 200_000 },
  { label: '1M', value: 1_000_000 },
];
const STAR_15M_CHIP = { label: '15M', value: 15_000_000 };

function formatShort(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (value >= 1_000) return `${Math.round(value / 1000)}K`;
  return value.toLocaleString();
}

interface WheelSlot {
  id: string;
  emoji: string;
  label: string;
  mult: number;
  weight: number;
}

function pickWeighted(items: WheelSlot[], roll = Math.random()): number {
  const total = items.reduce((sum, i) => sum + i.weight, 0);
  let r = roll * total;
  for (let i = 0; i < items.length; i += 1) {
    r -= items[i].weight;
    if (r <= 0) return i;
  }
  return 0;
}

/* ============================================================================
   1. GREEDY WHEEL ARCADE (Used by Delicious, Luck77, Coin turntable)
============================================================================ */
interface GreedyWheelConfig {
  title: string;
  subtitle: string;
  themeBg: string;
  accentText: string;
  slots: WheelSlot[];
}

const WHEEL_CONFIGS: Record<'delicious' | 'luck77' | 'turntable', GreedyWheelConfig> = {
  delicious: {
    title: 'Delicious Feast',
    subtitle: 'Pick dishes & win up to 40x',
    themeBg: 'from-[#4A1C16] via-[#2C1024] to-[#17091E]',
    accentText: 'text-amber-300',
    slots: [
      { id: 'pizza', emoji: '🍕', label: 'Pizza', mult: 5, weight: 30 },
      { id: 'burger', emoji: '🍔', label: 'Burger', mult: 5, weight: 28 },
      { id: 'fries', emoji: '🍟', label: 'Fries', mult: 5, weight: 24 },
      { id: 'taco', emoji: '🌮', label: 'Taco', mult: 10, weight: 9 },
      { id: 'cake', emoji: '🍰', label: 'Cake', mult: 15, weight: 5 },
      { id: 'steak', emoji: '🥩', label: 'Steak', mult: 25, weight: 2 },
      { id: 'lobster', emoji: '🦞', label: 'Lobster', mult: 35, weight: 1 },
      { id: 'roast', emoji: '🍗', label: 'Royal Feast', mult: 40, weight: 1 },
    ],
  },
  luck77: {
    title: 'Luck77 Spinner',
    subtitle: 'Triple 77 jackpot multipliers',
    themeBg: 'from-[#17306B] via-[#1C174E] to-[#10092B]',
    accentText: 'text-cyan-300',
    slots: [
      { id: 'cherry', emoji: '🍒', label: 'Cherry', mult: 5, weight: 32 },
      { id: 'lemon', emoji: '🍋', label: 'Lemon', mult: 5, weight: 28 },
      { id: 'bell', emoji: '🔔', label: 'Bell', mult: 10, weight: 16 },
      { id: 'clover', emoji: '🍀', label: 'Clover', mult: 12, weight: 11 },
      { id: 'bar', emoji: '🪙', label: 'Gold Bar', mult: 20, weight: 6 },
      { id: 'gem', emoji: '💎', label: 'Diamond', mult: 30, weight: 4 },
      { id: 'crown', emoji: '👑', label: 'Crown', mult: 50, weight: 2 },
      { id: 'seven', emoji: '7️⃣', label: 'Luck 77', mult: 77, weight: 1 },
    ],
  },
  turntable: {
    title: 'Coin Turntable',
    subtitle: 'Spin the golden multiplier wheel',
    themeBg: 'from-[#472509] via-[#2B1420] to-[#140A1E]',
    accentText: 'text-yellow-300',
    slots: [
      { id: 'x2', emoji: '🪙', label: 'Bronze', mult: 2, weight: 38 },
      { id: 'x3', emoji: '✨', label: 'Silver', mult: 3, weight: 26 },
      { id: 'x5', emoji: '🌟', label: 'Star', mult: 5, weight: 16 },
      { id: 'x10', emoji: '💰', label: 'Gold Pot', mult: 10, weight: 10 },
      { id: 'x15', emoji: '💠', label: 'Sapphire', mult: 15, weight: 5 },
      { id: 'x25', emoji: '👑', label: 'Royal', mult: 25, weight: 3 },
      { id: 'x50', emoji: '🏆', label: 'Trophy', mult: 50, weight: 1 },
      { id: 'x100', emoji: '💎', label: 'Mega 100x', mult: 100, weight: 1 },
    ],
  },
};

export function GreedyWheelGame({
  variant,
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
}: ArcadeCommonProps & { variant: 'delicious' | 'luck77' | 'turntable' }) {
  const cfg = WHEEL_CONFIGS[variant];
  const {
    isFirebaseLive,
    roundNum,
    history,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    todayWin,
    roundSeed,
    phaseStartedAtMs,
    isOnline,
    recordBet,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: variant,
    userUid,
    userName,
    userAvatar,
    defaultHistory: cfg.slots.slice(0, 6).map((s) => s.emoji),
  });

  const [selectedChip, setSelectedChip] = useState(5_000);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [phase, setPhase] = useState<'betting' | 'spinning' | 'result'>('betting');
  const [activeIdx, setActiveIdx] = useState(0);
  const [countdown, setCountdown] = useState(10);
  const [outcome, setOutcome] = useState<{
    slot: WheelSlot;
    prize: number;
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

  coinsRef.current = coins;
  roundSeedRef.current = roundSeed;
  isFirebaseLiveRef.current = isFirebaseLive;
  roundNumRef.current = roundNum;
  phaseStartedAtMsRef.current = phaseStartedAtMs;
  isOnlineRef.current = isOnline;

  useEffect(() => {
    betsRef.current = {};
    setBets({});
    setPhase('betting');
    setCountdown(10);
    setOutcome(null);
  }, [variant]);

  useEffect(() => {
    let timer: number | null = null;

    if (phase === 'betting') {
      setOutcome(null);
      let sec = computeSyncedRemainingSeconds(
        phaseStartedAtMsRef.current,
        10,
        isFirebaseLiveRef.current
      );
      setCountdown(sec);
      timer = window.setInterval(() => {
        sec -= 1;
        if (sec > 0) {
          setCountdown(sec);
        } else {
          if (timer) window.clearInterval(timer);
          setPhase('spinning');
        }
      }, 1000);
    } else if (phase === 'spinning') {
      const targetIdx = pickWeighted(
        cfg.slots,
        isFirebaseLiveRef.current ? roundSeedRef.current : Math.random()
      );
      const totalSteps = 16 + targetIdx;
      let step = 0;
      const tick = () => {
        step += 1;
        setActiveIdx(step % cfg.slots.length);
        if (step < totalSteps) {
          timer = window.setTimeout(tick, 60 + Math.floor((step / totalSteps) * 110));
        } else {
          const winSlot = cfg.slots[targetIdx];
          const staked = betsRef.current[winSlot.id] || 0;
          const totalPlaced = Object.values(betsRef.current).reduce((a, b) => a + b, 0);
          const prize = staked > 0 ? Math.floor(staked * winSlot.mult * WIN_BOOST_FACTOR) : 0;
          const settledRound = roundNumRef.current;

          if (prize > 0 && isOnlineRef.current && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
            onBalanceDelta(prize);
          }

          recordSettlement({
            expectedRoundNum: settledRound,
            resultToken: winSlot.emoji,
            advanceRound: true,
            clearPools: true,
            betAmount: totalPlaced,
            winAmount: prize,
            winLabel: `${winSlot.label} x${winSlot.mult}`,
          });

          setOutcome({ slot: winSlot, prize, cost: totalPlaced, settledRound });
          betsRef.current = {};
          setBets({});
          setPhase('result');
        }
      };
      tick();
    } else {
      timer = window.setTimeout(() => setPhase('betting'), 3000);
    }

    return () => {
      if (timer) {
        window.clearInterval(timer);
        window.clearTimeout(timer);
      }
    };
  }, [phase, variant]);

  const placeBet = (slotId: string) => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (phase !== 'betting' || coinsRef.current < selectedChip) return;
    const prevTotal = Object.values(betsRef.current).reduce((a, b) => a + b, 0);
    onBalanceDelta(-selectedChip);
    if (prevTotal === 0) onGamePlayed();
    recordBet(slotId, selectedChip, slotId);
    const next = { ...betsRef.current, [slotId]: (betsRef.current[slotId] || 0) + selectedChip };
    betsRef.current = next;
    setBets(next);
  };

  const chips = [...BASE_CHIPS, STAR_15M_CHIP];

  return (
    <div className="space-y-3">
      <div
        className={`relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b ${cfg.themeBg} p-3.5 shadow-xl`}
      >
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <div>
            <p className={`font-display text-sm font-black ${cfg.accentText}`}>{cfg.title}</p>
            <p className="text-[10px] text-slate-300">
              Round {roundNum} · {cfg.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-xl bg-black/40 px-2.5 py-1 font-mono text-xs font-black text-amber-300 tabular-nums">
              {phase === 'betting' ? `${countdown}s` : phase === 'spinning' ? 'SPIN' : 'WIN'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {cfg.slots.map((slot, idx) => {
            const myBet = bets[slot.id] || 0;
            const highlighted = phase !== 'betting' && activeIdx === idx;
            return (
              <button
                key={slot.id}
                type="button"
                disabled={phase !== 'betting'}
                onClick={() => placeBet(slot.id)}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border p-1.5 transition-all active:scale-95 ${
                  highlighted
                    ? 'border-amber-300 bg-amber-400/30 ring-2 ring-amber-300 shadow-lg'
                    : myBet > 0
                      ? 'border-pink-400 bg-pink-500/20'
                      : 'border-white/15 bg-black/30 hover:border-amber-300/60'
                }`}
              >
                <span className="text-2xl leading-none">{slot.emoji}</span>
                <span className="mt-1 truncate text-[10px] font-bold text-white">{slot.label}</span>
                <span className="font-mono text-[10px] font-black text-amber-300">
                  x{slot.mult}
                </span>
                {myBet > 0 && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[9px] font-black text-white shadow">
                    {formatShort(myBet)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto rounded-xl bg-black/30 px-2.5 py-1.5 text-[11px]">
          <span className="shrink-0 font-bold text-slate-300">Result</span>
          {history.slice(0, 8).map((e, i) => (
            <span key={i} className="shrink-0 text-base">
              {e}
            </span>
          ))}
        </div>

        <AnimatePresence>
          {phase === 'result' && outcome && (
            <GameRoundResultOverlay
              roundNum={outcome.settledRound}
              resultEmoji={outcome.slot.emoji}
              resultLabel={`${outcome.slot.label} x${outcome.slot.mult}`}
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

      <div className="grid grid-cols-5 gap-1.5">
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => setSelectedChip(c.value)}
            className={`min-h-[40px] rounded-xl font-mono text-xs font-black transition-transform active:scale-95 ${
              selectedChip === c.value
                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#120A24] ring-2 ring-white'
                : 'border border-white/15 bg-[#1B1238] text-white'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-white/10 bg-[#1B123A] px-3 py-2">
          <p className="text-[10px] text-slate-400">Mine</p>
          <p className="flex items-center gap-1 truncate font-mono text-xs font-bold text-amber-300 tabular-nums">
            <Coins className="h-3.5 w-3.5 shrink-0" />
            {coins.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#1B123A] px-3 py-2">
          <p className="text-[10px] text-slate-400">Today Win</p>
          <p className="truncate font-mono text-xs font-bold text-emerald-300 tabular-nums">
            {todayWin.toLocaleString()}
          </p>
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

/* ============================================================================
   2. TIGER VS DRAGON CARD DUEL
============================================================================ */
export function TigerVsDragonGame({
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
}: ArcadeCommonProps) {
  const {
    isFirebaseLive,
    roundNum,
    history,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    todayWin,
    roundSeed,
    phaseStartedAtMs,
    isOnline,
    recordBet,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: 'dragon_tiger',
    userUid,
    userName,
    userAvatar,
    defaultHistory: ['D', 'T', 'D', 'T', 'Tie'],
  });

  const [selectedChip, setSelectedChip] = useState(5_000);
  const [bets, setBets] = useState<{ dragon: number; tie: number; tiger: number }>({
    dragon: 0,
    tie: 0,
    tiger: 0,
  });
  const [phase, setPhase] = useState<'betting' | 'dealing' | 'result'>('betting');
  const [countdown, setCountdown] = useState(10);
  const [cards, setCards] = useState<{ dragon: number; tiger: number } | null>(null);
  const [resultText, setResultText] = useState('Place bet before system deals!');
  const [roundOverlay, setRoundOverlay] = useState<{
    roundNum: number;
    emoji: string;
    label: string;
    earnings: number;
    cost: number;
  } | null>(null);

  const betsRef = useRef(bets);
  const coinsRef = useRef(coins);
  const roundNumRef = useRef(roundNum);
  const roundSeedRef = useRef(roundSeed);
  const isFirebaseLiveRef = useRef(isFirebaseLive);
  const phaseStartedAtMsRef = useRef(phaseStartedAtMs);
  const isOnlineRef = useRef(isOnline);

  betsRef.current = bets;
  coinsRef.current = coins;
  roundNumRef.current = roundNum;
  roundSeedRef.current = roundSeed;
  isFirebaseLiveRef.current = isFirebaseLive;
  phaseStartedAtMsRef.current = phaseStartedAtMs;
  isOnlineRef.current = isOnline;

  useEffect(() => {
    let timer: number | null = null;
    if (phase === 'betting') {
      setRoundOverlay(null);
      let sec = computeSyncedRemainingSeconds(
        phaseStartedAtMsRef.current,
        10,
        isFirebaseLiveRef.current
      );
      setCountdown(sec);
      timer = window.setInterval(() => {
        sec -= 1;
        if (sec > 0) {
          setCountdown(sec);
        } else {
          if (timer) window.clearInterval(timer);
          setPhase('dealing');
        }
      }, 1000);
    } else if (phase === 'dealing') {
      timer = window.setTimeout(() => {
        const snapshotBets = betsRef.current;
        const totalStake = snapshotBets.dragon + snapshotBets.tie + snapshotBets.tiger;
        const settledRound = roundNumRef.current;

        const d = Math.floor((isFirebaseLiveRef.current ? roundSeedRef.current : Math.random()) * 13) + 1;
        const t =
          Math.floor(
            (isFirebaseLiveRef.current ? seededRandom(roundSeedRef.current, 1) : Math.random()) * 13
          ) + 1;
        setCards({ dragon: d, tiger: t });

        let win = 0;
        let tag: 'D' | 'T' | 'Tie' = 'Tie';
        let emoji = '🤝';
        let label = 'Tie';
        if (d > t) {
          tag = 'D';
          emoji = '🐉';
          label = 'Dragon Wins';
          win = Math.floor(snapshotBets.dragon * 2 * WIN_BOOST_FACTOR);
        } else if (t > d) {
          tag = 'T';
          emoji = '🐯';
          label = 'Tiger Wins';
          win = Math.floor(snapshotBets.tiger * 2 * WIN_BOOST_FACTOR);
        } else {
          tag = 'Tie';
          emoji = '🤝';
          label = 'Tie 8x';
          win = Math.floor(snapshotBets.tie * 8 * WIN_BOOST_FACTOR);
        }

        if (win > 0 && isOnlineRef.current && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
          onBalanceDelta(win);
          setResultText(`${userName} won +${win.toLocaleString()} Coins!`);
        } else if (win > 0) {
          setResultText(`${userName} won!`);
        } else {
          setResultText(tag === 'Tie' ? 'Tie Round!' : `${tag === 'D' ? 'Dragon' : 'Tiger'} Wins!`);
        }

        recordSettlement({
          expectedRoundNum: settledRound,
          resultToken: tag,
          advanceRound: true,
          clearPools: true,
          betAmount: totalStake,
          winAmount: win,
          winLabel: label,
        });

        setRoundOverlay({
          roundNum: settledRound,
          emoji,
          label,
          earnings: win,
          cost: totalStake,
        });
        betsRef.current = { dragon: 0, tie: 0, tiger: 0 };
        setBets({ dragon: 0, tie: 0, tiger: 0 });
        setPhase('result');
      }, 700);
    } else {
      timer = window.setTimeout(() => {
        setPhase('betting');
      }, 3000);
    }

    return () => {
      if (timer) {
        window.clearInterval(timer);
        window.clearTimeout(timer);
      }
    };
  }, [phase]);

  const cardLabel = (r: number) =>
    r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r);

  const placeAndDeal = (side: 'dragon' | 'tie' | 'tiger') => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (phase !== 'betting' || coinsRef.current < selectedChip) return;
    const prevTotal = betsRef.current.dragon + betsRef.current.tie + betsRef.current.tiger;
    onBalanceDelta(-selectedChip);
    if (prevTotal === 0) onGamePlayed();
    recordBet(side, selectedChip, side);
    setBets((prev) => ({ ...prev, [side]: prev[side] + selectedChip }));
  };

  const chips = [...BASE_CHIPS, STAR_15M_CHIP];

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl border border-amber-400/30 bg-gradient-to-b from-[#3E131D] via-[#221030] to-[#130B24] p-3.5 shadow-xl">
        <div className="mb-3 flex items-center justify-between text-xs">
          <div>
            <span className="font-display text-sm font-black text-amber-300">Tiger vs Dragon</span>
            <p className="font-mono text-[10px] text-amber-200/75 tabular-nums">
              Round {roundNum} ·{' '}
              <span className="text-yellow-300">
                {phase === 'betting' ? `${countdown}s` : phase === 'dealing' ? 'DEAL' : 'RESULT'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-1">
            {history.slice(0, 6).map((h, i) => (
              <span
                key={i}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-black ${
                  h === 'D'
                    ? 'bg-rose-500/30 text-rose-200'
                    : h === 'T'
                      ? 'bg-amber-500/30 text-amber-200'
                      : 'bg-emerald-500/30 text-emerald-200'
                }`}
              >
                {h}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col items-center rounded-2xl border border-rose-400/30 bg-black/30 p-3">
            <span className="text-xs font-extrabold text-rose-300">🐉 DRAGON</span>
            <div className="mt-2 flex h-16 w-12 items-center justify-center rounded-xl border border-white/20 bg-white font-mono text-2xl font-black text-rose-600 shadow">
              {cards ? cardLabel(cards.dragon) : '?'}
            </div>
          </div>
          <div className="flex flex-col items-center rounded-2xl border border-amber-400/30 bg-black/30 p-3">
            <span className="text-xs font-extrabold text-amber-300">🐯 TIGER</span>
            <div className="mt-2 flex h-16 w-12 items-center justify-center rounded-xl border border-white/20 bg-white font-mono text-2xl font-black text-amber-600 shadow">
              {cards ? cardLabel(cards.tiger) : '?'}
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={phase !== 'betting' || coins < selectedChip}
            onClick={() => placeAndDeal('dragon')}
            className="flex min-h-[50px] flex-col items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/15 p-2 active:scale-95 disabled:opacity-60"
          >
            <span className="text-xs font-bold text-rose-200">Dragon 2x</span>
            <span className="font-mono text-[11px] font-black text-amber-300">
              {bets.dragon > 0 ? formatShort(bets.dragon) : 'Tap'}
            </span>
          </button>
          <button
            type="button"
            disabled={phase !== 'betting' || coins < selectedChip}
            onClick={() => placeAndDeal('tie')}
            className="flex min-h-[50px] flex-col items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-2 active:scale-95 disabled:opacity-60"
          >
            <span className="text-xs font-bold text-emerald-200">Tie 8x</span>
            <span className="font-mono text-[11px] font-black text-amber-300">
              {bets.tie > 0 ? formatShort(bets.tie) : 'Tap'}
            </span>
          </button>
          <button
            type="button"
            disabled={phase !== 'betting' || coins < selectedChip}
            onClick={() => placeAndDeal('tiger')}
            className="flex min-h-[50px] flex-col items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 p-2 active:scale-95 disabled:opacity-60"
          >
            <span className="text-xs font-bold text-amber-200">Tiger 2x</span>
            <span className="font-mono text-[11px] font-black text-amber-300">
              {bets.tiger > 0 ? formatShort(bets.tiger) : 'Tap'}
            </span>
          </button>
        </div>

        <p className="mt-2.5 rounded-xl bg-black/40 px-3 py-1.5 text-center text-xs font-bold text-amber-300">
          {phase === 'betting'
            ? `Betting open (${countdown}s) — System deals automatically`
            : resultText}
        </p>

        <AnimatePresence>
          {roundOverlay && (
            <GameRoundResultOverlay
              roundNum={roundOverlay.roundNum}
              resultEmoji={roundOverlay.emoji}
              resultLabel={roundOverlay.label}
              earnings={roundOverlay.earnings}
              cost={roundOverlay.cost}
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

      <div className="grid grid-cols-5 gap-1.5">
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => setSelectedChip(c.value)}
            className={`min-h-[38px] rounded-xl font-mono text-xs font-black ${
              selectedChip === c.value
                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#120A24]'
                : 'border border-white/15 bg-[#1B1238] text-white'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-white/10 bg-[#1B123A] px-3 py-2 text-xs">
          <span className="text-[10px] text-slate-400">Mine</span>
          <p className="font-mono font-bold text-amber-300 tabular-nums">{coins.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#1B123A] px-3 py-2 text-xs">
          <span className="text-[10px] text-slate-400">Today Win</span>
          <p className="font-mono font-bold text-emerald-300 tabular-nums">
            {todayWin.toLocaleString()}
          </p>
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

/* ============================================================================
   3. TAP-TO-OPEN TREASURE GAMES (Greedy Box, Smash Egg, Lucky Bag)
============================================================================ */
const MYSTERY_CFG = {
  greedy_box: {
    title: 'Greedy Box',
    subtitle: 'Tap a treasure chest to win Coins!',
    icon: '🧰',
    openIcon: '💰',
    emptyIcon: '💨',
    count: 6,
    multipliers: [0, 0.5, 1, 1.5, 3, 5],
  },
  smash_egg: {
    title: 'Smash Egg',
    subtitle: 'Crack a golden egg for up to 8x Coins!',
    icon: '🥚',
    openIcon: '🐣',
    emptyIcon: '💥',
    count: 6,
    multipliers: [0, 0.5, 1, 1.5, 3, 8],
  },
  lucky_bag: {
    title: 'Lucky Bag',
    subtitle: 'Pick a lucky pouch to win Coins!',
    icon: '🧧',
    openIcon: '💎',
    emptyIcon: '🪙',
    count: 6,
    multipliers: [0, 0.5, 1, 2, 3, 6],
  },
};

export function MysteryPickGame({
  variant,
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
}: ArcadeCommonProps & { variant: 'greedy_box' | 'smash_egg' | 'lucky_bag' }) {
  const cfg = MYSTERY_CFG[variant];
  const {
    isFirebaseLive,
    roundNum,
    history,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    todayWin,
    roundSeed,
    isOnline,
    recordBet,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: variant,
    userUid,
    userName,
    userAvatar,
  });

  const [selectedChip, setSelectedChip] = useState(5_000);
  const [revealed, setRevealed] = useState<Array<number | null>>(Array(cfg.count).fill(null));
  const [statusMsg, setStatusMsg] = useState('Choose chip & tap any item!');
  const [roundOverlay, setRoundOverlay] = useState<{
    roundNum: number;
    emoji: string;
    label: string;
    earnings: number;
    cost: number;
  } | null>(null);

  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setRevealed(Array(cfg.count).fill(null));
    setStatusMsg('Choose chip & tap any item!');
    setRoundOverlay(null);
    return () => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, [variant, cfg.count]);

  const handlePick = (idx: number) => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      setStatusMsg('Net off hai! Internet on karein.');
      return;
    }
    if (coins < selectedChip) {
      setStatusMsg('Not enough coins for selected chip.');
      return;
    }
    const settledRound = roundNum;
    onBalanceDelta(-selectedChip);
    onGamePlayed();
    recordBet('pick', selectedChip, cfg.title);

    const pool = [...cfg.multipliers];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const rnd = isFirebaseLive ? seededRandom(roundSeed, i + idx) : Math.random();
      const j = Math.floor(rnd * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const mult = pool[idx];
    const payout = Math.floor(selectedChip * mult);
    const resultEmoji = payout > 0 ? cfg.openIcon : cfg.emptyIcon;
    if (payout > 0) {
      onBalanceDelta(payout);
      setStatusMsg(`Won +${payout.toLocaleString()} Coins (${mult}x)!`);
    } else {
      setStatusMsg('Empty box! Tap another to try again.');
    }

    recordSettlement({
      expectedRoundNum: settledRound,
      resultToken: resultEmoji,
      advanceRound: true,
      clearPools: true,
      betAmount: selectedChip,
      winAmount: payout,
      winLabel: `${cfg.title} ${mult}x`,
    });

    setRevealed(pool);
    setRoundOverlay({
      roundNum: settledRound,
      emoji: resultEmoji,
      label: `${cfg.title} (${mult}x)`,
      earnings: payout,
      cost: selectedChip,
    });

    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      setRevealed(Array(cfg.count).fill(null));
      setRoundOverlay(null);
    }, 2800);
  };

  const chips = [...BASE_CHIPS, STAR_15M_CHIP];

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl border border-amber-400/30 bg-gradient-to-b from-[#3E1D63] via-[#261245] to-[#160A2B] p-3.5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-display text-sm font-black text-amber-300">
              {cfg.title} · #{roundNum}
            </h3>
            <p className="text-[11px] text-slate-300">{cfg.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setRevealed(Array(cfg.count).fill(null));
              setRoundOverlay(null);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-amber-200 hover:bg-white/20"
            aria-label="Reset board"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {Array.from({ length: cfg.count }).map((_, idx) => {
            const val = revealed[idx];
            const isOpen = val !== null;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handlePick(idx)}
                className={`flex aspect-square flex-col items-center justify-center rounded-2xl border p-2 transition-transform active:scale-95 ${
                  isOpen
                    ? val && val > 0
                      ? 'border-amber-300 bg-amber-400/20'
                      : 'border-white/15 bg-black/40 opacity-75'
                    : 'border-violet-400/35 bg-[#1B103D] hover:border-amber-300'
                }`}
              >
                <span className="text-3xl leading-none">
                  {isOpen ? (val && val > 0 ? cfg.openIcon : cfg.emptyIcon) : cfg.icon}
                </span>
                <span className="mt-1.5 font-mono text-xs font-black text-amber-300">
                  {isOpen ? `${val}x` : formatShort(selectedChip)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto rounded-xl bg-black/30 px-2.5 py-1.5 text-[11px]">
          <span className="shrink-0 font-bold text-slate-300">
            Result{isFirebaseLive ? ' · Live' : ''}
          </span>
          {history.slice(0, 8).map((e, i) => (
            <span key={i} className="shrink-0 text-base">
              {e}
            </span>
          ))}
        </div>

        <p className="mt-2 rounded-xl bg-black/35 px-3 py-1.5 text-center text-xs font-bold text-amber-200">
          {statusMsg}
        </p>

        <AnimatePresence>
          {roundOverlay && (
            <GameRoundResultOverlay
              roundNum={roundOverlay.roundNum}
              resultEmoji={roundOverlay.emoji}
              resultLabel={roundOverlay.label}
              earnings={roundOverlay.earnings}
              cost={roundOverlay.cost}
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

      <div className="grid grid-cols-5 gap-1.5">
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => setSelectedChip(c.value)}
            className={`min-h-[38px] rounded-xl font-mono text-xs font-black ${
              selectedChip === c.value
                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#120A24]'
                : 'border border-white/15 bg-[#1B1238] text-white'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-2xl border border-white/10 bg-[#1B123A] px-3 py-2">
          <span className="text-[10px] text-slate-400">Mine</span>
          <p className="font-mono font-bold text-amber-300 tabular-nums">{coins.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#1B123A] px-3 py-2">
          <span className="text-[10px] text-slate-400">Today Win</span>
          <p className="font-mono font-bold text-emerald-300 tabular-nums">
            {todayWin.toLocaleString()}
          </p>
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

/* ============================================================================
   4. LUDO QUICK DICE RACE
============================================================================ */
export function LudoQuickGame({
  coins,
  userUid,
  userName,
  userAvatar,
  ranking,
  onBalanceDelta,
  onGamePlayed,
}: ArcadeCommonProps) {
  const {
    isFirebaseLive,
    roundNum,
    history,
    roundBettors,
    settledRoundBettors,
    recentWinners,
    todayWin,
    roundSeed,
    isOnline,
    recordBet,
    recordSettlement,
  } = useFirebaseGameRoom({
    gameId: 'ludo',
    userUid,
    userName,
    userAvatar,
  });

  const [stake, setStake] = useState(5_000);
  const [inMatch, setInMatch] = useState(false);
  const [playerPos, setPlayerPos] = useState(0);
  const [botPos, setBotPos] = useState(0);
  const [diceVal, setDiceVal] = useState(6);
  const [botDiceVal, setBotDiceVal] = useState(1);
  const [turn, setTurn] = useState<'player' | 'bot' | 'over'>('player');
  const [statusMsg, setStatusMsg] = useState('Tap Start Race (2x Win) to roll!');
  const [roundOverlay, setRoundOverlay] = useState<{
    roundNum: number;
    emoji: string;
    label: string;
    earnings: number;
    cost: number;
  } | null>(null);

  const activeStakeRef = useRef(5_000);
  const activeRoundRef = useRef(roundNum);
  const rollStepRef = useRef(0);
  const overlayTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (overlayTimerRef.current) window.clearTimeout(overlayTimerRef.current);
    };
  }, []);

  const GOAL = 18;

  const showOverlay = (payload: {
    roundNum: number;
    emoji: string;
    label: string;
    earnings: number;
    cost: number;
  }) => {
    setRoundOverlay(payload);
    if (overlayTimerRef.current) window.clearTimeout(overlayTimerRef.current);
    overlayTimerRef.current = window.setTimeout(() => {
      setRoundOverlay(null);
    }, 3000);
  };

  const startRace = () => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      setStatusMsg('Net off hai! Internet on karein.');
      return;
    }
    if (inMatch || coins < stake) return;
    activeStakeRef.current = stake;
    activeRoundRef.current = roundNum;
    rollStepRef.current = 0;
    onBalanceDelta(-stake);
    onGamePlayed();
    recordBet('race', stake, 'LUDO Race');
    setRoundOverlay(null);
    setPlayerPos(0);
    setBotPos(0);
    setTurn('player');
    setInMatch(true);
    setStatusMsg('Your turn! Roll the dice.');
  };

  const rollDice = () => {
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    if (!inMatch || turn !== 'player') return;
    rollStepRef.current += 1;
    const rnd = isFirebaseLive ? seededRandom(roundSeed, rollStepRef.current) : Math.random();
    const roll = Math.floor(rnd * 6) + 1;
    setDiceVal(roll);
    const nextPos = Math.min(GOAL, playerPos + roll);
    setPlayerPos(nextPos);

    if (nextPos >= GOAL) {
      const prize = Math.floor(activeStakeRef.current * 2 * WIN_BOOST_FACTOR);
      if (isOnline && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        onBalanceDelta(prize);
      }
      setTurn('over');
      setInMatch(false);
      setStatusMsg(`${userName} reached Home first! +${prize.toLocaleString()} Coins!`);
      recordSettlement({
        expectedRoundNum: activeRoundRef.current,
        resultToken: `🎲${roll}`,
        advanceRound: true,
        clearPools: true,
        betAmount: activeStakeRef.current,
        winAmount: prize,
        winLabel: 'LUDO Win 2x',
      });
      showOverlay({
        roundNum: activeRoundRef.current,
        emoji: '🏆',
        label: 'LUDO Race Victory',
        earnings: prize,
        cost: activeStakeRef.current,
      });
      return;
    }

    if (roll === 6) {
      setStatusMsg('Rolled 6! Bonus roll for you!');
      return;
    }

    setTurn('bot');
    setStatusMsg('Opponent rolling...');
    window.setTimeout(() => {
      const bRoll = Math.floor(Math.random() * 6) + 1;
      setBotDiceVal(bRoll);
      setBotPos((prev) => {
        const nextBot = Math.min(GOAL, prev + bRoll);
        if (nextBot >= GOAL) {
          setTurn('over');
          setInMatch(false);
          setStatusMsg('Opponent finished first! Tap Start Race to play again.');
          recordSettlement({
            expectedRoundNum: activeRoundRef.current,
            resultToken: `🤖${bRoll}`,
            advanceRound: true,
            clearPools: true,
            betAmount: activeStakeRef.current,
            winAmount: 0,
            winLabel: 'LUDO Bot Win',
          });
          showOverlay({
            roundNum: activeRoundRef.current,
            emoji: '🎲',
            label: 'Opponent Finished First',
            earnings: 0,
            cost: activeStakeRef.current,
          });
        } else {
          setTurn('player');
          setStatusMsg(`Bot rolled ${bRoll}. Your turn!`);
        }
        return nextBot;
      });
    }, 600);
  };

  const chips = [...BASE_CHIPS, STAR_15M_CHIP];

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl border border-emerald-400/30 bg-gradient-to-b from-[#17415C] via-[#17284E] to-[#121230] p-3.5 shadow-xl">
        <div className="mb-3 flex items-center justify-between text-xs">
          <div>
            <span className="font-display text-sm font-black text-white">LUDO Quick Race</span>
            <p className="font-mono text-[10px] text-sky-200/75 tabular-nums">Round {roundNum}</p>
          </div>
          <span className="rounded-xl bg-amber-400/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
            Win 2x
          </span>
        </div>

        {/* Visual Ludo Track */}
        <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/30 p-3">
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold">
              <span className="text-sky-300">🔵 {userName}</span>
              <span className="font-mono text-sky-200">
                {playerPos}/{GOAL}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-300"
                style={{ width: `${(playerPos / GOAL) * 100}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold">
              <span className="text-rose-300">🔴 Party Bot</span>
              <span className="font-mono text-rose-200">
                {botPos}/{GOAL}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300"
                style={{ width: `${(botPos / GOAL) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Dice Readout */}
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-black/35 px-4 py-2.5">
          <div className="text-center">
            <p className="text-[10px] text-sky-300">Your Dice</p>
            <p className="font-mono text-2xl font-black text-white">{diceVal}</p>
          </div>
          {inMatch ? (
            <button
              type="button"
              disabled={turn !== 'player'}
              onClick={rollDice}
              className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 text-xs font-black text-[#120A24] shadow-lg active:scale-95 disabled:opacity-50"
            >
              <Dices className="h-4 w-4" />
              <span>{turn === 'player' ? 'Roll Dice' : 'Bot Turn...'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={coins < stake}
              onClick={startRace}
              className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 text-xs font-black text-white shadow-lg active:scale-95 disabled:opacity-50"
            >
              <Dices className="h-4 w-4" />
              <span>Start ({formatShort(stake)})</span>
            </button>
          )}
          <div className="text-center">
            <p className="text-[10px] text-rose-300">Bot Dice</p>
            <p className="font-mono text-2xl font-black text-white">{botDiceVal}</p>
          </div>
        </div>

        <p className="mt-2.5 text-center text-xs font-semibold text-amber-200">{statusMsg}</p>

        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto rounded-xl bg-black/30 px-2.5 py-1 text-[11px]">
          <span className="shrink-0 font-bold text-sky-200">
            History{isFirebaseLive ? ' · Live' : ''}
          </span>
          {history.slice(0, 8).map((tok, i) => (
            <span key={`${tok}-${i}`} className="shrink-0 font-mono font-bold text-white">
              {tok}
            </span>
          ))}
        </div>

        <AnimatePresence>
          {roundOverlay && (
            <GameRoundResultOverlay
              roundNum={roundOverlay.roundNum}
              resultEmoji={roundOverlay.emoji}
              resultLabel={roundOverlay.label}
              earnings={roundOverlay.earnings}
              cost={roundOverlay.cost}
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

      {!inMatch && (
        <div className="grid grid-cols-5 gap-1.5">
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => setStake(c.value)}
              className={`min-h-[38px] rounded-xl font-mono text-xs font-black ${
                stake === c.value
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#120A24]'
                  : 'border border-white/15 bg-[#1B1238] text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-2xl border border-white/10 bg-[#1B123A] px-3 py-2">
          <span className="text-[10px] text-slate-400">Mine</span>
          <p className="font-mono font-bold text-amber-300 tabular-nums">{coins.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#1B123A] px-3 py-2">
          <span className="text-[10px] text-slate-400">Today Win</span>
          <p className="font-mono font-bold text-emerald-300 tabular-nums">
            {todayWin.toLocaleString()}
          </p>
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
