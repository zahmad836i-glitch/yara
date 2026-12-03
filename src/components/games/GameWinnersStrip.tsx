import { Coins, Trophy, Users } from 'lucide-react';
import { GameWinnerFeedEntry, RoundBettorEntry } from '../../services/firebaseGames';
import { AvatarBadge } from '../AvatarBadge';

interface GameWinnersStripProps {
  roundBettors: RoundBettorEntry[];
  recentWinners: GameWinnerFeedEntry[];
  currentUid?: string;
}

function formatCompact(val: number): string {
  if (val >= 1_000_000_000) {
    const b = val / 1_000_000_000;
    return `${Number.isInteger(b) ? b : b.toFixed(1)}B`;
  }
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return val.toLocaleString();
}

export function GameWinnersStrip({
  roundBettors,
  recentWinners,
  currentUid,
}: GameWinnersStripProps) {
  const uniqueWinners: GameWinnerFeedEntry[] = [];
  const seenWinnerUids = new Set<string>();
  for (const entry of recentWinners) {
    if (seenWinnerUids.has(entry.uid)) continue;
    seenWinnerUids.add(entry.uid);
    uniqueWinners.push(entry);
  }

  const activeRoundBettors: RoundBettorEntry[] = [];
  const seenBettorUids = new Set<string>();
  for (const bettor of roundBettors) {
    if (seenBettorUids.has(bettor.uid)) continue;
    seenBettorUids.add(bettor.uid);
    if (bettor.win > 0 && seenWinnerUids.has(bettor.uid)) continue;
    activeRoundBettors.push(bettor);
  }

  if (activeRoundBettors.length === 0 && uniqueWinners.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2 rounded-2xl border border-white/10 bg-[#120B27]/90 p-2.5 text-white">
      {activeRoundBettors.length > 0 && (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-200">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3 text-sky-300" />
              <span>Live Bets This Round ({activeRoundBettors.length})</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeRoundBettors.slice(0, 8).map((bettor) => {
              const isMe = Boolean(currentUid) && bettor.uid === currentUid;
              return (
                <div
                  key={`${bettor.uid}-${bettor.bet}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/35 px-2 py-1 text-[11px]"
                >
                  <AvatarBadge name={bettor.name} avatarId={bettor.avatar} size="xs" />
                  <span
                    className={`max-w-[78px] truncate font-bold ${
                      isMe ? 'text-sky-200' : 'text-white'
                    }`}
                  >
                    {bettor.name}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                    Bet {formatCompact(bettor.bet)}
                  </span>
                  {bettor.win > 0 && (
                    <span className="font-mono text-[10px] font-black text-emerald-300 tabular-nums">
                      · Won {formatCompact(bettor.win)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {uniqueWinners.length > 0 && (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-300">
            <span className="inline-flex items-center gap-1">
              <Trophy className="h-3 w-3 text-amber-300" />
              <span>Round Winner</span>
            </span>
          </div>
          <div className="space-y-1">
            {uniqueWinners.slice(0, 5).map((entry) => {
              return (
                <div
                  key={entry.uid}
                  className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-black/30 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <AvatarBadge name={entry.name} avatarId={entry.avatar} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">
                        {entry.name}
                      </p>
                      <p className="truncate text-[10px] text-slate-400">{entry.label}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-[10px] font-semibold text-slate-300">
                      Bet {formatCompact(entry.bet)}
                    </p>
                    <p className="inline-flex items-center justify-end gap-1 text-[11px] font-black text-emerald-300">
                      <Coins className="h-3 w-3 text-amber-300" />
                      Won +{formatCompact(entry.win)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
