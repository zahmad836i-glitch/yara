import { getFirebaseIdToken } from '../firebase';

export interface ServerBetValidationResult {
  ok: boolean;
  validatedBet?: number;
  roundNum?: number;
  receiptToken?: string;
  error?: string;
}

export interface ServerGameResolveResult {
  ok: boolean;
  serverVerified: boolean;
  roundNum?: number;
  receiptToken?: string;
  outcome?: {
    winnerIndex: number;
    podId: string;
    podEmoji: string;
    podName: string;
    prize: number;
    totalCost: number;
    netDelta: number;
  };
  error?: string;
}

export interface ServerRewardVerificationResult {
  ok: boolean;
  serverVerified: boolean;
  receiptToken?: string;
  error?: string;
}

async function buildAuthHeaders(userUid?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = await getFirebaseIdToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (userUid) {
    headers['x-yami-uid'] = userUid;
  }
  return headers;
}

export async function validateGameBetOnServer(params: {
  userUid?: string;
  gameId: string;
  slotKey: string;
  betAmount: number;
  clientBalance?: number;
}): Promise<ServerBetValidationResult> {
  try {
    const headers = await buildAuthHeaders(params.userUid);
    const resp = await fetch('/api/games/validate-bet', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        gameId: params.gameId,
        slotKey: params.slotKey,
        betAmount: params.betAmount,
        clientBalance: params.clientBalance,
      }),
    });
    const data = (await resp.json()) as ServerBetValidationResult;
    return data;
  } catch {
    return { ok: false, error: 'Server unreachable' };
  }
}

export async function resolveGameRoundOnServer(params: {
  userUid?: string;
  gameId: string;
  bets: Record<string, number>;
}): Promise<ServerGameResolveResult> {
  try {
    const headers = await buildAuthHeaders(params.userUid);
    const resp = await fetch('/api/games/resolve', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        gameId: params.gameId,
        bets: params.bets,
      }),
    });
    const data = (await resp.json()) as ServerGameResolveResult;
    return data;
  } catch {
    return { ok: false, serverVerified: false, error: 'Server unreachable' };
  }
}

export async function verifyGameRewardOnServer(params: {
  userUid?: string;
  gameId: string;
  roundNum: number;
  bet: number;
  win: number;
  label: string;
}): Promise<ServerRewardVerificationResult> {
  try {
    const headers = await buildAuthHeaders(params.userUid);
    const resp = await fetch('/api/games/verify-reward', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        gameId: params.gameId,
        roundNum: params.roundNum,
        bet: params.bet,
        win: params.win,
        label: params.label,
      }),
    });
    const data = (await resp.json()) as ServerRewardVerificationResult;
    return data;
  } catch {
    return { ok: false, serverVerified: false, error: 'Server unreachable' };
  }
}
