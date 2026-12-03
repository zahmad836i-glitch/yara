import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

const app = initializeApp();
const db = getFirestore(app);

const VALID_GAMES = new Set([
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

export const validateGameMove = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign-in required to validate game moves.');
  }
  const authUid = request.auth.uid;
  const gameId = String(request.data?.gameId || '');
  const bets = (request.data?.bets || {}) as Record<string, unknown>;

  if (!VALID_GAMES.has(gameId)) {
    throw new HttpsError('invalid-argument', 'Unknown game identifier.');
  }

  let totalCost = 0;
  const cleanBets: Record<string, number> = {};
  for (const [slot, val] of Object.entries(bets)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      const amount = Math.floor(val);
      cleanBets[slot] = amount;
      totalCost += amount;
    }
  }
  if (totalCost <= 0 || totalCost > 500_000_000) {
    throw new HttpsError('invalid-argument', 'Bet amount is invalid.');
  }

  const userRef = db.collection('users').doc(authUid);
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'User profile not found.');
    }
    const userData = snap.data() || {};
    const currentCoins = Number(userData.coins || 0);
    if (currentCoins < totalCost) {
      throw new HttpsError('failed-precondition', 'Insufficient coin balance.');
    }

    let winAmount = 0;
    let label = 'Round Settled';
    if (gameId === 'delicious') {
      const totalWeight = DELICIOUS_PODS.reduce((s, p) => s + p.weight, 0);
      let roll = Math.random() * totalWeight;
      let pod = DELICIOUS_PODS[4];
      for (const candidate of DELICIOUS_PODS) {
        roll -= candidate.weight;
        if (roll <= 0) {
          pod = candidate;
          break;
        }
      }
      const directBet = cleanBets[pod.id] || 0;
      const comboBet = cleanBets[pod.combo] || 0;
      const comboMult = pod.combo === 'salad' ? 1.09 : 2.34;
      winAmount =
        Math.round(directBet * pod.mult * 1.25) + Math.round(comboBet * comboMult);
      label = `${pod.name} ${pod.emoji}`;
    }

    const netDelta = winAmount - totalCost;
    const gemsEarned = Math.floor(totalCost * 0.1);
    tx.update(userRef, {
      coins: currentCoins + netDelta,
      gems: Number(userData.gems || 0) + gemsEarned,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const historyRef = db.collection('gameHistory').doc(`gh-${Date.now()}-${authUid.slice(0, 8)}`);
    tx.set(historyRef, {
      id: historyRef.id,
      authUid,
      zariyaUid: String(userData.zariyaUid || authUid),
      gameId,
      roundNum: Math.max(1, Number(request.data?.roundNum || 1)),
      bet: totalCost,
      win: winAmount,
      net: netDelta,
      label,
      serverVerified: true,
      createdAt: FieldValue.serverTimestamp(),
    });

    return { winAmount, totalCost, netDelta, label, newBalance: currentCoins + netDelta };
  });

  return { ok: true, ...result };
});
