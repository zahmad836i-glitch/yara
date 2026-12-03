import { AudioLines, Crown, Flame, Globe, Lock, Mic, Plus, Radio } from 'lucide-react';
import { useMemo, useState } from 'react';
import { COUNTRY_OPTIONS, LANGUAGE_OPTIONS } from '../data/seedData';
import { VoiceRoom } from '../types';
import { getNameColorClass, getVipBadgeClass } from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';
import { SafeImage } from './SafeImage';

interface PartyHubViewProps {
  rooms: VoiceRoom[];
  activeRoom?: VoiceRoom | null;
  onOpenRoom: (room: VoiceRoom) => void;
  onCreateRoom: () => void;
  onRestoreActiveRoom: () => void;
}

export function PartyHubView({
  rooms,
  activeRoom,
  onOpenRoom,
  onCreateRoom,
  onRestoreActiveRoom,
}: PartyHubViewProps) {
  const [countryFilter, setCountryFilter] = useState('Global');
  const [languageFilter, setLanguageFilter] = useState('All');

  const liveRooms = useMemo(() => {
    return rooms
      .filter((r) => {
        if (!r.isLive) return false;
        const cOk = countryFilter === 'Global' || (r.country || 'Global') === countryFilter;
        const lOk = languageFilter === 'All' || (r.language || 'English') === languageFilter;
        return cOk && lOk;
      })
      .sort((a, b) => b.listenersCount - a.listenersCount);
  }, [rooms, countryFilter, languageFilter]);

  return (
    <div className="min-h-full bg-[#09090C] pb-10 text-[#F7F4EC]">
      <header className="sticky top-0 z-30 border-b border-amber-400/15 bg-[#09090C]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/15 text-[#F5CF74]">
              <Mic className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-lg font-extrabold text-white">
                16-Seat Party Rooms
              </h1>
              <p className="text-[11px] text-amber-200/70">
                Real-Time International Voice Stages
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCreateRoom}
            className="aurevo-gold-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition active:scale-95"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Host Room</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-4 sm:px-6">
        {activeRoom && (
          <div className="aurevo-gold-border flex items-center justify-between gap-3 rounded-3xl bg-gradient-to-r from-[#1E180B] via-[#151319] to-[#131217] p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/15 text-[#F5CF74]">
                <Radio className="h-6 w-6 animate-pulse" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5CF74]">
                  Connected Room
                </p>
                <p className="truncate font-display text-base font-extrabold text-white">
                  {activeRoom.name}
                </p>
                <p className="text-xs text-stone-400">
                  {activeRoom.seats.filter((s) => s.occupantId).length}/16 Seats Occupied ·{' '}
                  {activeRoom.listenersCount} Online
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRestoreActiveRoom}
              className="aurevo-gold-btn min-h-[42px] shrink-0 rounded-xl px-4 text-xs font-extrabold"
            >
              Enter Stage
            </button>
          </div>
        )}

        {/* Filters */}
        <section className="space-y-2">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {COUNTRY_OPTIONS.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => setCountryFilter(c.code)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                  countryFilter === c.code
                    ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                    : 'border-white/10 bg-[#131217] text-stone-300 hover:border-amber-400/35'
                }`}
              >
                <span>{c.flag}</span>
                <span>{c.label}</span>
              </button>
            ))}
          </div>

          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setLanguageFilter('All')}
              className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[11px] font-bold ${
                languageFilter === 'All'
                  ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                  : 'border-white/10 bg-[#131217] text-stone-400'
              }`}
            >
              <Globe className="mr-1 inline h-3 w-3" />
              All Languages
            </button>
            {LANGUAGE_OPTIONS.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguageFilter(lang.code)}
                className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[11px] font-bold ${
                  languageFilter === lang.code
                    ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                    : 'border-white/10 bg-[#131217] text-stone-400'
                }`}
              >
                {lang.flag} {lang.nativeLabel}
              </button>
            ))}
          </div>
        </section>

        {/* Live Rooms */}
        {liveRooms.length === 0 ? (
          <div className="rounded-3xl border border-amber-400/20 bg-[#131217] px-6 py-12 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-400/10 text-[#F5CF74]">
              <Mic className="h-7 w-7" />
            </div>
            <h2 className="font-display text-lg font-extrabold text-white">
              Open a 16-Seat AUREVO Stage
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-xs text-stone-400">
              No rooms match your filter right now. Host a 16-seat room with HD voice &amp; gift stage.
            </p>
            <button
              type="button"
              onClick={onCreateRoom}
              className="aurevo-gold-btn mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-5 text-xs font-extrabold"
            >
              <Plus className="h-4 w-4" />
              <span>Create 16-Seat Room</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {liveRooms.map((room) => {
              const occupiedSeats = room.seats.filter((s) => s.occupantId).length;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onOpenRoom(room)}
                  className="group flex flex-col rounded-2xl border border-amber-400/20 bg-[#131217] p-2.5 text-left transition hover:border-[#F5CF74]/65"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-black">
                    <SafeImage
                      src={room.coverImage}
                      alt={room.name}
                      fallbackTitle={room.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/25" />
                    <div className="absolute left-2 right-2 top-2 flex items-center justify-between gap-1">
                      <span className="aurevo-gold-btn inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-black">
                        <Flame className="h-2.5 w-2.5" />
                        <span>16 SEATS</span>
                      </span>
                      {room.isPrivate && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/70 text-[#F5CF74]">
                          <Lock className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <AvatarBadge
                          name={room.hostName}
                          avatarId={room.hostAvatar}
                          size="xs"
                          vipLevel={room.hostVipLevel ?? 0}
                        />
                        <span
                          className={`truncate text-[11px] font-bold ${getNameColorClass(
                            room.hostVipLevel ?? 0,
                            room.hostUid,
                            'text-white'
                          )}`}
                        >
                          {room.hostName}
                        </span>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-bold text-[#F5CF74] tabular-nums">
                        <AudioLines className="h-3 w-3" />
                        {room.listenersCount}
                      </span>
                    </div>
                  </div>

                  <div className="px-0.5 pt-2">
                    <h3 className="truncate font-display text-sm font-bold text-white">
                      {room.name}
                    </h3>
                    <div className="mt-0.5 flex items-center justify-between text-[11px] text-stone-400">
                      <span className="truncate">
                        {room.country || 'Global'} · {room.language || 'English'}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-amber-300">
                        {occupiedSeats}/16
                      </span>
                    </div>
                    {(room.hostVipLevel ?? 0) > 0 && (
                      <span
                        className={`mt-1 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[8px] font-black ${getVipBadgeClass(
                          room.hostVipLevel
                        )}`}
                      >
                        <Crown className="h-2.5 w-2.5" />
                        VIP {room.hostVipLevel}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
