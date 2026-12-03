export interface LevelBracket {
  fromLevel: number;
  toLevel: number;
  bracketSendRequired: number;
  cumulativeStart: number;
  cumulativeEnd: number;
  perLevelSend: number;
  rewardCoins: number;
  rewardNote?: string;
}

const RAW_LEVEL_BRACKETS: Array<{
  fromLevel: number;
  toLevel: number;
  bracketSendRequired: number;
  rewardCoins: number;
  rewardNote?: string;
}> = [
  { fromLevel: 1, toLevel: 10, bracketSendRequired: 75_000_000, rewardCoins: 8_000_000 },
  { fromLevel: 10, toLevel: 20, bracketSendRequired: 140_000_000, rewardCoins: 12_000_000 },
  { fromLevel: 20, toLevel: 30, bracketSendRequired: 240_000_000, rewardCoins: 18_000_000 },
  { fromLevel: 30, toLevel: 40, bracketSendRequired: 380_000_000, rewardCoins: 23_000_000 },
  { fromLevel: 40, toLevel: 50, bracketSendRequired: 560_000_000, rewardCoins: 30_000_000 },
  { fromLevel: 50, toLevel: 60, bracketSendRequired: 1_200_000_000, rewardCoins: 40_000_000 },
  {
    fromLevel: 60,
    toLevel: 70,
    bracketSendRequired: 2_400_000_000,
    rewardCoins: 45_000_000,
  },
  { fromLevel: 70, toLevel: 80, bracketSendRequired: 5_700_000_000, rewardCoins: 49_000_000 },
  { fromLevel: 80, toLevel: 90, bracketSendRequired: 12_000_000_000, rewardCoins: 56_000_000 },
  { fromLevel: 90, toLevel: 100, bracketSendRequired: 24_000_000_000, rewardCoins: 76_000_000 },
  { fromLevel: 100, toLevel: 110, bracketSendRequired: 56_000_000_000, rewardCoins: 150_000_000 },
];

export const MAX_SENDER_LEVEL = 110;

export const LEVEL_BRACKETS: LevelBracket[] = (() => {
  let running = 0;
  return RAW_LEVEL_BRACKETS.map((b) => {
    const start = running;
    const end = start + b.bracketSendRequired;
    running = end;
    return {
      ...b,
      cumulativeStart: start,
      cumulativeEnd: end,
      perLevelSend: b.bracketSendRequired / 10,
    };
  });
})();

export interface SenderLevelProgress {
  level: number;
  xpPercent: number;
  totalSentCoins: number;
  currentBracket: LevelBracket;
  sentInBracket: number;
  remainingForBracket: number;
  bracketPercent: number;
  sentInCurrentLevel: number;
  perLevelSend: number;
  isMaxLevel: boolean;
}

export function computeSenderLevelProgress(rawTotalSentCoins = 0): SenderLevelProgress {
  const totalSentCoins = Math.max(0, Math.floor(rawTotalSentCoins));
  const lastBracket = LEVEL_BRACKETS[LEVEL_BRACKETS.length - 1];

  if (totalSentCoins >= lastBracket.cumulativeEnd) {
    return {
      level: MAX_SENDER_LEVEL,
      xpPercent: 100,
      totalSentCoins,
      currentBracket: lastBracket,
      sentInBracket: lastBracket.bracketSendRequired,
      remainingForBracket: 0,
      bracketPercent: 100,
      sentInCurrentLevel: lastBracket.perLevelSend,
      perLevelSend: lastBracket.perLevelSend,
      isMaxLevel: true,
    };
  }

  const bracket =
    LEVEL_BRACKETS.find((b) => totalSentCoins < b.cumulativeEnd) ?? LEVEL_BRACKETS[0];
  const baseLevel = bracket.fromLevel === 1 ? 0 : bracket.fromLevel;
  const sentInBracket = Math.max(0, totalSentCoins - bracket.cumulativeStart);
  const stepsInBracket = Math.min(9, Math.floor(sentInBracket / bracket.perLevelSend));
  const level = baseLevel + stepsInBracket;

  const sentInCurrentLevel = sentInBracket - stepsInBracket * bracket.perLevelSend;
  const xpPercent = Math.min(
    99,
    Math.max(0, Math.floor((sentInCurrentLevel / bracket.perLevelSend) * 100))
  );
  const bracketPercent = Math.min(
    99,
    Math.max(0, Math.floor((sentInBracket / bracket.bracketSendRequired) * 100))
  );

  return {
    level,
    xpPercent,
    totalSentCoins,
    currentBracket: bracket,
    sentInBracket,
    remainingForBracket: Math.max(0, bracket.bracketSendRequired - sentInBracket),
    bracketPercent,
    sentInCurrentLevel,
    perLevelSend: bracket.perLevelSend,
    isMaxLevel: false,
  };
}

export function getNewlyUnlockedLevelRewards(
  currentLevel: number,
  alreadyClaimed: number[] = []
): LevelBracket[] {
  const claimedSet = new Set(alreadyClaimed);
  return LEVEL_BRACKETS.filter(
    (b) => currentLevel >= b.toLevel && !claimedSet.has(b.toLevel)
  );
}
