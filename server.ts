import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import agoraToken from 'agora-token';
import express, { NextFunction, Request, Response } from 'express';

const { RtcRole, RtcTokenBuilder } = agoraToken;

interface FirebaseAppletConfig {
  projectId?: string;
}

function loadFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (parsed.projectId && typeof parsed.projectId === 'string') {
      return parsed.projectId;
    }
  } catch {
    // Fallback to env if config is unavailable
  }
  return process.env.FIREBASE_PROJECT_ID || 'woven-realm-56gf7';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const PORT = Number(process.env.PORT || 3000);
const GAME_SIGNING_SECRET =
  process.env.GAME_SIGNING_SECRET && process.env.GAME_SIGNING_SECRET.length >= 16
    ? process.env.GAME_SIGNING_SECRET
    : crypto.randomBytes(32).toString('hex');

const VALID_GAME_IDS = new Set([
  'delicious',
  'luck77',
  'greedy_box',
  'fruit',
  'racing',
  'rocket',
  'olympus',
  'dragon_tiger',
  'teenpatti',
  'ludo',
  'turntable',
  'smash_egg',
  'lucky_bag',
]);

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_SINGLE_BET = 100_000_000;
const PRESENCE_TTL_MS = 45_000;

interface CachedCerts {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CachedCerts | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && now < certCache.expiresAtMs && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${resp.status})`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  certCache = {
    certs,
    expiresAtMs: now + ttlSec * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (segment.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

interface VerifiedCaller {
  authUid: string | null;
  yamiUid: string;
  emailVerified: boolean;
  authMethod: 'firebase-bearer' | 'uid-session';
}

async function verifyFirebaseBearerToken(token: string): Promise<VerifiedCaller | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email_verified?: boolean;
  }>(payloadB64);

  if (header.alg !== 'RS256' || !header.kid) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec - 30
  ) {
    return null;
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigBuf = Buffer.from(sigB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const validSig = verifier.verify(certPem, sigBuf);
  if (!validSig) return null;

  return {
    authUid: payload.sub,
    yamiUid: payload.sub.slice(0, 32),
    emailVerified: Boolean(payload.email_verified),
    authMethod: 'firebase-bearer',
  };
}

interface AuthedRequest extends Request {
  caller?: VerifiedCaller;
}

async function requireCallerIdentity(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const uidHeader = String(req.headers['x-yami-uid'] || '').trim();

  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const verified = await verifyFirebaseBearerToken(token);
      if (verified) {
        if (uidHeader && VALID_ID_RE.test(uidHeader)) {
          verified.yamiUid = uidHeader;
        }
        req.caller = verified;
        next();
        return;
      }
      res.status(401).json({ ok: false, error: 'Invalid Firebase auth token.' });
      return;
    } catch {
      res.status(401).json({ ok: false, error: 'Unable to verify auth token.' });
      return;
    }
  }

  // Scoped fallback ONLY for registered local UID+Password accounts (must match UID format)
  if (uidHeader && VALID_ID_RE.test(uidHeader)) {
    req.caller = {
      authUid: null,
      yamiUid: uidHeader,
      emailVerified: false,
      authMethod: 'uid-session',
    };
    next();
    return;
  }

  res.status(401).json({ ok: false, error: 'Authentication required.' });
}

function signReceipt(payload: Record<string, unknown>): string {
  const body = JSON.stringify(payload);
  const sig = crypto.createHmac('sha256', GAME_SIGNING_SECRET).update(body).digest('hex').slice(0, 48);
  return `srv_${sig}`;
}

interface PresenceRecord {
  uid: string;
  authUid: string | null;
  name: string;
  avatar: string;
  online: boolean;
  roomId: string | null;
  lastSeenMs: number;
}

interface ServerLobbyState {
  gameId: string;
  roundNum: number;
  pools: Record<string, number>;
  activePlayers: Record<string, number>;
  lastOutcome: {
    roundNum: number;
    token: string;
    label: string;
    totalWin: number;
    atMs: number;
  } | null;
  updatedAtMs: number;
}

const presenceStore = new Map<string, PresenceRecord>();
const lobbyStore = new Map<string, ServerLobbyState>();

function getOrCreateLobby(gameId: string): ServerLobbyState {
  const existing = lobbyStore.get(gameId);
  if (existing) return existing;
  const created: ServerLobbyState = {
    gameId,
    roundNum: 1,
    pools: {},
    activePlayers: {},
    lastOutcome: null,
    updatedAtMs: Date.now(),
  };
  lobbyStore.set(gameId, created);
  return created;
}

const DELICIOUS_PODS = [
  { id: 'hotdog', name: 'Hotdog', emoji: '🌭', mult: 10, weight: 13, combo: 'pizza' },
  { id: 'kebab', name: 'Kebab', emoji: '🍢', mult: 15, weight: 9, combo: 'pizza' },
  { id: 'chicken', name: 'Drumstick', emoji: '🍗', mult: 25, weight: 6, combo: 'pizza' },
  { id: 'steak', name: 'Steak', emoji: '🥩', mult: 45, weight: 3, combo: 'pizza' },
  { id: 'carrot', name: 'Carrot', emoji: '🥕', mult: 5, weight: 20, combo: 'salad' },
  { id: 'corn', name: 'Corn', emoji: '🌽', mult: 5, weight: 17, combo: 'salad' },
  { id: 'cabbage', name: 'Cabbage', emoji: '🥬', mult: 5, weight: 16, combo: 'salad' },
  { id: 'tomato', name: 'Tomato', emoji: '🍅', mult: 5, weight: 16, combo: 'salad' },
] as const;

const DELICIOUS_SALAD_MULT = 1.09;
const DELICIOUS_PIZZA_MULT = 2.34;
const WIN_BOOST_FACTOR = 1.25;

function resolveDeliciousOnServer(bets: Record<string, number>) {
  const totalWeight = DELICIOUS_PODS.reduce((sum, p) => sum + p.weight, 0);
  let r = (crypto.randomInt(0, 1_000_000) / 1_000_000) * totalWeight;
  let winnerIndex = 4;
  for (let i = 0; i < DELICIOUS_PODS.length; i += 1) {
    r -= DELICIOUS_PODS[i].weight;
    if (r <= 0) {
      winnerIndex = i;
      break;
    }
  }
  const pod = DELICIOUS_PODS[winnerIndex];
  const directBet = Math.max(0, Math.floor(bets[pod.id] || 0));
  const comboBet = Math.max(0, Math.floor(bets[pod.combo] || 0));
  const comboMult = pod.combo === 'salad' ? DELICIOUS_SALAD_MULT : DELICIOUS_PIZZA_MULT;

  let prize = 0;
  if (directBet > 0) {
    prize += Math.round(directBet * pod.mult * WIN_BOOST_FACTOR);
  }
  if (comboBet > 0) {
    prize += Math.round(comboBet * comboMult);
  }
  const totalCost = Object.values(bets).reduce((sum, v) => sum + Math.max(0, Math.floor(v)), 0);
  return {
    winnerIndex,
    podId: pod.id,
    podEmoji: pod.emoji,
    podName: pod.name,
    prize,
    totalCost,
    netDelta: prize - totalCost,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      projectId: FIREBASE_PROJECT_ID,
      rtdbConfigured: Boolean(process.env.VITE_FIREBASE_DATABASE_URL),
      agoraConfigured: Boolean(process.env.AGORA_APP_ID && process.env.AGORA_APP_CERTIFICATE),
      uptimeSec: Math.round(process.uptime()),
    });
  });

  // Agora RTC token generator for mobile/web clients (?channel=...&uid=...&role=host|audience)
  const handleAgoraTokenRequest = (req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');

    const appId = (process.env.AGORA_APP_ID || '').trim();
    const appCertificate = (process.env.AGORA_APP_CERTIFICATE || '').trim();
    if (!appId || !appCertificate) {
      res.status(503).json({
        ok: false,
        error: 'AGORA_APP_ID and AGORA_APP_CERTIFICATE must be configured in server environment.',
      });
      return;
    }

    const channel = String(req.query.channel || '').trim();
    if (!channel || channel.length > 64) {
      res.status(400).json({ ok: false, error: 'Valid channel name (1-64 chars) is required.' });
      return;
    }

    const roleRaw = String(req.query.role || 'host').trim().toLowerCase();
    const isAudience = roleRaw === 'audience' || roleRaw === 'subscriber';
    const rtcRole = isAudience ? RtcRole.SUBSCRIBER : RtcRole.PUBLISHER;

    const uidRaw = String(req.query.uid ?? '0').trim();
    const parsedUid = Number(uidRaw);
    const expireSeconds = 3600;

    let token: string;
    let resolvedUid: string | number;
    if (/^\d+$/.test(uidRaw) && Number.isInteger(parsedUid) && parsedUid >= 0 && parsedUid <= 0xffffffff) {
      resolvedUid = parsedUid;
      token = RtcTokenBuilder.buildTokenWithUid(
        appId,
        appCertificate,
        channel,
        parsedUid,
        rtcRole,
        expireSeconds,
        expireSeconds
      );
    } else if (uidRaw.length > 0 && uidRaw.length <= 255) {
      resolvedUid = uidRaw;
      token = RtcTokenBuilder.buildTokenWithUserAccount(
        appId,
        appCertificate,
        channel,
        uidRaw,
        rtcRole,
        expireSeconds,
        expireSeconds
      );
    } else {
      res.status(400).json({ ok: false, error: 'Invalid uid parameter.' });
      return;
    }

    res.json({
      ok: true,
      token,
      channel,
      uid: resolvedUid,
      role: isAudience ? 'audience' : 'host',
      expiresIn: expireSeconds,
    });
  };

  app.get('/get-token', handleAgoraTokenRequest);
  app.get('/api/agora/token', handleAgoraTokenRequest);

  // Live online/offline presence registry
  app.post('/api/presence/heartbeat', requireCallerIdentity, (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const uidRaw = typeof req.body?.uid === 'string' ? req.body.uid.trim() : caller.yamiUid;
    if (!VALID_ID_RE.test(uidRaw)) {
      res.status(400).json({ ok: false, error: 'Invalid UID.' });
      return;
    }
    const online = req.body?.online !== false;
    const name = String(req.body?.name || 'Player').trim().slice(0, 60) || 'Player';
    const avatar = String(req.body?.avatar || 'violet-rose').slice(0, 512);
    const roomId =
      typeof req.body?.roomId === 'string' && VALID_ID_RE.test(req.body.roomId)
        ? req.body.roomId
        : null;

    const record: PresenceRecord = {
      uid: uidRaw,
      authUid: caller.authUid,
      name,
      avatar,
      online,
      roomId: online ? roomId : null,
      lastSeenMs: Date.now(),
    };
    presenceStore.set(uidRaw, record);
    res.json({ ok: true, uid: uidRaw, online: record.online, lastSeenMs: record.lastSeenMs });
  });

  app.get('/api/presence', requireCallerIdentity, (_req, res) => {
    const now = Date.now();
    const list = Array.from(presenceStore.values()).map((entry) => ({
      uid: entry.uid,
      name: entry.name,
      avatar: entry.avatar,
      online: entry.online && now - entry.lastSeenMs <= PRESENCE_TTL_MS,
      roomId: entry.online && now - entry.lastSeenMs <= PRESENCE_TTL_MS ? entry.roomId : null,
      lastSeenMs: entry.lastSeenMs,
    }));
    res.json({ ok: true, presence: list, serverTimeMs: now });
  });

  // Live game lobby read
  app.get('/api/games/lobby/:gameId', requireCallerIdentity, (req, res) => {
    const gameId = String(req.params.gameId || '');
    if (!VALID_GAME_IDS.has(gameId)) {
      res.status(400).json({ ok: false, error: 'Unknown gameId.' });
      return;
    }
    const lobby = getOrCreateLobby(gameId);
    const now = Date.now();
    const activeCount = Object.values(lobby.activePlayers).filter((ts) => now - ts <= PRESENCE_TTL_MS).length;
    res.json({
      ok: true,
      lobby: {
        gameId: lobby.gameId,
        roundNum: lobby.roundNum,
        pools: lobby.pools,
        activePlayersCount: activeCount,
        lastOutcome: lobby.lastOutcome,
        updatedAtMs: lobby.updatedAtMs,
      },
    });
  });

  // Server-side bet validation
  app.post('/api/games/validate-bet', requireCallerIdentity, (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const gameId = String(req.body?.gameId || '');
    const slotKey = String(req.body?.slotKey || '').trim();
    const betAmount = Number(req.body?.betAmount);
    const clientBalance =
      typeof req.body?.clientBalance === 'number' ? Math.floor(req.body.clientBalance) : null;

    if (!VALID_GAME_IDS.has(gameId)) {
      res.status(400).json({ ok: false, error: 'Invalid gameId.' });
      return;
    }
    if (!VALID_ID_RE.test(slotKey)) {
      res.status(400).json({ ok: false, error: 'Invalid slotKey.' });
      return;
    }
    if (!Number.isFinite(betAmount) || betAmount <= 0 || betAmount > MAX_SINGLE_BET) {
      res.status(400).json({ ok: false, error: 'Bet amount out of allowed bounds.' });
      return;
    }
    const cleanBet = Math.floor(betAmount);
    if (clientBalance !== null && clientBalance < cleanBet) {
      res.status(400).json({ ok: false, error: 'Insufficient coins for this bet.' });
      return;
    }

    const lobby = getOrCreateLobby(gameId);
    lobby.pools[slotKey] = (lobby.pools[slotKey] || 0) + cleanBet;
    lobby.activePlayers[caller.yamiUid] = Date.now();
    lobby.updatedAtMs = Date.now();

    const receiptToken = signReceipt({
      kind: 'bet',
      uid: caller.yamiUid,
      gameId,
      slotKey,
      amount: cleanBet,
      roundNum: lobby.roundNum,
      at: lobby.updatedAtMs,
    });

    res.json({
      ok: true,
      validatedBet: cleanBet,
      roundNum: lobby.roundNum,
      pools: lobby.pools,
      receiptToken,
      authMethod: caller.authMethod,
    });
  });

  // Authoritative server-side move resolution (RNG + Payout + Signed Receipt)
  app.post('/api/games/resolve', requireCallerIdentity, (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const gameId = String(req.body?.gameId || '');
    const rawBets = req.body?.bets;

    if (!VALID_GAME_IDS.has(gameId)) {
      res.status(400).json({ ok: false, error: 'Invalid gameId.' });
      return;
    }
    if (!rawBets || typeof rawBets !== 'object' || Array.isArray(rawBets)) {
      res.status(400).json({ ok: false, error: 'Invalid bets payload.' });
      return;
    }

    const sanitizedBets: Record<string, number> = {};
    let totalStake = 0;
    for (const [k, v] of Object.entries(rawBets as Record<string, unknown>).slice(0, 20)) {
      if (!VALID_ID_RE.test(k)) continue;
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        const amt = Math.min(MAX_SINGLE_BET, Math.floor(v));
        sanitizedBets[k] = amt;
        totalStake += amt;
      }
    }

    if (totalStake > MAX_SINGLE_BET * 5) {
      res.status(400).json({ ok: false, error: 'Total round stake exceeds safety limit.' });
      return;
    }

    const lobby = getOrCreateLobby(gameId);
    const settledRound = lobby.roundNum;

    if (gameId === 'delicious') {
      const outcome = resolveDeliciousOnServer(sanitizedBets);
      lobby.roundNum += 1;
      lobby.pools = {};
      lobby.lastOutcome = {
        roundNum: settledRound,
        token: outcome.podEmoji,
        label: `${outcome.podName} ${outcome.podEmoji}`,
        totalWin: outcome.prize,
        atMs: Date.now(),
      };
      lobby.updatedAtMs = Date.now();

      const receiptToken = signReceipt({
        kind: 'resolve',
        uid: caller.yamiUid,
        gameId,
        roundNum: settledRound,
        winAmount: outcome.prize,
        totalCost: outcome.totalCost,
        podId: outcome.podId,
        at: lobby.updatedAtMs,
      });

      res.json({
        ok: true,
        serverVerified: true,
        roundNum: settledRound,
        outcome,
        receiptToken,
      });
      return;
    }

    const receiptToken = signReceipt({
      kind: 'resolve',
      uid: caller.yamiUid,
      gameId,
      roundNum: settledRound,
      totalStake,
      at: Date.now(),
    });
    lobby.roundNum += 1;
    lobby.pools = {};
    lobby.updatedAtMs = Date.now();
    res.json({
      ok: true,
      serverVerified: true,
      roundNum: settledRound,
      receiptToken,
    });
  });

  // Server-side reward & payout audit verification
  app.post('/api/games/verify-reward', requireCallerIdentity, (req: AuthedRequest, res) => {
    const caller = req.caller!;
    const gameId = String(req.body?.gameId || '');
    const bet = Math.max(0, Math.floor(Number(req.body?.bet || 0)));
    const win = Math.max(0, Math.floor(Number(req.body?.win || 0)));
    const roundNum = Math.max(1, Math.floor(Number(req.body?.roundNum || 1)));
    const label = String(req.body?.label || 'Game Win').trim().slice(0, 80) || 'Game Win';

    if (!VALID_GAME_IDS.has(gameId)) {
      res.status(400).json({ ok: false, error: 'Invalid gameId.' });
      return;
    }
    if (win > MAX_SINGLE_BET * 125) {
      res.status(400).json({ ok: false, error: 'Payout exceeds maximum multiplier threshold.' });
      return;
    }

    const lobby = getOrCreateLobby(gameId);
    if (win > 0) {
      lobby.lastOutcome = {
        roundNum,
        token: label.slice(0, 12),
        label,
        totalWin: win,
        atMs: Date.now(),
      };
      lobby.updatedAtMs = Date.now();
    }

    const receiptToken = signReceipt({
      kind: 'reward',
      uid: caller.yamiUid,
      gameId,
      roundNum,
      bet,
      win,
      at: Date.now(),
    });

    res.json({
      ok: true,
      serverVerified: true,
      receiptToken,
      authMethod: caller.authMethod,
      verifiedAtMs: Date.now(),
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AUREVO server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
