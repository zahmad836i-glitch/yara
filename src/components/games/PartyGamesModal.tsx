import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Clock,
  Coins,
  Crown,
  Gamepad2,
  Gem,
  HelpCircle,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import gameArenaHeroBg from '../../assets/images/yami_star_arena_banner_1795751996056.jpg';
import { GameHistoryEntry, GameRankEntry } from '../../types';
import { AvatarBadge } from '../AvatarBadge';
import { BountyRacingGame } from './BountyRacingGame';
import {
  GreedyWheelGame,
  LudoQuickGame,
  MysteryPickGame,
  TigerVsDragonGame,
} from './CasualArcadeGames';
import { DeliciousWheelGame } from './DeliciousWheelGame';
import { FruitPartyGame } from './FruitPartyGame';
import { GameRankingList } from './GameRankingList';
import { GatesOfOlympusGame } from './GatesOfOlympusGame';
import { Luck77WheelGame } from './Luck77WheelGame';
import { RocketGame } from './RocketGame';
import { TeenPattiGame } from './TeenPattiGame';
import { TreasureChestGame } from './TreasureChestGame';

export type GameId =
  | 'hub'
  | 'delicious'
  | 'luck77'
  | 'fruit'
  | 'racing'
  | 'rocket'
  | 'olympus'
  | 'dragon_tiger'
  | 'greedy_box'
  | 'teenpatti'
  | 'ludo'
  | 'turntable'
  | 'smash_egg'
  | 'lucky_bag';

type GameCategory = 'all' | 'greedy' | 'slots' | 'teenpatti';

interface GameTileConfig {
  id: Exclude<GameId, 'hub'>;
  title: string;
  category: Exclude<GameCategory, 'all'>;
  emoji: string;
  accent: string;
  tag?: string;
}

const MAIN_GAME_TILES: GameTileConfig[] = [
  {
    id: 'delicious',
    title: 'Delicious',
    category: 'greedy',
    emoji: '🍕',
    accent: 'from-rose-500 via-orange-500 to-amber-400',
    tag: '45x',
  },
  {
    id: 'luck77',
    title: 'Luck77',
    category: 'slots',
    emoji: '7️⃣',
    accent: 'from-sky-500 via-indigo-600 to-violet-700',
    tag: '8x',
  },
  {
    id: 'greedy_box',
    title: 'Treasure Chest',
    category: 'greedy',
    emoji: '🧰',
    accent: 'from-amber-400 via-yellow-500 to-orange-600',
    tag: '45x',
  },
  {
    id: 'fruit',
    title: 'Fruit Party',
    category: 'greedy',
    emoji: '🍒',
    accent: 'from-fuchsia-500 via-purple-600 to-indigo-700',
    tag: '40x',
  },
  {
    id: 'racing',
    title: 'Bounty Racing',
    category: 'greedy',
    emoji: '🏎️',
    accent: 'from-blue-600 via-rose-500 to-amber-500',
    tag: '100x',
  },
  {
    id: 'rocket',
    title: 'Rocket',
    category: 'greedy',
    emoji: '🚀',
    accent: 'from-slate-800 via-indigo-900 to-amber-600',
    tag: 'LIVE',
  },
  {
    id: 'olympus',
    title: 'GatesOfOlympus',
    category: 'slots',
    emoji: '⚡',
    accent: 'from-indigo-600 via-purple-700 to-amber-500',
    tag: '10x',
  },
  {
    id: 'dragon_tiger',
    title: 'Tiger vs Dragon',
    category: 'teenpatti',
    emoji: '🐯',
    accent: 'from-amber-500 via-orange-600 to-rose-600',
    tag: '8x',
  },
  {
    id: 'teenpatti',
    title: 'Teen Patti',
    category: 'teenpatti',
    emoji: '🃏',
    accent: 'from-emerald-600 via-teal-700 to-slate-900',
    tag: '5x',
  },
];

const DOCK_GAME_TILES: Array<{
  id: Exclude<GameId, 'hub'>;
  title: string;
  emoji: string;
  accent: string;
}> = [
  {
    id: 'ludo',
    title: 'LUDO',
    emoji: '🎲',
    accent: 'from-sky-400 to-indigo-600',
  },
  {
    id: 'turntable',
    title: 'Coin turntable',
    emoji: '🎡',
    accent: 'from-rose-500 to-amber-500',
  },
  {
    id: 'smash_egg',
    title: 'Smash Egg',
    emoji: '🥚',
    accent: 'from-amber-300 to-orange-600',
  },
  {
    id: 'lucky_bag',
    title: 'Lucky Bag',
    emoji: '🧧',
    accent: 'from-yellow-400 to-rose-600',
  },
];

const GAME_TITLES: Record<Exclude<GameId, 'hub'>, string> = {
  delicious: 'Delicious',
  luck77: 'Luck77',
  fruit: 'Fruit Party',
  racing: 'Bounty Racing',
  rocket: 'ROCKET',
  olympus: 'GatesOfOlympus',
  dragon_tiger: 'Tiger vs Dragon',
  greedy_box: 'Treasure Chest',
  teenpatti: 'Teen Patti',
  ludo: 'LUDO',
  turntable: 'Coin turntable',
  smash_egg: 'Smash Egg',
  lucky_bag: 'Lucky Bag',
};

const GAME_META: Record<Exclude<GameId, 'hub'>, { emoji: string; accent: string }> = {
  delicious: { emoji: '🍕', accent: 'from-rose-500 via-orange-500 to-amber-400' },
  luck77: { emoji: '7️⃣', accent: 'from-sky-500 via-indigo-600 to-violet-700' },
  greedy_box: { emoji: '🧰', accent: 'from-amber-400 via-yellow-500 to-orange-600' },
  fruit: { emoji: '🍒', accent: 'from-fuchsia-500 via-purple-600 to-indigo-700' },
  racing: { emoji: '🏎️', accent: 'from-blue-600 via-rose-500 to-amber-500' },
  rocket: { emoji: '🚀', accent: 'from-slate-800 via-indigo-900 to-amber-600' },
  olympus: { emoji: '⚡', accent: 'from-indigo-600 via-purple-700 to-amber-500' },
  dragon_tiger: { emoji: '🐯', accent: 'from-amber-500 via-orange-600 to-rose-600' },
  teenpatti: { emoji: '🃏', accent: 'from-emerald-600 via-teal-700 to-slate-900' },
  ludo: { emoji: '🎲', accent: 'from-sky-400 to-indigo-600' },
  turntable: { emoji: '🎡', accent: 'from-rose-500 to-amber-500' },
  smash_egg: { emoji: '🥚', accent: 'from-amber-300 to-orange-600' },
  lucky_bag: { emoji: '🧧', accent: 'from-yellow-400 to-rose-600' },
};

function formatRankScoreM(amount: number): string {
  if (amount <= 0) return '0';
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(2)} M`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(1)} K`;
  return amount.toLocaleString();
}

function getWeeklyResetCountdown(): {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
} {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun .. 6=Sat
  const daysUntilSundayEnd = (7 - dayOfWeek) % 7;
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilSundayEnd,
    23,
    59,
    59,
    999
  );
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return {
    days: String(d).padStart(2, '0'),
    hours: String(h).padStart(2, '0'),
    minutes: String(m).padStart(2, '0'),
    seconds: String(s).padStart(2, '0'),
  };
}

interface PartyGamesModalProps {
  isOpen: boolean;
  initialGame?: GameId;
  isOnline?: boolean;
  coins: number;
  diamonds?: number;
  gems?: number;
  userLevel?: number;
  userUid?: string;
  userName: string;
  userAvatar?: string;
  ranking: GameRankEntry[];
  gameHistory?: GameHistoryEntry[];
  onClose: () => void;
  onBalanceDelta: (delta: number) => void;
  onExchangeGems?: (gemUnits: number) => { ok: boolean; message: string };
  onGamePlayed: () => void;
  onRecordWin: (gameName: string, winAmount: number) => void;
  onOpenWallet?: () => void;
}

export function PartyGamesModal({
  isOpen,
  initialGame = 'hub',
  isOnline = true,
  coins,
  diamonds = 0,
  gems = 0,
  userLevel = 1,
  userUid,
  userName,
  userAvatar = 'violet-rose',
  ranking,
  gameHistory = [],
  onClose,
  onBalanceDelta,
  onExchangeGems,
  onGamePlayed,
  onRecordWin,
  onOpenWallet,
}: PartyGamesModalProps) {
  const [activeGame, setActiveGame] = useState<GameId>(initialGame);
  const [previewRankingGame, setPreviewRankingGame] = useState<Exclude<GameId, 'hub'> | null>(
    null
  );
  const [category, setCategory] = useState<GameCategory>('all');
  const [showRanking, setShowRanking] = useState(false);
  const [historyTab, setHistoryTab] = useState<'leaderboard' | 'history'>('leaderboard');
  const [showHelp, setShowHelp] = useState(false);
  const [gemFeedback, setGemFeedback] = useState<string | null>(null);
  const [countdownParts, setCountdownParts] = useState(() => getWeeklyResetCountdown());
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const effectiveOnline = isOnline && browserOnline;

  useEffect(() => {
    if (isOpen) {
      if (initialGame !== 'hub') {
        setPreviewRankingGame(initialGame);
        setActiveGame('hub');
      } else {
        setPreviewRankingGame(null);
        setActiveGame('hub');
      }
      setShowRanking(false);
      setShowHelp(false);
      setGemFeedback(null);
    }
  }, [isOpen, initialGame]);

  useEffect(() => {
    if (!effectiveOnline) {
      setActiveGame('hub');
      setPreviewRankingGame(null);
    }
  }, [effectiveOnline]);

  useEffect(() => {
    if (!isOpen || !previewRankingGame) return;
    setCountdownParts(getWeeklyResetCountdown());
    const id = window.setInterval(() => {
      setCountdownParts(getWeeklyResetCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, previewRankingGame]);

  const handleGameBalanceDelta = (delta: number) => {
    if (!effectiveOnline) return;
    onBalanceDelta(delta);
    if (delta > 0 && activeGame !== 'hub') {
      onRecordWin(GAME_TITLES[activeGame], delta);
    }
  };

  const handleQuickExchange2M = () => {
    if (!effectiveOnline) {
      setGemFeedback('Net off hai! Coins exchange karne ke liye internet on karein.');
      window.setTimeout(() => setGemFeedback(null), 2600);
      return;
    }
    if (!onExchangeGems) {
      if (onOpenWallet) {
        onClose();
        onOpenWallet();
      }
      return;
    }
    const res = onExchangeGems(2_000_000);
    setGemFeedback(res.message);
    window.setTimeout(() => setGemFeedback(null), 2600);
  };

  const filteredMainTiles =
    category === 'all'
      ? MAIN_GAME_TILES
      : MAIN_GAME_TILES.filter((tile) => tile.category === category);

  const playerTierTitle =
    userLevel >= 20
      ? 'Royal Player'
      : userLevel >= 10
        ? 'Gold Player'
        : userLevel >= 5
          ? 'Silver Player'
          : 'Iron Player';

  const sortedRanking = [...ranking].sort((a, b) => b.totalWon - a.totalWon);

  const resolveEntryLevel = (entry: GameRankEntry) => {
    if (userUid && entry.uid === userUid) return Math.max(0, userLevel);
    return Math.max(1, Math.min(40, Math.floor(entry.winsCount)));
  };

  const renderPrePlayRankings = (gameId: Exclude<GameId, 'hub'>) => {
    const meta = GAME_META[gameId];
    const title = GAME_TITLES[gameId];
    const top1 = sortedRanking[0] ?? null;
    const top2 = sortedRanking[1] ?? null;
    const top3 = sortedRanking[2] ?? null;
    const rest = sortedRanking.slice(3, 12);

    const renderPodiumCard = (
      entry: GameRankEntry | null,
      place: 1 | 2 | 3,
      frameCls: string,
      badgeCls: string,
      elevated: boolean
    ) => (
      <div className={`flex flex-col items-center text-center ${elevated ? '-mt-4' : 'mt-3'}`}>
        {/* Ornate Winged Frame Avatar */}
        <div className="relative flex items-center justify-center">
          <div
            className={`relative rounded-full p-1 shadow-xl ${frameCls} ${
              place === 1 ? 'ring-2 ring-yellow-200' : 'ring-1 ring-white/60'
            }`}
          >
            {entry ? (
              <AvatarBadge name={entry.name} avatarId={entry.avatar} size={place === 1 ? 'lg' : 'md'} />
            ) : (
              <div
                className={`${
                  place === 1 ? 'h-14 w-14' : 'h-11 w-11'
                } rounded-full bg-[#3A276B]/85`}
              />
            )}
          </div>
          <span
            className={`absolute -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-white/80 text-[10px] font-black shadow ${badgeCls}`}
          >
            <Crown className="h-3.5 w-3.5" />
          </span>
          <span className="absolute -bottom-1.5 rounded-full border border-white/60 bg-[#2C165E] px-1.5 py-0.2 font-mono text-[9px] font-black text-amber-300 shadow">
            #{place}
          </span>
        </div>

        {/* Pedestal Card Body */}
        <div
          className={`mt-2.5 w-full rounded-2xl border border-white/35 bg-gradient-to-b from-[#9D79F2]/85 via-[#815BE6]/90 to-[#6942CF]/95 px-1.5 pb-2 pt-2 shadow-lg ${
            place === 1 ? 'min-h-[82px]' : 'min-h-[72px]'
          }`}
        >
          <p className="truncate text-[11px] font-extrabold text-white">
            {entry ? entry.name : '---'}
          </p>
          <div className="mt-1 flex items-center justify-center gap-1 font-mono text-[10px] font-black text-amber-200 tabular-nums">
            <Gem className="h-3 w-3 shrink-0 fill-rose-400 text-rose-300" />
            <span>{entry ? formatRankScoreM(entry.totalWon) : '0'}</span>
          </div>
          <span className="mt-1 inline-flex items-center gap-0.5 rounded-full border border-amber-200/70 bg-gradient-to-r from-amber-500 via-rose-500 to-fuchsia-600 px-2 py-0.2 font-mono text-[9px] font-black text-white shadow">
            Lv.{entry ? resolveEntryLevel(entry) : 0}
          </span>
        </div>
      </div>
    );

    return (
      <div className="relative overflow-hidden rounded-[26px] border border-white/40 bg-gradient-to-b from-[#EDE6FF] via-[#D8C7FC] to-[#BEA4F9] p-3.5 text-[#221048] shadow-2xl">
        {/* Soft Palace Light Rays Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-12 h-48 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.75),transparent_70%)]"
        />

        {/* Header Row */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPreviewRankingGame(null)}
              aria-label="Back to game hub"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/75 text-[#3B187A] shadow hover:bg-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/70 bg-gradient-to-br ${meta.accent} text-lg shadow`}
            >
              {meta.emoji}
            </div>
            <h2 className="truncate font-display text-base font-black text-[#261152]">
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close game ranking"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/75 text-[#3B187A] shadow hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Rankings Pill */}
        <div className="relative z-10 mt-3 flex justify-center">
          <span className="rounded-full border-2 border-white/70 bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] px-6 py-1 font-display text-sm font-black text-white shadow-md">
            Rankings
          </span>
        </div>

        {/* Countdown Line */}
        <p className="relative z-10 mt-2 text-center font-mono text-xs font-extrabold text-[#3B187A] tabular-nums">
          Countdown: {countdownParts.days} Day {countdownParts.hours} : {countdownParts.minutes} :{' '}
          {countdownParts.seconds}
        </p>

        {/* Top 3 Ornate Winged Podium */}
        <div className="relative z-10 mt-5 grid grid-cols-3 items-end gap-2">
          {renderPodiumCard(
            top2,
            2,
            'bg-gradient-to-b from-sky-200 via-cyan-300 to-indigo-400',
            'bg-gradient-to-br from-sky-200 to-cyan-400 text-sky-950',
            false
          )}
          {renderPodiumCard(
            top1,
            1,
            'bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500',
            'bg-gradient-to-br from-yellow-300 to-amber-500 text-amber-950',
            true
          )}
          {renderPodiumCard(
            top3,
            3,
            'bg-gradient-to-b from-amber-300 via-orange-400 to-rose-500',
            'bg-gradient-to-br from-amber-300 to-orange-500 text-amber-950',
            false
          )}
        </div>

        {/* #4+ Ranked Rows */}
        <div className="relative z-10 mt-3 max-h-[185px] space-y-1.5 overflow-y-auto pr-0.5">
          {rest.length === 0 ? (
            <div className="rounded-2xl border border-white/40 bg-[#8B5CF6]/20 px-3 py-3 text-center text-xs font-bold text-[#3B187A]">
              Play {title} now to climb into the top rankings!
            </div>
          ) : (
            rest.map((entry, idx) => (
              <div
                key={entry.uid}
                className="flex items-center justify-between gap-2 rounded-2xl border border-white/40 bg-gradient-to-r from-[#9F7AEA]/90 to-[#805AD5]/90 px-3 py-2 text-white shadow"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="w-4 shrink-0 text-center font-mono text-xs font-black text-white/95">
                    {idx + 4}
                  </span>
                  <AvatarBadge name={entry.name} avatarId={entry.avatar} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-white">{entry.name}</p>
                    <span className="inline-block rounded-full border border-amber-200/60 bg-gradient-to-r from-amber-500 to-pink-600 px-1.5 py-0.2 font-mono text-[9px] font-black text-white">
                      Lv.{resolveEntryLevel(entry)}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 font-mono text-xs font-black text-amber-100 tabular-nums">
                  <Gem className="h-3.5 w-3.5 fill-rose-400 text-rose-200" />
                  <span>{formatRankScoreM(entry.totalWon)}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Start Game Magenta Pill CTA */}
        <button
          type="button"
          disabled={!effectiveOnline}
          onClick={() => {
            if (!effectiveOnline) return;
            setActiveGame(gameId);
            setPreviewRankingGame(null);
          }}
          className="relative z-10 mt-3.5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-white/75 bg-gradient-to-r from-[#F43F9E] via-[#EC4899] to-[#D946EF] px-5 font-display text-sm font-black text-white shadow-[0_8px_22px_rgba(236,72,153,0.45)] transition-transform active:scale-95 hover:brightness-105 disabled:opacity-50"
        >
          <Gamepad2 className="h-5 w-5" />
          <span>{effectiveOnline ? 'Start game' : 'Net Off — Game Locked'}</span>
        </button>
      </div>
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-violet-400/30 bg-gradient-to-b from-[#1B0938] via-[#13092D] to-[#080316] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl sm:p-5"
          >
            {!effectiveOnline ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-400/35 bg-black/35 px-5 py-8 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-rose-400/40 bg-rose-500/20 text-rose-300">
                  <WifiOff className="h-7 w-7" />
                </div>
                <h2 className="font-display text-lg font-extrabold text-white">
                  No Internet Connection
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  Net off hai! Internet on karein tab game open hoga aur coins increase ya decrease honge.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-5 min-h-[42px] rounded-full bg-gradient-to-r from-rose-500 to-amber-500 px-7 text-xs font-extrabold text-white shadow-lg"
                >
                  Close
                </button>
              </div>
            ) : previewRankingGame ? (
              renderPrePlayRankings(previewRankingGame)
            ) : (
              <>
                {/* Top Bar */}
                {activeGame === 'hub' ? (
                  <div className="mb-3 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenWallet) {
                          onClose();
                          onOpenWallet();
                        }
                      }}
                      aria-label="Open wallet and gems"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/45 bg-gradient-to-tr from-amber-500 to-rose-500 text-xs shadow"
                    >
                      💎
                    </button>
                    <h2 className="font-display text-lg font-extrabold tracking-wide text-white">
                      Game Center
                    </h2>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowHelp((prev) => !prev)}
                        aria-label="Game center help"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-white/20"
                      >
                        <HelpCircle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close game center"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-white/20"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : activeGame === 'rocket' ? null : (
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveGame('hub');
                        setShowRanking(false);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white/10 px-2.5 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>{GAME_TITLES[activeGame]}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowRanking((prev) => !prev)}
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold transition-colors ${
                          showRanking
                            ? 'bg-amber-400 text-[#120A24]'
                            : 'border border-amber-400/35 bg-amber-400/15 text-amber-200'
                        }`}
                      >
                        <Trophy className="h-3.5 w-3.5" />
                        <span>Rank</span>
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close game"
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                {showHelp && activeGame === 'hub' && (
                  <div className="mb-3 rounded-2xl border border-amber-300/30 bg-black/35 px-3.5 py-2.5 text-xs text-slate-200">
                    Play any game to earn <span className="font-bold text-rose-300">10% Gems</span>{' '}
                    on every bet (2M play = 200K Gems). Exchange{' '}
                    <span className="font-bold text-amber-300">2M Gems = 200K Coins</span> anytime!
                  </div>
                )}

                {/* VIEW 1: GAME CENTER LOBBY */}
                {activeGame === 'hub' && (
                  <>
                    {/* Player Rank & Gems 4K Arena Header Card */}
                    <div className="gold-4k-border relative mb-3.5 overflow-hidden rounded-2xl bg-[#271054] p-3.5 shadow-xl">
                      <img
                        src={gameArenaHeroBg}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        decoding="async"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#1D0B42]/92 via-[#2F1166]/82 to-[#1D0B42]/90"
                      />
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/45 bg-gradient-to-b from-amber-100 to-amber-400 text-amber-950 shadow-md">
                            <Shield className="h-6 w-6 fill-amber-700 text-amber-950" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-white">{playerTierTitle}</p>
                            <span className="mt-0.5 inline-block rounded bg-slate-900/75 px-2 py-0.5 font-mono text-[10px] font-extrabold text-amber-200">
                              Lv.{Math.max(0, userLevel)}
                            </span>
                            <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-black/45">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-500"
                                style={{
                                  width: `${Math.min(100, Math.max(12, (userLevel % 10) * 10))}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="h-10 w-[1px] bg-white/15" />

                        <div className="text-right">
                          <p className="text-[11px] font-medium text-violet-100">
                            My Game Gems
                          </p>
                          <div className="mt-1 flex items-center justify-end gap-1.5">
                            <Gem className="h-4 w-4 text-rose-400" />
                            <span className="font-mono text-base font-extrabold text-white tabular-nums">
                              {gems.toLocaleString()}
                            </span>
                            <button
                              type="button"
                              onClick={handleQuickExchange2M}
                              aria-label="Exchange Gems for Coins"
                              title="2M Gems = 200K Coins"
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-400/50 text-white hover:bg-violet-400"
                            >
                              <ArrowLeftRight className="h-3 w-3" />
                            </button>
                          </div>
                          <p className="mt-0.5 text-[9px] text-rose-200/90">
                            2M Play→200K 💎 · 2M 💎→200K 🪙
                          </p>
                        </div>
                      </div>

                      {gemFeedback && (
                        <p className="relative z-10 mt-2 rounded-lg bg-black/45 px-2.5 py-1 text-center text-[11px] font-bold text-amber-200">
                          {gemFeedback}
                        </p>
                      )}

                      <div className="relative z-10 mt-3 flex items-center justify-between border-t border-white/15 pt-2 text-xs text-violet-100">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                          <span>
                            {diamonds > 0
                              ? `Diamonds: ${diamonds.toLocaleString()}`
                              : '10% Gems Reward Active'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                          <Coins className="h-3 w-3" />
                          {coins.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* History Clock + Category Tabs */}
                    <div className="mb-3.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setShowRanking((prev) => !prev)}
                        aria-label="Toggle Ranking History"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
                          showRanking
                            ? 'bg-amber-400 text-[#1A0538]'
                            : 'bg-white/90 text-slate-800 hover:bg-white'
                        }`}
                      >
                        <Clock className="h-4 w-4" />
                      </button>

                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'greedy', label: 'Greedy' },
                          { id: 'slots', label: 'Slots' },
                          { id: 'teenpatti', label: 'TeenPatti' },
                        ] as const
                      ).map((tab) => {
                        const active = !showRanking && category === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setCategory(tab.id);
                              setShowRanking(false);
                            }}
                            className={`min-h-[34px] shrink-0 rounded-full px-4 text-xs font-extrabold transition-all ${
                              active
                                ? 'bg-gradient-to-r from-[#D946EF] to-[#A855F7] text-white shadow'
                                : 'bg-white/90 text-slate-800 hover:bg-white'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {showRanking ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-black/30 p-1">
                          <button
                            type="button"
                            onClick={() => setHistoryTab('leaderboard')}
                            className={`min-h-[34px] rounded-xl text-xs font-bold transition-all ${
                              historyTab === 'leaderboard'
                                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#1A0538] shadow'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            🏆 Top Ranking
                          </button>
                          <button
                            type="button"
                            onClick={() => setHistoryTab('history')}
                            className={`min-h-[34px] rounded-xl text-xs font-bold transition-all ${
                              historyTab === 'history'
                                ? 'bg-gradient-to-r from-pink-500 to-violet-500 text-white shadow'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            📜 My History ({gameHistory.length})
                          </button>
                        </div>

                        {historyTab === 'leaderboard' ? (
                          <GameRankingList ranking={ranking} compact />
                        ) : (
                          <div className="max-h-[320px] space-y-2 overflow-y-auto pr-0.5">
                            {gameHistory.length === 0 ? (
                              <div className="rounded-2xl border border-white/10 bg-black/25 px-4 py-8 text-center text-xs text-slate-300">
                                Abhi koi game history record nahi hai. Koi bhi game khelein — rounds yahan save honge!
                              </div>
                            ) : (
                              gameHistory.map((item) => {
                                const title =
                                  GAME_TITLES[item.gameId as Exclude<GameId, 'hub'>] || item.gameId;
                                const isWin = item.win > 0;
                                return (
                                  <div
                                    key={item.id}
                                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <span className="truncate font-bold text-white">{title}</span>
                                        <span className="font-mono text-[10px] text-slate-400">
                                          #{item.roundNum}
                                        </span>
                                        {item.serverVerified && (
                                          <span
                                            title="Verified by Server Engine"
                                            className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300"
                                          >
                                            <ShieldCheck className="h-2.5 w-2.5" />
                                            Verified
                                          </span>
                                        )}
                                      </div>
                                      <p className="mt-0.5 truncate text-[11px] text-slate-300">
                                        {item.label} · Bet {item.bet.toLocaleString()}
                                      </p>
                                    </div>
                                    <div className="shrink-0 text-right font-mono tabular-nums">
                                      <p
                                        className={`font-extrabold ${
                                          isWin ? 'text-emerald-300' : 'text-rose-300'
                                        }`}
                                      >
                                        {isWin
                                          ? `+${item.win.toLocaleString()}`
                                          : `-${item.bet.toLocaleString()}`}
                                      </p>
                                      <p className="text-[10px] text-slate-400">
                                        {new Date(item.createdAtMs).toLocaleTimeString([], {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        {/* 4-Column Illustrated Game Tiles */}
                        <div className="grid grid-cols-4 gap-2.5">
                          {filteredMainTiles.map((tile) => (
                            <button
                              key={tile.id}
                              type="button"
                              onClick={() => {
                                setPreviewRankingGame(tile.id);
                                setShowRanking(false);
                              }}
                              className="group flex flex-col items-center text-center transition-transform active:scale-95"
                            >
                              <div
                                className={`surface-4k-card relative flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/30 bg-gradient-to-br ${tile.accent} ring-1 ring-inset ring-white/25 group-hover:brightness-110`}
                              >
                                {tile.tag && (
                                  <span className="absolute right-1 top-1 rounded bg-black/55 px-1 py-0.5 font-mono text-[8px] font-black text-amber-300">
                                    {tile.tag}
                                  </span>
                                )}
                                <span className="text-3xl leading-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
                                  {tile.emoji}
                                </span>
                              </div>
                              <span className="mt-1.5 w-full truncate text-[11px] font-semibold text-white">
                                {tile.title}
                              </span>
                            </button>
                          ))}
                        </div>

                        {/* Bottom Frosted Dock (LUDO, Coin turntable, Smash Egg, Lucky Bag) */}
                        <div className="surface-4k-dark mt-4 grid grid-cols-4 gap-2 rounded-3xl border border-white/20 bg-gradient-to-r from-[#513199]/80 via-[#6039A8]/80 to-[#48298C]/80 p-3 backdrop-blur-md">
                          {DOCK_GAME_TILES.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setPreviewRankingGame(item.id);
                                setShowRanking(false);
                              }}
                              className="group flex flex-col items-center text-center transition-transform active:scale-95"
                            >
                              <div
                                className={`surface-4k-card flex h-12 w-12 items-center justify-center rounded-2xl border border-white/30 bg-gradient-to-br ${item.accent} text-2xl ring-1 ring-inset ring-white/25 group-hover:brightness-110`}
                              >
                                {item.emoji}
                              </div>
                              <span className="mt-1 w-full truncate text-[10px] font-medium text-violet-100">
                                {item.title}
                              </span>
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* VIEW 2: ACTIVE GAME ARENA */}
                {activeGame !== 'hub' &&
                  (showRanking ? (
                    <GameRankingList ranking={ranking} compact />
                  ) : (
                    <>
                      {activeGame === 'fruit' && (
                        <FruitPartyGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                        />
                      )}
                      {activeGame === 'rocket' && (
                        <RocketGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                          onBack={() => setActiveGame('hub')}
                          onOpenRank={() => setShowRanking(true)}
                          onOpenWallet={
                            onOpenWallet
                              ? () => {
                                  onClose();
                                  onOpenWallet();
                                }
                              : undefined
                          }
                        />
                      )}
                      {activeGame === 'olympus' && (
                        <GatesOfOlympusGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                        />
                      )}
                      {activeGame === 'teenpatti' && (
                        <TeenPattiGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                        />
                      )}
                      {activeGame === 'racing' && (
                        <BountyRacingGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                        />
                      )}
                      {activeGame === 'delicious' && (
                        <DeliciousWheelGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                          onBack={() => setActiveGame('hub')}
                          onOpenRank={() => setShowRanking(true)}
                        />
                      )}
                      {activeGame === 'luck77' && (
                        <Luck77WheelGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                          onBack={() => setActiveGame('hub')}
                          onOpenRank={() => setShowRanking(true)}
                          onOpenWallet={
                            onOpenWallet
                              ? () => {
                                  onClose();
                                  onOpenWallet();
                                }
                              : undefined
                          }
                        />
                      )}
                      {activeGame === 'greedy_box' && (
                        <TreasureChestGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                          onBack={() => setActiveGame('hub')}
                        />
                      )}
                      {activeGame === 'turntable' && (
                        <GreedyWheelGame
                          variant="turntable"
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                        />
                      )}
                      {activeGame === 'dragon_tiger' && (
                        <TigerVsDragonGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                        />
                      )}
                      {(activeGame === 'smash_egg' || activeGame === 'lucky_bag') && (
                        <MysteryPickGame
                          variant={activeGame}
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                        />
                      )}
                      {activeGame === 'ludo' && (
                        <LudoQuickGame
                          coins={coins}
                          userUid={userUid}
                          userName={userName}
                          userAvatar={userAvatar}
                          ranking={ranking}
                          onBalanceDelta={handleGameBalanceDelta}
                          onGamePlayed={onGamePlayed}
                        />
                      )}
                    </>
                  ))}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
