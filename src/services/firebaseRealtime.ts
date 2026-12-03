import {
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  serverTimestamp as rtdbServerTimestamp,
  set,
  type Database,
} from 'firebase/database';
import { useEffect, useState } from 'react';
import { app, auth, getConfiguredRtdbUrl, getFirebaseIdToken } from '../firebase';
import { PresenceRecord } from '../types';

let cachedRtdb: Database | null = null;

export function isRtdbConfigured(): boolean {
  return Boolean(getConfiguredRtdbUrl());
}

export function getRtdbInstance(): Database | null {
  const url = getConfiguredRtdbUrl();
  if (!url) return null;
  if (!cachedRtdb) {
    cachedRtdb = getDatabase(app, url);
  }
  return cachedRtdb;
}

async function buildApiHeaders(yamiUid?: string | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = await getFirebaseIdToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (yamiUid) {
    headers['x-yami-uid'] = yamiUid;
  }
  return headers;
}

export async function sendPresenceHeartbeat(params: {
  uid: string;
  name: string;
  avatar: string;
  online: boolean;
  roomId?: string | null;
}): Promise<void> {
  const rtdb = getRtdbInstance();
  const authUid = auth.currentUser?.uid || null;

  if (rtdb && authUid) {
    try {
      const pRef = ref(rtdb, `presence/${params.uid}`);
      await set(pRef, {
        uid: params.uid,
        authUid,
        name: params.name.slice(0, 60),
        avatar: params.avatar.slice(0, 512),
        online: params.online,
        roomId: params.online ? params.roomId || null : null,
        lastSeen: rtdbServerTimestamp(),
      });
    } catch {
      // Fallback to Express presence registry below
    }
  }

  try {
    const headers = await buildApiHeaders(params.uid);
    await fetch('/api/presence/heartbeat', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        uid: params.uid,
        name: params.name,
        avatar: params.avatar,
        online: params.online,
        roomId: params.roomId ?? null,
      }),
    });
  } catch {
    // Offline or transient network error
  }
}

export async function publishRtdbGameLobbyState(params: {
  gameId: string;
  roundNum: number;
  pools: Record<string, number>;
  status: 'betting' | 'spinning' | 'settled';
}): Promise<void> {
  const rtdb = getRtdbInstance();
  const authUid = auth.currentUser?.uid;
  if (!rtdb || !authUid) return;
  try {
    await set(ref(rtdb, `gameLobbies/${params.gameId}`), {
      gameId: params.gameId,
      roundNum: params.roundNum,
      pools: params.pools,
      status: params.status,
      updatedByAuthUid: authUid,
      updatedAt: rtdbServerTimestamp(),
    });
  } catch {
    // Non-fatal if RTDB is unavailable
  }
}

export function useLivePresence(params: {
  uid?: string | null;
  name?: string | null;
  avatar?: string | null;
  activeRoomId?: string | null;
  enabled: boolean;
}): {
  presenceByUid: Record<string, PresenceRecord>;
  rtdbEnabled: boolean;
} {
  const { uid, name, avatar, activeRoomId = null, enabled } = params;
  const [presenceByUid, setPresenceByUid] = useState<Record<string, PresenceRecord>>({});
  const rtdbEnabled = isRtdbConfigured();

  useEffect(() => {
    if (!enabled || !uid || !name) return;
    let cancelled = false;
    const rtdb = getRtdbInstance();
    const authUid = auth.currentUser?.uid || null;
    let unsubConn: (() => void) | null = null;
    let unsubList: (() => void) | null = null;

    if (rtdb && authUid) {
      const myPresenceRef = ref(rtdb, `presence/${uid}`);
      const connRef = ref(rtdb, '.info/connected');
      unsubConn = onValue(connRef, (snap) => {
        if (snap.val() !== true) return;
        void onDisconnect(myPresenceRef)
          .set({
            uid,
            authUid,
            name: name.slice(0, 60),
            avatar: (avatar || 'violet-rose').slice(0, 512),
            online: false,
            roomId: null,
            lastSeen: rtdbServerTimestamp(),
          })
          .then(() =>
            set(myPresenceRef, {
              uid,
              authUid,
              name: name.slice(0, 60),
              avatar: (avatar || 'violet-rose').slice(0, 512),
              online: true,
              roomId: activeRoomId || null,
              lastSeen: rtdbServerTimestamp(),
            })
          )
          .catch(() => {});
      });

      const allPresenceRef = ref(rtdb, 'presence');
      unsubList = onValue(allPresenceRef, (snap) => {
        if (cancelled) return;
        const val = (snap.val() || {}) as Record<string, Record<string, unknown>>;
        const next: Record<string, PresenceRecord> = {};
        Object.entries(val).forEach(([k, row]) => {
          next[k] = {
            uid: String(row.uid || k),
            name: String(row.name || 'Player'),
            avatar: String(row.avatar || 'violet-rose'),
            online: Boolean(row.online),
            roomId: typeof row.roomId === 'string' ? row.roomId : null,
            lastSeenMs: typeof row.lastSeen === 'number' ? row.lastSeen : Date.now(),
          };
        });
        setPresenceByUid(next);
      });
    }

    const syncViaApi = async () => {
      if (cancelled) return;
      await sendPresenceHeartbeat({
        uid,
        name,
        avatar: avatar || 'violet-rose',
        online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
        roomId: activeRoomId,
      });
      try {
        const headers = await buildApiHeaders(uid);
        const resp = await fetch('/api/presence', { headers });
        if (!resp.ok || cancelled) return;
        const json = (await resp.json()) as { ok?: boolean; presence?: PresenceRecord[] };
        if (json.ok && Array.isArray(json.presence)) {
          setPresenceByUid((prev) => {
            const next = { ...prev };
            json.presence!.forEach((item) => {
              next[item.uid] = item;
            });
            return next;
          });
        }
      } catch {
        // Ignore transient network errors
      }
    };

    void syncViaApi();
    const intervalId = window.setInterval(() => void syncViaApi(), 14000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncViaApi();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      if (unsubConn) unsubConn();
      if (unsubList) unsubList();
    };
  }, [enabled, uid, name, avatar, activeRoomId]);

  return { presenceByUid, rtdbEnabled };
}
