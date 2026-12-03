import { motion } from 'motion/react';
import {
  Award,
  Calendar,
  ChevronRight,
  Crown,
  Flame,
  Globe,
  Headphones,
  Medal,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AUREVO_ACHIEVEMENTS,
  AUREVO_EVENTS,
  COUNTRY_OPTIONS,
  LANGUAGE_OPTIONS,
} from '../data/seedData';
import {
  FamilyGroup,
  GameRankEntry,
  RoomContributionEntry,
  UidDirectoryEntry,
  UserProfile,
  VoiceRoom,
} from '../types';
import { computeSenderLevelProgress } from '../utils/level';
import {
  format30DayResetCountdown,
  getLocalDateKey,
  getLocalMonthKey,
} from '../utils/storage';
import {
  formatMillionLabel,
  getNameColorClass,
  getVipBadgeClass,
} from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';
import { SafeImage } from './SafeImage';

interface ExploreViewProps {
  user: UserProfile;
  rooms: VoiceRoom[];
  directory: UidDirectoryEntry[];
  families: FamilyGroup[];
  gameRanking: GameRankEntry[];
  roomContributions: RoomContributionEntry[];
  onOpenRoom: (room: VoiceRoom) => void;
  onCreateRoomClick: () => void;
  onOpenFamily: () => void;
  onOpenVip: () => void;
}

type LeaderboardPeriod = 'daily' | 'monthly';
type LeaderboardCategory = 'wealth' | 'charm' | 'family';

export function ExploreView({
  user,
  rooms,
  directory,
  families,
  gameRanking,
  roomContributions,
  onOpenRoom,
  onCreateRoomClick,
  onOpenFamily,
  onOpenVip,
}: ExploreViewProps) {
  const [period, setPeriod] = useState<LeaderboardPeriod>('daily');
  const [rankKind, setRankKind] = useState<LeaderboardCategory>('wealth');
  const [selectedCountry, setSelectedCountry] = useState<string>('Global');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All');
  const [registeredEventIds, setRegisteredEventIds] = useState<string[]>([]);
  const [exploreNotice, setExploreNotice] = useState('');

  const todayKey = getLocalDateKey();
  const monthKey = getLocalMonthKey();

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (!r.isLive) return false;
      const roomCountry = r.country || 'Global';
      const roomLang = r.language || 'English';
      const matchCountry = selectedCountry === 'Global' || roomCountry === selectedCountry;
      const matchLang = selectedLanguage === 'All' || roomLang === selectedLanguage;
      return matchCountry && matchLang;
    });
  }, [rooms, selectedCountry, selectedLanguage]);

  const wealthLeaderboard = useMemo(() => {
    const byUid = new Map<
      string,
      { uid: string; name: string; avatar: string; vipLevel: number; score: number }
    >();

    roomContributions.forEach((c) => {
      const score =
        period === 'daily'
          ? c.dailyKey === todayKey
            ? c.dailyTotal
            : 0
          : c.monthlyKey === monthKey
            ? c.monthlyTotal
            : 0;
      if (score <= 0) return;
      const prev = byUid.get(c.yamiUid);
      byUid.set(c.yamiUid, {
        uid: c.yamiUid,
        name: c.name,
        avatar: c.avatar,
        vipLevel: c.vipLevel ?? 0,
        score: (prev?.score ?? 0) + score,
      });
    });

    if (byUid.size === 0) {
      directory.forEach((d) => {
        const val = period === 'daily' ? Math.floor((d.totalRecharged ?? 0) * 0.15) : d.totalRecharged ?? 0;
        if (val > 0) {
          byUid.set(d.uid, {
            uid: d.uid,
            name: d.name,
            avatar: d.avatar,
            vipLevel: d.vipLevel ?? 0,
            score: val,
          });
        }
      });
      gameRanking.forEach((g) => {
        if (g.totalWon > 0) {
          const prev = byUid.get(g.uid);
          byUid.set(g.uid, {
            uid: g.uid,
            name: g.name,
            avatar: g.avatar,
            vipLevel: g.vipLevel ?? 0,
            score: (prev?.score ?? 0) + g.totalWon,
          });
        }
      });
    }

    return Array.from(byUid.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
  }, [roomContributions, directory, gameRanking, period, todayKey, monthKey]);

  const charmLeaderboard = useMemo(() => {
    return [...directory]
      .filter((d) => (d.charm ?? 0) > 0)
      .sort((a, b) => (b.charm ?? 0) - (a.charm ?? 0))
      .slice(0, 12)
      .map((d) => ({
        uid: d.uid,
        name: d.name,
        avatar: d.avatar,
        vipLevel: d.vipLevel ?? 0,
        score: d.charm ?? 0,
      }));
  }, [directory]);

  const activeList = rankKind === 'wealth' ? wealthLeaderboard : charmLeaderboard;
  const levelProgress = computeSenderLevelProgress(user.totalSentCoins ?? 0);
  const currentLevel = Math.max(user.level, levelProgress.level);

  const handleRegisterEvent = (evtId: string, title: string) => {
    if (registeredEventIds.includes(evtId)) {
      const targetRoom = rooms.find((r) => r.isLive);
      if (targetRoom) {
        onOpenRoom(targetRoom);
      } else {
        onCreateRoomClick();
      }
      return;
    }
    setRegisteredEventIds((prev) => [...prev, evtId]);
    setExploreNotice(`Registered for ${title}. You will be notified when stage opens.`);
    window.setTimeout(() => setExploreNotice(''), 3200);
  };

  return (
    <div className="min-h-full bg-[#09090C] pb-10 text-[#F7F4EC]">
      <header className="sticky top-0 z-30 border-b border-amber-400/15 bg-[#09090C]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10 text-[#F5CF74]">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-lg font-extrabold tracking-tight text-white">
                Explore AUREVO
              </h1>
              <p className="text-[11px] text-amber-200/70">
                Events · Global Leaderboards · Countries
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenVip}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 text-xs font-bold text-[#F5CF74] transition hover:bg-amber-400/20"
          >
            <Crown className="h-3.5 w-3.5" />
            <span>VIP Center</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-4 sm:px-6">
        {exploreNotice && (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200">
            {exploreNotice}
          </div>
        )}

        {/* 1. Events Hero & Upcoming Events */}
        <section aria-label="Global Events" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#F5CF74]" />
              <h2 className="font-display text-base font-extrabold text-white sm:text-lg">
                Global Events
              </h2>
            </div>
            <span className="font-mono text-[11px] text-amber-300/80">
              Cycle {format30DayResetCountdown()}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {AUREVO_EVENTS.map((evt, idx) => {
              const isRegistered = registeredEventIds.includes(evt.id);
              return (
                <motion.div
                  key={evt.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className={`relative flex flex-col justify-between overflow-hidden rounded-3xl border border-amber-400/25 bg-gradient-to-br ${evt.accent} bg-[#131217] p-4 shadow-xl`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-black/40 px-2 py-0.5 text-[10px] font-bold text-[#F5CF74]">
                        <Sparkles className="h-3 w-3" />
                        <span>{evt.scheduleLabel}</span>
                      </span>
                      <span className="text-[11px] font-semibold text-stone-300">{evt.country}</span>
                    </div>
                    <h3 className="mt-2.5 font-display text-lg font-black text-white">
                      {evt.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone-300">{evt.subtitle}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <span className="font-mono text-[11px] font-bold text-[#F5CF74]">
                      {evt.rewardLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRegisterEvent(evt.id, evt.title)}
                      className={`min-h-[36px] rounded-xl px-3.5 text-xs font-extrabold transition active:scale-95 ${
                        isRegistered
                          ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                          : 'aurevo-gold-btn'
                      }`}
                    >
                      {isRegistered ? 'Enter Stage' : 'Register Now'}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* 2. Country & Language Rooms Filter */}
        <section
          aria-label="Country and Language Discovery"
          className="rounded-3xl border border-amber-400/20 bg-[#131217] p-4 sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold text-white">
                Country &amp; Language Rooms
              </h2>
              <p className="text-xs text-stone-400">
                Connect with international 16-seat voice stages
              </p>
            </div>
            <span className="rounded-xl border border-amber-400/25 bg-black/40 px-2.5 py-1 font-mono text-[11px] font-bold text-[#F5CF74] tabular-nums">
              {filteredRooms.length} Live
            </span>
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
            {COUNTRY_OPTIONS.map((c) => {
              const active = selectedCountry === c.code;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setSelectedCountry(c.code)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                    active
                      ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                      : 'border-white/10 bg-black/30 text-stone-300 hover:border-amber-400/35'
                  }`}
                >
                  <span>{c.flag}</span>
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>

          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedLanguage('All')}
              className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[11px] font-bold transition ${
                selectedLanguage === 'All'
                  ? 'border-[#F5CF74] bg-amber-400/20 text-[#F5CF74]'
                  : 'border-white/10 bg-black/25 text-stone-400 hover:text-white'
              }`}
            >
              All Languages
            </button>
            {LANGUAGE_OPTIONS.map((lang) => {
              const active = selectedLanguage === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setSelectedLanguage(lang.code)}
                  className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-bold transition ${
                    active
                      ? 'border-[#F5CF74] bg-amber-400/20 text-[#F5CF74]'
                      : 'border-white/10 bg-black/25 text-stone-400 hover:text-white'
                  }`}
                >
                  <span>{lang.flag}</span>
                  <span>{lang.nativeLabel}</span>
                </button>
              );
            })}
          </div>

          {filteredRooms.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-white/8 bg-black/35 px-4 py-7 text-center">
              <Headphones className="mb-2 h-7 w-7 text-[#F5CF74]" />
              <p className="font-display text-sm font-bold text-white">
                No rooms active in {selectedCountry} / {selectedLanguage}
              </p>
              <p className="mt-1 text-xs text-stone-400">
                Launch a 16-seat voice party room for this region right now.
              </p>
              <button
                type="button"
                onClick={onCreateRoomClick}
                className="aurevo-gold-btn mt-3 min-h-[40px] rounded-xl px-4 text-xs font-extrabold"
              >
                Host 16-Seat Room
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRooms.slice(0, 6).map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onOpenRoom(room)}
                  className="flex items-center gap-3 rounded-2xl border border-amber-400/15 bg-black/40 p-2.5 text-left transition hover:border-amber-400/45"
                >
                  <SafeImage
                    src={room.coverImage}
                    alt={room.name}
                    fallbackTitle={room.name}
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black text-[#F5CF74]">
                        <Flame className="h-2.5 w-2.5" />
                        LIVE
                      </span>
                      <span className="truncate text-[10px] font-semibold text-stone-400">
                        {room.country || 'Global'} · {room.language || 'English'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-display text-sm font-bold text-white">
                      {room.name}
                    </p>
                    <p className="truncate text-[11px] text-stone-400">
                      Host: {room.hostName} · {room.listenersCount} online
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-amber-300/70" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 3. Global Leaderboards (Daily / Monthly) */}
        <section
          aria-label="Global Leaderboards"
          className="rounded-3xl border border-amber-400/20 bg-[#131217] p-4 sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-[#F5CF74]" />
              <h2 className="font-display text-base font-extrabold text-white">
                Global Leaderboard
              </h2>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/45 p-1">
              {(['daily', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`min-h-[34px] rounded-lg px-3.5 text-xs font-bold capitalize transition ${
                    period === p
                      ? 'aurevo-gold-btn'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3 grid grid-cols-3 gap-2">
            {([
              { id: 'wealth', label: 'Wealth Top' },
              { id: 'charm', label: 'Charm Stars' },
              { id: 'family', label: 'Top Families' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRankKind(tab.id)}
                className={`min-h-[38px] rounded-xl border text-xs font-bold transition ${
                  rankKind === tab.id
                    ? 'border-[#F5CF74]/60 bg-amber-400/15 text-[#F5CF74]'
                    : 'border-white/10 bg-black/30 text-stone-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {rankKind === 'family' ? (
            families.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-black/35 p-6 text-center">
                <Shield className="mx-auto mb-2 h-6 w-6 text-[#F5CF74]" />
                <p className="text-xs text-stone-300">No families created yet. Start the #1 Family!</p>
                <button
                  type="button"
                  onClick={onOpenFamily}
                  className="aurevo-gold-btn mt-3 min-h-[38px] rounded-xl px-4 text-xs font-extrabold"
                >
                  Open Families
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {families.slice(0, 10).map((fam, idx) => (
                  <button
                    key={fam.id}
                    type="button"
                    onClick={onOpenFamily}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-400/15 bg-black/35 px-3.5 py-2.5 text-left hover:border-amber-400/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-black ${
                          idx < 3
                            ? 'aurevo-gold-btn'
                            : 'bg-white/10 text-stone-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-white">
                          {fam.name}
                        </p>
                        <p className="text-[11px] text-stone-400">
                          Lv.{fam.level} · {fam.members.length} members
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-black text-[#F5CF74] tabular-nums">
                      {formatMillionLabel(fam.points)} pts
                    </span>
                  </button>
                ))}
              </div>
            )
          ) : activeList.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-black/35 p-6 text-center text-xs text-stone-400">
              No leaderboard activity recorded yet for this window. Send gifts in a Party Room to claim #1!
            </div>
          ) : (
            <div className="space-y-2">
              {activeList.map((entry, idx) => (
                <div
                  key={entry.uid}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/15 bg-black/35 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-black ${
                        idx === 0
                          ? 'bg-gradient-to-br from-yellow-200 to-amber-500 text-black'
                          : idx === 1
                            ? 'bg-slate-200 text-slate-900'
                            : idx === 2
                              ? 'bg-amber-700 text-amber-100'
                              : 'bg-white/10 text-stone-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <AvatarBadge
                      name={entry.name}
                      avatarId={entry.avatar}
                      size="sm"
                      vipLevel={entry.vipLevel}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p
                          className={`truncate font-display text-sm font-bold ${getNameColorClass(
                            entry.vipLevel,
                            entry.uid,
                            'text-white'
                          )}`}
                        >
                          {entry.name}
                        </p>
                        {entry.vipLevel > 0 && (
                          <span
                            className={`rounded px-1.5 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                              entry.vipLevel
                            )}`}
                          >
                            VIP {entry.vipLevel}
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[10px] text-stone-400">UID {entry.uid}</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-black text-[#F5CF74] tabular-nums">
                    {formatMillionLabel(entry.score)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 4. Achievements & User Levels */}
        <section
          aria-label="Achievements and User Levels"
          className="rounded-3xl border border-amber-400/20 bg-[#131217] p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Medal className="h-5 w-5 text-[#F5CF74]" />
              <h2 className="font-display text-base font-extrabold text-white">
                Achievements &amp; Level
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#F5CF74]">
              <Award className="h-3.5 w-3.5" />
              Lv.{currentLevel}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {AUREVO_ACHIEVEMENTS.map((ach) => {
              const currentMetric =
                ach.metric === 'level'
                  ? currentLevel
                  : ach.metric === 'vip'
                    ? user.vipLevel ?? 0
                    : ach.metric === 'coinsSent'
                      ? user.totalSentCoins ?? 0
                      : user.charm ?? 0;
              const unlocked = currentMetric >= ach.target;
              const pct = Math.min(100, Math.round((currentMetric / Math.max(1, ach.target)) * 100));
              return (
                <div
                  key={ach.id}
                  className={`rounded-2xl border p-3.5 ${
                    unlocked
                      ? 'border-amber-400/45 bg-amber-400/10'
                      : 'border-white/10 bg-black/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xl">{ach.icon}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        unlocked
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-white/10 text-stone-400'
                      }`}
                    >
                      {unlocked ? 'Unlocked' : `${pct}%`}
                    </span>
                  </div>
                  <p className="mt-2 font-display text-sm font-bold text-white">{ach.title}</p>
                  <p className="text-[11px] text-stone-400">{ach.subtitle}</p>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D4A037] to-[#F5CF74]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Community Link */}
        <div className="flex items-center justify-between rounded-3xl border border-amber-400/20 bg-gradient-to-r from-[#1A1610] via-[#131217] to-[#131217] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-400/15 text-[#F5CF74]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-extrabold text-white">
                Global Families &amp; Guilds
              </h3>
              <p className="text-xs text-stone-400">
                Join a family club or build your own international community
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenFamily}
            className="aurevo-gold-btn min-h-[40px] shrink-0 rounded-xl px-4 text-xs font-extrabold"
          >
            Explore Families
          </button>
        </div>
      </main>
    </div>
  );
}
