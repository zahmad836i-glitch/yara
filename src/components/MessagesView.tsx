import { ArrowLeft, Crown, Radio, Send, Trash2, UserPlus, Users } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { DirectThread, FriendEntry, PresenceRecord, UidDirectoryEntry, VoiceRoom } from '../types';
import { calculateVipLevel, getNameColorClass, getVipBadgeClass } from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';

interface MessagesViewProps {
  threads: DirectThread[];
  rooms: VoiceRoom[];
  directory?: UidDirectoryEntry[];
  friends?: FriendEntry[];
  presenceByUid?: Record<string, PresenceRecord>;
  onSelectThread: (threadId: string) => void;
  onSendDirectMessage: (threadId: string, text: string) => void;
  onClearThread?: (threadId: string) => void;
  onStartChatByUid?: (targetUid: string) => { ok: boolean; threadId?: string; message: string };
  onSelectFriendChat?: (friend: FriendEntry) => void;
  onOpenRoom: (room: VoiceRoom) => void;
}

type MsgFilter = 'all' | 'friends' | 'groups';
type FriendFilter = 'all' | 'online' | 'requests';

export function MessagesView({
  threads,
  rooms,
  directory = [],
  friends = [],
  presenceByUid = {},
  onSelectThread,
  onSendDirectMessage,
  onClearThread,
  onStartChatByUid,
  onSelectFriendChat,
  onOpenRoom,
}: MessagesViewProps) {
  const [activeThreadId, setActiveThreadId] = useState<string | null>(threads[0]?.id || null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [msgFilter, setMsgFilter] = useState<MsgFilter>('all');
  const [friendFilter, setFriendFilter] = useState<FriendFilter>('all');
  const [draft, setDraft] = useState('');
  const [uidQuery, setUidQuery] = useState('');
  const [uidFeedback, setUidFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0] || null;

  const friendUids = useMemo(
    () => new Set(friends.map((f) => f.friendUid)),
    [friends]
  );

  const filteredThreads = useMemo(() => {
    if (msgFilter === 'all') return threads;
    if (msgFilter === 'friends') {
      return threads.filter((t) => {
        const uid = t.peerId.startsWith('uid-') ? t.peerId.slice(4) : t.peerId;
        return friendUids.has(uid);
      });
    }
    return threads.filter((t) => Boolean(t.roomId));
  }, [threads, msgFilter, friendUids]);

  const filteredFriends = useMemo(() => {
    if (friendFilter === 'online') {
      return friends.filter((f) => Boolean(presenceByUid[f.friendUid]?.online));
    }
    if (friendFilter === 'requests') {
      return [];
    }
    return friends;
  }, [friends, friendFilter, presenceByUid]);

  const handleOpenThread = (threadId: string) => {
    setActiveThreadId(threadId);
    setMobileShowChat(true);
    onSelectThread(threadId);
  };

  const handleAddByUid = (e: FormEvent) => {
    e.preventDefault();
    if (!onStartChatByUid || !uidQuery.trim()) return;
    const res = onStartChatByUid(uidQuery.trim());
    setUidFeedback({ ok: res.ok, text: res.message });
    if (res.ok && res.threadId) {
      setActiveThreadId(res.threadId);
      setMobileShowChat(true);
      setUidQuery('');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draft.trim()) return;
    onSendDirectMessage(activeThread.id, draft.trim());
    setDraft('');
  };

  const linkedRoom = activeThread?.roomId
    ? rooms.find((r) => r.id === activeThread.roomId)
    : undefined;

  const resolvePeerVip = (uidRaw: string): number => {
    const cleanUid = uidRaw.startsWith('uid-') ? uidRaw.slice(4) : uidRaw;
    const matchedFriend = friends.find((f) => f.friendUid === cleanUid);
    const dir = directory.find((d) => d.uid === cleanUid);
    return (
      matchedFriend?.friendVipLevel ??
      dir?.vipLevel ??
      calculateVipLevel(dir?.totalRecharged ?? 0, cleanUid)
    );
  };

  return (
    <div className="min-h-full bg-[#09090C] pb-6 text-[#F7F4EC]">
      <header className="sticky top-0 z-30 border-b border-amber-400/15 bg-[#09090C]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-[#F5CF74]" />
            <h1 className="font-display text-xl font-bold text-white">Messages &amp; Friends</h1>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-amber-400/20 bg-[#131217] p-1">
            {(['all', 'friends', 'groups'] as MsgFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMsgFilter(tab)}
                className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-bold capitalize transition-colors ${
                  msgFilter === tab
                    ? 'aurevo-gold-btn'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[320px_1fr]">
          {/* Thread List */}
          <div className={`${mobileShowChat ? 'hidden md:block' : 'block'} space-y-2.5`}>
            {onStartChatByUid && (
              <form
                onSubmit={handleAddByUid}
                className="rounded-2xl border border-amber-400/20 bg-[#131217] p-3"
              >
                <p className="mb-1.5 text-[11px] font-bold text-[#F5CF74]">
                  Add Friend / Direct Chat by UID
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={uidQuery}
                    onChange={(e) => {
                      setUidQuery(e.target.value);
                      setUidFeedback(null);
                    }}
                    placeholder="Enter UID (e.g. 2481930)"
                    className="min-h-[38px] flex-1 rounded-xl border border-white/15 bg-[#09090C] px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-[#F5CF74] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="aurevo-gold-btn inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-extrabold"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
                {directory.length > 0 && (
                  <p className="mt-1.5 truncate text-[10px] text-slate-400">
                    Active UIDs:{' '}
                    {directory
                      .slice(0, 4)
                      .map((d) => d.uid)
                      .join(', ')}
                  </p>
                )}
                {uidFeedback && (
                  <p
                    className={`mt-1.5 text-[11px] font-semibold ${
                      uidFeedback.ok ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {uidFeedback.text}
                  </p>
                )}
              </form>
            )}

            <div className="rounded-2xl border border-amber-400/15 bg-[#131217] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F5CF74]">
                  <Users className="h-3.5 w-3.5" />
                  <span>Friends ({friends.length})</span>
                </span>
                <div className="flex items-center gap-1">
                  {(['all', 'online', 'requests'] as FriendFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFriendFilter(f)}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-bold capitalize ${
                        friendFilter === f
                          ? 'bg-amber-400/20 text-[#F5CF74]'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {filteredFriends.length === 0 ? (
                <p className="py-2 text-center text-[11px] text-slate-400">
                  {friendFilter === 'requests'
                    ? 'No pending friend requests.'
                    : friendFilter === 'online'
                      ? 'No friends online right now.'
                      : 'Add friends by UID above to connect.'}
                </p>
              ) : (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {filteredFriends.map((friend) => {
                    const live = presenceByUid[friend.friendUid];
                    const isOnline = Boolean(live?.online);
                    const friendVip = resolvePeerVip(friend.friendUid);
                    return (
                      <button
                        key={friend.id}
                        type="button"
                        onClick={() => {
                          if (onSelectFriendChat) {
                            onSelectFriendChat(friend);
                          } else if (onStartChatByUid) {
                            const res = onStartChatByUid(friend.friendUid);
                            if (res.ok && res.threadId) {
                              setActiveThreadId(res.threadId);
                              setMobileShowChat(true);
                            }
                          }
                        }}
                        className="flex w-[76px] shrink-0 flex-col items-center gap-1 rounded-xl border border-white/10 bg-[#09090C] p-2 text-center transition-colors hover:border-[#F5CF74]/50"
                      >
                        <div className="relative">
                          <AvatarBadge
                            name={friend.friendName}
                            avatarId={friend.friendAvatar}
                            size="sm"
                            vipLevel={friendVip}
                          />
                          <span
                            title={isOnline ? 'Online' : 'Offline'}
                            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#09090C] ${
                              isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                          />
                        </div>
                        <span
                          className={`w-full truncate text-[10px] font-bold ${getNameColorClass(
                            friendVip,
                            friend.friendUid,
                            'text-white'
                          )}`}
                        >
                          {friend.friendName}
                        </span>
                        {friendVip > 0 && (
                          <span
                            className={`rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                              friendVip
                            )}`}
                          >
                            VIP {friendVip}
                          </span>
                        )}
                        <span
                          className={`text-[9px] font-semibold ${
                            isOnline ? 'text-emerald-300' : 'text-slate-400'
                          }`}
                        >
                          {isOnline ? (live?.roomId ? 'In Room' : 'Online') : 'Offline'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {filteredThreads.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#131217] px-4 py-8 text-center text-xs text-slate-400">
                No conversations in this filter yet.
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const lastMsg = thread.messages[thread.messages.length - 1];
                const isSelected = activeThread?.id === thread.id;
                const cleanPeerUid = thread.peerId.startsWith('uid-')
                  ? thread.peerId.slice(4)
                  : thread.peerId;
                const peerVip = resolvePeerVip(cleanPeerUid);
                const live = presenceByUid[cleanPeerUid];
                const isPeerOnline = Boolean(live?.online);
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => handleOpenThread(thread.id)}
                    className={`flex min-h-[68px] w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#F5CF74]/50 bg-[#1B1821]'
                        : 'border-white/10 bg-[#131217] hover:border-amber-400/30'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <AvatarBadge
                        name={thread.peerName}
                        avatarId={thread.peerAvatar}
                        size="md"
                        vipLevel={peerVip}
                      />
                      {thread.peerId.startsWith('uid-') && (
                        <span
                          title={isPeerOnline ? 'Online' : 'Offline'}
                          className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#131217] ${
                            isPeerOnline ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`truncate font-display text-sm font-bold ${getNameColorClass(
                              peerVip,
                              cleanPeerUid,
                              'text-white'
                            )}`}
                          >
                            {thread.peerName}
                          </span>
                          {peerVip > 0 && (
                            <span
                              className={`shrink-0 rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                                peerVip
                              )}`}
                            >
                              VIP {peerVip}
                            </span>
                          )}
                        </div>
                        {lastMsg && (
                          <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                            {lastMsg.time}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {lastMsg
                          ? lastMsg.text
                          : isPeerOnline
                            ? 'Online now'
                            : thread.peerStatus}
                      </p>
                    </div>
                    {thread.unread > 0 && (
                      <span className="aurevo-gold-btn flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold tabular-nums">
                        {thread.unread}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Active Conversation */}
          {activeThread && (() => {
            const activePeerUid = activeThread.peerId.startsWith('uid-')
              ? activeThread.peerId.slice(4)
              : activeThread.peerId;
            const activePeerVip = resolvePeerVip(activePeerUid);
            return (
              <div
                className={`${
                  mobileShowChat ? 'flex' : 'hidden md:flex'
                } min-h-[460px] flex-col overflow-hidden rounded-3xl border border-amber-400/20 bg-[#131217]`}
              >
                <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      aria-label="Back to messages"
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 md:hidden"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <AvatarBadge
                      name={activeThread.peerName}
                      avatarId={activeThread.peerAvatar}
                      size="sm"
                      vipLevel={activePeerVip}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h2
                          className={`truncate font-display text-sm font-bold ${getNameColorClass(
                            activePeerVip,
                            activePeerUid,
                            'text-white'
                          )}`}
                        >
                          {activeThread.peerName}
                        </h2>
                        {activePeerVip > 0 && (
                          <span
                            className={`shrink-0 rounded px-1 py-0.2 font-mono text-[8px] font-black ${getVipBadgeClass(
                              activePeerVip
                            )}`}
                          >
                            VIP {activePeerVip}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-[#F5CF74]/80">{activeThread.peerStatus}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {onClearThread && activeThread.messages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onClearThread(activeThread.id)}
                        aria-label="Clear chat"
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-rose-500/20 hover:text-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Clear</span>
                      </button>
                    )}
                    {linkedRoom && (
                      <button
                        type="button"
                        onClick={() => onOpenRoom(linkedRoom)}
                        className="aurevo-gold-btn inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold hover:brightness-110"
                      >
                        <Radio className="h-3.5 w-3.5" />
                        <span>Join Room</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {activeThread.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.fromMe ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                          msg.fromMe
                            ? 'aurevo-gold-btn font-medium'
                            : 'border border-white/10 bg-[#1B1922] text-slate-100'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="mt-1 px-1 font-mono text-[10px] text-slate-500 tabular-nums">
                        {msg.time}
                      </span>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleSubmit}
                  className="flex items-center gap-2 border-t border-white/10 bg-[#0D0C10] p-3"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${activeThread.peerName}...`}
                    className="min-h-[44px] flex-1 rounded-xl border border-amber-400/20 bg-[#16141C] px-4 text-sm text-white placeholder:text-slate-400 focus:border-[#F5CF74] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="aurevo-gold-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform active:scale-95"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            );
          })()}
        </div>
      </main>
    </div>
  );
}
